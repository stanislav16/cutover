/* ---------- Check for updates ---------- */
// Only when the button is pressed. The page may reach these two addresses and no others, see build.mjs.
const UP_PAGE = 'https://github.com/stanislav16/cutover/releases/latest', UP_API = 'https://api.github.com/repos/stanislav16/cutover/releases/latest', UP_RAW = 'https://raw.githubusercontent.com/stanislav16/cutover/';
const upNewer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
// The version of a cutover.html, or '' when the file is something else
const upVersion = t => /^<!DOCTYPE html>/i.test(t) && t.includes('<title>Cutover</title>') && t.trimEnd().endsWith('</html>') ? (t.match(/const APP_VERSION = "(\d+(?:\.\d+){1,3})";/) || [])[1] || '' : '';
const upNotes = t => String(t || '').split(/\n\*\*Update\*\*/)[0].split('\n').map(l => l.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]{1,2}/g, '').trim()).filter(Boolean).map(l => l.startsWith('- ') ? { li: l.slice(2) } : { b: l });
async function upAsk(url, ms, get = fetch) {
  let r; try { r = await get(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(ms) }); } catch { throw Error('GitHub could not be reached. The network or the browser may block it.'); }
  if (r.status === 403 || r.status === 429) throw Error('GitHub has had too many questions from this network. Try again in an hour.'); if (!r.ok) throw Error(`GitHub answered with error ${r.status}.`); return r;
}
async function upCheck(have, get) {
  const d = await (await upAsk(UP_API, 20000, get)).json(), v = (/^v(\d+(?:\.\d+){1,3})$/.exec(d.tag_name || '') || [])[1], sum = (/^sha256:([0-9a-f]{64})$/.exec((d.assets || []).find(a => a.name === 'cutover.html')?.digest || '') || [])[1];
  if (!v) throw Error('The answer from GitHub was not understood.'); return { v, sum, fresh: upNewer(v, have), notes: upNotes(d.body) };
}
const upSum = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
async function upGet(up, get) {
  if (!up.sum) throw Error('This release has no checksum, so the file cannot be checked.');
  let b; try { b = await (await upAsk(`${UP_RAW}v${up.v}/dist/cutover.html`, 120000, get)).arrayBuffer(); } catch (e) { throw /^GitHub/.test(e.message) ? e : Error('The download stopped halfway. Try again.'); }
  if (await upSum(b) !== up.sum) throw Error('The download is not the same as the released file. Nothing was changed.');
  const text = new TextDecoder().decode(b); if (upVersion(text) !== up.v) throw Error('The download is not the version it should be. Nothing was changed.'); return { bytes: b, text };
}
// file: a handle from the browser. The old file stays as it is until the new one is written completely.
async function upWrite(file, bytes, sum) {
  const w = await file.createWritable(); try { await w.write(bytes); await w.close(); } catch (e) { try { await w.abort(); } catch {} throw e; }
  if (await upSum(await (await file.getFile()).arrayBuffer()) !== sum) throw Error('The file could not be read back correctly. Download it from GitHub instead.');
}
if (typeof module !== 'undefined' && module) module.exports = { UP_API, UP_RAW, upNewer, upVersion, upNotes, upCheck, upGet, upWrite, upSum };
