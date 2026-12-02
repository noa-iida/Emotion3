/**
 * ロボットアバターの感情表現 実験 — Google Apps Script（スプレッドシートに紐づけて使う）
 *
 * シート（最初の書き込みで自動で作られます）
 *   configs          … 全体コントロールページで保存した設定（制作ページ用 kind=make／比較ページ用 kind=compare）
 *   make_sessions    … 動き制作ページの参加者（基礎情報）
 *   make_trials      … 動き制作ページの全試行（学習 phase=explore/refine、事後評価 phase=post）
 *   logs             … 個人感情表現ログ（参加者×ロボット×感情で1行。status=complete／incomplete（不完全））
 *   compare_sessions … 動き比較ページの参加者（基礎情報・相手との関係・付き合いの年数・IOS）
 *   compare_trials   … 動き比較ページの回答（1行＝1問）
 *   events           … 開始・再開・完了の記録
 *
 * デプロイ：デプロイ → 新しいデプロイ → ウェブアプリ（次のユーザーとして実行＝自分、アクセスできるユーザー＝全員）
 * 管理キー：プロジェクトの設定 → スクリプト プロパティ に ADMIN_KEY を追加
 */
const HEAD = {
  configs:          ['savedAt', 'id', 'kind', 'name', 'config_json'],
  make_sessions:    ['timestamp', 'session_id', 'participant', 'gender', 'age', 'config_id', 'condition', 'order', 'user_agent'],
  make_trials:      ['timestamp', 'batch_id', 'session_id', 'participant', 'config_id', 'condition', 'robot', 'skin', 'emotion', 'combo', 'phase', 'trial',
                     'scale', 'rating', 'predicted_learn', 'pass', 'rt_ms', 'params_json'],
  logs:             ['timestamp', 'log_id', 'session_id', 'participant', 'gender', 'age', 'config_id', 'condition', 'robot', 'skin', 'emotion', 'status',
                     'n_motions', 'n_pass', 'n_post', 'post_scale', 'threshold', 'n_learn', 'r2', 'motions_json'],
  compare_sessions: ['timestamp', 'session_id', 'rater', 'gender', 'age', 'relation', 'relation_other', 'years_known', 'ios', 'config_id', 'condition',
                     'target', 'target_name', 'distractor', 'order', 'user_agent'],
  compare_trials:   ['timestamp', 'batch_id', 'session_id', 'rater', 'config_id', 'condition', 'target', 'target_name', 'distractor',
                     'cond_order', 'robot', 'skin', 'emotion', 'trial', 'left', 'choice', 'correct', 'confidence', 'rt_ms',
                     'target_log_id', 'target_log_status', 'target_motion', 'distractor_log_id', 'distractor_log_status', 'distractor_motion', 'incomplete_used'],
  events:           ['timestamp', 'session_id', 'page', 'who', 'config_id', 'event', 'detail']
};
const PUBLIC_SHEETS = ['make_sessions', 'make_trials', 'logs', 'compare_sessions', 'compare_trials', 'events'];

function doGet(e) {
  const p = e.parameter || {};
  try {
    if (p.action === 'config') return out_(getConfig_(p.id, p.kind));
    return out_({ ok: true, msg: 'robot avatar emotion experiment API' });
  } catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
}
function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'bad json' }); }
  try {
    switch (b.action) {
      case 'submit':      return out_(submit_(b));
      case 'checkKey':    auth_(b); return out_({ ok: true });
      case 'saveConfig':  auth_(b); return out_(saveConfig_(b.config));
      case 'listConfigs': auth_(b); return out_(listConfigs_());
      case 'query':       auth_(b); return out_(query_(b));
    }
    return out_({ ok: false, error: 'unknown action' });
  } catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
}

/* ---------- helpers ---------- */
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function auth_(b) {
  const k = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!k) throw new Error('ADMIN_KEY がスクリプト プロパティに設定されていません');
  if (b.key !== k) throw new Error('管理キーが違います');
}
function sheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(HEAD[name]); sh.setFrozenRows(1); }
  return sh;
}
/** 追記。知らない列名（パラメータ名など）は見出しに自動で足す */
function append_(name, objs) {
  if (!objs.length) return;
  const sh = sheet_(name);
  let head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].filter(String);
  const extra = [];
  objs.forEach(o => Object.keys(o).forEach(k => { if (head.indexOf(k) < 0 && extra.indexOf(k) < 0) extra.push(k); }));
  if (extra.length) { sh.getRange(1, head.length + 1, 1, extra.length).setValues([extra]); head = head.concat(extra); }
  const rows = objs.map(o => head.map(h => (o[h] === undefined || o[h] === null) ? '' : o[h]));
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, head.length).setValues(rows);
}
function read_(name) {
  const sh = sheet_(name), n = sh.getLastRow();
  if (n < 2) return [];
  const v = sh.getRange(1, 1, n, sh.getLastColumn()).getValues(), h = v[0];
  return v.slice(1).map(r => { const o = {}; h.forEach((k, i) => { if (k) o[k] = r[i] instanceof Date ? r[i].toISOString() : r[i]; }); return o; });
}
/** 列 field に value がすでにあるか（送り直しで二重に入らないようにする） */
function exists_(name, field, value) {
  const sh = sheet_(name), n = sh.getLastRow();
  if (n < 2) return false;
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0], c = head.indexOf(field);
  if (c < 0) return false;
  return sh.getRange(2, c + 1, n - 1, 1).getValues().some(r => String(r[0]) === String(value));
}

/* ---------- actions ---------- */
function getConfig_(id, kind) {
  const rows = read_('configs');
  const hit = id ? rows.filter(r => r.id === id).pop() : rows.filter(r => r.kind === (kind || 'make')).pop();
  if (!hit) throw new Error(id ? '設定が見つかりません（' + id + '）' : 'まだ設定が保存されていません');
  return { ok: true, config: JSON.parse(hit.config_json) };
}
function saveConfig_(c) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    c.id = (c.kind === 'compare' ? 'P' : 'M') + Date.now().toString(36);
    c.savedAt = new Date().toISOString();
    append_('configs', [{ savedAt: c.savedAt, id: c.id, kind: c.kind, name: c.name || '', config_json: JSON.stringify(c) }]);
    return { ok: true, id: c.id };
  } finally { lock.releaseLock(); }
}
function listConfigs_() {
  return { ok: true, configs: read_('configs').reverse().map(r => ({ id: r.id, savedAt: r.savedAt, config: JSON.parse(r.config_json) })) };
}
function submit_(b) {
  if (PUBLIC_SHEETS.indexOf(b.sheet) < 0) throw new Error('bad sheet');
  const rows = b.rows || [];
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (b.dedupe && rows.length && exists_(b.sheet, b.dedupe, rows[0][b.dedupe])) return { ok: true, duplicate: true };
    const ts = new Date();
    append_(b.sheet, rows.map(r => Object.assign({ timestamp: ts }, r)));
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function query_(b) {
  if (b.type !== 'configs' && PUBLIC_SHEETS.indexOf(b.type) < 0) throw new Error('bad type');
  // p_ で始まるパラメータ列は params_json と同じ内容なので省いて返す（通信量を減らす）
  return { ok: true, rows: read_(b.type).map(r => { const o = {}; Object.keys(r).forEach(k => { if (k.indexOf('p_') !== 0) o[k] = r[k]; }); return o; }) };
}
