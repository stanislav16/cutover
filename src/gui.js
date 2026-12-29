// Where is it in the GUI? Every page of the vendor GUIs, from gui.txt, and the search over them.
const GUI = [], GUI_NEW = [[/\bglobal[- ]protect\b/g, 'globalprotect'], [/\bssl[- ]?vpn\b/g, 'sslvpn'], [/\bsd[- ]?wan\b/g, 'sdwan'], [/\bwi-fi\b/g, 'wifi'], [/\bpre-?shared[- ]key\b/g, 'psk'], [/\bsite[- ]to[- ]site\b/g, 'sitetosite'], [/\bport[- ]?forward(ing|s)?\b/g, 'portforward'], [/\bsplit[- ]tunnel(l?ing)?\b/g, 'splittunnel']];
const GUI_SAME = ['policy rule acl', 'globalprotect gp', 'license licence', 'firmware software upgrade', 'syslog siem', 'nic adapter', 'psk secret', 'reboot restart', 'lag aggregate lacp portchannel', 'pcap capture sniffer', 'ip address', 'ha failover', 'dnat portforward', 'neighbor peer', 'administrator admin', 'interface port'].map(x => x.split(' '));
// These say what to do, not where. They only decide between pages that fit equally well.
const GUI_WEAK = new Set([...WEAK, ...'enable disable update edit setting settings set up turn page menu gui tab option allow new server servers user users client clients vpn'.split(' ')]);
// Verbs say nothing about the place, so they are left out when there is anything else to search for.
const GUI_VERB = new Set('add create new configure change remove delete set make modify edit update enable disable turn increase decrease move block allow reset'.split(' ')), guiStem = w => stem(w.replace(/([a-z]{2})ies$/, '$1y'));
const guiNorm = s => GUI_NEW.reduce((x, [a, b]) => x.replace(a, b), norm(s)), guiTok = s => [...new Set([...partsOf(s), ...partsOf(guiNorm(s))].map(guiStem))];
function addGui(text) {
  text.split('\n').forEach((l, n) => {
    if (!l.trim() || l.startsWith('//')) return;
    const m = l.match(/^(\w\w)([?~]?) (.+)$/), v = m && LIB_V[m[1]]; if (!v) throw Error(`gui.txt line ${n + 1}: cannot read this line`);
    const [main, all = ''] = m[3].split(' || '), two = all.match(/(?:^| )(newer|older): (.+)$/), note = two ? all.slice(0, two.index) : all, [path, f = '', k = ''] = main.split('|').map(x => x.trim());
    GUI.push({ v, path, seg: path.split(' > '), f: f ? f.split(';').map(x => x.trim()).filter(Boolean).map(x => ({ t: x.replace(/\?$/, ''), u: x.endsWith('?') })) : [], k, note, two: two && { k: two[1], t: two[2] }, u: m[2] === '?', uf: m[2] === '~' });
  });
}
// "Orchestrator: A. Newer versions: B" holds the path in two menus.
const twoMenus = s => { const m = s.match(/^(?:Orchestrator: )?(.+?)\. Newer versions: (.+)$/); return m && [['Older menu', m[1]], ['Newer menu', m[2]]]; };
// The step by step guides for VMs, so that the same search finds them.
function addGuides(guides, list) { guides.forEach(g => list.push({ id: `vm-${g.h}-${g.id}`, t: g.t, k: `${g.k || ''} vm virtual machine`, cat: g.h === 'kvm' ? 'KVM' : 'ESXi', v: { [g.h]: { ...(g.gui ? { gui: g.gui } : {}), cli: g.s.filter(s => s[1]).map(s => ({ cmd: s[1], r: riskOf(s[1], s[2] || 'ro'), d: s[0] })) } } })); }
function guiIndex(p) { return p.i ||= { S: p.seg.map(guiTok), F: p.f.map(x => guiTok(x.t)), K: guiTok(p.k) }; }
const GUI_VOCAB = {};
// Returns { hits: [{ p, score, fields, cover }], vendors, asked }. fields are the settings on the page that match.
function searchGui(q, vendors = []) { q = q.slice(0, 300);
  const raw = wordsOf(guiNorm(q.replace(/\b(?:\d{1,3}\.){3}\d{1,3}(\/\d+)?\b/g, ' '))), named = [...new Set(raw.map(w => VENDOR_WORDS[w]).filter(Boolean))], vs = named.length ? named : vendors;
  let words = raw.filter(w => !VENDOR_WORDS[w]); const useful = words.filter(w => !FILLER.has(w)); if (useful.length) words = useful; const place = words.filter(w => !GUI_VERB.has(w)); if (place.length) words = place; words = [...new Set(words.map(guiStem))];
  if (!words.length) return { hits: [], vendors: vs, asked: [] };
  const pool = GUI.filter(p => !vs.length || vs.includes(p.v)), vocab = GUI_VOCAB[vs.join()] ||= new Set(pool.flatMap(p => { const i = guiIndex(p); return [...i.S.flat(), ...i.F.flat(), ...i.K]; }));
  const has = w => vocab.has(w) || (w.length > 2 && [...vocab].some(y => y.startsWith(w)));
  const typed = q.toLowerCase().trim().replace(/\s+/g, ' ');
  const terms = words.map(w => { const syn = GUI_SAME.filter(g => g.includes(w)).flat().filter(x => x !== w), typo = !has(w) && !syn.some(has) && w.length > 3 ? [...vocab].filter(y => y.length > 3 && near(w, y)) : []; return { w, all: [[w, 1], ...syn.map(x => [x, .75]), ...typo.map(x => [x, .7])] }; });
  // "down" is a word of its own here, so it does not also find "Download".
  const fit = (w, L) => L.includes(w) ? 1 : vocab.has(w) ? 0 : fits(w, L), best = (t, L) => Math.max(0, ...t.all.map(([w, n]) => n * fit(w, L)));
  terms.forEach(t => { const df = pool.filter(p => { const i = guiIndex(p); return best(t, i.S.flat()) || best(t, i.F.flat()) || best(t, i.K); }).length; t.weight = (GUI_WEAK.has(t.w) ? .3 : 1) * (1 + Math.log(1 + pool.length / (1 + df)) / 3); });
  const total = terms.reduce((n, t) => n + t.weight, 0), pano = words.includes('panorama');
  const hits = pool.map(p => {
    const i = guiIndex(p), last = i.S.length - 1; let score = 0, got = 0; const hitF = p.f.map(() => 0), show = p.f.map(() => 0);
    terms.forEach(t => {
      const s = Math.max(...i.S.map((L, n) => { const b = best(t, L); return b * (n === last ? 10 : n === last - 1 ? 9 : 8); })), k = 8.5 * best(t, i.K); let f = 0;
      i.F.forEach((L, n) => { const b = best(t, L); if (b) { hitF[n] += b * t.weight; show[n] += b * t.weight * (s ? .1 : 1); /* a word that is in the path already does not make a field interesting */ f = Math.max(f, b * (L.length < 2 ? 8 : 7)); } });
      const m = Math.max(s, k, f); if (m) { got += t.weight; score += (m + (s && f ? 1 : 0) + (k && (s || f) ? 1 : 0)) * t.weight; }
    });
    if (!score) return null;
    // One field that holds several of the words, such as "Primary DNS server", is worth more than the words spread over the page.
    const top = Math.max(0, ...hitF), cover = got / total; score = score / total * cover ** 2 * (1 + .25 * top / total);
    const own = i.S[last].filter(w => !FILLER.has(w)), full = own.filter(w => terms.some(t => t.all.some(([z]) => z === w))).length; score *= 1 + .3 * full / (own.length || 1);
    if (terms.filter(t => !GUI_WEAK.has(t.w)).length && terms.every(t => GUI_WEAK.has(t.w) || best(t, i.K) === 1)) score *= 1.3; if (typed.length > 4 && p.k.toLowerCase().includes(typed)) score *= 1.3; // the extra words were written for exactly this question
    if (/^Panorama\b/.test(p.path) && !pano) score *= .7; if (/PA-7000|Log Card|Troubleshooting|Wizard|^WiFi & Switch|^\[IOS-XE\]|^\[CX\]/.test(p.path)) score *= .85; score *= 1 - .015 * p.seg.length;
    return { p, score, cover, fields: p.f.filter((x, n) => show[n] && show[n] >= Math.max(...show) * .6).slice(0, 8) };
  }).filter(Boolean).sort((a, b) => b.score - a.score), top = hits[0]?.score || 0;
  let out = hits.filter(x => x.score > top * .55); const lead = vs.length ? [] : [...new Set(out.map(x => x.p.v))].map(v => out.find(x => x.p.v === v)); // no vendor chosen: the best page of each comes first
  return { hits: [...lead, ...out.filter(x => !lead.includes(x))].slice(0, 24), vendors: vs, asked: words };
}
if (typeof module !== 'undefined' && module) module.exports = { GUI, addGui, addGuides, searchGui };
