/**
 * Oneカルテ — app.js（ログイン対応版）
 */

"use strict";

// ═══════════════════════════════════════════════
// 設定
// ═══════════════════════════════════════════════
const API_BASE  = './api.php';
const AUTH_BASE = './auth.php';
// ★ Claude APIはapi.php経由で呼び出すためキー不要

const MONTHS_JP = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];
const MONTHS_EN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAYS_JP   = ['日','月','火','水','木','金','土'];
const DAYS_EN   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

// ── 多言語テキスト ──
const T = {
  ja: {
    appSub:       '難しい説明をわかりやすく整理します',
    noRecord:     '本日の記録はまだありません',
    todayNote:    '本日のOneカルテ',
    seeAll:       '件）',
    seeAllPre:    'すべて見る（',
    addRecord:    '今日の記録を追加する',
    updateRecord: '内容を更新する',
    placeholder:  '説明を聞いた内容をここに入力してください。

例：「血液検査の結果、HbA1cが7.2%と少し高く…」',
    btnRecord:    '🎙️ 音声で入力する',
    btnRecording: '🔴 録音中… タップして停止',
    btnSave:      '💾 このまま保存する',
    btnAI:        '✨ AI で要点をまとめる',
    btnAILoading: '✨ AI が要約中…',
    saving:       '保存中…',
    summary:      '要点まとめ',
    terms:        '専門用語一覧（タップで解説）',
    rawText:      '元のテキスト',
    noMemo:       'この日のメモはありません',
    createMemo:   'メモを作成する',
    notifSaved:   '保存しました！',
    notifAISaved: '要約して保存しました！',
    notifInput:   'テキストを入力してください',
    notifError:   'エラーが発生しました。再度お試しください',
    notifNoKey:   '現在利用できません',
    notifMic:     'マイクへのアクセスが許可されていません',
    notifStop:    '録音を停止しました。テキストを確認してからAI要約してください',
    saveFail:     '保存に失敗しました',
    aiLoading:    '✨ AIが調べています…',
    termFail:     '説明を取得できませんでした。',
    termUnavail:  '現在利用できません',
    history:      '記録一覧',
    noHistory:    'まだ記録がありません',
    logout:       'ログアウト',
    logoutConfirm:'ログアウトしますか？',
    defaultTitle: 'Oneカルテ',
    recordTitle:  '記録（',
  },
  en: {
    appSub:       'Organize complex explanations simply',
    noRecord:     'No records for today',
    todayNote:    "Today's OneKarte",
    seeAll:       ' items)',
    seeAllPre:    'See all (',
    addRecord:    'Add today's record',
    updateRecord: 'Update record',
    placeholder:  'Enter what you heard here.

Example: "Your blood test shows HbA1c at 7.2%, slightly elevated..."',
    btnRecord:    '🎙️ Record voice',
    btnRecording: '🔴 Recording… Tap to stop',
    btnSave:      '💾 Save as-is',
    btnAI:        '✨ Summarize with AI',
    btnAILoading: '✨ AI summarizing…',
    saving:       'Saving…',
    summary:      'Key Points',
    terms:        'Terms (tap for explanation)',
    rawText:      'Original Text',
    noMemo:       'No memo for this day',
    createMemo:   'Create memo',
    notifSaved:   'Saved!',
    notifAISaved: 'Summarized and saved!',
    notifInput:   'Please enter some text',
    notifError:   'An error occurred. Please try again',
    notifNoKey:   'Currently unavailable',
    notifMic:     'Microphone access denied',
    notifStop:    'Recording stopped. Review text before summarizing',
    saveFail:     'Failed to save',
    aiLoading:    '✨ AI is thinking…',
    termFail:     'Could not retrieve explanation.',
    termUnavail:  'Currently unavailable',
    history:      'History',
    noHistory:    'No records yet',
    logout:       'Logout',
    logoutConfirm:'Are you sure you want to logout?',
    defaultTitle: 'OneKarte',
    recordTitle:  'Record (',
  }
};
const t = () => T[state.lang];

// ═══════════════════════════════════════════════
// アプリ状態
// ═══════════════════════════════════════════════
const state = {
  today:         new Date(),
  currentDate:   new Date(),
  calendarDate:  new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  notes:         {},
  view:          'home',
  isRecording:   false,
  isProcessing:  false,
  mediaRecorder: null,
  audioChunks:   [],
  username:      '',
  hasApiKey:     false,
  lang:          'ja',
};

