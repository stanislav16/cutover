/* ---------- Automatic backup, outside the browser's own data ---------- */
// Files: cutover-<notebook>-latest.json, one per day, and "before" copies when a newer file had to make room.
// The notebook part comes from its salt, so two notebooks in one folder never overwrite each other.
const BK_DAYS = 14, BK_NAME = /^cutover-[a-z0-9]{1,6}-(latest|\d{4}-\d\d-\d\d|before-\d{8}-\d{6})\.json$/;
const bkId = p => p.salt.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toLowerCase();
const bkDay = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-');
const bkTime = (d = new Date()) => bkDay(d).replace(/-/g, '') + '-' + [d.getHours(), d.getMinutes(), d.getSeconds()].map(x => String(x).padStart(2, '0')).join('');
const bkParse = t => { try { const p = JSON.parse(t); return p.app === 'cutover' && p.ct && p.salt ? p : null; } catch { return null; } };
const bkOld = (names, id) => names.filter(n => new RegExp(`^cutover-${id}-\\d{4}-\\d\\d-\\d\\d\\.json$`).test(n)).sort().slice(0, -BK_DAYS);
// store: { list(), read(name), write(name, text), remove(name) }. read gives null when there is no such file.
async function bkPut(store, p, now = new Date()) {
  const id = bkId(p), latest = `cutover-${id}-latest.json`, text = JSON.stringify(p), there = await store.read(latest), old = there && bkParse(there);
  if (old && (old.rev || 0) > p.rev) await store.write(`cutover-${id}-before-${bkTime(now)}.json`, there);
  await store.write(latest, text); await store.write(`cutover-${id}-${bkDay(now)}.json`, text);
  for (const n of bkOld(await store.list(), id)) await store.remove(n);
}
async function bkLatest(store) { const out = []; for (const n of (await store.list()).filter(n => /-latest\.json$/.test(n))) { const p = bkParse(await store.read(n) || ''); if (p) out.push(p); } return out; }
const bkFolder = dir => ({
  async list() { const out = []; for await (const [n, f] of dir.entries()) if (f.kind === 'file' && BK_NAME.test(n)) out.push(n); return out; },
  async read(n) { try { return await (await (await dir.getFileHandle(n)).getFile()).text(); } catch (e) { if (e.name === 'NotFoundError') return null; throw e; } },
  async write(n, t) { const w = await (await dir.getFileHandle(n, { create: true })).createWritable(); try { await w.write(t); await w.close(); } catch (e) { try { await w.abort(); } catch {} throw e; } },
  remove: n => dir.removeEntry(n)
});
// The Mac app writes the files itself, see mac/main.swift
const bkBridge = post => ({ list: async () => (await post({ op: 'list' })).filter(n => BK_NAME.test(n)), read: async n => await post({ op: 'read', name: n }) ?? null, write: (n, t) => post({ op: 'write', name: n, text: t }), remove: n => post({ op: 'remove', name: n }) });
if (typeof module !== 'undefined' && module) module.exports = { BK_NAME, bkId, bkDay, bkOld, bkPut, bkParse, bkLatest };
