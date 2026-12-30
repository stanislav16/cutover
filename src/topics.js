// "Make a server reachable from the internet" is port forwarding. Finds the name of the thing from an everyday description, with topics.txt.
const TOPICS = [], PLAIN = {}, LOOSE = new Set('a an the to is are was be been am of on in at for by my me we our with and or but if so it its this that these those there have has had do does did i you your he she they them their not dont doesnt didnt cant can could should would will wont want wants need needs must please how what where who when why which get gets getting got give make made put set go goes going keep keeps just very really some any all every one thing things then than from as also only still about into not no new use using something'.split(' '));
// Words that mean the same in a description like this.
`person people user users someone somebody staff employee employees colleague client clients customer department guy worker workers visitor visitors guest guests everyone nobody anyone
website site page url web webpage youtube facebook netflix instagram tiktok linkedin twitter reddit twitch
block stop prevent deny forbid ban refuse blocked
allow permit let allowed unblock
internet outside external world public
inside internal intranet lan
slow lag laggy sluggish bad poor busy crawl crawls crawling stutter stutters stuttering choppy freeze freezes performance latency
down dead offline broken fail fails failed failing died dies outage break breaks lost stopped
computer pc laptop machine device printer desktop
line link circuit isp provider connection uplink dsl fiber fibre lte 4g 5g mpls carrier
carrier isp provider telco vodafone telekom orange verizon comcast bt telefonica colt
hog hogging eat eating eats using uses use fill filling saturate full
teams zoom webex meeting meetings video call calls voice
scanner printer camera phone laptop
firewall box router appliance unit
flap flapping flaps unstable drops dropping intermittent
off kill shut shutdown disable close
on enable bring
does responds react reacts answer answers respond
network wlan wifi wireless ssid
isolate isolated separate separated apart own split
packet packets traffic
kick kicked disconnect disconnects disconnected logged logout
office branch headquarters location home
copy backup save download
restart reboot restarted
undo revert rollback back before restore
clock time hour
change changed modify modified touched edited replace replaced swap
record capture save
cable wire cord
light led
connect connected plugged attached join link linked
reach open access reachable connect
machine vm virtual
speed bandwidth fast faster
phone mobile call voice calls
password secret key
warning error trusted
memory ram cpu
log logs message messages
email mail notify warn alert
vpn tunnel
address ip addresses
country countries russia china germany france iran korea india abroad foreign europe
country geo
extra second two another other additional
standby passive secondary backup spare redundant
active primary master
code token otp 2fa mfa authenticator sms
upgrade update patch newer latest newest
admin administrator admins
login sign signing signin log
port socket
network subnet networks subnets`.split('\n').forEach((l, n) => l.split(' ').forEach(w => (PLAIN[w] ||= []).push(n)));
const plainStem = w => w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '').replace(/(.)\1$/, '$1') : w.length > 3 ? w.replace(/s$/, '') : w;
const plainWords = s => [...new Set(s.toLowerCase().replace(/['’]/g, '').replace(/\b(10|172|192\.168)\.[\d./]+/g, ' samenet ').replace(/\b169(\.254)?[\d.]*\b/g, ' noaddress ').replace(/\b(?:port )?(80|443|22|3389|8443|8080|25|53)\b/g, ' port service ').replace(/\blog(ging|ged)? in\b/g, 'login').replace(/\bsign(ing|ed)? in\b/g, 'login').split(/[^a-z0-9.-]+/).filter(w => w && !LOOSE.has(w)))].map(w => ({ w: plainStem(w), g: new Set(PLAIN[w] || PLAIN[plainStem(w)] || []) }));
function addTopics(text) {
  text.split('\n').forEach((l, n) => {
    if (!l.trim() || l.startsWith('//')) return; const [id, t, q, say] = l.split(' | ').map(x => x.trim()); if (!say || TOPICS.some(x => x.id === id)) throw Error(`topics.txt line ${n + 1}: needs a new id, a name, a search and descriptions`);
    const [any, ...own] = q.split(';').map(x => x.trim()), by = {}; own.forEach(x => { const m = x.match(/^(\w\w): (.+)$/); if (!m || !LIB_V[m[1]]) throw Error(`topics.txt line ${n + 1}: unknown vendor in "${x}"`); by[LIB_V[m[1]]] = m[2]; });
    TOPICS.push({ id, t, q: any, by, eg: say.split(';').slice(0, 2).map(x => x.trim()).join('; '), say: say.split(';').map(x => plainWords(x)).concat([plainWords(t)]) });
  });
  TOPICS.df = {}; TOPICS.forEach(t => new Set(t.say.flat().map(x => x.w)).forEach(w => { TOPICS.df[w] = (TOPICS.df[w] || 0) + 1; }));
}
// The best topics for a description: [{ t, score }], score 0 to 1.
function findTopics(q) {
  const Q = plainWords(q); if (!Q.length) return []; const N = TOPICS.length, rare = w => .35 + Math.log(N / (TOPICS.df[w] || N / 3)) / Math.log(N);
  const same = (a, b) => a.w === b.w ? 1 : a.w.length > 4 && b.w.length > 4 && near(a.w, b.w) ? .8 : [...a.g].some(x => b.g.has(x)) ? .7 : 0;
  const sum = l => l.reduce((n, x) => n + rare(x.w), 0), all = sum(Q);
  return TOPICS.map(t => {
    let best = 0; t.say.forEach(P => { const hit = Q.reduce((n, x) => n + rare(x.w) * Math.max(0, ...P.map(y => same(x, y))), 0), back = P.reduce((n, y) => n + rare(y.w) * Math.max(0, ...Q.map(x => same(x, y))), 0); best = Math.max(best, (hit + back) / (all + sum(P))); });
    const words = t.say.flat(), wide = Q.reduce((n, x) => n + rare(x.w) * Math.max(0, ...words.map(y => same(x, y))), 0) / all;
    return { t, score: .65 * best + .35 * wide, whole: Q.every(x => words.some(y => same(x, y))), words: Q.length };
  }).sort((a, b) => b.score - a.score);
}
// What the search does with it. use: search for the topic instead of the words. others: worth offering as well.
// cover: how much of the question the normal search could place (0 to 1). Short technical searches are never replaced.
function understand(q, vendors = [], cover = 1) {
  const l = findTopics(q), [a] = l; if (!a || a.score < .36) return { others: [] };
  const named = l.find(x => x.t.t.toLowerCase() === q.trim().toLowerCase()), top = named || a, long = q.trim().split(/\s+/).length > 3;
  const use = !!named || (a.words > 1 && a.score >= (cover >= .9 ? .75 : long ? .5 : .4) && (long || (a.whole && (cover < .9 || (a.score > .95 && q.trim().split(/\s+/).length > 2))))), t = top.t, v = vendors.length === 1 ? vendors[0] : '';
  return { score: top.score, topic: use ? t : null, search: t.by[v] || t.q, others: l.filter(x => (use ? x.t !== t : true) && x.score >= Math.max(.36, top.score * .55)).slice(0, use ? 3 : cover < .7 ? 4 : 0).map(x => x.t) };
}
// The step by step answer for a question, or null. A topic in FIND is about finding a cause, so its steps always come first.
// A topic in FAULTS is mostly about how to set something up, so its steps only come first when something does not work.
const FIND = { toptalkers: 's-bandwidth', slow: 's-slow s-badline', dropped: 's-stop', whichrule: 's-rule', unused: 's-oldrule', vpndown: 's-vpndown', findport: 's-port', portdown: 's-portdown s-flap s-porterr', cpu: 's-busy', crash: 's-crash', routelookup: 's-zone', bgpdown: 's-bgpdown s-bgpin s-bgpout', mtu: 's-mtu', loop: 's-loop', attack: 's-attack', audit: 's-whodid', natlook: 's-natrule', vmstart: 's-vmstart', vmhang: 's-vmhang' };
const FAULTS = { vpnusers: 's-ravpn', dnat: 's-inbound', failover: 's-hafail', reboot: 's-crash', ntp: 's-wrongtime', syslog: 's-nologs', snmp: 's-nosnmp', dhcp: 's-noip', dhcprelay: 's-noip', dns: 's-nodns', mgmtaccess: 's-nologin', cert: 's-certcheck', sslinspect: 's-decrypt', userid: 's-userrule', poe: 's-nopower', trunk: 's-vlanpath', lag: 's-lagmember', disk: 's-diskfull', staticroute: 's-routeoff', bgpout: 's-bgpout s-bgpin', bgpprefer: 's-return', vpnnets: 's-tunnel', defroute: 's-nointernet', vmres: 's-vmslow', vmnic: 's-vmnonet' };
// How to make a change: check, change, test, undo.
const HOW = { newrule: 's-dorule', dnat: 's-dopublish', staticroute: 's-doroute', defroute: 's-doroute', vpnnets: 's-dovpnnet', vpnpeer: 's-dovpnpeer', psk: 's-dovpnpeer', trunk: 's-dovlan', guest: 's-dovlan', accessvlan: 's-doportvlan', cert: 's-docert', wanip: 's-dowanip', bgpout: 's-doannounce', blockip: 's-doblock', dhcpres: 's-doreserve', adminpw: 's-doadmin', lag: 's-dolagadd', failover: 's-dohaswitch', upgrade: 's-doupgrade', portdown_admin: 's-doport', syslog: 's-dosyslog', ntp: 's-dontp', vmnic: 's-vmaddnic', vmres: 's-vmresize', vmsnap: 's-vmsnapsafe' }, HOWS = new Set([...Object.values(HOW), 's-dodelrule', 's-doobject', 's-dobgppeer', 's-vmnewvlan', 's-vmrestart']);
[FIND, FAULTS, HOW].forEach(o => Object.setPrototypeOf(o, null));
function stepsFor(q, topic, word, list, fits = () => true, clear = false) {
  const fact = /^(which|what|where|who|is|are|does|check|find|trace)\b/i.test(q.trim()), start = /^(new|add|create|change|configure|set up|install) /i.test(q.trim()), ids = ((topic && (FIND[topic.id] || FAULTS[topic.id])) || '').split(' '), bad = /\b(not|no|cannot|can'?t|never|nobody|why|wrong|slow|fails?|down|breaks?|broken)\b/i.test(q), asks = /\b(why|before|prepare)\b|^(is|are|will|does|do|can) /i.test(q.trim());
  const top = word.hits.slice(0, asks ? 2 : 1).find(x => /^s-/.test(x.id) && !((bad || fact || /\b(why|before)\b/i.test(q)) && HOWS.has(x.id))), several = word.asked.filter(w => !/^(not?|cannot|can|before|prepare)$/.test(w)).length > 1 && (!start || HOWS.has(top?.id));
  // "Before a reboot" and "can I delete this" want the checks to make first.
  const first = /\b(before (?!and\b)\w|prepare)|\bcan i\b/i.test(q) && word.hits.slice(0, 5).find(x => /^s-/.test(x.id) && /\bbefore\b|^can i\b/i.test(x.t)); if (first && word.cover > .5) return first;
  const how = /^how (do|to|can)\b/i.test(q.trim()) && word.cover > .7 && word.hits.slice(0, 3).find(x => HOWS.has(x.id)); if (how && !bad) return how;
  const vm = (fact || bad || /\b(full|paused|frozen)\b/i.test(q)) && word.cover > .9 && word.hits.slice(0, 4).find(x => /^s-(vm|host)/.test(x.id) && !HOWS.has(x.id)); if (vm) return vm;
  if (top && top === word.hits[0] && (/\bwhy\b/i.test(q) ? word.cover > .9 : /^(is|are) /i.test(q.trim()) && word.cover > .99)) return top;
  if (top && clear && several && word.cover > .9) return top;
  if (top && !topic) return (several || word.cover > .99 && !/\b(not|no|there)\b/i.test(q)) && (!start || HOWS.has(top.id)) && word.cover > .7 && top === word.hits[0] ? top : null;
  if (top && word.cover > .9 && ids.includes(top.id) && (FIND[topic.id] || bad)) return top;
  if (top && several && ((asks && word.cover > .7) || (bad && word.cover > .9))) return top;
  const id = topic && (ids[0] && (FIND[topic.id] || bad) ? ids[0] : !fact && HOW[topic.id]); return id && list.find(x => x.id === id && fits(x)) || null;
}
// Everything the page needs for one search. The steps take part on their own, so they never push away the answer to "how do I set this up".
function answerWords(q, list, vendors = [], notes = {}, exactly = false) {
  const word = searchTasks(q, list, vendors, notes), plain = list.filter(x => !/^s-/.test(x.id)), vs = word.vendors, gui = s => searchGui(s, vs).hits; if (!q.trim() || exactly) return { und: { others: [] }, found: word, hits: word.hits, sq: q, stepped: null };
  const base = searchTasks(q, plain, vendors, notes), und = understand(q, vs, Math.max(base.cover, gui(q)[0]?.cover || 0));
  // A name is only right when the chosen vendor has it: Silver Peak has no split tunneling, for example.
  const has = t => { if (!vs.length) return true; const s = (vs.length === 1 && t.by[vs[0]]) || t.q; return gui(s)[0]?.cover > .5 || searchTasks(s, list, vs, notes).cover > .9; }; und.others = und.others.filter(has); if (und.topic && !has(und.topic)) { und.topic = null; und.search = q; }
  const alt = und.topic ? searchTasks(und.search, plain, vs, notes) : null, found = alt && (alt.hits.length || gui(und.search).length) ? { ...alt, values: word.values } : base;
  const stepped = stepsFor(q, und.topic, word, list, x => !vs.length || vs.some(k => x.v[k]), !understand(q, vs, Math.max(word.cover, base.cover)).topic), more = word.hits.filter(x => /^s-/.test(x.id) && x !== stepped), n = stepped ? 1 : 2;
  const fits = x => x && (!vs.length || vs.some(k => x.v[k])), own = PLACES.length ? findPlaces(q, vs, id => fits(list.find(x => x.id === id))) : null;
  // Words that match only partly give way to a description that fits well, but both can mean the same subject.
  const page = own?.at.length && !own.exact ? namedPages(q, vs) : [], exactPage = page.length && !page.some(p => own.at.some(x => x.p === p)); // a menu with exactly this name is meant, not the subject
  const loose = exactPage || own && own.part < .8 && own.len < 3 && und.topic && und.score > .55 && !(und.topic.id === 'splittunnel' && own.e.id === 'breakout'), pl = own && !loose ? own : und.topic && PLACES.length ? topicPlace(und.topic.id, vs) : null;
  // A short question that is answered by one command keeps that command on top. A loose match gives way to a description that fits.
  const direct = !stepped && /^q-/.test(word.hits[0]?.id) && word.cover > .9 && q.trim().split(/\s+/).length > 2 ? word.hits[0] : null;
  if (pl) { const tasks = pl.e.tasks.map(id => list.find(x => x.id === id)).filter(x => fits(x) && x !== stepped && x !== direct), one = stepped || direct, first = [...(one ? [one] : []), ...tasks], n = (one ? 1 : 0) + Math.min(tasks.length, pl.at.length ? 1 : 2); return { und: { others: [] }, found: { ...base, cover: 1, exact: true }, hits: [...first, ...word.hits.filter(x => !first.includes(x))], sq: pl.at.length ? q : pl.e.q || q, stepped, place: pl, lead: n, direct: !!one }; }
  return { und, found: stepped && found === base ? { ...found, cover: Math.max(found.cover, word.cover), exact: word.exact } : found, hits: [...(stepped ? [stepped] : []), ...found.hits.slice(0, n), ...more, ...found.hits.slice(n)], sq: found === alt || (alt && found !== base) ? und.search : q, stepped };
}
// The answer, and the GUI pages for it.
function answer(q, list, vendors = [], notes = {}, exactly = false) { const r = answerWords(q, list, vendors, notes, exactly); return { ...r, pages: q.trim() && GUI.length ? pagesFor(q, r.sq, r.place, r.found.vendors) : [] }; }
if (typeof module !== 'undefined' && module) module.exports = { TOPICS, addTopics, findTopics, understand, stepsFor, answer };
// Only our own words, so a client text with "constructor" or "toString" finds nothing.
[PLAIN].forEach(o => Object.setPrototypeOf(o, null));
