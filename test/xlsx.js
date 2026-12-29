// Makes a small Excel file for the tests: xlsx([{ name, cells: { A1: 'text' }, merge: ['A1:B1'] }]) gives a Buffer. Not packed, so no library is needed.
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const out = [], dir = []; let at = 0;
  for (const [name, text] of files) { const n = Buffer.from(name), d = Buffer.from(text), h = Buffer.alloc(30), c = Buffer.alloc(46); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc(d), 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); h.copy(c, 16, 14, 28); c.writeUInt32LE(at, 42); out.push(h, n, d); dir.push(c, n); at += 30 + n.length + d.length; }
  const D = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(D.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...out, D, e]);
}
module.exports = sheets => {
  const num = r => { let n = 0; for (const c of r.replace(/\d/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n; };
  const ws = s => { const rows = {}; Object.keys(s.cells).forEach(r => { (rows[+r.replace(/\D/g, '')] ||= []).push(r); }); return `<worksheet><sheetData>${Object.keys(rows).map(Number).sort((a, b) => a - b).map(n => `<row r="${n}">${rows[n].sort((a, b) => num(a) - num(b)).map(r => s.cells[r] === '' ? `<c r="${r}"/>` : `<c r="${r}" t="inlineStr"><is><t>${esc(s.cells[r])}</t></is></c>`).join('')}</row>`).join('')}</sheetData>${s.merge ? `<mergeCells>${s.merge.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}</worksheet>`; };
  return zip([['xl/workbook.xml', `<workbook><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`], ['xl/_rels/workbook.xml.rels', `<Relationships>${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`], ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, ws(s)])]);
};
