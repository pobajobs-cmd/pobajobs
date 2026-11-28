// Spreadsheets: a small grid of cells inside a note (so it's on the board as a card, and in the
// lists), with sums and other formulas like a spreadsheet app. Saved in the note as
//   <div data-sheet='{"v":1,"c":[["Item","Cost"],["Paint","12.50"],["Total","=SUM(B2:B3)"]],"h":1,"f":{"B":"gbp"}}'></div>
// c is the rows of cells as typed (a formula starts with =), h: 1 when the first row is a heading,
// f the formats (0.10.0): "B" a whole column, "B3" one cell, each a few words from FMT below.
// Copy cells in Excel, Numbers or Google Sheets and paste them into any cell; a CSV file opens too.
//
// Formulas: + - * / ^ (power) & (join text) % and comparisons (= <> < > <= >=), cells like B3 or
// $B$3, ranges like B2:B9, and SUM AVERAGE (AVG) MIN MAX COUNT COUNTA PRODUCT ROUND ABS SQRT
// IF AND OR NOT CONCAT LEN UPPER LOWER, SUMIF COUNTIF and HYPERLINK. Problems show as #REF!
// #DIV/0! #NAME? #VALUE! #CYCLE!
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

const MAX_ROWS = 300, MAX_COLS = 26, MAX_CELL = 1000;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const colName = i => String.fromCharCode(65 + i);

// ---------- Ticks, formats, links, other posts ----------

export const isTick = s => /^\[[ xX]?\]$/.test(String(s ?? '').trim());
export const isTicked = s => /^\[[xX]\]$/.test(String(s ?? '').trim());

const FMT_NUM = ['gbp', 'usd', 'eur', 'dp2', 'int', 'pct'];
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
  return { ...sheet, c: sheet.c.map(row => row.map(v => (typeof v === 'string' && v.startsWith('=') ? mapRefs(v, fn) : v))) };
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

