// Turns library.txt into tasks and searches them.
const LIB_V = { fo: 'forti', pa: 'palo', ju: 'junos', ci: 'cisco', ar: 'aruba', sp: 'sp', ve: 'velo', kv: 'kvm', es: 'esxi', any: 'any' };
// Not a change, but more than reading: it starts a debug, a capture or a tunnel.
const ACTIVE = /^(debug (?!dataplane packet-diag show)|test vpn |(monitor )?capture (?!.*\bstop\b)(?!CAP export)|diagnose debug (application|flow trace start|enable))/, riskOf = (cmd, r) => (!r || r === 'ro') && ACTIVE.test(cmd) ? 'act' : r;
// user: entries from the app. They may replace a task, and errors name the line in plain words. Returns the last task.
function addLibrary(text, list, { user } = {}) {
  let cat = '', cur = null, old = new Set(); const RISKS = { '!!': 'del', '!': 'dis', '~': 'chg' };
  text.split('\n').forEach((l, n) => {
    const bad = m => { throw Error(user ? `"${l.slice(0, 60)}": ${m}.` : `library.txt line ${n + 1}: ${m}`); };
    if (!l.trim() || l.startsWith('//')) return;
    if (l.startsWith('## ')) { cat = l.slice(3).trim(); return; }
    if (l.startsWith('= ')) {
      const [id, t, k] = l.slice(2).split('|').map(x => x.trim()); cur = list.find(x => x.id === id);
      if (user) { // never change the built-in task itself
        if (!/^[\w-]+$/.test(id)) bad('the id may only have letters, numbers and dashes'); if (!cur && !t) bad(`there is no task "${id}" to add to, so give it a title: "= ${id} | Title"`);
        const i = list.indexOf(cur), c = t ? { id, t, k: k || cur?.k || '', v: {}, cat: cat || cur?.cat } : structuredClone(cur); if (i < 0) list.push(c); else list[i] = c; cur = c; old = new Set(Object.values(c.v).flatMap(y => (y.cli || []).map(z => z.p + z.cmd))); return;
      }
      if (cur ? t : !t) bad(cur ? 'task exists already' : 'unknown task ' + id);
      if (!cur) list.push(cur = { id, t, k: k || '', v: {} }); cur.cat = cat; return;
    }
    const u = l.match(/^\?(any|\w\w) (.+)$/);
    if (u) { if (!LIB_V[u[1]]) bad('unknown vendor');
      u[2].split(' ;; ').forEach(x => { const [, p, c0] = x.trim().match(/^(?:\[([^\]]+)\] ?)?(.*)$/s), c = c0.replace(/\\n/g, '\n'), hit = (user ? [cur].filter(Boolean) : list).flatMap(t => t.v[LIB_V[u[1]]]?.cli || []).filter(z => p ? z.p === p && (!c || z.cmd === c) : !z.p && z.cmd === c); if (!hit.length) bad('not in the library: ' + x); hit.forEach(z => { z.u = true; }); }); return; }
    const m = l.match(/^(any|\w\w)([>*]?) (.+)$/), v = m && LIB_V[m[1]]; if (!v || !cur) bad(!user ? 'cannot read this line' : !cur ? 'start with a line like "= my-task | Title"' : `it has to start with a vendor code: ${Object.keys(LIB_V).join(', ')}`);
    const e = cur.v[v] ||= {};
    if (m[2] === '>') e.gui = m[3]; else if (m[2] === '*') e.note = e.note ? e.note + ' ' + m[3] : m[3];
    else m[3].split(' ;; ').forEach(x => {
      const [body, ...dd] = x.trim().split(' -- '), d = dd.join(' -- '), y = body.match(/^(?:\[([^\]]+)\] )?(!!|!|~)?(.+)$/s), g = y[3][0] === '@' ? y[3].slice(1).trim() : null, cmd = g !== null ? '' : y[3].replace(/\\n/g, '\n'); e.cli ||= [];
      if (user ? !old.has(y[1] + cmd) : /^s-/.test(cur.id) || !e.cli.some(z => z.cmd.trim() === cmd && z.p === y[1])) e.cli.push({ cmd, ...(g !== null ? { g } : {}), r: riskOf(cmd, RISKS[y[2]] || 'ro'), ...(y[1] ? { p: y[1] } : {}), ...(d ? { d } : {}) });
    });
  });
  if (user) return cur;
  list.forEach(t => Object.values(t.v).forEach(y => (y.cli || []).forEach(z => { z.r = riskOf(z.cmd, z.r); })));
  Object.values(LIB_V).forEach(v => { const all = list.flatMap(t => t.v[v]?.cli || []), un = new Set(all.filter(z => z.u).map(z => z.p + '|' + z.cmd)); all.forEach(z => { if (un.has(z.p + '|' + z.cmd)) z.u = true; }); });
  return list;
}
// Words that say nothing about the topic. Question words are used for the kind of answer, see "lookup" below.
const FILLER = new Set('how do does did i a an the to is are was be been am of on in at for by my me we our from with within and or but if so it its this that these those there here has have had can could should would will please check checking checked show showing shows see view get find finding list look looking locate tell give know want need which what where who when why command commands cli status currently current now used use uses using belongs belong belonging assigned assign part inside under into via any all some one specific certain particular device box line run running way see something someone'.split(' '));
const WEAK = new Set('add create new configure change remove delete set make traffic address name detail details information info open not work working problem issue coming properly'.split(' '));
const VENDOR_WORDS = { fortigate: 'forti', fortinet: 'forti', forti: 'forti', fortios: 'forti', palo: 'palo', alto: 'palo', paloalto: 'palo', panos: 'palo', 'pan-os': 'palo', juniper: 'junos', junos: 'junos', srx: 'junos', cisco: 'cisco', ios: 'cisco', nexus: 'cisco', nxos: 'cisco', 'nx-os': 'cisco', asa: 'cisco', catalyst: 'cisco', aruba: 'aruba', 'aos-cx': 'aruba', silver: 'sp', peak: 'sp', silverpeak: 'sp', edgeconnect: 'sp', velocloud: 'velo', velo: 'velo' };
const SAME = ['interface port intf nic', 'vrf segment', 'restart reboot reload', 'license licence', 'tunnel vpn ipsec', 'failover switchover', 'wifi wireless wlan', 'capture sniffer tcpdump pcap', 'firmware software image version release', 'config configuration', 'kill clear reset flush', 'acl policy rule', 'certificate cert', 'bandwidth throughput utilization usage load', 'neighbor peer', 'advertised advertise sent send sending announced exported', 'received receive receiving learned accepted', 'blocked denied deny dropped drop', 'error crc', 'optic sfp transceiver light fibre fiber', 'translated translation nat xlate', 'down failed offline', 'mac hwaddr', 'temperature temp', 'saved save', 'add create new configure', 'remove delete', 'connected plugged attached'].map(x => x.split(' '));
const PHRASES = [[/\b(line|link|circuit) (is )?(full|saturated)\b/g, 'bandwidth'], [/\bglobal[- ]protect\b/g, 'globalprotect'], [/\b(routing[- ]instances?|virtual[- ]routers?|logical[- ]routers?|routing[- ]tables? name)\b/g, 'vrf'], [/\b(port[- ]?channels?|ether[- ]?channels?|link[- ]aggregation|aggregated? (interface|ethernet)s?|bond)\b/g, 'lag'], [/\bspanning[- ]tree\b/g, 'stp'], [/\bneighbours?\b/g, 'neighbor'], [/\bmac[- ]?addr(ess(es)?)?\b/g, 'mac'], [/\bip[- ]?addr(ess(es)?)?\b/g, 'ip'], [/\baccess[- ]lists?\b/g, 'acl'], [/\bhigh[- ]availability\b/g, 'ha'], [/\bdefault gateway\b/g, 'default route'], [/\blog(ged)? ?in\b/g, 'login'], [/\bshut(ting)?[- ]down\b/g, 'shutdown']];
const norm = s => PHRASES.reduce((x, [a, b]) => x.replace(a, b), s.toLowerCase());
const wordsOf = s => s.toLowerCase().split(/[^a-z0-9.+-]+/).map(w => w.replace(/^[.-]+|[.-]+$/g, '')).filter(Boolean), partsOf = s => wordsOf(s).flatMap(w => w.includes('-') ? [w, ...w.split('-').filter(Boolean)] : [w]);
const stem = w => w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w, tokens = s => [...new Set([...partsOf(s), ...partsOf(norm(s))].map(stem))];
function near(a, b) { // one wrong, missing, extra or swapped letter
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
// Takes real values out of the question: "which vrf is ge-0/0/1 in" becomes "which vrf is interface in" and interface = ge-0/0/1.
function questionValues(q) {
  const v = {}, put = (keys, x, word) => { keys.forEach(k => { v[k] ||= x; }); return ` ${word} `; };
  let t = ` ${q} `.replace(/\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b|\b[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}\b/gi, m => put(['mac'], m, 'mac'))
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\/\d{1,2}\b/g, m => put(['prefix', 'dst_net'], m, 'prefix'))
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, m => { put(['dst_net'], m + '/32', ''); return put(['src_ip', 'dst_ip', 'peer_ip', 'search'], m, 'ip'); })
    .replace(/(^|\s)((?:(?:[gx]e|et|ae|reth|irb|st0|lo0?|fxp|em|me)-?\d*(?:\/\d+)*(?:\.\d+)?|(?:gi|te|fa|eth|hu|fo|twe|po|tu|vl|gigabitethernet|tengigabitethernet|fastethernet|ethernet|port-?channel|loopback|tunnel|vlan)\s?\d+(?:\/\d+)*(?:\.\d+)?|(?:port|wan|lan|dmz|lag)\d+|\d+\/\d+(?:\/\d+)?))(?=[\s?,]|$)/gi, (m, a, b) => /\d/.test(b) && !/^(vlan|tunnel) \d/i.test(b) && !/^st\b/i.test(b) ? a + put(['interface'], b, 'interface') : m)
    .replace(/\bvlan\s+(\d{1,4})\b/gi, (m, a) => put(['vlan_id'], a, 'vlan'))
    .replace(/\b(vrf|routing[- ]instance|virtual[- ]router)\s+(?:named |called )?([A-Za-z0-9_-]*(?:[A-Z_]|\d)[A-Za-z0-9_-]*)(?=[\s?,]|$)/g, (m, a, b) => put(['vrf', 'vr'], b, 'vrf'));
  return { v, t: t.trim().replace(/\s+/g, ' ') };
}
const SPELL = ['spanning', 'neighbor', 'address', 'instance', 'channel', 'routing', 'virtual', 'aggregation', 'interface'];
const ACTION = new Set('kill clear reset flush restart reboot reload add create remove delete shut shutdown enable disable bounce save commit copy upload download upgrade install test configure change replace activate restore roll rollback'.split(' '));
const INDEX = new WeakMap();
function indexOf(x) { let e = INDEX.get(x); if (!e) INDEX.set(x, e = { T: tokens(x.t), O: partsOf(norm(x.t)).map(stem), K: tokens(x.k || ''), C: Object.fromEntries(Object.entries(x.v).map(([v, y]) => [v, new Set(tokens([y.gui || '', y.note || '', ...(y.cli || []).map(z => `${z.p || ''} ${z.g || ''} ${z.d || ''} ${z.cmd.replace(/[{}_]/g, ' ')}`)].join(' ')))])) }); return e; }
// How well a word fits a list of words: whole word 1, start of a word .75.
const fits = (w, L) => L.includes(w) ? 1 : w.length > 2 && L.some(y => y.startsWith(w)) ? .75 : 0;
// Returns { hits, exact, vendors, words, values }. The best match comes first. exact is false when some words were not found.
function searchTasks(q, list, vendors = [], notes = {}) { q = q.slice(0, 300);
  const { v: values, t: text } = questionValues(q), raw = wordsOf(norm(wordsOf(text).map(w => w.length > 5 && SPELL.find(y => y !== w && stem(w) !== y && near(stem(w), y)) || w).join(' '))), named = [...new Set(raw.map(w => VENDOR_WORDS[w]).filter(Boolean))], vs = named.length ? named : vendors;
  let words = raw.filter(w => !VENDOR_WORDS[w]); const useful = words.filter(w => !FILLER.has(w)); if (useful.length) words = useful; words = [...new Set(words.map(stem))];
  // "find", "which" and "why" ask for one fact. A bare topic asks for the whole overview.
  const lookup = /\b(find|which|what|where|who|why|when|locate|look up)\b|\?/i.test(q);
  // Something is wrong: the answers that find the cause step by step come first.
  const trouble = /\b(why|cannot|can'?t|not|no|nobody|down|missing|stuck|fails?|failing|problem|issue|keeps?|offline)\b/i.test(q);
  const pool = list.filter(x => !vs.length || x.v.any || vs.some(v => x.v[v])).map(x => { const e = indexOf(x); return { x, T: e.T, O: e.O, K: notes[x.id] ? [...e.K, ...tokens(notes[x.id])] : e.K, C: Object.entries(e.C).filter(([v]) => !vs.length || vs.includes(v) || v === 'any').map(z => z[1]) }; });
  if (!words.length) return { hits: pool.map(p => p.x), exact: true, vendors: vs, words, asked: words, values };
  const level = (w, p) => { const t = fits(w, p.T), k = fits(w, p.K); return Math.max(10 * t, 7 * k, p.C.some(c => c.has(w)) ? 3 : 0); };
  const known = w => pool.some(p => level(w, p)), vocab = [...new Set(pool.flatMap(p => [...p.T, ...p.K]))];
  const terms = words.map(w => {
    const syn = (SAME.find(g => g.includes(w)) || []).filter(z => z !== w), typo = !known(w) && !syn.some(known) && w.length > 3 ? vocab.filter(y => y.length > 3 && near(w, y)) : [];
    const hit = p => Math.max(level(w, p), ...syn.map(z => .8 * level(z, p)), ...typo.map(z => .6 * level(z, p)));
    const df = pool.filter(p => hit(p) >= 5).length;
    return { w, all: [w, ...syn, ...typo], hit, weight: (WEAK.has(w) ? .3 : 1) * (1 + Math.log(1 + pool.length / (1 + df)) / 3), found: known(w) || syn.some(known) || typo.length > 0 };
  });
  // "vrf of an interface" wants the vrf. "interface vrf" wants the vrf too.
  const at = w => raw.map(stem).indexOf(w), two = terms.filter(t => !WEAK.has(t.w)).slice(0, 2), wanted = two.length < 2 || ACTION.has(two[0].w) ? two[0] : at(two[1].w) - at(two[0].w) === 1 ? two[1] : two[0];
  const total = terms.reduce((n, t) => n + t.weight, 0), typed = q.toLowerCase().trim().replace(/\s+/g, ' ');
  const scored = pool.map(p => {
    let score = 0, got = 0; terms.forEach(t => { const s = t.hit(p); if (s) { got += t.weight * (s >= 5 ? 1 : .6); score += s * t.weight; } });
    if (!score) return { x: p.x, score: 0 };
    score = score / total * (got / total) ** 2;
    const core = p.O.filter(w => !FILLER.has(w)), inTitle = core.filter(w => terms.some(t => t.all.some(z => w === z || (z.length > 2 && w.startsWith(z))))), full = core.filter(w => terms.some(t => t.all.includes(w))).length; score *= 1 + .35 * (inTitle.length + full) / 2 / (core.length || 1);
    const ask = p.x.id?.startsWith('q-'); if (ask) score *= ACTION.has(raw.find(w => !FILLER.has(w))) ? .75 : !lookup ? (terms.length > 1 ? 1.12 : 1) : terms.length < 2 && /^(which|what|where)/i.test(p.x.t) ? 1.6 : 1.3; if (/\bwhy\b/i.test(q) && /^why/i.test(p.x.t)) score *= 1.5; else if (trouble && /^s-/.test(p.x.id) && /^why/i.test(p.x.t)) score *= 1.35; if (!ask && !lookup && terms.length < 2) score *= 1.3;
    if (wanted && inTitle[0] && wanted.all.includes(inTitle[0])) score *= 1.15;
    if (typed.length > 7 && Object.entries(p.x.v).some(([v, y]) => (!vs.length || vs.includes(v)) && (y.cli || []).some(z => z.cmd.toLowerCase().startsWith(typed)))) score *= Object.values(p.x.v).some(y => (y.cli || []).some(z => z.cmd.toLowerCase() === typed)) ? 2.5 : 1.6;
    return { x: p.x, score, cover: terms.reduce((n, t) => n + (t.hit(p) >= 5 ? t.weight : 0), 0) / total };
  }).filter(s => s.score).sort((a, b) => b.score - a.score), top = scored[0]?.score || 0;
  return { hits: scored.filter(s => s.score > top * .28).map(s => s.x), cover: scored[0]?.cover || 0, exact: terms.every(t => t.found), vendors: vs, words: [...new Set(terms.flatMap(t => t.all))], asked: words, values };
}
// The commands of one card that fit the question best, for cards that are too long to show whole.
function bestCommands(cli, words, asked = words) {
  const w = asked.filter(x => !WEAK.has(x)); if (!w.length) return [];
  const s = cli.map(z => { const L = tokens(`${z.p || ''} ${z.d || ''} ${z.cmd.replace(/[{}_]/g, ' ')}`); return { z, n: w.filter(x => L.includes(x) || (SAME.find(g => g.includes(x)) || []).some(y => L.includes(y))).length }; }), top = Math.max(0, ...s.map(x => x.n));
  const l = s.filter(x => x.n === top); return top && l.length <= Math.max(3, cli.length / 3) ? l.slice(0, 3).map(x => x.z) : [];
}
if (typeof module !== 'undefined' && module) module.exports = { addLibrary, searchTasks, bestCommands, questionValues };
// Only our own words, so a client text with "constructor" or "toString" finds nothing.
[LIB_V, VENDOR_WORDS].forEach(o => Object.setPrototypeOf(o, null));