const toKey = d =>
  `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

// ═══════════════════════════════════════════════
// 認証
// ═══════════════════════════════════════════════
// セッション確認はindex.phpのPHP側で完結しています。
// app.jsはログアウトのみ担当します。

function handleLogout() {
  if (!confirm(t().logoutConfirm)) return;
  location.href = 'logout.php';
}
window.handleLogout = handleLogout;

// ═══════════════════════════════════════════════
// 言語切り替え
// ═══════════════════════════════════════════════
async function toggleLang() {
  state.lang = state.lang === 'ja' ? 'en' : 'ja';
  await phpSetLang(state.lang);
  // ヘッダーのサブタイトルを更新
  const sub = document.querySelector('.app-header p');
  if (sub) sub.textContent = t().appSub;
  // 言語ボタンのラベルを更新
  const btn = document.getElementById('langBtn');
  if (btn) btn.textContent = state.lang === 'ja' ? 'EN' : 'JP';
  // 現在のビューを再描画
  setView(state.view);
}
window.toggleLang = toggleLang;

// ═══════════════════════════════════════════════
// API ヘルパー（MySQL版）
// ═══════════════════════════════════════════════
async function phpLoad() {
  const r = await fetch(`${API_BASE}?action=load`);
  if (r.status === 401) { location.href = "login.php"; return {}; }
  const d = await r.json();
  return d.success ? d.notes : {};
}

async function phpSave(key, note) {
  const r = await fetch(`${API_BASE}?action=save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, note }),
  });
  if (r.status === 401) { location.href = "login.php"; }
}

async function phpSetLang(lang) {
  await fetch(`${API_BASE}?action=set_lang`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lang }),
  });
}

async function phpGetLang() {
  const r = await fetch(`${API_BASE}?action=get_lang`);
  const d = await r.json();
  return d.lang || 'ja';
}

async function phpDelete(date) {
  await fetch(`${API_BASE}?action=delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date }),
  });
}

// ═══════════════════════════════════════════════
// Claude API（api.php経由でサーバーサイドから呼び出す）
// ═══════════════════════════════════════════════
async function callClaudeSummarize(text) {
  const r = await fetch(`${API_BASE}?action=summarize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, lang: state.lang }),
  });
  if (r.status === 401) { location.href = 'login.php'; return null; }
  const d = await r.json();
  if (!d.success) throw new Error(d.error || 'APIエラー');
  return d.result;
}


async function callClaudeTerm(term) {
  const r = await fetch(`${API_BASE}?action=explain`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ term, lang: state.lang }),
  });
  const d = await r.json();
  if (!d.success) throw new Error(d.error || 'APIエラー');
  return d.explanation;
}

// ═══════════════════════════════════════════════
// 通知
// ═══════════════════════════════════════════════
function showNotif(msg) {
  let el = document.getElementById('notif');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(el._t);
  el._t = setTimeout(() => (el.style.display = 'none'), 2500);
}

// ═══════════════════════════════════════════════
// 専門用語モーダル
// ═══════════════════════════════════════════════
async function openTermModal(term) {
  const overlay = document.getElementById('termModal');
  const title   = document.getElementById('termModalTitle');
  const body    = document.getElementById('termModalBody');

  title.textContent = `💡 ${term}`;
  overlay.style.display = 'flex';

  if (!state.hasApiKey) {
    body.textContent = t().termUnavail;
    return;
  }

  body.innerHTML = `<div class="modal-loading">${t().aiLoading}</div>`;
  try {
    const text = await callClaudeTerm(term);
    body.textContent = text;
  } catch {
    body.textContent = t().termFail;
  }
}

function closeTermModal() {
  document.getElementById('termModal').style.display = 'none';
}

// ═══════════════════════════════════════════════
// 要約テキスト → 用語ボタン付きに変換
// ═══════════════════════════════════════════════
function renderSummaryLine(line, terms) {
  const names = terms.map(t => t.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!names.length) return document.createTextNode(line);

  const pattern = new RegExp(`【(${names.join('|')})】`, 'g');
  const frag = document.createDocumentFragment();
  let last = 0, m;

  while ((m = pattern.exec(line)) !== null) {
    if (m.index > last) frag.appendChild(document.createTextNode(line.slice(last, m.index)));
    const btn = document.createElement('button');
    btn.className = 'term-btn';
    btn.textContent = m[1];
    btn.addEventListener('click', () => openTermModal(m[1]));
    frag.appendChild(btn);
    last = m.index + m[0].length;
  }
  if (last < line.length) frag.appendChild(document.createTextNode(line.slice(last)));
  return frag;
}

