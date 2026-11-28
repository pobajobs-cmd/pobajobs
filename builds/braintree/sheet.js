// Spreadsheets: a small grid of cells inside a note (so it's on the board as a card, and in the
// lists), with sums and other formulas like a spreadsheet app. Saved in the note as
//   <div data-sheet='{"v":1,"c":[["Item","Cost"],["Paint","12.50"],["Total","=SUM(B2:B3)"]],"h":1,"f":{"B":"gbp"}}'></div>
// c is the rows of cells as typed (a formula starts with =), h: 1 when the first row is a heading,
// f the formats (0.10.0): "B" a whole column, "B3" one cell, each a few words from FMT below.
// Copy cells in Excel, Numbers or Google Sheets and paste them into any cell; a CSV file opens too.
//
// Formulas: + - * / ^ (power) & (join text) % and comparisons (= <> < > <= >=), cells like B3 or
// $B$3, ranges like B2:B9, C2:C (to the last row) or C:C (the whole column), and the functions in
// FUNCTIONS below (about 130, named and working as in Excel). Problems show as #REF! #DIV/0!
// #NAME? #VALUE! #N/A #NUM! #CYCLE! #ERROR! (a formula that can't be read).
//
// (0.10.0)
//  - Tick boxes: a cell that's [ ] or [x]. Tap it to tick it, here or in the note. It counts as
//    TRUE or FALSE, so =SUMIF(A2:A7, FALSE, C2:C7) adds up what's still to buy. A row with a
//    ticked box is crossed off, like a to-do.
//  - Formats: £ $ € money, 0.00, whole numbers, %, bold, italic, crossed out, left/centre/right,
//    and a fill colour, for a cell or a whole column.
//  - Links: a cell that's a web address opens it (in the note and on the board's card it's a
//    link), and =HYPERLINK("https://…", "a name") shows the name.
//  - Other posts: 'Things to buy'!C8 is cell C8 of the spreadsheet in the post called "Things to
//    buy" (=SUM('Things to buy'!C2:C7) works too), so a total in one post can feed another and
//    follows it when it changes. Saved by the post's id ('@id'!C8), so renaming it is fine; you
//    see and type titles. The app tells this file how to find posts: setSheetSource().
//
// (0.11.0)
//  - Lots more functions (lookups, dates, text, stats, SUMIFS and friends), all happy with other
//    posts' cells and ranges. Formulas are read once into a tree (parse), so IF and IFERROR only
//    work out the side they need.
//  - Dates: typed as 28/11/2026 (or 2026-11-28, 28 Nov 2026) they're dates you can do sums with,
//    and there's a Date format.
//  - Putting in or taking out a row or column moves the references to it, in this sheet and in
//    other posts that use it (moveRefs, followMoves), so 'Things to buy'!C8 stays on the total.

const MAX_ROWS = 300, MAX_COLS = 26, MAX_CELL = 1000;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const colName = i => String.fromCharCode(65 + i);

// ---------- Ticks, formats, links, other posts ----------

export const isTick = s => /^\[[ xX]?\]$/.test(String(s ?? '').trim());
export const isTicked = s => /^\[[xX]\]$/.test(String(s ?? '').trim());

const FMT_NUM = ['gbp', 'usd', 'eur', 'dp2', 'int', 'pct', 'dt'];
const FMT_ALIGN = ['al', 'ac', 'ar'];
const FMT_FILL = ['fy', 'fg', 'fr', 'fb', 'fp', 'fo'];
const FMT_STYLE = ['b', 'i', 's'];
export const FMT = { num: FMT_NUM, align: FMT_ALIGN, fill: FMT_FILL, style: FMT_STYLE };
const FMT_ALL = new Set([...FMT_NUM, ...FMT_ALIGN, ...FMT_FILL, ...FMT_STYLE]);
const groupOf = t => [FMT_NUM, FMT_ALIGN, FMT_FILL].find(g => g.includes(t)) || null;
const cleanTokens = v => [...new Set(String(v || '').split(/\s+/).filter(t => FMT_ALL.has(t)))];

// What a cell looks like: its column's format, with the cell's own on top (the heading row only
// takes its own).
export function formatOf(sheet, r, k) {
  const f = sheet.f || {};
  const cell = cleanTokens(f[colName(k) + (r + 1)]);
  const col = sheet.h && r === 0 ? [] : cleanTokens(f[colName(k)]);
  const out = col.filter(t => { const g = groupOf(t); return g ? !cell.some(x => g.includes(x)) : true; });
  for (const t of cell) if (!out.includes(t)) out.push(t);
  return out;
}

// Changes one format word on a cell ("B3") or a column ("B"): style words go on and off, the
// others replace the rest of their group; "num:", "fill:" and "align:" clear a group.
export function toggleFormat(sheet, key, word) {
  const toks = cleanTokens(sheet.f?.[key]);
  let next;
  if (word.endsWith(':')) { const g = FMT[word.slice(0, -1)] || []; next = toks.filter(t => !g.includes(t)); }
  else if (toks.includes(word)) next = toks.filter(t => t !== word);
  else { const g = groupOf(word); next = [...toks.filter(t => !g || !g.includes(t)), word]; }
  sheet.f = { ...(sheet.f || {}) };
  if (next.length) sheet.f[key] = next.join(' '); else delete sheet.f[key];
  if (!Object.keys(sheet.f).length) delete sheet.f;
}
export const formatWords = (sheet, key) => cleanTokens(sheet.f?.[key]);

// Formats follow their cells when a row or column goes in or comes out.
function shiftFormats(sheet, axis, at, d) {
  if (!sheet.f) return;
  const move = i => (d > 0 ? (i >= at ? i + 1 : i) : i === at ? -1 : i > at ? i - 1 : i);
  const out = {};
  for (const [key, v] of Object.entries(sheet.f)) {
    const m = /^([A-Z])(\d+)?$/.exec(key);
    if (!m) continue;
    let c = m[1].charCodeAt(0) - 65, r = m[2] ? +m[2] - 1 : null;
    if (axis === 'c') c = move(c); else if (r != null) r = move(r);
    if (c < 0 || c >= MAX_COLS || (r != null && r < 0)) continue;
    out[colName(c) + (r == null ? '' : r + 1)] = v;
  }
  sheet.f = out;
  if (!Object.keys(out).length) delete sheet.f;
}

export function toggleTick(sheet, r, k) {
  if (sheet.c[r] && isTick(sheet.c[r][k])) sheet.c[r][k] = isTicked(sheet.c[r][k]) ? '[ ]' : '[x]';
}

// A web address (only http and https; www. gets https).
function urlOf(s) {
  const t = String(s ?? '').trim();
  if (/^https?:\/\/[^\s<>"]+$/i.test(t)) return t;
  if (/^www\.[^\s<>"]+\.[^\s<>"]+$/i.test(t)) return 'https://' + t;
  return null;
}
class Link { constructor(url, text) { this.url = url; this.text = text; } }

// How to find other posts' spreadsheets: get(key) with '@id' or a title → { id, title, sheet } or
// null; list() → [{ id, title }] of posts with one. Set by the app.
let source = { get: () => null, list: () => [] };
export function setSheetSource(s) { source = s; sheetsChanged(); }
// Goes up whenever a post with a spreadsheet changes (so cached cards showing results redraw).
export let sheetGen = 0;
export function sheetsChanged() { sheetGen++; }

// Formulas keep other posts by id; you see and type their titles.
const XREF = /'((?:[^']|'')+)'!|\b([A-Za-z_][\w.]*)!/g;
function mapRefs(formula, fn) {
  return formula.split(/("(?:[^"]|"")*")/).map((part, i) => (i % 2 ? part : part.replace(XREF, (m, q, bare) => {
    const out = fn(q != null ? q.replace(/''/g, "'") : bare);
    return out == null ? m : `'${String(out).replace(/'/g, "''")}'!`;
  }))).join('');
}
function mapFormulas(sheet, fn) {
  if (!sheet) return sheet;
  return { ...sheet, c: sheet.c.map(row => row.map(v => (typeof v === 'string' && v.startsWith('=') ? mapRefs(straight(v), fn) : v))) };
}
export const refsToTitles = sheet => mapFormulas(sheet, key => (key.startsWith('@') ? source.get(key)?.title ?? null : null));
export const refsToIds = sheet => mapFormulas(sheet, key => { if (key.startsWith('@')) return null; const hit = source.get(key); return hit ? '@' + hit.id : null; });
export const postsWithSheets = () => source.list();

// Checks a saved sheet (it comes from a note, so it might be anything). null if it isn't one.
export function cleanSheet(raw) {
  let s = raw;
  if (typeof raw === 'string') { try { s = JSON.parse(raw); } catch (e) { return null; } }
  if (!s || typeof s !== 'object' || !Array.isArray(s.c)) return null;
  const rows = s.c.slice(0, MAX_ROWS).map(r => (Array.isArray(r) ? r.slice(0, MAX_COLS).map(v => String(v ?? '').slice(0, MAX_CELL)) : []));
  const cols = Math.max(1, ...rows.map(r => r.length));
  const c = (rows.length ? rows : [['']]).map(r => [...r, ...Array(cols - r.length).fill('')]);
  const out = { v: 1, c, h: s.h ? 1 : 0 };
  if (s.f && typeof s.f === 'object') {
    const f = {};
    for (const [key, v] of Object.entries(s.f)) {
      const m = /^([A-Z])(\d{1,3})?$/.exec(key), t = cleanTokens(v);
      if (m && t.length && m[1].charCodeAt(0) - 65 < cols) f[key] = t.join(' ');
    }
    if (Object.keys(f).length) out.f = f;
  }
  return out;
}

export const sheetDivHTML = s => `<div data-sheet='${esc(JSON.stringify(cleanSheet(s)))}'></div>`;
export const blankSheet = () => ({ v: 1, h: 1, c: [['', '', ''], ['', '', ''], ['', '', ''], ['', '', '']] });

// A checklist as rows: "- [ ] Bambu Labs X2D £769.00" → ['[ ]', 'Bambu Labs X2D', '£769.00'].
// items: lines of text, or [{ done, text }]. null if they aren't all checklist lines.
export function checklistRows(items) {
  const lines = typeof items === 'string'
    ? items.replace(/\r\n?/g, '\n').split('\n').map(l => l.trim()).filter(Boolean)
    : items.map(x => `[${x.done ? 'x' : ' '}] ${x.text}`);
  if (!lines.length) return null;
  const rows = [];
  for (const l of lines) {
    const m = /^(?:[-*+•]\s*)?\[([ xX✓]?)\]\s*(.*)$/.exec(l);
    if (!m) return null;
    let text = m[2].trim(), price = '';
    const p = /\s+~?\s*([£$€])\s?(-?\d[\d,]*(?:\.\d+)?)\s*$/.exec(' ' + text);
    if (p) { price = p[1] + p[2]; text = (' ' + text).slice(0, p.index).trim(); }
    rows.push([m[1].trim() ? '[x]' : '[ ]', text, price]);
  }
  return rows.some(r => r[2]) ? rows : rows.map(r => r.slice(0, 2));
}

// ---------- Working out the cells ----------

// A number as typed: "12", "1,200.50", "£12.50", "-3", "15%". null if it isn't one.
function numberOf(s) {
  const t = String(s).trim();
  if (!t) return null;
  const m = /^([-+]?)\s*[£$€]?\s*([-+]?)(\d{1,3}(?:,\d{3})+|\d*)(\.\d+)?\s*(%?)$/.exec(t);
  if (!m || (!m[3] && !m[4])) return null;
  let n = parseFloat((m[3] || '0').replace(/,/g, '') + (m[4] || ''));
  if (m[1] === '-' || m[2] === '-') n = -n;
  return m[5] ? n / 100 : n;
}