class SheetError { constructor(code) { this.code = code; } toString() { return this.code; } }
const E = code => new SheetError(code);
const isErr = v => v instanceof SheetError;
const cmpOps = { '=': (x, y) => x === y, '<>': (x, y) => x !== y, '<': (x, y) => x < y, '>': (x, y) => x > y, '<=': (x, y) => x <= y, '>=': (x, y) => x >= y };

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
      try { v = run(s.slice(1)); } catch (e) { v = isErr(e) ? e : E('#VALUE!'); }
      busy.delete(key);
    } else if (isTick(s)) v = isTicked(s);
    else {
      const n = numberOf(s);
      v = n == null ? s : n;
    }
    memo.set(key, v);
    return v;
  }

  // Another post's sheet (read through ctx, so a loop between posts stops with #CYCLE!).
  function other(key) {
    const hit = source.get(key);
    if (!hit || !hit.sheet) throw E('#REF!');
    let ev = ctx.cache.get(hit.id);
    if (!ev) { ev = evaluate(hit.sheet, ctx); ctx.cache.set(hit.id, ev); }
    return (r, k) => {
      if (ctx.stack.has(hit.id)) return E('#CYCLE!');
      ctx.stack.add(hit.id);
      try { return ev.value(r, k); } finally { ctx.stack.delete(hit.id); }
    };
  }

  // ----- reading a formula -----
  function run(src) {
    const toks = tokens(src);
    let i = 0;
    const peek = () => toks[i], next = () => toks[i++];
    const want = t => { if (peek()?.t !== t) throw E('#VALUE!'); return next(); };
    const parseCmp = () => {
      let a = parseJoin();
      while (peek()?.t === 'cmp') { const op = next().v, b = parseJoin(); a = compare(op, a, b); }
      return a;
    };
    const parseJoin = () => {
      let a = parseAdd();
      while (peek()?.t === '&') { next(); const b = parseAdd(); a = text(scalar(a)) + text(scalar(b)); }
      return a;
    };
    const parseAdd = () => {
      let a = parseMul();
      while (peek()?.t === '+' || peek()?.t === '-') { const op = next().t, b = parseMul(); a = arith(op, a, b); }
      return a;
    };
    const parseMul = () => {
      let a = parsePow();
      while (peek()?.t === '*' || peek()?.t === '/') { const op = next().t, b = parsePow(); a = arith(op, a, b); }
      return a;
    };
    const parsePow = () => {
      const a = parseUnary();
      if (peek()?.t === '^') { next(); return arith('^', a, parsePow()); }
      return a;
    };
    const parseUnary = () => {
      if (peek()?.t === '-') { next(); return arith('*', -1, parseUnary()); }
      if (peek()?.t === '+') { next(); return parseUnary(); }
      let v = parseAtom();
      while (peek()?.t === '%') { next(); v = arith('/', v, 100); }
      return v;
    };
    const parseAtom = () => {
      const t = next();
      if (!t) throw E('#VALUE!');
      if (t.t === 'num') return t.v;
      if (t.t === 'str') return t.v;
      if (t.t === '(') { const v = parseCmp(); want(')'); return v; }
      if (t.t === 'range') return { range: t.v, get: value };
      if (t.t === 'ref') return value(t.v.r, t.v.c);
      if (t.t === 'xref') { const get = other(t.v.key); return t.v.one ? get(t.v.r0, t.v.c0) : { range: t.v, get }; }
      if (t.t === 'name') {
        if (peek()?.t !== '(') { if (t.v === 'TRUE') return true; if (t.v === 'FALSE') return false; throw E('#NAME?'); }
        next();
        const args = [];
        if (peek()?.t !== ')') { args.push(parseCmp()); while (peek()?.t === ',') { next(); args.push(parseCmp()); } }
        want(')');
        return call(t.v, args);
      }
      throw E('#VALUE!');
    };
    const v = parseCmp();
    if (i < toks.length) throw E('#VALUE!');
    return scalar(v);
  }

  function tokens(src) {
    const out = [];
    let i = 0;
    const re = {
      space: /^\s+/, num: /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i, str: /^"((?:[^"]|"")*)"/,
      xref: /^(?:'((?:[^']|'')+)'|([A-Za-z_][\w.]*))!\$?([A-Z])\$?(\d{1,4})(?::\$?([A-Z])\$?(\d{1,4}))?/i,
      range: /^\$?([A-Z])\$?(\d{1,4}):\$?([A-Z])\$?(\d{1,4})/i, ref: /^\$?([A-Z])\$?(\d{1,4})(?![A-Z0-9(])/i,
      name: /^[A-Z][A-Z0-9.]*/i, cmp: /^(<>|<=|>=|=|<|>)/,
    };
    const span = (c1, r1, c2, r2) => {
      const a = { c: c1.toUpperCase().charCodeAt(0) - 65, r: +r1 - 1 }, b = { c: c2.toUpperCase().charCodeAt(0) - 65, r: +r2 - 1 };
      return { r0: Math.min(a.r, b.r), r1: Math.max(a.r, b.r), c0: Math.min(a.c, b.c), c1: Math.max(a.c, b.c) };
    };
    while (i < src.length) {
      const s = src.slice(i);
      let m;
      if ((m = re.space.exec(s))) { i += m[0].length; continue; }
      if ((m = re.xref.exec(s))) {
        const key = m[1] != null ? m[1].replace(/''/g, "'") : m[2];
        out.push({ t: 'xref', v: { key, one: !m[5], ...span(m[3], m[4], m[5] || m[3], m[6] || m[4]) } });
        i += m[0].length; continue;
      }
      if ((m = re.num.exec(s))) { out.push({ t: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue; }
      if ((m = re.str.exec(s))) { out.push({ t: 'str', v: m[1].replace(/""/g, '"') }); i += m[0].length; continue; }
      if ((m = re.range.exec(s))) { out.push({ t: 'range', v: span(m[1], m[2], m[3], m[4]) }); i += m[0].length; continue; }
      if ((m = re.ref.exec(s))) { out.push({ t: 'ref', v: { c: m[1].toUpperCase().charCodeAt(0) - 65, r: +m[2] - 1 } }); i += m[0].length; continue; }
      if ((m = re.name.exec(s))) { out.push({ t: 'name', v: m[0].toUpperCase() }); i += m[0].length; continue; }
      if ((m = re.cmp.exec(s))) { out.push({ t: 'cmp', v: m[0] }); i += m[0].length; continue; }
      if ('+-*/^&%(),;'.includes(s[0])) { out.push({ t: s[0] === ';' ? ',' : s[0] }); i++; continue; }
      throw E('#VALUE!');
    }
    return out;
  }

  // The cells a range covers (an empty cell counts as nothing).
  function cellsOf(a) {
    const rg = a.range, out = [];
    for (let r = rg.r0; r <= rg.r1; r++) for (let k = rg.c0; k <= rg.c1; k++) out.push(a.get(r, k));
    return out;
  }
  const scalar = v => {
    if (v && v.range) { const { r0, c0, r1, c1 } = v.range; if (r0 === r1 && c0 === c1) v = v.get(r0, c0); else throw E('#VALUE!'); }
    if (isErr(v)) throw v;
    return v;
  };
  const num = v => {
    v = scalar(v);
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (v instanceof Link) v = v.text;
    if (v === '') return 0;
    const n = numberOf(v);
    if (n == null) throw E('#VALUE!');
    return n;
  };
  const text = v => (typeof v === 'number' ? fmt(v) : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : v instanceof Link ? v.text : String(v));
  function arith(op, a, b) {
    const x = num(a), y = num(b);
    if (op === '+') return x + y;
    if (op === '-') return x - y;
    if (op === '*') return x * y;
    if (op === '/') { if (y === 0) throw E('#DIV/0!'); return x / y; }
    return Math.pow(x, y);
  }
  function compare(op, a, b) {
    a = scalar(a); b = scalar(b);
    const both = typeof a === 'number' && typeof b === 'number';
    const x = both ? a : text(a).toLowerCase(), y = both ? b : text(b).toLowerCase();
    return cmpOps[op](x, y);
  }
  // Numbers among the arguments (ranges skip text, ticks and blanks, like a spreadsheet app).
  function nums(args) {
    const out = [];
    for (const a of args) {
      if (a && a.range) { for (const v of cellsOf(a)) { if (isErr(v)) throw v; if (typeof v === 'number') out.push(v); } }
      else out.push(num(a));
    }
    return out;
  }
  // SUMIF/COUNTIF's test: a value (TRUE, 5, "paid") or a comparison as text (">100", "<>paid").
  function matcher(crit) {
    const c0 = scalar(crit);
    if (typeof c0 === 'boolean') return v => v === c0;
    if (typeof c0 === 'number') return v => typeof v === 'number' && v === c0;
    const m = /^(<>|<=|>=|=|<|>)?(.*)$/s.exec(text(c0)), op = m[1] || '=', rhs = m[2];
    const n = numberOf(rhs), b = /^true$/i.test(rhs) ? true : /^false$/i.test(rhs) ? false : null;
    return v => {
      if (isErr(v)) return false;
      if (b != null && typeof v === 'boolean') return cmpOps[op](v, b);
      if (n != null && typeof v === 'number') return cmpOps[op](v, n);
      if (n != null && !m[1]) return false;
      return cmpOps[op](text(v).toLowerCase(), rhs.toLowerCase());
    };
  }
  function call(name, args) {
    const n = () => nums(args);
    switch (name) {
      case 'SUM': return n().reduce((s, x) => s + x, 0);
      case 'AVERAGE': case 'AVG': { const xs = n(); if (!xs.length) throw E('#DIV/0!'); return xs.reduce((s, x) => s + x, 0) / xs.length; }
      case 'MIN': { const xs = n(); return xs.length ? Math.min(...xs) : 0; }
      case 'MAX': { const xs = n(); return xs.length ? Math.max(...xs) : 0; }
      case 'COUNT': return n().length;
      case 'COUNTA': { let k = 0; for (const a of args) { if (a && a.range) k += cellsOf(a).filter(v => v !== '').length; else if (scalar(a) !== '') k++; } return k; }
      case 'PRODUCT': return n().reduce((s, x) => s * x, 1);
      case 'ROUND': { const x = num(args[0]), d = args[1] == null ? 0 : num(args[1]), p = Math.pow(10, d); return Math.round(x * p) / p; }
      case 'ABS': return Math.abs(num(args[0]));
      case 'SQRT': { const x = num(args[0]); if (x < 0) throw E('#VALUE!'); return Math.sqrt(x); }
      case 'IF': { const c = scalar(args[0]); const yes = typeof c === 'string' ? c !== '' : !!c; return yes ? (args[1] == null ? true : scalar(args[1])) : (args[2] == null ? false : scalar(args[2])); }
      case 'AND': return args.every(a => !!scalar(a));
      case 'OR': return args.some(a => !!scalar(a));
      case 'NOT': return !scalar(args[0]);
      case 'CONCAT': case 'CONCATENATE': return args.map(a => (a && a.range ? cellsOf(a).map(text).join('') : text(scalar(a)))).join('');
      case 'LEN': return text(scalar(args[0])).length;
      case 'UPPER': return text(scalar(args[0])).toUpperCase();
      case 'LOWER': return text(scalar(args[0])).toLowerCase();
      case 'SUMIF': case 'COUNTIF': {
        if (!args[0]?.range || args[1] == null) throw E('#VALUE!');
        const test = matcher(args[1]), where = cellsOf(args[0]);
        if (name === 'COUNTIF') return where.filter(test).length;
        const from = args[2]?.range ? cellsOf(args[2]) : where;
        let sum = 0;
        where.forEach((v, i) => { if (test(v)) { const x = from[i]; if (isErr(x)) throw x; if (typeof x === 'number') sum += x; } });
        return sum;
      }
      case 'HYPERLINK': {
        const url = urlOf(text(scalar(args[0])));
        if (!url) throw E('#VALUE!');
        return new Link(url, args[1] == null ? url : text(scalar(args[1])));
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
    // The same, formatted (money, decimals, %) when it's a number.
    shown(r, k) {
      const v = value(r, k), f = formatOf(sheet, r, k);
      if (typeof v === 'number' && f.some(t => FMT_NUM.includes(t))) return fmtNum(v, f);
      return plain(r, k);
    },
    link(r, k) { const v = value(r, k); return v instanceof Link ? v.url : urlOf(raw(r, k)); },
    isTick(r, k) { return isTick(raw(r, k)); },
    isNumber(r, k) { const v = value(r, k); return typeof v === 'number'; },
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
  const cur = f.includes('gbp') ? '£' : f.includes('usd') ? '$' : f.includes('eur') ? '€' : '';
  if (cur) return (n < 0 ? '-' : '') + cur + Math.abs(n).toLocaleString('en-GB', two);
  if (f.includes('dp2')) return n.toLocaleString('en-GB', two);
  if (f.includes('int')) return Math.round(n).toLocaleString('en-GB');
  if (f.includes('pct')) return (Math.round(n * 10000) / 100).toLocaleString('en-GB', { maximumFractionDigits: 2 }) + '%';
  return fmt(n);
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
  post: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/></svg>',
  file: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6M9 14l3 3 3-3"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
};
const FILLS = [['fy', 'Yellow'], ['fg', 'Green'], ['fr', 'Red'], ['fb', 'Blue'], ['fp', 'Purple'], ['fo', 'Orange']];

// Resolves with the sheet when you press Done, 'remove' to take it out, or null if you cancel.
// checklist: the note's checklist lines ([{ done, text }]), offered for a new spreadsheet.
export function openSheet({ sheet = null, title = 'Spreadsheet', saveFile, checklist = null, selfId = null } = {}) {
  return new Promise(resolve => {
    let s = refsToTitles(cleanSheet(sheet)) || blankSheet();
    const original = JSON.stringify(s);
    let sel = { r: 0, c: 0 }, colMode = false;
    const offerList = !sheet && checklist && checklist.length ? checklistRows(checklist) : null;
    const pad = document.createElement('div');
    pad.id = 'sheetpad';
    pad.innerHTML = `
      <header class="dhead"><button type="button" data-x="cancel">Cancel</button><h2>${esc(title)}</h2><button type="button" class="primary" data-x="done">Done</button></header>
      <div class="sbar"><span class="sref">A1</span><input class="sfx" placeholder="Type a value, or a formula like =SUM(B2:B6)" autocomplete="off" spellcheck="false" enterkeyhint="done"><a class="sopen" target="_blank" rel="noopener noreferrer" hidden>Open ↗</a></div>
      ${offerList ? `<div class="soffer"><span>Make it from the note's checklist? (${offerList.length} line${offerList.length === 1 ? '' : 's'}${offerList[0].length > 2 ? ', with prices' : ''})</span><button type="button" data-x="fromlist">Fill it in</button></div>` : ''}
      <div class="sgridwrap"><table class="sgrid"></table></div>
      <div class="sfmt" hidden>
        <div class="sfrow">
          <button type="button" data-f="b" title="Bold"><b>B</b></button><button type="button" data-f="i" title="Italic"><i>I</i></button><button type="button" data-f="s" title="Crossed out"><s>S</s></button>
          <span class="sep"></span>
          <button type="button" data-f="num:" title="As typed">123</button><button type="button" data-f="gbp" title="Pounds">£</button><button type="button" data-f="usd" title="Dollars">$</button><button type="button" data-f="eur" title="Euros">€</button><button type="button" data-f="dp2" title="Two decimals">0.00</button><button type="button" data-f="int" title="Whole number">0</button><button type="button" data-f="pct" title="Percent">%</button>
          <span class="sep"></span>
          <button type="button" data-f="al" title="Left">⇤</button><button type="button" data-f="ac" title="Centre">↔</button><button type="button" data-f="ar" title="Right">⇥</button>
        </div>
        <div class="sfrow">
          <button type="button" data-f="fill:" class="sw" title="No fill">✕</button>${FILLS.map(([t, n]) => `<button type="button" data-f="${t}" class="sw s${t}" title="${n}"></button>`).join('')}
          <label class="sfcol"><input type="checkbox"> Whole column</label>
        </div>
      </div>
      <div class="spick" hidden><header><button type="button" data-x="pickback">‹ Back</button><h3></h3><button type="button" data-x="pickclose">Close</button></header><div class="spbody"></div></div>
      <p class="shint">Tip: formulas start with =, like =B2*C2 or =SUM(D2:D9). [ ] makes a tick box. A cell from another post: 'Its title'!C8 (or From a post below).</p>
      <footer class="dtools">
        <button type="button" data-x="row" title="Add a row">${IC.row}<span>Row</span></button>
        <button type="button" data-x="col" title="Add a column">${IC.col}<span>Column</span></button>
        <button type="button" data-x="delrow" title="Delete the selected row">${IC.delrow}<span>Delete row</span></button>
        <button type="button" data-x="delcol" title="Delete the selected column">${IC.delcol}<span>Delete column</span></button>
        <span class="sep"></span>
        <button type="button" data-x="tick" title="A tick box here (or a column of them, if this cell has something in it)">${IC.tick}<span>Tick box</span></button>
        <button type="button" data-x="fmt" title="Money, decimals, bold, colours…">${IC.fmt}<span>Format</span></button>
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
      if (el.type === 'checkbox') return;
      el.value = s.c[r][c];
      el.select?.();
    });
    grid.addEventListener('input', e => {
      const el = e.target.closest('input[data-r]');
      if (!el) return;
      const r = +el.dataset.r, c = +el.dataset.c;
      if (el.type === 'checkbox') { s.c[r][c] = el.checked ? '[x]' : '[ ]'; fx.value = s.c[r][c]; refresh(); return; }
      s.c[r][c] = el.value.slice(0, MAX_CELL);
      fx.value = el.value;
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
    });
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
        shiftFormats(s, 'c', sel.c, 1);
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
      else if (x === 'row') { if (rows() < MAX_ROWS) { s.c.splice(sel.r + 1, 0, Array(cols()).fill('')); shiftFormats(s, 'r', sel.r + 1, 1); draw(); select(sel.r + 1, sel.c); } }
      else if (x === 'col') { if (cols() < MAX_COLS) { s.c.forEach(row => row.splice(sel.c + 1, 0, '')); shiftFormats(s, 'c', sel.c + 1, 1); draw(); select(sel.r, sel.c + 1); } }
      else if (x === 'delrow') { if (rows() > 1) { s.c.splice(sel.r, 1); shiftFormats(s, 'r', sel.r, -1); draw(); select(Math.min(sel.r, rows() - 1), sel.c); } }
      else if (x === 'delcol') { if (cols() > 1) { s.c.forEach(row => row.splice(sel.c, 1)); shiftFormats(s, 'c', sel.c, -1); draw(); select(sel.r, Math.min(sel.c, cols() - 1)); } }
      else if (x === 'head') { s.h = s.h ? 0 : 1; draw(); }
      else if (x === 'tick') addTick();
      else if (x === 'fmt') { fmtBar.hidden = !fmtBar.hidden; b.classList.toggle('on', !fmtBar.hidden); markFormats(); }
      else if (x === 'post') showPicker();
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
      resolve(result && result !== 'remove' ? cleanSheet(refsToIds(result)) : result);
    }

    draw();
    setTimeout(() => select(0, 0), 30);
  });
}