// ═══════════════════════════════════════════════
// テキストをそのまま保存
// ═══════════════════════════════════════════════
async function saveRaw() {
  const inputEl = document.getElementById('inputText');
  const text    = inputEl.value.trim();
  if (!text) { showNotif(t().notifInput); return; }

  const btn = document.getElementById('btnSave');
  btn.disabled = true;
  btn.textContent = t().saving;

  const key  = toKey(state.currentDate);
  const note = {
    date:      key,
    title:     t().recordTitle + new Date().toLocaleDateString(state.lang === 'ja' ? 'ja-JP' : 'en-US') + ')',
    rawText:   text,
    summary:   [],
    terms:     [],
    createdAt: new Date().toISOString(),
  };

  try {
    state.notes[key] = note;
    await phpSave(key, note);
    inputEl.value = '';
    showNotif(t().notifSaved);
    setView('detail');
  } catch {
    showNotif(t().saveFail);
  }

  btn.disabled = false;
  btn.textContent = t().btnSave;
}

// ═══════════════════════════════════════════════
// AI 要約して保存
// ═══════════════════════════════════════════════
async function summarize() {
  const inputEl = document.getElementById('inputText');
  const text    = inputEl.value.trim();
  if (!text) { showNotif(t().notifInput); return; }

  state.isProcessing = true;
  const btn = document.getElementById('btnAI');
  btn.disabled = true;
  btn.textContent = t().btnAILoading;

  try {
    // api.php経由でClaudeを呼び出す（APIキーはサーバー側で管理）
    const parsed = await callClaudeSummarize(text);
    if (!parsed) return;

    const key  = toKey(state.currentDate);
    const note = {
      date:      key,
      title:     parsed.title   || 'Oneカルテ',
      rawText:   text,
      summary:   parsed.summary || [],
      terms:     parsed.terms   || [],
      createdAt: new Date().toISOString(),
    };

    state.notes[key] = note;
    await phpSave(key, note);  // DBに保存
    inputEl.value = '';
    showNotif(t().notifAISaved);
    setView('detail');
  } catch(e) {
    if (e.message === 'API_KEY_NOT_SET') {
      showNotif(t().notifNoKey);
    } else {
      showNotif(t().notifError);
    }
  }

  state.isProcessing = false;
  btn.disabled = false;
  btn.textContent = t().btnAI;
}

// ═══════════════════════════════════════════════
// 録音
// ═══════════════════════════════════════════════
async function toggleRecording() {
  const btn = document.getElementById('btnRecord');
  if (!state.isRecording) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.audioChunks  = [];
      state.mediaRecorder = new MediaRecorder(stream);
      state.mediaRecorder.ondataavailable = e => state.audioChunks.push(e.data);
      state.mediaRecorder.onstop = () => stream.getTracks().forEach(t => t.stop());
      state.mediaRecorder.start();
      state.isRecording = true;
      btn.textContent = t().btnRecording;
      btn.classList.add('recording');
    } catch {
      showNotif(t().notifMic);
    }
  } else {
    state.mediaRecorder.stop();
    state.isRecording = false;
    btn.textContent = t().btnRecord;
    btn.classList.remove('recording');
    showNotif(t().notifStop);
  }
}

// ═══════════════════════════════════════════════
// ビュー切り替え
// ═══════════════════════════════════════════════
function setView(v) {
  state.view = v;
  document.querySelectorAll('.nav-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.view === v)
  );
  const main = document.getElementById('mainContent');
  main.innerHTML = '';

  if (v === 'home')     renderHome(main);
  if (v === 'detail')   renderDetail(main);
  if (v === 'calendar') renderCalendar(main);
}