// (0.11.0) Dates. A date is a count of days, the same numbers Excel uses (1 Jan 2026 is 46023), so
// you can add days to one or take one from another; it shows as a date. Typed as 28/11/2026,
// 28-11-26, 2026-11-28 or 28 Nov 2026 (day first, the British way).
const DAY0 = Date.UTC(1899, 11, 30), MS = 864e5;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
class Day { constructor(n) { this.n = n; } }
function serialOf(y, m, d) { const t = new Date(DAY0); t.setUTCFullYear(y, m - 1, d); return Math.round((t.getTime() - DAY0) / MS); }
function partsOf(n) { const t = new Date(DAY0 + Math.floor(n + 1e-9) * MS); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), w: t.getUTCDay() }; }
const monthOf = w => { const x = w.toLowerCase().replace(/^sept$/, 'sep'); return x.length < 3 ? 0 : MONTHS.findIndex(n => n.toLowerCase().startsWith(x)) + 1; };
function dateOf(s) {
  const t = String(s ?? '').trim();
  let x, y, m, d;
  if ((x = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(t))) { d = +x[1]; m = +x[2]; y = +x[3]; if (x[3].length === 2) y += y < 30 ? 2000 : 1900; }
  else if ((x = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(t))) { y = +x[1]; m = +x[2]; d = +x[3]; }
  else if ((x = /^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?,?\s+(\d{4})$/i.exec(t))) { d = +x[1]; m = monthOf(x[2]); y = +x[3]; }
  else if ((x = /^([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i.exec(t))) { m = monthOf(x[1]); d = +x[2]; y = +x[3]; }
  else return null;
  if (!m || m > 12 || d < 1 || d > partsOf(serialOf(y, m + 1, 0)).d) return null;
  return new Day(serialOf(y, m, d));
}
const pad2 = v => String(v).padStart(2, '0');
function fmtDate(n) {
  if (!Number.isFinite(n)) return '#NUM!';
  const p = partsOf(n), mins = Math.round((n - Math.floor(n)) * 1440);
  return `${pad2(p.d)}/${pad2(p.m)}/${p.y}` + (mins > 0 && mins < 1440 ? ` ${pad2(Math.floor(mins / 60))}:${pad2(mins % 60)}` : '');
}

class SheetError { constructor(code) { this.code = code; } toString() { return this.code; } }
const E = code => new SheetError(code);
const isErr = v => v instanceof SheetError;
const isNum = v => typeof v === 'number' || v instanceof Day;
const toN = v => (v instanceof Day ? v.n : v);
const cmpOps = { '=': (x, y) => x === y, '<>': (x, y) => x !== y, '<': (x, y) => x < y, '>': (x, y) => x > y, '<=': (x, y) => x <= y, '>=': (x, y) => x >= y };

// Wildcards, as in Excel: * any run of letters, ? any one, ~* a real star.
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasWild = p => /(^|[^~])[*?]/.test(p);
function wildRe(p) {
  let out = '';
  for (let i = 0; i < p.length; i++) {
    const ch = p[i];
    if (ch === '~' && i + 1 < p.length) out += reEsc(p[++i]);
    else out += ch === '*' ? '[\\s\\S]*' : ch === '?' ? '[\\s\\S]' : reEsc(ch);
  }
  return new RegExp('^' + out + '$', 'i');
}

// ----- reading a formula (the same for every sheet, so kept) -----

// A cell, a range, an open range (C2:C, down to the last row) or whole columns (C:C, B:D).
const CELL = /^\$?([A-Z])(?:\$?(\d{1,4}))?(?::\$?([A-Z])(?:\$?(\d{1,4}))?)?(?![A-Za-z0-9_(!.])/i;
const colOf = x => x.toUpperCase().charCodeAt(0) - 65;
function cellPart(s) {
  const m = CELL.exec(s);
  if (!m) return null;
  const [all, a, r1, b, r2] = m, c0 = Math.min(colOf(a), colOf(b || a)), c1 = Math.max(colOf(a), colOf(b || a));
  if (r1 && !b) return { len: all.length, one: true, r0: +r1 - 1, r1: +r1 - 1, c0, c1 };
  if (r1 && b) { const ra = +r1 - 1, rb = r2 ? +r2 - 1 : Infinity; return { len: all.length, one: false, r0: Math.min(ra, rb), r1: Math.max(ra, rb), c0, c1 }; }
  if (!r1 && b && !r2) return { len: all.length, one: false, r0: 0, r1: Infinity, c0, c1 };
  return null;
}
const ERRS = /^#(REF!|DIV\/0!|NAME\?|VALUE!|N\/A|NUM!|CYCLE!|ERROR!|NULL!)/i;
// Phones type curly quotes; formulas want straight ones.
const straight = s => s.replace(/[‘’‛′]/g, "'").replace(/[“”„″]/g, '"');
function tokens(src) {
  const out = [];
  let i = 0, m, p;
  while (i < src.length) {
    const s = src.slice(i);
    if ((m = /^\s+/.exec(s))) { i += m[0].length; continue; }
    if ((m = /^(?:'((?:[^']|'')+)'|([A-Za-z_][\w.]*))!/.exec(s)) && (p = cellPart(s.slice(m[0].length)))) {
      out.push({ t: 'xref', v: { key: m[1] != null ? m[1].replace(/''/g, "'") : m[2], ...p } });
      i += m[0].length + p.len; continue;
    }
    if ((m = ERRS.exec(s))) { out.push({ t: 'err', v: m[0].toUpperCase() }); i += m[0].length; continue; }
    if ((m = /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i.exec(s))) { out.push({ t: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue; }
    if ((m = /^"((?:[^"]|"")*)"/.exec(s))) { out.push({ t: 'str', v: m[1].replace(/""/g, '"') }); i += m[0].length; continue; }
    if ((p = cellPart(s))) { out.push(p.one ? { t: 'ref', v: { r: p.r0, c: p.c0 } } : { t: 'range', v: p }); i += p.len; continue; }
    if ((m = /^[A-Z_][A-Z0-9._]*/i.exec(s))) { out.push({ t: 'name', v: m[0].toUpperCase() }); i += m[0].length; continue; }
    if ((m = /^(<>|<=|>=|=|<|>)/.exec(s))) { out.push({ t: 'cmp', v: m[0] }); i += m[0].length; continue; }
    if ('+-*/^&%(),;'.includes(s[0])) { out.push({ t: s[0] === ';' ? ',' : s[0] }); i++; continue; }
    throw E('#ERROR!');
  }
  return out;
}
// A formula as a tree: { k: 'v' value, 'e' error, 'ref', 'rg' range, 'x' another post's, 'op', '&',
// 'cmp', 'neg', 'pct', 'f' function }. Functions get their parts unworked, so IF and IFERROR only
// work out the side they need.
const trees = new Map();
function parse(src) {
  if (trees.has(src)) return trees.get(src);
  const toks = tokens(straight(src));
  let i = 0;
  const peek = () => toks[i], next = () => toks[i++];
  const want = t => { if (peek()?.t !== t) throw E('#ERROR!'); next(); };
  const bin = (k, op, a, b) => ({ k, op, a, b });
  const cmp = () => { let a = join(); while (peek()?.t === 'cmp') { const op = next().v; a = bin('cmp', op, a, join()); } return a; };
  const join = () => { let a = add(); while (peek()?.t === '&') { next(); a = bin('&', '&', a, add()); } return a; };
  const add = () => { let a = mul(); while (peek()?.t === '+' || peek()?.t === '-') { const op = next().t; a = bin('op', op, a, mul()); } return a; };
  const mul = () => { let a = pow(); while (peek()?.t === '*' || peek()?.t === '/') { const op = next().t; a = bin('op', op, a, pow()); } return a; };
  const pow = () => { const a = unary(); if (peek()?.t === '^') { next(); return bin('op', '^', a, pow()); } return a; };
  const unary = () => {
    if (peek()?.t === '-') { next(); return { k: 'neg', a: unary() }; }
    if (peek()?.t === '+') { next(); return unary(); }
    let v = atom();
    while (peek()?.t === '%') { next(); v = { k: 'pct', a: v }; }
    return v;
  };
  const atom = () => {
    const t = next();
    if (!t) throw E('#ERROR!');
    if (t.t === 'num' || t.t === 'str') return { k: 'v', v: t.v };
    if (t.t === 'err') return { k: 'e', code: t.v };
    if (t.t === '(') { const v = cmp(); want(')'); return v; }
    if (t.t === 'ref') return { k: 'ref', v: t.v };
    if (t.t === 'range') return { k: 'rg', v: t.v };
    if (t.t === 'xref') return { k: 'x', v: t.v };
    if (t.t === 'name') {
      if (peek()?.t !== '(') return t.v === 'TRUE' ? { k: 'v', v: true } : t.v === 'FALSE' ? { k: 'v', v: false } : { k: 'e', code: '#NAME?' };
      next();
      const args = [];
      if (peek()?.t !== ')') {
        for (;;) {
          args.push(peek()?.t === ',' || peek()?.t === ')' ? { k: 'v', v: '', blank: true } : cmp());
          if (peek()?.t !== ',') break;
          next();
        }
      }
      want(')');
      return { k: 'f', name: t.v, args };
    }
    throw E('#ERROR!');
  };
  const tree = cmp();
  if (i < toks.length) throw E('#ERROR!');
  if (trees.size > 800) trees.clear();
  trees.set(src, tree);
  return tree;
}

// Works out every cell. Returns { value(r, c), text(r, c), shown(r, c), link(r, c), … }.
// ctx is shared with the other posts' sheets a formula reads (and catches loops between them).
export function evaluate(sheet, ctx = { stack: new Set(), cache: new Map() }) {
  const c = sheet.c, memo = new Map(), busy = new Set();
  const raw = (r, k) => (c[r] && c[r][k] != null ? c[r][k] : '');
  function value(r, k) {
    const key = r + ':' + k;
    if (memo.has(key)) return memo.get(key);
    const s = raw(r, k);
    let v;
    if (typeof s === 'string' && s.startsWith('=') && s.length > 1) {
      if (busy.has(key)) return E('#CYCLE!');
      busy.add(key);
      try { v = scalar(ev(parse(s.slice(1)), { r, k })); } catch (e) { v = isErr(e) ? e : E('#VALUE!'); }
      busy.delete(key);
    } else if (isTick(s)) v = isTicked(s);
    else {
      const n = numberOf(s);
      v = n != null ? n : dateOf(s) || s;
    }
    memo.set(key, v);
    return v;
  }
  const here = { get: value, rows: c.length };

  // Another post's sheet (read through ctx, so a loop between posts stops with #CYCLE!).
  function other(key) {
    const hit = source.get(key);
    if (!hit || !hit.sheet) throw E('#REF!');
    let oev = ctx.cache.get(hit.id);
    if (!oev) { oev = evaluate(hit.sheet, ctx); ctx.cache.set(hit.id, oev); }
    return {
      rows: hit.sheet.c.length,
      get(r, k) {
        const at = hit.id + ':' + r + ':' + k;
        if (ctx.stack.has(at)) return E('#CYCLE!');
        ctx.stack.add(at);
        try { return oev.value(r, k); } finally { ctx.stack.delete(at); }
      },
    };
  }

  function ev(n, cur) {
    switch (n.k) {
      case 'v': return n.v;
      case 'e': throw E(n.code);
      case 'ref': return value(n.v.r, n.v.c);
      case 'rg': return { range: n.v, ...here };
      case 'x': { const o = other(n.v.key); return n.v.one ? o.get(n.v.r0, n.v.c0) : { range: n.v, ...o }; }
      case 'neg': return arith('*', -1, ev(n.a, cur));
      case 'pct': return arith('/', ev(n.a, cur), 100);
      case 'op': return arith(n.op, ev(n.a, cur), ev(n.b, cur));
      case '&': return text(scalar(ev(n.a, cur))) + text(scalar(ev(n.b, cur)));
      case 'cmp': return compare(n.op, ev(n.a, cur), ev(n.b, cur));
      case 'f': return call(n.name, n.args, cur);
    }
    throw E('#ERROR!');
  }

  // The part of a range that's there (C2:C goes down to the last row).
  const area = a => ({ r0: a.range.r0, r1: a.range.r1 === Infinity ? Math.max(a.range.r0 - 1, a.rows - 1) : a.range.r1, c0: a.range.c0, c1: a.range.c1 });
  function cellsOf(a) {
    const g = area(a), out = [];
    for (let r = g.r0; r <= g.r1; r++) for (let k = g.c0; k <= g.c1; k++) out.push(a.get(r, k));
    return out;
  }
  function gridOf(a) {
    const g = area(a);
    return { h: g.r1 - g.r0 + 1, w: g.c1 - g.c0 + 1, at: (i, j) => a.get(g.r0 + i, g.c0 + j), sub: (i0, i1, j0, j1) => ({ range: { r0: g.r0 + i0, r1: g.r0 + i1, c0: g.c0 + j0, c1: g.c0 + j1 }, get: a.get, rows: a.rows }) };
  }
  const scalar = v => {
    if (v && v.range) { const g = area(v); if (g.r0 === g.r1 && g.c0 === g.c1) v = v.get(g.r0, g.c0); else throw E('#VALUE!'); }
    if (isErr(v)) throw v;
    return v;
  };
  const num = v => {
    v = scalar(v);
    if (typeof v === 'number') return v;
    if (v instanceof Day) return v.n;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (v instanceof Link) v = v.text;
    if (v === '') return 0;
    const n = numberOf(v);
    if (n != null) return n;
    const d = dateOf(v);
    if (d) return d.n;
    throw E('#VALUE!');
  };
  const text = v => (typeof v === 'number' ? fmt(v) : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : v instanceof Link ? v.text : v instanceof Day ? fmtDate(v.n) : String(v));
  const truth = v => {
    if (typeof v === 'boolean') return v;
    if (isNum(v)) return toN(v) !== 0;
    const t = text(v).trim().toLowerCase();
    return !(t === '' || t === 'false' || t === '0');
  };
  function arith(op, a, b) {
    a = scalar(a); b = scalar(b);
    const x = num(a), y = num(b), da = a instanceof Day, db = b instanceof Day;
    let out;
    if (op === '+') out = x + y;
    else if (op === '-') out = x - y;
    else if (op === '*') out = x * y;
    else if (op === '/') { if (y === 0) throw E('#DIV/0!'); out = x / y; }
    else out = Math.pow(x, y);
    if (!Number.isFinite(out)) throw E('#NUM!');
    return (op === '+' && da !== db) || (op === '-' && da && !db) ? new Day(out) : out;
  }
  function compare(op, a, b) {
    a = scalar(a); b = scalar(b);
    a = toN(a); b = toN(b);
    if (a === '' && typeof b === 'number') a = 0;
    if (b === '' && typeof a === 'number') b = 0;
    if (a === '' && typeof b === 'boolean') a = false;
    if (b === '' && typeof a === 'boolean') b = false;
    if ((typeof a === 'number' && typeof b === 'number') || (typeof a === 'boolean' && typeof b === 'boolean')) return cmpOps[op](a, b);
    return cmpOps[op](text(a).toLowerCase(), text(b).toLowerCase());
  }
  // Numbers among the arguments (ranges skip text, ticks and blanks, like a spreadsheet app).
  // info counts dates and plain numbers, so MAX of some dates is a date.
  function nums(vals, info = {}) {
    const out = [];
    const note = v => { if (v instanceof Day) info.days = (info.days || 0) + 1; else info.plain = (info.plain || 0) + 1; };
    for (const a of vals) {
      if (a && a.range) { for (const v of cellsOf(a)) { if (isErr(v)) throw v; if (isNum(v)) { note(v); out.push(toN(v)); } } }
      else { const v = scalar(a); note(v); out.push(num(v)); }
    }
    return out;
  }
  const dayIf = (info, n) => (info.days && !info.plain ? new Day(n) : n);
  function bools(vals) {
    const out = [];
    for (const a of vals) {
      if (a && a.range) { for (const v of cellsOf(a)) { if (isErr(v)) throw v; if (typeof v === 'boolean') out.push(v); else if (isNum(v)) out.push(toN(v) !== 0); } }
      else out.push(truth(scalar(a)));
    }
    if (!out.length) throw E('#VALUE!');
    return out;
  }
  const dayNum = v => {
    v = scalar(v);
    if (v instanceof Day) return v.n;
    if (typeof v === 'number') return v;
    if (v === '') return 0;
    const d = dateOf(text(v));
    if (d) return d.n;
    const n = numberOf(text(v));
    if (n != null) return n;
    throw E('#VALUE!');
  };
  // SUMIF/COUNTIF's test: a value (TRUE, 5, "paid", a date) or a comparison as text (">100",
  // "<>paid", ">="&TODAY()); "" is a blank cell, "<>" one with something in it, * and ? wildcards.
  function matcher(crit) {
    let c0 = scalar(crit);
    if (c0 instanceof Day) c0 = c0.n;
    if (typeof c0 === 'boolean') return v => v === c0;
    if (typeof c0 === 'number') return v => isNum(v) && toN(v) === c0;
    const m = /^(<>|<=|>=|=|<|>)?([\s\S]*)$/.exec(text(c0)), op = m[1] || '=', rhs = m[2];
    const n = numberOf(rhs) ?? dateOf(rhs)?.n ?? null, b = /^true$/i.test(rhs) ? true : /^false$/i.test(rhs) ? false : null;
    const w = (op === '=' || op === '<>') && hasWild(rhs) ? wildRe(rhs) : null;
    return v => {
      if (isErr(v)) return false;
      if (b != null && typeof v === 'boolean') return cmpOps[op](v, b);
      if (n != null && isNum(v)) return cmpOps[op](toN(v), n);
      if (n != null && !m[1]) return false;
      if (rhs === '') return op === '<>' ? v !== '' : op === '=' ? v === '' : false;
      if (w) return (op === '=') === (typeof v === 'string' || v instanceof Link ? w.test(text(v)) : false);
      if (op !== '=' && op !== '<>' && (isNum(v) || typeof v === 'boolean')) return false;
      return cmpOps[op](text(v).toLowerCase(), rhs.toLowerCase());
    };
  }
  // Lookups: exact (text ignores capitals; wild allows * and ?), or the nearest smaller (mode -1)
  // or larger (mode 1) when there's no exact one.
  function same(v, key, w) {
    if (isErr(v)) return false;
    if (w) return (typeof v === 'string' || v instanceof Link) && w.test(text(v));
    if (isNum(key)) return isNum(v) && Math.abs(toN(v) - toN(key)) < 1e-9;
    if (typeof key === 'boolean') return v === key;
    if (isNum(v)) { const n = numberOf(key); return n != null && Math.abs(toN(v) - n) < 1e-9; }
    return typeof v !== 'boolean' && text(v).toLowerCase() === text(key).toLowerCase();
  }
  function order(v, key) {
    if (isNum(v) && isNum(key)) return toN(v) - toN(key);
    if ((typeof v === 'string' || v instanceof Link) && typeof key === 'string') return text(v).toLowerCase().localeCompare(key.toLowerCase());
    if (typeof v === 'boolean' && typeof key === 'boolean') return v - key;
    return null;
  }
  function findIn(list, key, mode = 0, { wild = false, last = false } = {}) {
    if (key instanceof Link) key = key.text;
    const w = wild && typeof key === 'string' && hasWild(key) ? wildRe(key) : null;
    let best = -1;
    for (let j = 0; j < list.length; j++) {
      const i = last ? list.length - 1 - j : j, v = list[i];
      if (same(v, key, w)) return i;
      if (!mode) continue;
      const o = order(v, key);
      if (o == null || (mode < 0 ? o > 0 : o < 0)) continue;
      if (best < 0 || (mode < 0 ? order(v, list[best]) > 0 : order(v, list[best]) < 0)) best = i;
    }
    return best;
  }
  const line = g => (g.w === 1 ? Array.from({ length: g.h }, (_, i) => g.at(i, 0)) : g.h === 1 ? Array.from({ length: g.w }, (_, j) => g.at(0, j)) : null);
  const roundTo = (x, d, how) => {
    const p = Math.pow(10, d), y = Number((Math.abs(x) * p).toPrecision(15));
    return Math.sign(x) * (how === 'up' ? Math.ceil(y) : how === 'down' ? Math.floor(y) : Math.round(y)) / p;
  };
  const stats = xs => { const m = xs.reduce((s, x) => s + x, 0) / xs.length; return { m, ss: xs.reduce((s, x) => s + (x - m) * (x - m), 0) }; };
  const pctile = (xs, k) => {
    if (!xs.length || k < 0 || k > 1) throw E('#NUM!');
    const s = [...xs].sort((a, b) => a - b), h = (s.length - 1) * k, lo = Math.floor(h);
    return s[lo] + (h - lo) * ((s[lo + 1] ?? s[lo]) - s[lo]);
  };
  const workday = (d, holidays) => { const w = partsOf(d).w; return w !== 0 && w !== 6 && !holidays.has(Math.floor(d)); };

  function call(name, args, cur) {
    const has = i => args[i] != null && !args[i].blank;
    const at = i => (has(i) ? ev(args[i], cur) : undefined);
    const S = i => (has(i) ? scalar(at(i)) : '');
    const N = (i, d) => { if (!has(i)) { if (d === undefined) throw E('#VALUE!'); return d; } return num(at(i)); };
    const T = i => text(S(i));
    const D = i => { if (!has(i)) throw E('#VALUE!'); return dayNum(at(i)); };
    const all = () => args.map((_, i) => at(i)).filter(v => v !== undefined);
    // A range (a single cell counts as a range of one).
    const R = i => {
      const n = args[i];
      if (!n || n.blank) throw E('#VALUE!');
      if (n.k === 'ref') return { range: { r0: n.v.r, r1: n.v.r, c0: n.v.c, c1: n.v.c }, ...here };
      if (n.k === 'x' && n.v.one) return { range: n.v, ...other(n.v.key) };
      const v = ev(n, cur);
      if (v && v.range) return v;
      throw E('#VALUE!');
    };
    const errOf = i => { try { scalar(at(i)); return null; } catch (e) { if (isErr(e)) return e; throw e; } };
    const holidays = i => new Set(has(i) ? nums([R(i)]).map(Math.floor) : []);
    // SUMIFS-style pairs: (range, test, range, test, …) from argument i on; which cells pass all.
    const passes = (i, size) => {
      if (args.length - i < 2 || (args.length - i) % 2) throw E('#VALUE!');
      const ok = Array(size).fill(true);
      for (let j = i; j < args.length; j += 2) {
        const cells = cellsOf(R(j)), test = matcher(at(j + 1));
        if (cells.length !== size) throw E('#VALUE!');
        cells.forEach((v, x) => { if (!test(v)) ok[x] = false; });
      }
      return ok;
    };
    switch (name) {
      // ----- Maths -----
      case 'SUM': { const info = {}; return dayIf(info, nums(all(), info).reduce((s, x) => s + x, 0)); }
      case 'PRODUCT': return nums(all()).reduce((s, x) => s * x, 1);
      case 'ROUND': return roundTo(N(0), N(1, 0));
      case 'ROUNDUP': return roundTo(N(0), N(1, 0), 'up');
      case 'ROUNDDOWN': return roundTo(N(0), N(1, 0), 'down');
      case 'INT': return Math.floor(N(0));
      case 'TRUNC': return roundTo(N(0), N(1, 0), 'down');
      case 'MOD': { const a = N(0), b = N(1); if (b === 0) throw E('#DIV/0!'); return a - b * Math.floor(a / b); }
      case 'QUOTIENT': { const a = N(0), b = N(1); if (b === 0) throw E('#DIV/0!'); return Math.trunc(a / b); }
      case 'POWER': return arith('^', N(0), N(1));
      case 'SQRT': { const x = N(0); if (x < 0) throw E('#NUM!'); return Math.sqrt(x); }
      case 'ABS': return Math.abs(N(0));
      case 'SIGN': return Math.sign(N(0));
      case 'PI': return Math.PI;
      case 'EXP': return arith('^', Math.E, N(0));
      case 'LN': { const x = N(0); if (x <= 0) throw E('#NUM!'); return Math.log(x); }
      case 'LOG': { const x = N(0), b = N(1, 10); if (x <= 0 || b <= 0 || b === 1) throw E('#NUM!'); return Math.log(x) / Math.log(b); }
      case 'LOG10': { const x = N(0); if (x <= 0) throw E('#NUM!'); return Math.log10(x); }
      case 'CEILING': case 'CEILING.MATH': { const x = N(0), s = Math.abs(N(1, 1)); return s ? Number((Math.ceil(Number((x / s).toPrecision(15))) * s).toPrecision(15)) : 0; }
      case 'FLOOR': case 'FLOOR.MATH': { const x = N(0), s = Math.abs(N(1, 1)); return s ? Number((Math.floor(Number((x / s).toPrecision(15))) * s).toPrecision(15)) : 0; }
      case 'MROUND': { const x = N(0), s = N(1); if (!s) return 0; if (Math.sign(x) * Math.sign(s) < 0) throw E('#NUM!'); return Number((roundTo(x / s, 0) * s).toPrecision(15)); }
      case 'SUMPRODUCT': {
        const gs = args.map((_, i) => cellsOf(R(i)));
        if (!gs.length || gs.some(g => g.length !== gs[0].length)) throw E('#VALUE!');
        let sum = 0;
        for (let x = 0; x < gs[0].length; x++) {
          let p = 1;
          for (const g of gs) { const v = g[x]; if (isErr(v)) throw v; p *= isNum(v) ? toN(v) : typeof v === 'boolean' ? +v : 0; }
          sum += p;
        }
        return sum;
      }
      case 'SUMSQ': return nums(all()).reduce((s, x) => s + x * x, 0);
      // ----- Counting and averages -----
      case 'AVERAGE': case 'AVG': { const info = {}, xs = nums(all(), info); if (!xs.length) throw E('#DIV/0!'); return dayIf(info, xs.reduce((s, x) => s + x, 0) / xs.length); }
      case 'MIN': { const info = {}, xs = nums(all(), info); return xs.length ? dayIf(info, Math.min(...xs)) : 0; }
      case 'MAX': { const info = {}, xs = nums(all(), info); return xs.length ? dayIf(info, Math.max(...xs)) : 0; }
      case 'COUNT': { let k = 0; for (const a of all()) { if (a && a.range) k += cellsOf(a).filter(isNum).length; else { try { num(a); k++; } catch (e) { /* not a number */ } } } return k; }
      case 'COUNTA': { let k = 0; for (const a of all()) { if (a && a.range) k += cellsOf(a).filter(v => v !== '').length; else if (a !== '') k++; } return k; }
      case 'COUNTBLANK': return cellsOf(R(0)).filter(v => v === '').length;
      case 'MEDIAN': { const info = {}, xs = nums(all(), info); if (!xs.length) throw E('#NUM!'); return dayIf(info, pctile(xs, 0.5)); }
      case 'MODE': case 'MODE.SNGL': {
        const xs = nums(all()), seen = new Map();
        let best = null, hi = 1;
        for (const x of xs) { const k = (seen.get(x) || 0) + 1; seen.set(x, k); if (k > hi) { hi = k; best = x; } }
        if (best == null) throw E('#N/A');
        return best;
      }
      case 'LARGE': case 'SMALL': {
        const info = {}, xs = nums([R(0)], info).sort((a, b) => (name === 'LARGE' ? b - a : a - b)), k = Math.ceil(N(1));
        if (k < 1 || k > xs.length) throw E('#NUM!');
        return dayIf(info, xs[k - 1]);
      }
      case 'RANK': case 'RANK.EQ': {
        const x = N(0), xs = nums([R(1)]), up = N(2, 0) !== 0;
        if (!xs.some(v => v === x)) throw E('#N/A');
        return 1 + xs.filter(v => (up ? v < x : v > x)).length;
      }
      case 'STDEV': case 'STDEV.S': case 'VAR': case 'VAR.S': {
        const xs = nums(all());
        if (xs.length < 2) throw E('#DIV/0!');
        const v = stats(xs).ss / (xs.length - 1);
        return name.startsWith('VAR') ? v : Math.sqrt(v);
      }
      case 'STDEV.P': case 'STDEVP': case 'VAR.P': case 'VARP': {
        const xs = nums(all());
        if (!xs.length) throw E('#DIV/0!');
        const v = stats(xs).ss / xs.length;
        return name.startsWith('VAR') ? v : Math.sqrt(v);
      }
      case 'PERCENTILE': case 'PERCENTILE.INC': return pctile(nums([R(0)]), N(1));
      case 'QUARTILE': case 'QUARTILE.INC': { const q = Math.floor(N(1)); if (q < 0 || q > 4) throw E('#NUM!'); return pctile(nums([R(0)]), q / 4); }
      // ----- Adding up, counting and averaging what matches -----
      case 'SUMIF': case 'COUNTIF': case 'AVERAGEIF': {
        const where = cellsOf(R(0)), test = matcher(at(1));
        if (name === 'COUNTIF') return where.filter(test).length;
        const from = has(2) ? cellsOf(R(2)) : where;
        let sum = 0, k = 0;
        where.forEach((v, i) => { if (test(v)) { const x = from[i]; if (isErr(x)) throw x; if (isNum(x)) { sum += toN(x); k++; } } });
        if (name === 'SUMIF') return sum;
        if (!k) throw E('#DIV/0!');
        return sum / k;
      }
      case 'COUNTIFS': { const size = cellsOf(R(0)).length; return passes(0, size).filter(Boolean).length; }
      case 'SUMIFS': case 'AVERAGEIFS': case 'MAXIFS': case 'MINIFS': {
        const from = cellsOf(R(0)), ok = passes(1, from.length), xs = [];
        from.forEach((x, i) => { if (ok[i]) { if (isErr(x)) throw x; if (isNum(x)) xs.push(toN(x)); } });
        if (name === 'SUMIFS') return xs.reduce((s, x) => s + x, 0);
        if (name === 'MAXIFS') return xs.length ? Math.max(...xs) : 0;
        if (name === 'MINIFS') return xs.length ? Math.min(...xs) : 0;
        if (!xs.length) throw E('#DIV/0!');
        return xs.reduce((s, x) => s + x, 0) / xs.length;
      }
      // ----- Logic -----
      case 'IF': { const yes = truth(S(0)); return yes ? (args.length > 1 ? S(1) : true) : (args.length > 2 ? S(2) : false); }
      case 'IFS': { for (let i = 0; i + 1 < args.length; i += 2) if (truth(S(i))) return S(i + 1); throw E('#N/A'); }
      case 'IFERROR': return errOf(0) ? S(1) : S(0);
      case 'IFNA': { const e = errOf(0); return e && e.code === '#N/A' ? S(1) : S(0); }
      case 'SWITCH': {
        const x = S(0), pairs = args.length - 1;
        for (let i = 1; i + 1 < args.length; i += 2) if (compare('=', x, S(i))) return S(i + 1);
        if (pairs % 2) return S(args.length - 1);
        throw E('#N/A');
      }
      case 'CHOOSE': { const k = Math.floor(N(0)); if (k < 1 || k >= args.length) throw E('#VALUE!'); return at(k); }
      case 'AND': return bools(all()).every(Boolean);
      case 'OR': return bools(all()).some(Boolean);
      case 'XOR': return bools(all()).filter(Boolean).length % 2 === 1;
      case 'NOT': return !truth(S(0));
      case 'TRUE': return true;
      case 'FALSE': return false;
      case 'NA': throw E('#N/A');
      // ----- Checking what a cell holds -----
      case 'ISBLANK': return !errOf(0) && S(0) === '';
      case 'ISNUMBER': return !errOf(0) && isNum(S(0));
      case 'ISTEXT': return !errOf(0) && (typeof S(0) === 'string' || S(0) instanceof Link) && S(0) !== '';
      case 'ISLOGICAL': return !errOf(0) && typeof S(0) === 'boolean';
      case 'ISERROR': return !!errOf(0);
      case 'ISERR': { const e = errOf(0); return !!e && e.code !== '#N/A'; }
      case 'ISNA': { const e = errOf(0); return !!e && e.code === '#N/A'; }
      case 'ISEVEN': return Math.trunc(N(0)) % 2 === 0;
      case 'ISODD': return Math.abs(Math.trunc(N(0)) % 2) === 1;
      case 'ISDATE': return !errOf(0) && S(0) instanceof Day;
      // ----- Text -----
      case 'CONCAT': case 'CONCATENATE': return all().map(a => (a && a.range ? cellsOf(a).map(v => { if (isErr(v)) throw v; return text(v); }).join('') : text(scalar(a)))).join('');
      case 'TEXTJOIN': {
        const sep = T(0), skip = truth(S(1)), parts = [];
        for (let i = 2; i < args.length; i++) {
          const a = at(i);
          for (const v of a && a.range ? cellsOf(a) : [scalar(a ?? '')]) { if (isErr(v)) throw v; const t = text(v); if (!skip || t !== '') parts.push(t); }
        }
        return parts.join(sep);
      }
      case 'LEN': return T(0).length;
      case 'UPPER': return T(0).toUpperCase();
      case 'LOWER': return T(0).toLowerCase();
      case 'PROPER': return T(0).toLowerCase().replace(/(^|[^a-z'’])([a-z])/g, (m, a, b) => a + b.toUpperCase());
      case 'TRIM': return T(0).replace(/\s+/g, ' ').trim();
      case 'LEFT': { const n = N(1, 1); if (n < 0) throw E('#VALUE!'); return T(0).slice(0, n); }
      case 'RIGHT': { const n = N(1, 1); if (n < 0) throw E('#VALUE!'); return n ? T(0).slice(-n) : ''; }
      case 'MID': { const st = N(1), n = N(2); if (st < 1 || n < 0) throw E('#VALUE!'); return T(0).substr(st - 1, n); }
      case 'FIND': case 'SEARCH': {
        const what = T(0), inside = T(1), st = N(2, 1);
        if (st < 1 || st > inside.length + 1) throw E('#VALUE!');
        let at0;
        if (name === 'FIND') at0 = inside.indexOf(what, st - 1);
        else if (hasWild(what)) { const re = new RegExp(wildRe(what).source.slice(1, -1), 'i'); const m = re.exec(inside.slice(st - 1)); at0 = m ? m.index + st - 1 : -1; }
        else at0 = inside.toLowerCase().indexOf(what.toLowerCase(), st - 1);
        if (at0 < 0) throw E('#VALUE!');
        return at0 + 1;
      }
      case 'SUBSTITUTE': {
        const t = T(0), from = T(1), to = T(2);
        if (!from) return t;
        if (!has(3)) return t.split(from).join(to);
        const nth = Math.floor(N(3));
        let pos = -1;
        for (let k = 0; k < nth; k++) { pos = t.indexOf(from, pos + 1); if (pos < 0) return t; }
        return t.slice(0, pos) + to + t.slice(pos + from.length);
      }
      case 'REPLACE': { const t = T(0), st = N(1), n = N(2); if (st < 1 || n < 0) throw E('#VALUE!'); return t.slice(0, st - 1) + T(3) + t.slice(st - 1 + n); }
      case 'REPT': { const n = Math.floor(N(1)); if (n < 0 || n * T(0).length > MAX_CELL * 10) throw E('#VALUE!'); return T(0).repeat(n); }
      case 'EXACT': return T(0) === T(1);
      case 'TEXTBEFORE': case 'TEXTAFTER': {
        const t = T(0), d = T(1), k = t.indexOf(d);
        if (!d || k < 0) { if (has(2)) return S(2); throw E('#N/A'); }
        return name === 'TEXTBEFORE' ? t.slice(0, k) : t.slice(k + d.length);
      }
      case 'VALUE': { const v = S(0); if (isNum(v)) return toN(v); const n = numberOf(text(v)); if (n != null) return n; const d = dateOf(text(v)); if (d) return d.n; throw E('#VALUE!'); }
      case 'TEXT': { const v = S(0); return isNum(v) || (typeof v === 'string' && (numberOf(v) != null || dateOf(v))) ? formatPattern(num(v), T(1)) : text(v); }
      case 'FIXED': { const d = N(1, 2); return roundTo(N(0), d).toLocaleString('en-GB', { minimumFractionDigits: Math.max(0, d), maximumFractionDigits: Math.max(0, d), useGrouping: !truth(S(2)) }); }
      case 'DOLLAR': case 'POUNDS': { const d = N(1, 2), x = roundTo(N(0), d); return (x < 0 ? '-' : '') + '£' + Math.abs(x).toLocaleString('en-GB', { minimumFractionDigits: Math.max(0, d), maximumFractionDigits: Math.max(0, d) }); }
      case 'CHAR': { const n = Math.floor(N(0)); if (n < 1 || n > 65535) throw E('#VALUE!'); return String.fromCharCode(n); }
      case 'HYPERLINK': {
        const url = urlOf(T(0));
        if (!url) throw E('#VALUE!');
        return new Link(url, has(1) ? T(1) : url);
      }
      // ----- Looking things up -----
      case 'VLOOKUP': case 'HLOOKUP': {
        const key = S(0), g = gridOf(R(1)), n = Math.floor(N(2)), approx = has(3) ? truth(S(3)) : true, v = name === 'VLOOKUP';
        if (n < 1) throw E('#VALUE!');
        if (n > (v ? g.w : g.h)) throw E('#REF!');
        const list = v ? Array.from({ length: g.h }, (_, i) => g.at(i, 0)) : Array.from({ length: g.w }, (_, j) => g.at(0, j));
        const i = findIn(list, key, approx ? -1 : 0, { wild: !approx });
        if (i < 0) throw E('#N/A');
        return v ? g.at(i, n - 1) : g.at(n - 1, i);
      }
      case 'XLOOKUP': {
        const key = S(0), lg = gridOf(R(1)), rg = gridOf(R(2)), list = line(lg);
        if (!list) throw E('#VALUE!');
        const mode = N(4, 0), last = N(5, 1) < 0;
        const i = findIn(list, key, mode === 2 ? 0 : Math.sign(mode), { wild: mode === 2, last });
        if (i < 0) { if (has(3)) return S(3); throw E('#N/A'); }
        if (lg.w === 1) { if (rg.h !== lg.h) throw E('#VALUE!'); return rg.w === 1 ? rg.at(i, 0) : rg.sub(i, i, 0, rg.w - 1); }
        if (rg.w !== lg.w) throw E('#VALUE!');
        return rg.h === 1 ? rg.at(0, i) : rg.sub(0, rg.h - 1, i, i);
      }
      case 'MATCH': case 'XMATCH': {
        const key = S(0), list = line(gridOf(R(1)));
        if (!list) throw E('#N/A');
        const t = name === 'MATCH' ? N(2, 1) : N(2, 0);
        const i = name === 'MATCH' ? findIn(list, key, t === 0 ? 0 : t > 0 ? -1 : 1, { wild: t === 0 }) : findIn(list, key, t === 2 ? 0 : Math.sign(t), { wild: t === 2 });
        if (i < 0) throw E('#N/A');
        return i + 1;
      }
      case 'INDEX': {
        const g = gridOf(R(0));
        let r = Math.floor(N(1, 0)), k = has(2) ? Math.floor(N(2)) : null;
        if (k == null) { if (g.h === 1 && g.w > 1) { k = r; r = 1; } else k = 1; }
        if (r < 0 || k < 0 || r > g.h || k > g.w) throw E('#REF!');
        if (r === 0 && k === 0) return g.sub(0, g.h - 1, 0, g.w - 1);
        if (r === 0) return g.sub(0, g.h - 1, k - 1, k - 1);
        if (k === 0) return g.sub(r - 1, r - 1, 0, g.w - 1);
        return g.at(r - 1, k - 1);
      }
      case 'ROWS': return gridOf(R(0)).h;
      case 'COLUMNS': return gridOf(R(0)).w;
      case 'ROW': case 'COLUMN': {
        const n = args[0];
        if (!n || n.blank) return name === 'ROW' ? cur.r + 1 : cur.k + 1;
        const v = n.k === 'ref' ? { r0: n.v.r, c0: n.v.c } : n.k === 'rg' || n.k === 'x' ? n.v : null;
        if (!v) throw E('#VALUE!');
        return name === 'ROW' ? v.r0 + 1 : v.c0 + 1;
      }
      // ----- Dates -----
      case 'TODAY': { const t = new Date(); return new Day(serialOf(t.getFullYear(), t.getMonth() + 1, t.getDate())); }
      case 'NOW': { const t = new Date(); return new Day(serialOf(t.getFullYear(), t.getMonth() + 1, t.getDate()) + (t.getHours() * 60 + t.getMinutes()) / 1440); }
      case 'DATE': { const y = Math.floor(N(0)), m = Math.floor(N(1)), d = Math.floor(N(2)); if (y < 0 || y > 9999) throw E('#NUM!'); return new Day(serialOf(y < 1900 ? y + 1900 : y, m, d)); }
      case 'DATEVALUE': { const d = dateOf(T(0)); if (!d) throw E('#VALUE!'); return d.n; }
      case 'YEAR': return partsOf(D(0)).y;
      case 'MONTH': return partsOf(D(0)).m;
      case 'DAY': return partsOf(D(0)).d;
      case 'HOUR': { const x = D(0); return Math.floor(Math.round((x - Math.floor(x)) * 1440) / 60) % 24; }
      case 'MINUTE': { const x = D(0); return Math.round((x - Math.floor(x)) * 1440) % 60; }
      case 'WEEKDAY': {
        const w = partsOf(D(0)).w, t = N(1, 1);
        if (t === 1) return w + 1;
        if (t === 2) return w === 0 ? 7 : w;
        if (t === 3) return w === 0 ? 6 : w - 1;
        throw E('#NUM!');
      }
      case 'WEEKNUM': { const d = Math.floor(D(0)), y = partsOf(d).y, jan1 = serialOf(y, 1, 1), first = N(1, 1) === 2 ? (partsOf(jan1).w + 6) % 7 : partsOf(jan1).w; return Math.floor((d - jan1 + first) / 7) + 1; }
      case 'ISOWEEKNUM': {
        const d = Math.floor(D(0)), thu = d - ((partsOf(d).w + 6) % 7) + 3, y = partsOf(thu).y;
        return Math.floor((thu - serialOf(y, 1, 1)) / 7) + 1;
      }
      case 'DAYS': return Math.floor(D(0)) - Math.floor(D(1));
      case 'DATEDIF': {
        const a = Math.floor(D(0)), b = Math.floor(D(1)), u = T(2).toUpperCase();
        if (a > b) throw E('#NUM!');
        const p = partsOf(a), q = partsOf(b);
        const months = (q.y - p.y) * 12 + (q.m - p.m) - (q.d < p.d ? 1 : 0);
        if (u === 'D') return b - a;
        if (u === 'M') return months;
        if (u === 'Y') return Math.floor(months / 12);
        if (u === 'YM') return months % 12;
        if (u === 'MD') return q.d >= p.d ? q.d - p.d : b - serialOf(q.y, q.m - 1, p.d);
        if (u === 'YD') { let s = serialOf(q.y, p.m, p.d); if (s > b) s = serialOf(q.y - 1, p.m, p.d); return b - s; }
        throw E('#NUM!');
      }
      case 'EDATE': case 'EOMONTH': {
        const p = partsOf(D(0)), add = Math.trunc(N(1));
        if (name === 'EOMONTH') return new Day(serialOf(p.y, p.m + add + 1, 0));
        const last = partsOf(serialOf(p.y, p.m + add + 1, 0)).d;
        return new Day(serialOf(p.y, p.m + add, Math.min(p.d, last)));
      }
      case 'NETWORKDAYS': {
        let a = Math.floor(D(0)), b = Math.floor(D(1)), sign = 1;
        if (a > b) { [a, b] = [b, a]; sign = -1; }
        if (b - a > 366 * 50) throw E('#NUM!');
        const hol = holidays(2);
        let k = 0;
        for (let d = a; d <= b; d++) if (workday(d, hol)) k++;
        return sign * k;
      }
      case 'WORKDAY': {
        let d = Math.floor(D(0)), left = Math.trunc(N(1));
        const step = left < 0 ? -1 : 1, hol = holidays(2);
        if (Math.abs(left) > 366 * 50) throw E('#NUM!');
        while (left) { d += step; if (workday(d, hol)) left -= step; }
        return new Day(d);
      }
      // ----- Money -----
      case 'PMT': case 'FV': case 'PV': {
        const rate = N(0), n = N(1), x = N(2), y = N(3, 0), type = N(4, 0) ? 1 : 0;
        if (!n) throw E('#NUM!');
        const g = Math.pow(1 + rate, n);
        if (name === 'PMT') return rate === 0 ? -(x + y) / n : -(rate * (x * g + y)) / ((1 + rate * type) * (g - 1));
        if (name === 'FV') return rate === 0 ? -(y + x * n) : -(y * g + x * (1 + rate * type) * (g - 1) / rate);
        return rate === 0 ? -(y + x * n) : -(y + x * (1 + rate * type) * (g - 1) / rate) / g;
      }
      default: throw E('#NAME?');
    }
  }

  // What a cell shows: the result of a formula, otherwise what was typed.
  const plain = (r, k) => {
    const s = raw(r, k);
    if (!(typeof s === 'string' && s.startsWith('=') && s.length > 1)) return s;
    const v = value(r, k);
    return isErr(v) ? v.code : text(v);
  };
  return {
    value,
    text: plain,
    // The same, formatted (money, decimals, %, a date) when it's a number.
    shown(r, k) {
      const v = value(r, k), nf = formatOf(sheet, r, k).find(t => FMT_NUM.includes(t));
      if (v instanceof Day) return nf ? fmtNum(v.n, nf) : plain(r, k);
      if (typeof v === 'number' && nf) return fmtNum(v, nf);
      return plain(r, k);
    },
    link(r, k) { const v = value(r, k); return v instanceof Link ? v.url : urlOf(raw(r, k)); },
    isTick(r, k) { return isTick(raw(r, k)); },
    isNumber(r, k) { return isNum(value(r, k)); },
    isError(r, k) { return isErr(value(r, k)); },
  };
}

// Numbers without float noise ("0.30000000000000004" is 0.3), at most 6 decimals.
function fmt(n) {
  if (!Number.isFinite(n)) return '#NUM!';
  const r = Math.round(n * 1e6) / 1e6;
  return Math.abs(r) >= 1e15 ? String(r) : r.toLocaleString(undefined, { maximumFractionDigits: 6, useGrouping: Math.abs(r) >= 10000 });
}
function fmtNum(n, f) {
  if (!Number.isFinite(n)) return '#NUM!';
  const two = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  const cur = f === 'gbp' ? '£' : f === 'usd' ? '$' : f === 'eur' ? '€' : '';
  if (cur) return (n < 0 ? '-' : '') + cur + Math.abs(n).toLocaleString('en-GB', two);
  if (f === 'dp2') return n.toLocaleString('en-GB', two);
  if (f === 'int') return Math.round(n).toLocaleString('en-GB');
  if (f === 'pct') return (Math.round(n * 10000) / 100).toLocaleString('en-GB', { maximumFractionDigits: 2 }) + '%';
  if (f === 'dt') return fmtDate(n);
  return fmt(n);
}

// TEXT(value, "pattern"), as in Excel: 0 a digit, # a digit if needed, "," thousands, % percent,
// "quoted words" or other symbols kept (£#,##0.00, 0.0%, 0 "kg"); or a date: d dd ddd dddd,
// m mm mmm mmmm, yy yyyy, hh:mm (dd/mm/yyyy, d mmm yyyy, dddd).
function formatPattern(n, pattern) {
  const pat = String(pattern);
  const bare = pat.replace(/"[^"]*"|\\./g, '');
  if (!/[0#?]/.test(bare) && /[dmyhs]/i.test(bare)) {
    const p = partsOf(n), mins = Math.round((n - Math.floor(n)) * 1440), H = Math.floor(mins / 60) % 24, Mi = mins % 60, ampm = /am\/pm/i.test(bare);
    let hourSeen = false;
    return pat.replace(/"([^"]*)"|\\(.)|yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|am\/pm/gi, (tok, q, esc1) => {
      if (q != null) return q;
      if (esc1 != null) return esc1;
      const t = tok.toLowerCase();
      if (t === 'yyyy') return String(p.y);
      if (t === 'yy') return pad2(p.y % 100);
      if (t === 'mmmm') return MONTHS[p.m - 1];
      if (t === 'mmm') return MONTHS[p.m - 1].slice(0, 3);
      if (t === 'mm' || t === 'm') { if (hourSeen) { hourSeen = false; return t === 'mm' ? pad2(Mi) : String(Mi); } return t === 'mm' ? pad2(p.m) : String(p.m); }
      if (t === 'dddd') return WEEKDAYS[p.w];
      if (t === 'ddd') return WEEKDAYS[p.w].slice(0, 3);
      if (t === 'dd') return pad2(p.d);
      if (t === 'd') return String(p.d);
      if (t === 'hh' || t === 'h') { hourSeen = true; const h = ampm ? ((H + 11) % 12) + 1 : H; return t === 'hh' ? pad2(h) : String(h); }
      if (t === 'ss' || t === 's') return '00';
      if (t === 'am/pm') return H < 12 ? 'AM' : 'PM';
      return tok;
    });
  }
  const parts = pat.split(';');
  const sec = n < 0 && parts[1] != null ? parts[1] : n === 0 && parts[2] != null ? parts[2] : parts[0];
  const toks = [];
  for (let i = 0; i < sec.length; i++) {
    const ch = sec[i];
    if (ch === '"') { const j = sec.indexOf('"', i + 1); toks.push({ lit: sec.slice(i + 1, j < 0 ? undefined : j) }); i = j < 0 ? sec.length : j; }
    else if (ch === '\\') toks.push({ lit: sec[++i] ?? '' });
    else if ('0#?,.'.includes(ch)) toks.push({ d: ch });
    else toks.push({ lit: ch });
  }
  const first = toks.findIndex(t => t.d && t.d !== ','), last = toks.length - 1 - [...toks].reverse().findIndex(t => t.d && t.d !== ',');
  if (first < 0) return toks.map(t => t.lit ?? t.d).join('');
  const digits = toks.slice(first, last + 1).map(t => t.d || '').join('');
  const [ip, dp = ''] = digits.split('.');
  const pct = sec.replace(/"[^"]*"/g, '').includes('%');
  const minD = (dp.match(/0/g) || []).length, maxD = (dp.match(/[0#?]/g) || []).length, minI = Math.max(1, (ip.match(/0/g) || []).length);
  const x = Math.abs(n) * (pct ? 100 : 1);
  const body = x.toLocaleString('en-GB', { minimumFractionDigits: minD, maximumFractionDigits: maxD, minimumIntegerDigits: Math.min(minI, 21), useGrouping: ip.includes(',') });
  const pre = toks.slice(0, first).map(t => t.lit ?? '').join(''), post = toks.slice(last + 1).map(t => t.lit ?? '').join('');
  return (n < 0 && parts[1] == null ? '-' : '') + pre + body + post;
}

// (0.11.0) Every function, for the editor's list and its hints as you type:
// [group, name, what goes in it, what it does].
export const FUNCTIONS = [
  ['Adding up', 'SUM', 'B2:B9, …', 'Adds them up'],
  ['Adding up', 'SUMIF', 'range, test, [sum range]', 'Adds up the cells that pass the test (or the cells beside them)'],
  ['Adding up', 'SUMIFS', 'sum range, range1, test1, …', 'Adds up where every test passes'],
  ['Adding up', 'SUMPRODUCT', 'range1, range2, …', 'Multiplies the ranges row by row, then adds those up'],
  ['Adding up', 'PRODUCT', 'numbers, …', 'Multiplies them together'],
  ['Adding up', 'SUMSQ', 'numbers, …', 'Adds up their squares'],
  ['Counting', 'COUNT', 'range, …', 'How many numbers'],
  ['Counting', 'COUNTA', 'range, …', 'How many cells have something in them'],
  ['Counting', 'COUNTBLANK', 'range', 'How many are empty'],
  ['Counting', 'COUNTIF', 'range, test', 'How many pass the test'],
  ['Counting', 'COUNTIFS', 'range1, test1, range2, test2, …', 'How many pass every test'],
  ['Averages and stats', 'AVERAGE', 'range, …', 'The average (mean)'],
  ['Averages and stats', 'AVERAGEIF', 'range, test, [average range]', 'The average of the ones that pass'],
  ['Averages and stats', 'AVERAGEIFS', 'average range, range1, test1, …', 'The average where every test passes'],
  ['Averages and stats', 'MIN', 'range, …', 'The smallest'],
  ['Averages and stats', 'MAX', 'range, …', 'The biggest'],
  ['Averages and stats', 'MINIFS', 'range, range1, test1, …', 'The smallest that passes every test'],
  ['Averages and stats', 'MAXIFS', 'range, range1, test1, …', 'The biggest that passes every test'],
  ['Averages and stats', 'MEDIAN', 'range, …', 'The middle one'],
  ['Averages and stats', 'MODE', 'range, …', 'The one that comes up most'],
  ['Averages and stats', 'LARGE', 'range, k', 'The k-th biggest (2 is second biggest)'],
  ['Averages and stats', 'SMALL', 'range, k', 'The k-th smallest'],
  ['Averages and stats', 'RANK', 'number, range, [1 = smallest first]', 'Its place in the list (1 = biggest)'],
  ['Averages and stats', 'PERCENTILE', 'range, 0 to 1', 'The value that fraction of the way up'],
  ['Averages and stats', 'QUARTILE', 'range, 0 to 4', 'A quarter point (2 is the median)'],
  ['Averages and stats', 'STDEV', 'range, …', 'How spread out (a sample)'],
  ['Averages and stats', 'STDEV.P', 'range, …', 'How spread out (the whole lot)'],
  ['Averages and stats', 'VAR', 'range, …', 'Variance (a sample)'],
  ['Averages and stats', 'VAR.P', 'range, …', 'Variance (the whole lot)'],
  ['Rounding and maths', 'ROUND', 'number, [decimals]', 'Rounds to that many decimals (0 if left out)'],
  ['Rounding and maths', 'ROUNDUP', 'number, [decimals]', 'Rounds away from zero'],
  ['Rounding and maths', 'ROUNDDOWN', 'number, [decimals]', 'Rounds towards zero'],
  ['Rounding and maths', 'MROUND', 'number, multiple', 'Rounds to the nearest multiple (0.05, 5…)'],
  ['Rounding and maths', 'CEILING', 'number, [multiple]', 'Up to a multiple'],
  ['Rounding and maths', 'FLOOR', 'number, [multiple]', 'Down to a multiple'],
  ['Rounding and maths', 'INT', 'number', 'Down to a whole number'],
  ['Rounding and maths', 'TRUNC', 'number, [decimals]', 'Cuts off the decimals'],
  ['Rounding and maths', 'MOD', 'number, divisor', 'What’s left over after dividing'],
  ['Rounding and maths', 'QUOTIENT', 'number, divisor', 'How many whole times it divides'],
  ['Rounding and maths', 'ABS', 'number', 'Without its minus sign'],
  ['Rounding and maths', 'SIGN', 'number', '1, 0 or -1'],
  ['Rounding and maths', 'POWER', 'number, power', 'To the power of (the same as ^)'],
  ['Rounding and maths', 'SQRT', 'number', 'Square root'],
  ['Rounding and maths', 'EXP', 'number', 'e to the power of'],
  ['Rounding and maths', 'LN', 'number', 'Natural log'],
  ['Rounding and maths', 'LOG', 'number, [base]', 'Log (base 10 if left out)'],
  ['Rounding and maths', 'LOG10', 'number', 'Log, base 10'],
  ['Rounding and maths', 'PI', '', '3.14159…'],
  ['Logic', 'IF', 'test, if true, [if false]', 'One thing or another'],
  ['Logic', 'IFS', 'test1, result1, test2, result2, …', 'The result of the first test that passes'],
  ['Logic', 'IFERROR', 'value, if it’s an error', 'A fallback instead of #N/A, #DIV/0! and the rest'],
  ['Logic', 'IFNA', 'value, if #N/A', 'A fallback for a lookup that finds nothing'],
  ['Logic', 'SWITCH', 'value, match1, result1, …, [otherwise]', 'The result for whichever it matches'],
  ['Logic', 'CHOOSE', 'n, option1, option2, …', 'The n-th option'],
  ['Logic', 'AND', 'tests or ranges, …', 'TRUE if every one is true (AND(A2:A7): all ticked?)'],
  ['Logic', 'OR', 'tests or ranges, …', 'TRUE if any is true'],
  ['Logic', 'XOR', 'tests, …', 'TRUE if an odd number are true'],
  ['Logic', 'NOT', 'test', 'The opposite'],
  ['Logic', 'TRUE', '', 'TRUE'],
  ['Logic', 'FALSE', '', 'FALSE'],
  ['Checking cells', 'ISBLANK', 'cell', 'TRUE if it’s empty'],
  ['Checking cells', 'ISNUMBER', 'value', 'TRUE if it’s a number (or a date)'],
  ['Checking cells', 'ISTEXT', 'value', 'TRUE if it’s words'],
  ['Checking cells', 'ISLOGICAL', 'value', 'TRUE if it’s TRUE or FALSE (a tick box)'],
  ['Checking cells', 'ISDATE', 'value', 'TRUE if it’s a date'],
  ['Checking cells', 'ISERROR', 'value', 'TRUE if it’s any error'],
  ['Checking cells', 'ISNA', 'value', 'TRUE if it’s #N/A'],
  ['Checking cells', 'ISEVEN', 'number', 'TRUE if it’s even'],
  ['Checking cells', 'ISODD', 'number', 'TRUE if it’s odd'],
  ['Checking cells', 'NA', '', 'The #N/A error, on purpose'],
  ['Looking things up', 'XLOOKUP', 'find, look in, give back, [if none], [match], [search]', 'Finds it in one range, gives the cell beside it from another'],
  ['Looking things up', 'VLOOKUP', 'find, table, column number, FALSE', 'Finds it in the table’s first column, gives that row’s cell (FALSE = exact)'],
  ['Looking things up', 'HLOOKUP', 'find, table, row number, FALSE', 'The same, across the top row'],
  ['Looking things up', 'INDEX', 'range, row, [column]', 'The cell at that row and column'],
  ['Looking things up', 'MATCH', 'find, range, 0', 'Where it is in the range (0 = exact)'],
  ['Looking things up', 'XMATCH', 'find, range, [match]', 'Where it is (exact unless you say)'],
  ['Looking things up', 'ROWS', 'range', 'How many rows'],
  ['Looking things up', 'COLUMNS', 'range', 'How many columns'],
  ['Looking things up', 'ROW', '[cell]', 'Its row number (this cell’s if left out)'],
  ['Looking things up', 'COLUMN', '[cell]', 'Its column number'],
  ['Text', 'CONCAT', 'text or ranges, …', 'Joins them (the same as &)'],
  ['Text', 'TEXTJOIN', 'between, skip empty, text or ranges, …', 'Joins them with something between'],
  ['Text', 'LEN', 'text', 'How many letters'],
  ['Text', 'LEFT', 'text, [how many]', 'The first letters'],
  ['Text', 'RIGHT', 'text, [how many]', 'The last letters'],
  ['Text', 'MID', 'text, start, how many', 'Letters from the middle'],
  ['Text', 'FIND', 'find, in text, [start]', 'Where it is (capitals count)'],
  ['Text', 'SEARCH', 'find, in text, [start]', 'Where it is (any capitals, * and ? allowed)'],
  ['Text', 'SUBSTITUTE', 'text, old, new, [which one]', 'Swaps words'],
  ['Text', 'REPLACE', 'text, start, how many, new', 'Swaps letters at a place'],
  ['Text', 'TEXTBEFORE', 'text, before this, [if none]', 'The part before'],
  ['Text', 'TEXTAFTER', 'text, after this, [if none]', 'The part after'],
  ['Text', 'UPPER', 'text', 'CAPITALS'],
  ['Text', 'LOWER', 'text', 'small letters'],
  ['Text', 'PROPER', 'text', 'Capital Each Word'],
  ['Text', 'TRIM', 'text', 'Takes out extra spaces'],
  ['Text', 'REPT', 'text, times', 'Repeats it'],
  ['Text', 'EXACT', 'text1, text2', 'TRUE if they’re exactly the same'],
  ['Text', 'TEXT', 'number, "pattern"', 'A number or date as text, like TEXT(A2, "d mmm yyyy")'],
  ['Text', 'FIXED', 'number, [decimals], [no commas]', 'A number as text with that many decimals'],
  ['Text', 'POUNDS', 'number, [decimals]', 'As money text: £1,234.50 (DOLLAR does the same)'],
  ['Text', 'VALUE', 'text', 'Text that looks like a number, as a number'],
  ['Text', 'CHAR', 'code', 'The character with that code'],
  ['Dates', 'TODAY', '', 'Today’s date'],
  ['Dates', 'NOW', '', 'Today’s date and the time'],
  ['Dates', 'DATE', 'year, month, day', 'A date'],
  ['Dates', 'DATEVALUE', 'text', 'Text like "28/11/2026" as a date'],
  ['Dates', 'DAY', 'date', 'The day of the month'],
  ['Dates', 'MONTH', 'date', 'The month (1 to 12)'],
  ['Dates', 'YEAR', 'date', 'The year'],
  ['Dates', 'WEEKDAY', 'date, [2 = Monday is 1]', 'The day of the week (Sunday is 1)'],
  ['Dates', 'WEEKNUM', 'date, [2 = weeks start Monday]', 'The week of the year'],
  ['Dates', 'ISOWEEKNUM', 'date', 'The ISO week number'],
  ['Dates', 'HOUR', 'time', 'The hour'],
  ['Dates', 'MINUTE', 'time', 'The minute'],
  ['Dates', 'DAYS', 'end, start', 'Days between them'],
  ['Dates', 'DATEDIF', 'start, end, "D"/"M"/"Y"', 'Whole days, months or years between'],
  ['Dates', 'EDATE', 'date, months', 'The same day, months on (or back)'],
  ['Dates', 'EOMONTH', 'date, months', 'The last day of the month, months on'],
  ['Dates', 'NETWORKDAYS', 'start, end, [holidays]', 'Weekdays between, counting both ends'],
  ['Dates', 'WORKDAY', 'start, days, [holidays]', 'The date that many weekdays on'],
  ['Money', 'PMT', 'rate, payments, amount, [left at end], [1 = pay at start]', 'The payment on a loan each time (rate per payment: 6% a year monthly is 6%/12)'],
  ['Money', 'FV', 'rate, payments, payment, [now], [1 = at start]', 'What savings grow to'],
  ['Money', 'PV', 'rate, payments, payment, [left at end], [1 = at start]', 'What future payments are worth now'],
  ['Links', 'HYPERLINK', '"https://…", [name]', 'A link you can tap'],
];

// (0.11.0) References follow their cells when rows or columns go in or come out (like Excel):
// a row put in above C8 makes it C9, and a range grows when a row goes in inside it or straight
// after its end (so a total takes in the item you just added). A cell that's taken out becomes
// #REF!. moveRefs does this sheet's own formulas; followMoves another post's formulas that use it.
const REWRITE = /("(?:[^"]|"")*")|(\d+\.?\d*(?:e[-+]?\d+)?|\.\d+)|((?:'(?:[^']|'')+'|[A-Za-z_][\w.]*)!)?(\$?[A-Z](?:\$?\d{1,4})?(?::\$?[A-Z](?:\$?\d{1,4})?)?)(?![A-Za-z0-9_(!.])|([A-Za-z_][\w.]*)/gi;
function rewrite(formula, fn) {
  return straight(formula).replace(REWRITE, (m, str, number, pre, cell) => {
    if (str || number || !cell) return m;
    const key = pre ? (pre.startsWith("'") ? pre.slice(1, -2).replace(/''/g, "'") : pre.slice(0, -1)) : null;
    const out = fn(key, cell);
    return out == null ? m : out === '#REF!' ? out : (pre || '') + out;
  });
}
function moveCell(cell, { axis, at, d }) {
  const m = /^(\$?)([A-Z])(?:(\$?)(\d{1,4}))?(?::(\$?)([A-Z])(?:(\$?)(\d{1,4}))?)?$/i.exec(cell);
  if (!m) return null;
  const A = { cd: m[1], c: colOf(m[2]), rd: m[3] || '', r: m[4] ? +m[4] - 1 : null };
  const B = m[6] ? { cd: m[5], c: colOf(m[6]), rd: m[7] || '', r: m[8] ? +m[8] - 1 : null } : null;
  if (!B && A.r == null) return null;
  const pos = axis === 'r' ? 'r' : 'c';
  const lim = axis === 'r' ? MAX_ROWS : MAX_COLS;
  const show = x => x.cd + colName(x.c) + (x.r == null ? '' : x.rd + (x.r + 1));
  if (!B) {
    let i = A[pos];
    if (d > 0) { if (i >= at) i++; } else { if (i === at) return '#REF!'; if (i > at) i--; }
    if (i >= lim) return '#REF!';
    A[pos] = i;
    return show(A);
  }
  if (axis === 'r' && A.r == null) return null;
  const lo = Math.min(A[pos], B[pos] ?? Infinity), hiRaw = B[pos] == null ? Infinity : Math.max(A[pos], B[pos]);
  let a = lo, b = hiRaw;
  if (d > 0) {
    if (a >= at) { a++; if (b !== Infinity) b++; }
    else if (b !== Infinity && (b >= at || (b === at - 1 && b > a))) b++;
  } else {
    if (a === at && b === at) return '#REF!';
    if (a > at) { a--; if (b !== Infinity) b--; }
    else if (b !== Infinity && b >= at) b--;
  }
  if (a >= lim) return '#REF!';
  if (b !== Infinity) b = Math.min(b, lim - 1);
  const first = A[pos] <= (B[pos] ?? Infinity) ? A : B, second = first === A ? B : A;
  first[pos] = a;
  if (second[pos] != null) second[pos] = b;
  return show(first) + ':' + show(second);
}
export function moveRefs(sheet, axis, at, d) {
  sheet.c = sheet.c.map(row => row.map(v => (typeof v === 'string' && v.startsWith('=') ? rewrite(v, (key, cell) => (key == null ? moveCell(cell, { axis, at, d }) : null)) : v)));
}
// moves: [{ axis: 'r' | 'c', at, d: 1 | -1 }] in the order they happened. true if it changed anything.
export function followMoves(sheet, id, moves) {
  let changed = false;
  sheet.c = sheet.c.map(row => row.map(v => {
    if (typeof v !== 'string' || !v.startsWith('=') || !v.includes('@' + id)) return v;
    const out = rewrite(v, (key, cell) => {
      if (key !== '@' + id) return null;
      let cur = cell;
      for (const mv of moves) { cur = moveCell(cur, mv) ?? cur; if (cur === '#REF!') break; }
      return cur;
    });
    if (out !== v) changed = true;
    return out;
  }));
  return changed;
}

// A cell's look as classes: n (a number), err, and the format's (sb bold, sal left, sfy yellow…).
function cellClasses(ev, sheet, r, k) {
  const f = formatOf(sheet, r, k);
  return [ev.isNumber(r, k) ? 'n' : '', ev.isError(r, k) ? 'err' : '', ...f.filter(t => !FMT_NUM.includes(t)).map(t => 's' + t)].filter(Boolean);
}
const rowDone = (sheet, r) => sheet.c[r].some(isTicked);

// The sheet as a plain table (for a note, a card, an export). maxRows/maxCols trim a big one.
// links: false shows web addresses as text (on a card, where a tap moves the card).
export function sheetTableHTML(sheet, { maxRows = Infinity, maxCols = Infinity, links = true } = {}) {
  const s = cleanSheet(sheet);
  if (!s) return '';
  const ev = evaluate(s);
  const rows = s.c.length, cols = s.c[0].length;
  // Trailing empty rows and columns aren't shown.
  let lastR = rows - 1, lastC = cols - 1;
  while (lastR > 0 && s.c[lastR].every(v => !String(v).trim())) lastR--;
  while (lastC > 0 && s.c.every(r => !String(r[lastC] ?? '').trim())) lastC--;
  const R = Math.min(lastR + 1, maxRows), C = Math.min(lastC + 1, maxCols);
  let html = '<table class="sheettable"><tbody>';
  for (let r = 0; r < R; r++) {
    html += `<tr${rowDone(s, r) ? ' class="done"' : ''}>`;
    for (let k = 0; k < C; k++) {
      const tag = s.h && r === 0 ? 'th' : 'td';
      const cls = cellClasses(ev, s, r, k);
      let inner;
      if (ev.isTick(r, k)) { cls.push('tk'); inner = `<i class="sck${isTicked(s.c[r][k]) ? ' on' : ''}" data-tick-r="${r}" data-tick-c="${k}" role="checkbox" aria-checked="${isTicked(s.c[r][k])}"></i>`; }
      else {
        const url = ev.link(r, k), t = esc(ev.shown(r, k));
        inner = url ? (links ? `<a class="slink" href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-cell-link>${t}</a>` : `<span class="slink">${t}</span>`) : t;
      }
      html += `<${tag}${cls.length ? ` class="${cls.join(' ')}"` : ''}>${inner}</${tag}>`;
    }
    html += '</tr>';
  }
  html += '</tbody></table>';
  const more = [lastR + 1 > R ? `${lastR + 1 - R} more row${lastR + 1 - R === 1 ? '' : 's'}` : '', lastC + 1 > C ? `${lastC + 1 - C} more column${lastC + 1 - C === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ');
  return html + (more ? `<p class="sheetmore">+ ${more}</p>` : '');
}

// Plain text rows: what each cell shows. pretty: formatted, with ☑/☐ for ticks (for exports and
// search); otherwise as for a CSV file (ticks stay [x] and [ ], so they come back as ticks).
export function sheetRows(sheet, { pretty = false } = {}) {
  const s = cleanSheet(sheet);
  if (!s) return [];
  const ev = evaluate(s);
  let rows = s.c.map((row, r) => row.map((_, k) => (ev.isTick(r, k) ? (pretty ? (isTicked(row[k]) ? '☑' : '☐') : row[k].trim()) : pretty ? ev.shown(r, k) : ev.text(r, k))));
  while (rows.length > 1 && rows[rows.length - 1].every(v => !String(v).trim())) rows.pop();
  let last = rows[0].length - 1;
  while (last > 0 && rows.every(r => !String(r[last] ?? '').trim())) last--;
  return rows.map(r => r.slice(0, last + 1));
}

// ---------- CSV ----------

export function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
export function toCSV(rows) {
  return rows.map(r => r.map(v => (/[",\n\r]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(',')).join('\r\n');
}

// ---------- The editor (full screen) ----------

const IC = {
  row: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 12h18M12 15v4M10 17h4"/></svg>',
  col: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M16 10h4M18 8v4"/></svg>',
  delrow: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 12h18M9 16h6"/></svg>',
  delcol: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M15 12h5"/></svg>',
  head: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18" stroke-width="3"/></svg>',
  tick: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12.5l3 3 5-6"/></svg>',
  fmt: '<svg viewBox="0 0 24 24"><path d="M5 19h14M8 15l4-10 4 10M9.5 11.5h5"/></svg>',
  fx: '<svg viewBox="0 0 24 24"><path d="M14 4.5c-2-.8-3.6.2-4 2.4L8.3 18c-.4 2.2-2 3-4 2.3M6 10h7M14 11l6 7M20 11l-6 7"/></svg>',
  post: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/></svg>',
  file: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6M9 14l3 3 3-3"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
};
const FILLS = [['fy', 'Yellow'], ['fg', 'Green'], ['fr', 'Red'], ['fb', 'Blue'], ['fp', 'Purple'], ['fo', 'Orange']];

// Resolves with the sheet when you press Done, 'remove' to take it out, or null if you cancel.
// checklist: the note's checklist lines ([{ done, text }]), offered for a new spreadsheet.
export function openSheet({ sheet = null, title = 'Spreadsheet', saveFile, checklist = null, selfId = null, onMoves = null } = {}) {
  return new Promise(resolve => {
    let s = refsToTitles(cleanSheet(sheet)) || blankSheet();
    const original = JSON.stringify(s);
    let sel = { r: 0, c: 0 }, colMode = false;
    // (0.11.0) Rows and columns put in or taken out, in order, so other posts' references can follow.
    let moves = [];
    const offerList = !sheet && checklist && checklist.length ? checklistRows(checklist) : null;
    const pad = document.createElement('div');
    pad.id = 'sheetpad';
    pad.innerHTML = `
      <header class="dhead"><button type="button" data-x="cancel">Cancel</button><h2>${esc(title)}</h2><button type="button" class="primary" data-x="done">Done</button></header>
      <div class="sbar"><span class="sref">A1</span><input class="sfx" placeholder="Type a value, or a formula like =SUM(B2:B6)" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><a class="sopen" target="_blank" rel="noopener noreferrer" hidden>Open ↗</a></div>
      <div class="sfxhint" hidden></div>
      ${offerList ? `<div class="soffer"><span>Make it from the note's checklist? (${offerList.length} line${offerList.length === 1 ? '' : 's'}${offerList[0].length > 2 ? ', with prices' : ''})</span><button type="button" data-x="fromlist">Fill it in</button></div>` : ''}
      <div class="sgridwrap"><table class="sgrid"></table></div>
      <div class="sfmt" hidden>
        <div class="sfrow">
          <button type="button" data-f="b" title="Bold"><b>B</b></button><button type="button" data-f="i" title="Italic"><i>I</i></button><button type="button" data-f="s" title="Crossed out"><s>S</s></button>
          <span class="sep"></span>
          <button type="button" data-f="num:" title="As typed">123</button><button type="button" data-f="gbp" title="Pounds">£</button><button type="button" data-f="usd" title="Dollars">$</button><button type="button" data-f="eur" title="Euros">€</button><button type="button" data-f="dp2" title="Two decimals">0.00</button><button type="button" data-f="int" title="Whole number">0</button><button type="button" data-f="pct" title="Percent">%</button><button type="button" data-f="dt" title="Date">1/1</button>
          <span class="sep"></span>
          <button type="button" data-f="al" title="Left">⇤</button><button type="button" data-f="ac" title="Centre">↔</button><button type="button" data-f="ar" title="Right">⇥</button>
        </div>
        <div class="sfrow">
          <button type="button" data-f="fill:" class="sw" title="No fill">✕</button>${FILLS.map(([t, n]) => `<button type="button" data-f="${t}" class="sw s${t}" title="${n}"></button>`).join('')}
          <label class="sfcol"><input type="checkbox"> Whole column</label>
        </div>
      </div>
      <div class="spick" hidden><header><button type="button" data-x="pickback">‹ Back</button><h3></h3><button type="button" data-x="pickclose">Close</button></header><div class="spbody"></div></div>
      <p class="shint">Tip: formulas start with =, like =B2*C2 or =SUM(D2:D9) (Functions lists them all). [ ] makes a tick box. A cell from another post: 'Its title'!C8 (or From a post below).</p>
      <footer class="dtools">
        <button type="button" data-x="row" title="Add a row">${IC.row}<span>Row</span></button>
        <button type="button" data-x="col" title="Add a column">${IC.col}<span>Column</span></button>
        <button type="button" data-x="delrow" title="Delete the selected row">${IC.delrow}<span>Delete row</span></button>
        <button type="button" data-x="delcol" title="Delete the selected column">${IC.delcol}<span>Delete column</span></button>
        <span class="sep"></span>
        <button type="button" data-x="tick" title="A tick box here (or a column of them, if this cell has something in it)">${IC.tick}<span>Tick box</span></button>
        <button type="button" data-x="fmt" title="Money, decimals, bold, colours…">${IC.fmt}<span>Format</span></button>
        <button type="button" data-x="fx" title="All the functions, like SUM, XLOOKUP and TODAY">${IC.fx}<span>Functions</span></button>
        <button type="button" data-x="post" title="Use a cell from another post's spreadsheet">${IC.post}<span>From a post</span></button>
        <button type="button" data-x="head" title="First row is a heading">${IC.head}<span>Heading</span></button>
        <span class="sep"></span>
        <button type="button" data-x="csv" title="Open a CSV file (Excel can save as CSV)">${IC.file}<span>Open CSV</span></button>
        ${saveFile ? `<button type="button" data-x="save" title="Save as a CSV file (opens in Excel)">${IC.save}<span>Save CSV</span></button>` : ''}
        ${sheet ? `<button type="button" data-x="remove" class="danger" title="Take the spreadsheet out of the note">${IC.trash}<span>Remove</span></button>` : ''}
        <input type="file" accept=".csv,text/csv,text/plain" hidden>
      </footer>`;
    document.body.append(pad);
    const grid = pad.querySelector('.sgrid'), fx = pad.querySelector('.sfx'), ref = pad.querySelector('.sref'), file = pad.querySelector('input[type=file]');
    const fmtBar = pad.querySelector('.sfmt'), colBox = pad.querySelector('.sfcol input'), pick = pad.querySelector('.spick'), openLink = pad.querySelector('.sopen');
    const fxHint = pad.querySelector('.sfxhint');

    const rows = () => s.c.length, cols = () => s.c[0].length;
    const cellEl = (r, c) => grid.querySelector(`input[data-r="${r}"][data-c="${c}"]`);
    const fmtKey = () => colName(sel.c) + (colMode ? '' : sel.r + 1);
    function draw() {
      const ev = evaluate(s);
      let html = `<thead><tr><th class="corner"></th>${s.c[0].map((_, c) => `<th class="${c === sel.c ? 'on' : ''}">${colName(c)}</th>`).join('')}</tr></thead><tbody>`;
      for (let r = 0; r < rows(); r++) {
        html += `<tr class="${[s.h && r === 0 ? 'hrow' : '', rowDone(s, r) ? 'done' : ''].filter(Boolean).join(' ')}"><th class="${r === sel.r ? 'on' : ''}">${r + 1}</th>`;
        for (let c = 0; c < cols(); c++) {
          const cls = [...cellClasses(ev, s, r, c), r === sel.r && c === sel.c ? 'sel' : ''].filter(Boolean).join(' ');
          html += ev.isTick(r, c)
            ? `<td class="tk ${cls}"><input type="checkbox" data-r="${r}" data-c="${c}" class="${cls}" ${isTicked(s.c[r][c]) ? 'checked' : ''} aria-label="${colName(c)}${r + 1}"></td>`
            : `<td class="${cls}"><input data-r="${r}" data-c="${c}" class="${cls}${ev.link(r, c) ? ' haslink' : ''}" value="${esc(ev.shown(r, c))}" autocomplete="off" spellcheck="false" enterkeyhint="next"></td>`;
        }
        html += '</tr>';
      }
      grid.innerHTML = html + '</tbody>';
      ref.textContent = colName(sel.c) + (sel.r + 1);
      if (document.activeElement !== fx) fx.value = s.c[sel.r]?.[sel.c] ?? '';
      pad.querySelector('[data-x=head]').classList.toggle('on', !!s.h);
      showLink(ev);
      markFormats();
    }
    function showLink(ev = evaluate(s)) {
      const url = ev.link(sel.r, sel.c);
      openLink.hidden = !url;
      if (url) openLink.href = url;
    }
    function markFormats() {
      if (fmtBar.hidden) return;
      const words = formatWords(s, fmtKey());
      for (const b of fmtBar.querySelectorAll('[data-f]')) {
        const f = b.dataset.f;
        b.classList.toggle('on', f.endsWith(':') ? !words.some(w => (FMT[f.slice(0, -1)] || []).includes(w)) : words.includes(f));
      }
    }
    // Typing in a cell edits what was typed (a formula shows as the formula while you're in it).
    function select(r, c, focus = true) {
      sel = { r: Math.max(0, Math.min(rows() - 1, r)), c: Math.max(0, Math.min(cols() - 1, c)) };
      for (const el of grid.querySelectorAll('.sel')) el.classList.remove('sel');
      for (const el of grid.querySelectorAll('th.on')) el.classList.remove('on');
      const el = cellEl(sel.r, sel.c);
      el?.classList.add('sel');
      grid.querySelector(`thead th:nth-child(${sel.c + 2})`)?.classList.add('on');
      grid.querySelector(`tbody tr:nth-child(${sel.r + 1}) th`)?.classList.add('on');
      ref.textContent = colName(sel.c) + (sel.r + 1);
      fx.value = s.c[sel.r][sel.c];
      showLink();
      markFormats();
      if (focus && el) { el.focus(); if (el.type !== 'checkbox') el.select?.(); el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
    }
    function setCell(r, c, v) {
      while (rows() <= r && rows() < MAX_ROWS) s.c.push(Array(cols()).fill(''));
      while (cols() <= c && cols() < MAX_COLS) s.c.forEach(row => row.push(''));
      if (r < rows() && c < cols()) s.c[r][c] = String(v).slice(0, MAX_CELL);
    }
    // (0.11.0) A row or column in or out: formats and references follow their cells.
    function shift(axis, at, d) {
      shiftFormats(s, axis, at, d);
      moveRefs(s, axis, at, d);
      moves.push({ axis, at, d });
    }

    // (0.11.0) Help as you type a formula: what goes in the function you're in (the part you're on
    // in bold), or the functions that start with what you've typed, to tap.
    const FN = new Map(FUNCTIONS.map(f => [f[1], f]));
    function hint(v, pos) {
      v = String(v ?? '');
      if (pos == null) pos = v.length;
      if (!v.startsWith('=')) { fxHint.hidden = true; return; }
      const before = v.slice(0, pos);
      let depth = 0, name = null, argN = 0, q = false;
      for (let i = before.length - 1; i >= 0; i--) {
        const ch = before[i];
        if (ch === '"') q = !q;
        if (q) continue;
        if (ch === ')') depth++;
        else if (ch === '(') { if (!depth) { name = (/([A-Za-z][A-Za-z0-9.]*)$/.exec(before.slice(0, i)) || [])[1]?.toUpperCase(); break; } depth--; }
        else if ((ch === ',' || ch === ';') && !depth) argN++;
      }
      const word = (/([A-Za-z][A-Za-z0-9.]*)$/.exec(before) || [])[1] || '';
      const starts = word.length >= 2 && !/\d/.test(word) ? FUNCTIONS.filter(f => f[1].startsWith(word.toUpperCase()) && f[1] !== word.toUpperCase()).slice(0, 5) : [];
      let html = '';
      if (starts.length) html = starts.map(f => `<button type="button" data-fnadd="${f[1]}" data-len="${word.length}">${f[1]}</button>`).join('');
      else if (name && FN.has(name)) {
        const f = FN.get(name), parts = f[2] ? f[2].split(', ') : [];
        const on = Math.min(argN, parts.length - 1), more = parts[parts.length - 1] === '…';
        const hi = more && argN >= parts.length - 1 ? parts.length - 2 : on;
        html = `<code><b>${f[1]}</b>(${parts.map((p, i) => (i === hi ? `<em>${esc(p)}</em>` : esc(p))).join(', ')})</code><span>${esc(f[3])}</span>`;
      }
      fxHint.innerHTML = html;
      fxHint.hidden = !html;
    }
    // Tapping a suggestion finishes the name and opens the brackets, in the cell (or bar) you're in.
    fxHint.addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });
    fxHint.addEventListener('click', e => {
      const b = e.target.closest('[data-fnadd]');
      if (!b) return;
      const el = document.activeElement === fx ? fx : cellEl(sel.r, sel.c);
      if (!el || el.type === 'checkbox') return;
      const pos = el.selectionStart ?? el.value.length, len = +b.dataset.len;
      const next = el.value.slice(0, pos - len) + b.dataset.fnadd + '(' + el.value.slice(pos);
      const caret = pos - len + b.dataset.fnadd.length + 1;
      el.value = next; s.c[sel.r][sel.c] = next.slice(0, MAX_CELL);
      if (el === fx) { const c = cellEl(sel.r, sel.c); if (c && c.type !== 'checkbox') c.value = next; } else fx.value = next;
      el.focus(); el.setSelectionRange?.(caret, caret);
      hint(next, caret);
    });

    // Show results everywhere but the cell you're in (a cell that became a tick box, or stopped
    // being one, draws the grid again).
    function refresh() {
      const ev = evaluate(s);
      let redraw = false;
      for (const el of grid.querySelectorAll('input[data-r]')) {
        const r = +el.dataset.r, c = +el.dataset.c;
        if ((el.type === 'checkbox') !== ev.isTick(r, c)) { if (el !== document.activeElement) redraw = true; continue; }
        if (el.type === 'checkbox') { el.checked = isTicked(s.c[r][c]); continue; }
        if (el === document.activeElement) continue;
        el.value = ev.shown(r, c);
        el.classList.toggle('n', ev.isNumber(r, c));
        el.classList.toggle('err', ev.isError(r, c));
        el.classList.toggle('haslink', !!ev.link(r, c));
      }
      grid.querySelectorAll('tbody tr').forEach((tr, r) => tr.classList.toggle('done', !!s.c[r] && rowDone(s, r)));
      if (redraw) {
        const a = document.activeElement?.closest?.('input[data-r]');
        draw();
        if (a) cellEl(+a.dataset.r, +a.dataset.c)?.focus();
      }
      showLink(ev);
    }

    grid.addEventListener('focusin', e => {
      const el = e.target.closest('input[data-r]');
      if (!el) return;
      const r = +el.dataset.r, c = +el.dataset.c;
      if (r !== sel.r || c !== sel.c) select(r, c, false);
      if (el.type === 'checkbox') { hint(''); return; }
      el.value = s.c[r][c];
      el.select?.();
      hint(el.value);
    });
    grid.addEventListener('input', e => {
      const el = e.target.closest('input[data-r]');
      if (!el) return;
      const r = +el.dataset.r, c = +el.dataset.c;
      if (el.type === 'checkbox') { s.c[r][c] = el.checked ? '[x]' : '[ ]'; fx.value = s.c[r][c]; refresh(); return; }
      s.c[r][c] = el.value.slice(0, MAX_CELL);
      fx.value = el.value;
      hint(el.value, el.selectionStart);
    });
    grid.addEventListener('focusout', e => { if (e.target.closest('input[data-r]')) setTimeout(refresh, 0); });
    grid.addEventListener('keydown', e => {
      const el = e.target.closest('input[data-r]');
      if (!el) return;
      const r = +el.dataset.r, c = +el.dataset.c;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!e.shiftKey && r === rows() - 1 && rows() < MAX_ROWS) { s.c.push(Array(cols()).fill('')); draw(); }
        select(r + (e.shiftKey ? -1 : 1), c);
      } else if (e.key === 'ArrowDown') { e.preventDefault(); select(r + 1, c); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); select(r - 1, c); }
      else if (el.type === 'checkbox' && e.key === 'ArrowRight') { e.preventDefault(); select(r, c + 1); }
      else if (el.type === 'checkbox' && e.key === 'ArrowLeft') { e.preventDefault(); select(r, c - 1); }
      else if (e.key === 'Tab' && !e.shiftKey && c === cols() - 1 && r < rows() - 1) { e.preventDefault(); select(r + 1, 0); }
      else if (e.key === 'Escape') { e.preventDefault(); if (el.type !== 'checkbox') el.value = s.c[r][c]; el.blur(); }
    });
    // Pasting cells copied from a spreadsheet app (tab-separated rows) fills the grid from here. A
    // checklist ("- [ ] Paint £12") comes in as tick boxes, with any prices in a column of their own.
    grid.addEventListener('paste', e => {
      const el = e.target.closest('input[data-r]');
      const text = e.clipboardData?.getData('text/plain') || '';
      if (!el) return;
      const list = checklistRows(text);
      if (!list && !/[\t\n]/.test(text.replace(/\n$/, ''))) return;
      e.preventDefault();
      const block = list || text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map(l => l.split('\t'));
      const r0 = +el.dataset.r, c0 = +el.dataset.c;
      block.forEach((row, i) => row.forEach((v, j) => setCell(r0 + i, c0 + j, v)));
      if (list && list[0].length > 2) moneyColumn(c0 + 2);
      draw(); select(r0, c0);
    });
    fx.addEventListener('input', () => {
      s.c[sel.r][sel.c] = fx.value.slice(0, MAX_CELL);
      const el = cellEl(sel.r, sel.c);
      if (el && el.type !== 'checkbox') el.value = fx.value;
      hint(fx.value, fx.selectionStart);
    });
    fx.addEventListener('focus', () => hint(fx.value, fx.selectionStart));
    fx.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); refresh(); select(sel.r + 1 < rows() ? sel.r + 1 : sel.r, sel.c); } });
    fx.addEventListener('change', refresh);

    file.addEventListener('change', async () => {
      const f = file.files[0];
      file.value = '';
      if (!f) return;
      const data = parseCSV(await f.text()).slice(0, MAX_ROWS);
      if (!data.length) return;
      const has = s.c.some(r => r.some(v => String(v).trim()));
      if (has && !confirm('Replace what’s in this spreadsheet with the file?')) return;
      s = cleanSheet({ c: data, h: 1 });
      moves = null;
      sel = { r: 0, c: 0 };
      draw();
    });

    // A column of prices shows as money (unless it has a format already).
    function moneyColumn(c) {
      const key = colName(c);
      if (c < cols() && !formatWords(s, key).some(w => FMT_NUM.includes(w))) toggleFormat(s, key, 'gbp');
    }
    // (0.10.0) A tick box in this cell; if it has something in it, a column of tick boxes goes in
    // before it, one for each row with something in it.
    function addTick() {
      const cur = s.c[sel.r][sel.c];
      if (isTick(cur)) s.c[sel.r][sel.c] = '';
      else if (!String(cur).trim()) s.c[sel.r][sel.c] = '[ ]';
      else if (cols() < MAX_COLS) {
        s.c.forEach((row, r) => row.splice(sel.c, 0, s.h && r === 0 ? '' : row.some(v => String(v).trim()) ? '[ ]' : ''));
        shift('c', sel.c, 1);
      }
      draw(); select(sel.r, sel.c);
    }

    // (0.10.0) Picking a cell from another post's spreadsheet: it goes into this cell's formula.
    let pickPost = null;
    function showPicker(post = null) {
      pickPost = post;
      const head = pick.querySelector('h3'), bodyEl = pick.querySelector('.spbody');
      pick.querySelector('[data-x=pickback]').hidden = !post;
      if (!post) {
        const posts = postsWithSheets().filter(p => p.title && p.id !== selfId);
        head.textContent = 'Use a cell from…';
        bodyEl.innerHTML = posts.length
          ? `<p class="sphint">Posts with a spreadsheet. Pick one, then tap the cell you want, like its total.</p><div class="splist">${posts.map(p => `<button type="button" data-post="${esc(p.id)}">${esc(p.title)}${p.where ? `<small>${esc(p.where)}</small>` : ''}</button>`).join('')}</div>`
          : '<p class="sphint">No other post has a spreadsheet yet (or they’re still untitled). Give a post a title and a spreadsheet, and its cells can be used here.</p>';
      } else {
        const hit = source.get('@' + post.id), sh = hit?.sheet;
        head.textContent = post.title;
        if (!sh) { bodyEl.innerHTML = '<p class="sphint">That spreadsheet can’t be read.</p>'; return; }
        const ev = evaluate(sh);
        let html = `<p class="sphint">Tap a cell. It goes into ${colName(sel.c)}${sel.r + 1} as '${esc(post.title)}'!B8 and follows that cell when it changes.</p><div class="spgridwrap"><table class="sgrid spgrid"><thead><tr><th class="corner"></th>${sh.c[0].map((_, c) => `<th>${colName(c)}</th>`).join('')}</tr></thead><tbody>`;
        sh.c.forEach((row, r) => {
          html += `<tr><th>${r + 1}</th>${row.map((_, c) => `<td><button type="button" data-pr="${r}" data-pc="${c}" class="${ev.isNumber(r, c) ? 'n' : ''}">${esc(ev.isTick(r, c) ? (isTicked(row[c]) ? '☑' : '☐') : ev.shown(r, c)) || '&nbsp;'}</button></td>`).join('')}</tr>`;
        });
        bodyEl.innerHTML = html + '</tbody></table></div>';
      }
      pick.hidden = false;
    }
    // (0.11.0) The list of functions: tap one and it goes into the cell, ready for what goes in it.
    function showFuncs() {
      pickPost = null;
      pick.querySelector('h3').textContent = 'Functions';
      pick.querySelector('[data-x=pickback]').hidden = true;
      const bodyEl = pick.querySelector('.spbody');
      bodyEl.innerHTML = `<input class="spfind" type="search" placeholder="Find one: total, date, lookup, round…" autocomplete="off" autocapitalize="off" spellcheck="false"><p class="sphint">Tap one to put it in ${colName(sel.c)}${sel.r + 1}. They all work with other posts' cells too, like =SUM('Things to buy'!C2:C9). [ ] means you can leave that part out.</p><div class="spfns"></div>`;
      const list = bodyEl.querySelector('.spfns'), find = bodyEl.querySelector('.spfind');
      const fill = () => {
        const q = find.value.trim().toLowerCase();
        let html = '', group = null;
        for (const f of FUNCTIONS) {
          if (q && !`${f[0]} ${f[1]} ${f[3]}`.toLowerCase().includes(q)) continue;
          if (f[0] !== group) { group = f[0]; html += `<h4>${esc(group)}</h4>`; }
          html += `<button type="button" data-fn="${f[1]}"><code>${f[1]}(${esc(f[2])})</code><small>${esc(f[3])}</small></button>`;
        }
        list.innerHTML = html || '<p class="sphint">Nothing like that. Try another word.</p>';
      };
      find.addEventListener('input', fill);
      fill();
      pick.hidden = false;
    }
    function insertFn(name) {
      const cur = String(s.c[sel.r][sel.c] || '');
      const next = cur.startsWith('=') && /[-+*/^&(,:=<>]\s*$/.test(cur) ? cur + name + '(' : '=' + name + '(';
      s.c[sel.r][sel.c] = next;
      pick.hidden = true;
      draw(); select(sel.r, sel.c, false);
      const el = cellEl(sel.r, sel.c);
      if (el && el.type !== 'checkbox') { el.focus(); el.value = next; el.setSelectionRange?.(next.length, next.length); }
      hint(next);
    }
    function insertRef(r, c) {
      const ref1 = `'${pickPost.title.replace(/'/g, "''")}'!${colName(c)}${r + 1}`;
      const cur = String(s.c[sel.r][sel.c] || '');
      const next = cur.startsWith('=') && /[-+*/^&(,:=<>]\s*$/.test(cur) ? cur + ref1 : '=' + ref1;
      s.c[sel.r][sel.c] = next;
      pick.hidden = true;
      draw(); select(sel.r, sel.c, false);
    }
    pick.addEventListener('click', e => {
      const p = e.target.closest('[data-post]');
      if (p) { const post = postsWithSheets().find(x => x.id === p.dataset.post); if (post) showPicker(post); return; }
      const cell = e.target.closest('[data-pr]');
      if (cell && pickPost) insertRef(+cell.dataset.pr, +cell.dataset.pc);
      const fn = e.target.closest('[data-fn]');
      if (fn) insertFn(fn.dataset.fn);
    });

    fmtBar.addEventListener('click', e => {
      const b = e.target.closest('[data-f]');
      if (!b) return;
      toggleFormat(s, fmtKey(), b.dataset.f);
      draw(); select(sel.r, sel.c, false);
    });
    colBox.addEventListener('change', () => { colMode = colBox.checked; markFormats(); });

    pad.addEventListener('click', e => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      const x = b.dataset.x;
      if (x === 'cancel') { if (JSON.stringify(s) !== original && !confirm('Leave without keeping your changes?')) return; close(null); }
      else if (x === 'done') close(s);
      else if (x === 'remove') { if (confirm('Take this spreadsheet out of the note?')) close('remove'); }
      else if (x === 'row') { if (rows() < MAX_ROWS) { s.c.splice(sel.r + 1, 0, Array(cols()).fill('')); shift('r', sel.r + 1, 1); draw(); select(sel.r + 1, sel.c); } }
      else if (x === 'col') { if (cols() < MAX_COLS) { s.c.forEach(row => row.splice(sel.c + 1, 0, '')); shift('c', sel.c + 1, 1); draw(); select(sel.r, sel.c + 1); } }
      else if (x === 'delrow') { if (rows() > 1) { s.c.splice(sel.r, 1); shift('r', sel.r, -1); draw(); select(Math.min(sel.r, rows() - 1), sel.c); } }
      else if (x === 'delcol') { if (cols() > 1) { s.c.forEach(row => row.splice(sel.c, 1)); shift('c', sel.c, -1); draw(); select(sel.r, Math.min(sel.c, cols() - 1)); } }
      else if (x === 'head') { s.h = s.h ? 0 : 1; draw(); }
      else if (x === 'tick') addTick();
      else if (x === 'fmt') { fmtBar.hidden = !fmtBar.hidden; b.classList.toggle('on', !fmtBar.hidden); markFormats(); }
      else if (x === 'post') showPicker();
      else if (x === 'fx') showFuncs();
      else if (x === 'pickback') showPicker();
      else if (x === 'pickclose') pick.hidden = true;
      else if (x === 'fromlist' && offerList) {
        const money = offerList[0].length > 2, n = offerList.length;
        s = cleanSheet({ h: 1, c: [money ? ['', 'Item', 'Price'] : ['', 'Item'], ...offerList, ...(money ? [['', 'Total', `=SUM(C2:C${n + 1})`], ['', 'Still to buy', `=SUMIF(A2:A${n + 1}, FALSE, C2:C${n + 1})`]] : [])] });
        if (money) { moneyColumn(2); toggleFormat(s, 'B' + (n + 2), 'b'); toggleFormat(s, 'C' + (n + 2), 'b'); }
        pad.querySelector('.soffer')?.remove();
        sel = { r: 1, c: 0 };
        draw(); select(1, 0);
      }
      else if (x === 'csv') file.click();
      else if (x === 'save') saveFile?.(new Blob([toCSV(sheetRows(s))], { type: 'text/csv' }), (title || 'spreadsheet').replace(/[^\w\- ]+/g, '').trim() + '.csv');
    });

    function onKey(e) {
      if (e.key !== 'Escape' || e.target.closest?.('input[data-r]')) return;
      e.preventDefault();
      if (!pick.hidden) { pick.hidden = true; return; }
      pad.querySelector('[data-x=cancel]').click();
    }
    document.addEventListener('keydown', onKey, true);
    function close(result) {
      document.removeEventListener('keydown', onKey, true);
      pad.remove();
      // Done with nothing in it: nothing to keep.
      if (result && result !== 'remove' && !result.c.some(r => r.some(v => String(v).trim()))) result = sheet ? 'remove' : null;
      if (result && result !== 'remove' && moves && moves.length && onMoves) { try { onMoves(moves); } catch (e) { /* the others just don't follow */ } }
      resolve(result && result !== 'remove' ? cleanSheet(refsToIds(result)) : result);
    }

    draw();
    setTimeout(() => select(0, 0), 30);
  });
}
