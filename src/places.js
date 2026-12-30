// The words engineers use, and the right pages and tasks for each vendor, from places.txt. These come before every other search result.
const PLACES = [], PLACE_SMALL = new Set('how do does did i a an the to is are was be been am of on in at for by my me we our from with within and or but if so it its this that these those there here has have had can could should would will please where what which who when why see find show check look tell get want need use using you your some any all one go goes going over through via use uses used still always only just now today'.split(' '));
// Words that say little about the subject, so they hardly count against a match.
const PLACE_WEAK = new Set('add create new configure change remove delete set make edit update enable disable modify config configuration setting set up menu page gui not work working problem issue wrong traffic customer client'.split(' ').map(guiStem));
const placeTok = s => [...new Set(s.toLowerCase().replace(/\b(?:\d{1,3}\.){3}\d{1,3}(\/\d+)?\b/g, ' ').replace(/['’]/g, '').split(/[^a-z0-9+]+/).filter(w => w && !PLACE_SMALL.has(w)).map(guiStem))];
function addPlaces(text) {
  let e = null; const bad = (n, s) => { throw Error(`places.txt line ${n + 1}: ${s}`); };
  text.split('\n').forEach((l, n) => {
    if (!l.trim() || l.startsWith('//')) return; let m;
    if ((m = l.match(/^= (\w+) \| ([^|]+) \| (.+)$/))) { if (PLACES.some(x => x.id === m[1])) bad(n, 'this id is there twice'); PLACES.push(e = { id: m[1], t: m[2].trim(), say: [m[2], ...m[3].split(';')].map(s => ({ s: s.trim(), w: placeTok(s) })).filter(({ s, w }) => w.length > 1 || (w.length && s.split(/[^A-Za-z0-9+]+/).filter(Boolean).length === 1)).map(x => x.w), not: [], names: {}, tasks: [], q: '', at: [] }); }
    else if (!e) bad(n, 'needs a subject first');
    else if ((m = l.match(/^- (.+)$/))) e.not = placeTok(m[1]);
    else if ((m = l.match(/^n (.+)$/))) m[1].split(';').forEach(x => { const y = x.trim().match(/^(\w\w) (.+)$/); if (!y || !LIB_V[y[1]]) bad(n, `cannot read the name "${x.trim()}"`); e.names[LIB_V[y[1]]] = y[2]; });
    else if ((m = l.match(/^\* (.+)$/))) e.tasks = m[1].split(' ');
    else if ((m = l.match(/^~ (.+)$/))) e.q = m[1];
    else if ((m = l.match(/^(\w\w) (.+?) -- (.+)$/)) && LIB_V[m[1]]) { const p = GUI.find(x => x.v === LIB_V[m[1]] && x.path === m[2]); if (!p) bad(n, `"${m[2]}" is not a page in gui.txt`); e.at.push({ p, why: m[3] }); }
    else bad(n, 'cannot read this line');
  });
}
// The subject of a question, or null: { e, at: pages for these vendors }. ok says if a task exists for them.
// The subject that belongs to an everyday description (topics.txt).
const TOPIC_PLACE = { vpnusers: 'dialup', splittunnel: 'split', dnat: 'vip', snat: 'ippool', webblock: 'sdwebsite', weballow: 'sdwebsite', appblock: 'appid', sslinspect: 'decrypt', cert: 'certs', shaping: 'sdqos', toptalkers: 'sdusage', slow: 'sdquality', wanfailover: 'chooselink', steer: 'chooselink', pbr: 'routepolicy', ha: 'hasync', failover: 'hafo', audit: 'sdwho', rollback: 'cfgbackup', backup: 'cfgbackup', commit: 'cfgbackup', mgmtaccess: 'mgmtprofile', adminpw: 'admins', ntp: 'timej', syslog: 'logfwd', snmp: 'monitoring', alerts: 'monitoring', dhcp: 'dhcp', dhcprelay: 'dhcp', dhcpres: 'dhcp', dns: 'dnsj', dropped: 'trafficlog', newrule: 'sdfirewall', whichrule: 'trafficlog', unused: 'rulehits', sessions: 'sessions', pcap: 'pcap', s2s: 'sdipsec', vpnpeer: 'phase1', psk: 'phase1', vpndown: 'sdtunnel', vpnnets: 'proxyid', guest: 'sdguest', trunk: 'vlanif', accessvlan: 'vlanif', lag: 'lag', portdown: 'sdlinkdown', newsite: 'sdsite', wanip: 'sdaddr', wanbw: 'sdbw', geo: 'geoip', attack: 'zoneprot', blockip: 'sdfirewall', ldap: 'aaa', sso: 'aaa', mfa: 'aaa', userid: 'userid', hidden: 'featurevis', upgrade: 'firmware', reboot: 'rebootj', cpu: 'devhealth', licence: 'licence', serial: 'wizinfo', routelookup: 'routing', defroute: 'routing', staticroute: 'sdroute', bgpdown: 'bgp', bgpout: 'routemap', bgpprefer: 'routemap', mtu: 'mtuj', voip: 'alg' };
Object.setPrototypeOf(TOPIC_PLACE, null);
function topicPlace(id, vendors = []) { const e = PLACES.find(x => x.id === TOPIC_PLACE[id]), at = e ? e.at.filter(x => !vendors.length || vendors.includes(x.p.v)) : []; return at.length ? { e, at: byVendor(at, vendors), part: 1 } : null; }
// Without a chosen vendor, the first page of each comes first.
const byVendor = (at, vendors) => { if (vendors.length) return at; const lead = [...new Set(at.map(x => x.p.v))].map(v => at.find(x => x.p.v === v)); return [...lead, ...at.filter(x => !lead.includes(x))]; };
function findPlaces(q, vendors = [], ok = () => false) {
  const Q = placeTok(q); if (!Q.length) return null;
  const known = PLACES.known ||= new Set([...PLACES.flatMap(e => e.say.flat()), ...GUI.flatMap(p => { const i = guiIndex(p); return [...i.S.flat(), ...i.F.flat(), ...i.K]; }), ...COMMANDS.flatMap(x => placeTok(`${x.t} ${x.k || ''}`)), ...(typeof TOPICS === 'undefined' ? [] : TOPICS.flatMap(t => t.say.flat().map(x => guiStem(x.w))))]);
  const heavy = w => VENDOR_WORDS[w] || /^(alto|peak|silver)$/.test(w) ? 0 : PLACE_WEAK.has(w) ? .3 : 1, hit = (w, y) => w === y || (w.length > 4 && y.length > 4 && !known.has(w) && near(w, y)), sum = l => l.reduce((n, w) => n + heavy(w), 0), all = sum(Q) || Q.length;
  let best = null;
  PLACES.forEach(e => {
    const no = e.not.filter(w => Q.includes(w)); // such a word is fine when the phrase itself has it
    const at = e.at.filter(x => !vendors.length || vendors.includes(x.p.v)); if (vendors.length && !at.length && !e.tasks.some(ok) && !e.q) return;
    e.say.forEach(P => { if (no.some(w => !P.includes(w)) || !P.every(y => Q.some(w => hit(w, y)))) return; const got = Q.filter(w => P.some(y => hit(w, y))), n = Math.min(1, got.reduce((s, w) => s + (heavy(w) || 1), 0) / Math.max(all, 1)), exact = P.length === Q.length && P.every(y => Q.includes(y)); if (sum(got) + got.filter(w => !heavy(w)).length < 1 && !exact) return; const score = n + (exact ? .5 : 0) + P.length * .02 + (at.length ? .1 : 0); if (n >= .5 && (!best || score > best.score)) best = { e, at, score, part: n, exact, len: P.length }; });
  });
  if (!best) return null;
  // A page that is named in the question comes first.
  const named = x => { const w = placeTok(x.p.seg.filter(s => !s.startsWith('[')).pop()); return w.length && w.every(y => Q.includes(y)) ? w.length : 0; }; best.at = [...best.at].sort((a, b) => named(b) - named(a));
  best.at = byVendor(best.at, vendors);
  return best;
}
// All pages for a question, best first: a page or setting with exactly this name, then the pages of the subject, then what the words find.
const pageName = p => p.nm ||= p.seg.filter(s => !/^\[[^\]]*\]$/.test(s)).pop() || p.seg[0], sameWords = (a, b) => a.length === b.length && a.every(x => b.includes(x));
// The last name of a page, or that name with the menu above it, such as "OSPF Export Rules".
const named = (p, Q) => { const s = p.seg.filter(x => !/^\[[^\]]*\]$/.test(x)), a = p.nt ||= placeTok(pageName(p)), b = p.nu ||= s.length > 1 ? placeTok(s.slice(-2).join(' ')) : []; return sameWords(a, Q) || sameWords(b, Q); };
const namedPages = (q, vs) => { const Q = placeTok(q).filter(w => !VENDOR_WORDS[w]); return Q.length ? GUI.filter(p => (!vs.length || vs.includes(p.v)) && named(p, Q)) : []; };
function pagesFor(q, sq, pl, vs = []) {
  const words = searchGui(q, vs), pool = words.vendors.length ? words.vendors : vs, Q = placeTok(q).filter(w => !VENDOR_WORDS[w] && !/^(alto|peak|silver)$/.test(w)), typed = q.toLowerCase().trim();
  const mine = pl?.at.length ? pl.at.map(x => ({ ...x, fields: [] })) : [], other = sq === q || (pl && words.hits[0]?.cover > .99) ? words.hits : searchGui(sq, vs).hits, rank = p => { const i = [...mine, ...words.hits].findIndex(x => x.p === p); return i < 0 ? 999 : i; }, wrap = p => mine.find(x => x.p === p) || words.hits.find(x => x.p === p) || { p, fields: [] };
  const inV = p => !pool.length || pool.includes(p.v), plain = s => s.toLowerCase() === typed ? 0 : 1, fieldOf = p => p.ft ||= p.f.map(f => placeTok(f.t)), pano = p => /^Panorama/.test(p.path) ? 1 : 0;
  const names = !Q.length ? [] : GUI.filter(p => inV(p) && named(p, Q)).sort((a, b) => pano(a) - pano(b) || plain(pageName(a)) - plain(pageName(b)) || rank(a) - rank(b) || a.seg.length - b.seg.length);
  // A setting with this name that no other page of the list has.
  const holds = p => fieldOf(p).some(f => sameWords(f, Q)), base = mine.length ? mine : other, field = !Q.length || names.length || base.slice(0, 5).some(x => holds(x.p)) ? [] : GUI.filter(p => inV(p) && holds(p)).sort((a, b) => pano(a) - pano(b) || rank(a) - rank(b) || a.seg.length - b.seg.length).slice(0, 2).map(p => ({ p, fields: p.f.filter((f, i) => sameWords(fieldOf(p)[i], Q)) }));
  const top = names.slice(0, pool.length === 1 ? 2 : 4).map(wrap), more = words.hits.filter(x => x.cover > (mine.length ? .99 : 0));
  const out = [...top, ...(mine.length ? [...mine.slice(0, 3), ...field, ...mine.slice(3)] : [...field, ...other]), ...names.map(wrap), ...more], seen = new Set();
  return out.filter(x => !seen.has(x.p) && seen.add(x.p)).slice(0, 24);
}
if (typeof module !== 'undefined' && module) module.exports = { pagesFor, PLACES, addPlaces, findPlaces, topicPlace, TOPIC_PLACE };