// ═══════════════════════════════════════════════
// ホーム
// ═══════════════════════════════════════════════
function renderHome(container) {
  const d    = state.currentDate;
  const key  = toKey(d);
  const note = state.notes[key];

  // 日付カード
  const dateCard = document.createElement('div');
  dateCard.className = 'card date-strip';
  dateCard.innerHTML = `
    <div class="date-badge">
      <span class="day">${d.getDate()}</span>
      <span class="month">${MONTHS_JP[d.getMonth()]}</span>
    </div>
    <div class="date-info">
      <div class="title">${d.getFullYear()}年${MONTHS_JP[d.getMonth()]}${d.getDate()}日 ${DAYS_JP[d.getDay()]}曜日</div>
      ${note
        ? `<span class="date-chip">📋 ${note.title}</span>`
        : `<div class="sub">${t().noRecord}</div>`
      }
    </div>`;
  container.appendChild(dateCard);

  // 既存メモプレビュー
  if (note) {
    const prev = document.createElement('div');
    prev.className = 'card';
    prev.innerHTML = `<div class="section-label">${t().todayNote}</div>`;
    const ul = document.createElement('ul');
    ul.className = 'summary-list';
    note.summary.slice(0, 3).forEach((line, i) => {
      const li = document.createElement('li');
      li.className = 'summary-item';
      li.innerHTML = `<div class="bullet">${i+1}</div>`;
      const span = document.createElement('span');
      span.appendChild(renderSummaryLine(line, note.terms || []));
      li.appendChild(span);
      ul.appendChild(li);
    });
    prev.appendChild(ul);
    if (note.summary.length > 3) {
      const moreBtn = document.createElement('button');
      moreBtn.className = 'btn-soft';
      moreBtn.style.cssText = 'display:block;margin:12px auto 0';
      moreBtn.textContent = `${t().seeAllPre}${note.summary.length}${t().seeAll}`;
      moreBtn.addEventListener('click', () => setView('detail'));
      prev.appendChild(moreBtn);
    }
    container.appendChild(prev);
  }

  // 入力セクション
  const inputCard = document.createElement('div');
  inputCard.className = 'card';
  inputCard.innerHTML = `
    <div class="section-label">${note ? t().updateRecord : t().addRecord}</div>
    <textarea id="inputText" class="input-area"
      placeholder="${t().placeholder}"></textarea>
    <button id="btnRecord" class="btn btn-record">🎙️ 音声で入力する</button>
    <button id="btnSave"   class="btn btn-save">💾 このまま保存する</button>
    <button id="btnAI" class="btn btn-ai">✨ AI で要点をまとめる</button>`;
  container.appendChild(inputCard);

  document.getElementById('btnRecord').addEventListener('click', toggleRecording);
  document.getElementById('btnSave').addEventListener('click', saveRaw);
  document.getElementById('btnAI').addEventListener('click', () => {
    if (!state.hasApiKey) {
      showNotif(t().notifNoKey);
      return;
    }
    summarize();
  });
}

