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
  return { topic: use ? t : null, search: t.by[v] || t.q, others: l.filter(x => (use ? x.t !== t : true) && x.score >= Math.max(.36, top.score * .55)).slice(0, use ? 3 : cover < .7 ? 4 : 0).map(x => x.t) };
}
if (typeof module !== 'undefined' && module) module.exports = { TOPICS, addTopics, findTopics, understand };
// Only our own words, so a client text with "constructor" or "toString" finds nothing.
[PLAIN].forEach(o => Object.setPrototypeOf(o, null));
