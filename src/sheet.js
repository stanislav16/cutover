/* ---------- Read a client's Excel or CSV file ---------- */
// Gives [{ name, rows: [[text]], hidden }]. Merged cells are repeated, so every row stands on its own.
const shAttr = (t, n) => unEsc((t.match(new RegExp(`\\s${n}="([^"]*)"`)) || [])[1] ?? '');
const shCol = r => { let n = 0; for (const c of r.replace(/[^A-Z]/gi, '').toUpperCase()) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
async function shUnzip(buf) {
  const d = new DataView(buf), u = new Uint8Array(buf); let e = buf.byteLength - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error('This is not a complete Excel file.');
  const files = {}; let p = d.getUint32(e + 16, true);
  for (let i = d.getUint16(e + 10, true); i > 0 && d.getUint32(p, true) === 0x02014b50; i--) { const n = d.getUint16(p + 28, true); files[new TextDecoder().decode(u.subarray(p + 46, p + 46 + n)).replace(/^\//, '')] = { m: d.getUint16(p + 10, true), c: d.getUint32(p + 20, true), s: d.getUint32(p + 24, true), o: d.getUint32(p + 42, true) }; p += 46 + n + d.getUint16(p + 30, true) + d.getUint16(p + 32, true); }
  return async name => { const f = files[name]; if (!f) return ''; if (f.s > 8e7) throw Error('This file is too big.'); const a = f.o + 30 + d.getUint16(f.o + 26, true) + d.getUint16(f.o + 28, true), raw = u.slice(a, a + f.c); if (f.m !== 0 && f.m !== 8) throw Error('This Excel file is packed in a way I cannot read.');
    const out = f.m ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : raw; return new TextDecoder().decode(out).replace(/<(\/?)[A-Za-z][\w.-]*:(?=[A-Za-z])/g, '<$1'); };
}
async function shXlsx(buf) {
  const get = await shUnzip(buf), wb = await get('xl/workbook.xml'); if (!wb) throw Error('There is no Excel sheet in this file.');
  const text = x => unEsc([...x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => m[1]).join('')).replace(/_x000D_/g, '').replace(/\r\n?/g, '\n');
  const strings = [...(await get('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => text(m[1] || '')), st = await get('xl/styles.xml'), rel = await get('xl/_rels/workbook.xml.rels');
  const custom = Object.fromEntries([...st.matchAll(/<numFmt\s[^>]*>/g)].map(m => [shAttr(m[0], 'numFmtId'), shAttr(m[0], 'formatCode')])), dateFmt = id => (+id >= 14 && +id <= 22) || /[dmyh]/i.test((custom[id] || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '').replace(/general/i, ''));
  const isDate = [...((st.match(/<cellXfs[\s\S]*?<\/cellXfs>/) || [''])[0]).matchAll(/<xf\s[^>]*>/g)].map(m => dateFmt(shAttr(m[0], 'numFmtId'))), base = /date1904="(1|true)"/.test(wb) ? 24107 : 25569;
  const target = Object.fromEntries([...rel.matchAll(/<Relationship\s[^>]*>/g)].map(m => [shAttr(m[0], 'Id'), shAttr(m[0], 'Target')])), out = [];
  for (const m of wb.matchAll(/<sheet\s[^>]*>/g)) {
    const t = target[(m[0].match(/\s(?:\w+:)?id="([^"]*)"/) || [])[1]]; if (!t) continue; const x = await get(t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '')), rows = []; let hidden = 0, r = -1; if (!/<sheetData/.test(x)) continue;
    for (const q of x.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      r = shAttr(q[1], 'r') ? +shAttr(q[1], 'r') - 1 : r + 1; if (r > 5000) break; const row = rows[r] = []; let c = -1;
      for (const z of (q[2] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { const ref = shAttr(z[1], 'r'), ty = shAttr(z[1], 't'), b = z[2] || '', v = unEsc((b.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/) || [])[1] ?? ''); c = ref ? shCol(ref) : c + 1; if (c > 200) break;
        row[c] = (ty === 's' ? strings[+v] ?? '' : ty === 'inlineStr' ? text(b) : ty === 'b' ? (v === '1' ? 'yes' : 'no') : ty === 'str' || ty === 'e' ? v : v === '' ? '' : isDate[+shAttr(z[1], 's') || 0] && isFinite(+v) ? new Date(Math.round((+v - base) * 864e5)).toISOString().slice(0, 10) : String(+v)).trim(); }
      if (/\shidden="(1|true)"/.test(q[1]) && row.some(Boolean)) hidden++;
    }
    for (const g of x.matchAll(/<mergeCell\s[^>]*>/g)) { const [a, b] = shAttr(g[0], 'ref').split(':'); if (!b) continue; const r0 = +a.replace(/\D/g, '') - 1, r1 = Math.min(+b.replace(/\D/g, '') - 1, rows.length - 1), c0 = shCol(a), c1 = Math.min(shCol(b), 200), v = rows[r0]?.[c0]; if (v) for (let i = r0; i <= r1; i++) for (let j = c0; j <= c1; j++) (rows[i] ||= [])[j] = v; }
    out.push({ name: shAttr(m[0], 'name') || 'Sheet', off: /state="(hidden|veryHidden)"/.test(m[0]), hidden, rows: shFull(rows) });
  }
  return out;
}
const shFull = rows => { const w = rows.reduce((n, r) => Math.max(n, r?.length || 0), 0); return Array.from(rows, r => Array.from({ length: w }, (_, i) => String(r?.[i] ?? '').trim())); };
function shCsv(text) {
  let t = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), sep = (t.match(/^sep=(.)\n/i) || [])[1]; if (sep) t = t.replace(/^.*\n/, '');
  if (!sep) { const plain = t.replace(/"(?:[^"]|"")*"/g, '').split('\n').filter(l => l.trim()).slice(0, 20), n = c => plain.filter(l => l.includes(c)).length * 1000 + plain.reduce((s, l) => s + l.split(c).length - 1, 0); sep = ['\t', ';', ',', '|'].map(c => [n(c), c]).sort((a, b) => b[0] - a[0])[0][1]; }
  const rows = [[]]; let cur = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"' && !cur.trim()) { q = true; cur = ''; } else if (c === sep) { rows.at(-1).push(cur); cur = ''; } else if (c === '\n') { rows.at(-1).push(cur); cur = ''; rows.push([]); } else cur += c; }
  rows.at(-1).push(cur); while (rows.length && !rows.at(-1).some(x => x.trim())) rows.pop(); return shFull(rows);
}
// Web tables, which some systems save as .xls, and tables in Word files
function shTable(html, R, C, text, span) {
  const rows = []; [...html.matchAll(R)].forEach((q, y) => { const row = rows[y] ||= []; let x = 0; for (const z of q[2].matchAll(C)) { while (row[x] !== undefined) x++; const v = text(z[2]), [w, h] = span(z[1], z[2]); if (h === 0) { for (let i = 0; i < w; i++) row[x + i] = rows[y - 1]?.[x + i] ?? ''; } else for (let j = 0; j < Math.min(h, 500); j++) for (let i = 0; i < Math.min(w, 50); i++) (rows[y + j] ||= [])[x + i] = v; x += w; } }); return shFull(rows).filter(r => r.some(Boolean));
}
const shHtml = t => [...t.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, '').matchAll(/<table\b[\s\S]*?<\/table>/gi)].map((m, i) => ({ name: `Table ${i + 1}`, off: false, hidden: 0, rows: shTable(m[0], /<tr\b([^>]*)>([\s\S]*?)(?=<tr\b|<\/table|<\/tr)/gi, /<t[dh]\b([^>]*)>([\s\S]*?)(?=<t[dh]\b|<\/t[dh]|$)/gi, z => unEsc(z.replace(/<br\b[^>]*>|<\/(p|div|li)>/gi, '\n').replace(/<[^>]*>/g, '')).replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(), a => [+(a.match(/colspan\s*=\s*"?(\d+)/i) || [0, 1])[1], +(a.match(/rowspan\s*=\s*"?(\d+)/i) || [0, 1])[1] || 1]) }));
async function shDocx(get) {
  const x = await get('word/document.xml'), line = z => unEsc(z.replace(/<tab\b[^>]*>/g, '\t').replace(/<br\b[^>]*>|<\/p>/g, '\n').replace(/<[^>]*>/g, '')).trim(), l = [...x.matchAll(/<tbl>[\s\S]*?<\/tbl>/g)].map((m, i) => ({ name: `Table ${i + 1}`, off: false, hidden: 0, rows: shTable(m[0], /<tr\b([^>]*)>([\s\S]*?)<\/tr>/g, /<tc\b([^>]*)>([\s\S]*?)<\/tc>/g, line, (_, z) => [+(z.match(/<gridSpan\b[^>]*val="(\d+)"/) || [0, 1])[1], /<vMerge\b(?![^>]*restart)/.test(z) ? 0 : 1]) }));
  const rest = shFull(line(x.replace(/<tbl>[\s\S]*?<\/tbl>/g, '')).split('\n').filter(z => z.trim()).map(z => [z])); if (rest.length) l.push({ name: 'Text', off: false, hidden: 0, rows: rest }); return l;
}
async function readSheets(name, buf) {
  const u = new Uint8Array(buf); if (!u.length) throw Error('This file is empty.'); if (u.length > 2e7) throw Error('This file is too big.');
  if (u[0] === 0x50 && u[1] === 0x4b) { const get = await shUnzip(buf), l = (await get('word/document.xml') ? await shDocx(get) : await shXlsx(buf)).filter(s => s.rows.some(r => r.some(Boolean))); if (!l.length) throw Error('There is nothing in this file.'); return l.sort((a, b) => a.off - b.off); }
  if (u[0] === 0xd0 && u[1] === 0xcf) throw Error('This is an old .xls file, or it has a password. Open it in Excel and save it as .xlsx without a password.'); if (/\.(pdf|doc|png|jpe?g|zip|msg)$/i.test(name) || (u[0] === 0x25 && u[1] === 0x50)) throw Error('Only Excel (.xlsx), CSV and Word (.docx) files can be read here.');
  let t; if ((u[0] === 0xff && u[1] === 0xfe) || (u[0] === 0xfe && u[1] === 0xff)) t = new TextDecoder(u[0] === 0xff ? 'utf-16le' : 'utf-16be').decode(buf); else try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { t = new TextDecoder('windows-1252').decode(buf); }
  if (t.includes('\0')) throw Error('Only Excel (.xlsx), CSV and Word (.docx) files can be read here.'); if (/<table\b/i.test(t)) { const l = shHtml(t).filter(s => s.rows.length); if (l.length) return l; } const rows = typeof rqText === 'function' ? rqText(t) : shCsv(t); if (!rows.length) throw Error('There is nothing in this file.'); return [{ name, off: false, hidden: 0, rows }];
}