// ═══════════════════════════════════════════════
// 詳細
// ═══════════════════════════════════════════════
function renderDetail(container) {
  const d    = state.currentDate;
  const note = state.notes[toKey(d)];

  if (!note) {
    const empty = document.createElement('div');
    empty.className = 'card empty-state';
    empty.innerHTML = `<div class="icon">📋</div><p>${t().noMemo}</p>`;
    const btn = document.createElement('button');
    btn.className = 'btn-soft';
    btn.style.cssText = 'margin-top:16px';
    btn.textContent = t().createMemo;
    btn.addEventListener('click', () => setView('home'));
    empty.appendChild(btn);
    container.appendChild(empty);
    return;
  }

  // ヘッダー
  const hdr = document.createElement('div');
  hdr.className = 'card date-strip';
  hdr.style.marginTop = '16px';
  hdr.innerHTML = `
    <div class="date-badge">
      <span class="day">${d.getDate()}</span>
      <span class="month">${MONTHS_JP[d.getMonth()]}</span>
    </div>
    <div class="date-info">
      <div class="title">${note.title}</div>
      <div class="sub">${d.getFullYear()}年${MONTHS_JP[d.getMonth()]}${d.getDate()}日</div>
    </div>`;
  container.appendChild(hdr);

  // 要点まとめ
  const sum = document.createElement('div');
  sum.className = 'card';
  sum.innerHTML = `<div class="section-label">${t().summary}</div>`;
  const ul = document.createElement('ul');
  ul.className = 'summary-list';
  note.summary.forEach((line, i) => {
    const li = document.createElement('li');
    li.className = 'summary-item';
    li.innerHTML = `<div class="bullet">${i+1}</div>`;
    const span = document.createElement('span');
    span.appendChild(renderSummaryLine(line, note.terms || []));
    li.appendChild(span);
    ul.appendChild(li);
  });
  sum.appendChild(ul);
  container.appendChild(sum);

  // 用語一覧
  if (note.terms && note.terms.length) {
    const tc = document.createElement('div');
    tc.className = 'card';
    tc.innerHTML = `<div class="section-label">${t().terms}</div>`;
    const chips = document.createElement('div');
    chips.className = 'term-chips';
    note.terms.forEach(t => {
      const btn = document.createElement('button');
      btn.className = 'term-chip';
      btn.innerHTML = t.term + (t.simple ? `<small>${t.simple}</small>` : '');
      btn.addEventListener('click', () => openTermModal(t.term));
      chips.appendChild(btn);
    });
    tc.appendChild(chips);
    container.appendChild(tc);
  }

  // 元テキスト
  const raw = document.createElement('div');
  raw.className = 'card';
  raw.innerHTML = `<div class="section-label">${t().rawText}</div>
    <div class="raw-box">${escHtml(note.rawText)}</div>`;
  container.appendChild(raw);
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ═══════════════════════════════════════════════
// カレンダー
// ═══════════════════════════════════════════════
function renderCalendar(container) {
  const card = document.createElement('div');
  card.className = 'card';
  card.style.margin = '16px';

  const yr = state.calendarDate.getFullYear();
  const mo = state.calendarDate.getMonth();

  // ヘッダー
  const hdr = document.createElement('div');
  hdr.className = 'cal-header';
  hdr.innerHTML = `
    <button class="cal-nav" id="calPrev">‹</button>
    <div class="cal-month">${yr}年 ${MONTHS_JP[mo]}</div>
    <button class="cal-nav" id="calNext">›</button>`;
  card.appendChild(hdr);

  // 曜日
  const grid = document.createElement('div');
  grid.className = 'cal-grid';
  DAYS_JP.forEach((d, i) => {
    const cell = document.createElement('div');
    cell.className = 'cal-dow' + (i===0?' sun':i===6?' sat':'');
    cell.textContent = d;
    grid.appendChild(cell);
  });

  // 日付
  const firstDay    = new Date(yr, mo, 1).getDay();
  const daysInMonth = new Date(yr, mo+1, 0).getDate();
  const todayKey    = toKey(state.today);
  const curKey      = toKey(state.currentDate);

  for (let i = 0; i < firstDay; i++) grid.appendChild(document.createElement('div'));

  for (let day = 1; day <= daysInMonth; day++) {
    const dk   = toKey(new Date(yr, mo, day));
    const cell = document.createElement('div');
    cell.className = 'cal-cell';
    if      (dk === curKey)   cell.classList.add('selected');
    else if (dk === todayKey) cell.classList.add('today');
    cell.textContent = day;

    if (state.notes[dk]) {
      const dot = document.createElement('span');
      dot.className = 'cal-dot';
      cell.appendChild(dot);
    }
    cell.addEventListener('click', () => {
      state.currentDate = new Date(yr, mo, day);
      setView('detail');
    });
    grid.appendChild(cell);
  }
  card.appendChild(grid);

  // 記録一覧
  const hist = document.createElement('div');
  hist.className = 'history-list';
  hist.innerHTML = `<div class="section-label" style="margin-top:18px">${t().history}</div>`;

  const entries = Object.entries(state.notes).sort((a,b) => b[0].localeCompare(a[0]));
  if (!entries.length) {
    hist.innerHTML += `<p style="color:#9ca3af;text-align:center;padding:16px;font-size:.88rem">${t().noHistory}</p>`;
  } else {
    entries.forEach(([dk, note]) => {
      const dt  = new Date(dk);
      const row = document.createElement('div');
      row.className = 'history-item';
      row.innerHTML = `
        <div class="history-badge">
          <span class="d">${dt.getDate()}</span>
          <span class="m">${MONTHS_JP[dt.getMonth()]}</span>
        </div>
        <div>
          <div class="history-title">${escHtml(note.title)}</div>
          <div class="history-sub">${note.summary.length}項目</div>
        </div>
        <div class="history-arrow">›</div>`;
      row.addEventListener('click', () => { state.currentDate = dt; setView('detail'); });
      hist.appendChild(row);
    });
  }
  card.appendChild(hist);
  container.appendChild(card);

  // 月移動
  document.getElementById('calPrev').addEventListener('click', () => {
    state.calendarDate = new Date(yr, mo-1, 1);
    setView('calendar');
  });
  document.getElementById('calNext').addEventListener('click', () => {
    state.calendarDate = new Date(yr, mo+1, 1);
    setView('calendar');
  });
}

// ═══════════════════════════════════════════════
// 初期化
// ═══════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', async () => {

  // 1. 言語設定取得
  try {
    state.lang = await phpGetLang();
  } catch { state.lang = 'ja'; }

  // 2. APIキー設定確認
  try {
    const kr = await fetch(`${API_BASE}?action=check_key`);
    const kd = await kr.json();
    state.hasApiKey = kd.hasKey || false;
  } catch { state.hasApiKey = false; }

  // 3. DBからメモ読み込み（セッション確認はindex.phpのPHPで済んでいる）
  state.notes = await phpLoad().catch(() => ({}));

  // 4. ナビゲーション
  document.querySelectorAll('.nav-btn').forEach(btn =>
    btn.addEventListener('click', () => setView(btn.dataset.view))
  );

  // 5. モーダル
  document.getElementById('termModal').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeTermModal();
  });
  document.getElementById('termModalClose').addEventListener('click', closeTermModal);

  // 6. 初期ビュー
  setView('home');
});