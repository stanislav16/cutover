/* ---------- Reading a request ---------- */
const SHARED_VARS = new Set(['device', 'vm', 'wan_if', 'vr', 'backup_name', 'cur_ver', 'new_ver', 'bridge']);
const label = k => { const m = String(k).match(/^(.*)_(\d)$/); return VAR_LABELS[k] || (m && VAR_LABELS[m[1]] ? `${VAR_LABELS[m[1]]} (${m[2]})` : k); };
// ServiceNow shows a customer's standing instructions on every ticket, as raw HTML. They are rules for us, not part of this request.
const HTML = /<\/?(?:br|b|p|div|ul|ol|li|strong|span|font|em|i|u|a|h\d|table|tr|td)\b[^<>]*>/i;
function htmlText(s) {
  return unEsc(s.replace(/<(b|strong|h\d)\b[^>]*>([^<]{2,60})<\/\1>/gi, (_, t, x) => /:\s*$/.test(x) || !/[a-z]/.test(unEsc(x)) ? `\n\u0001${x}\n` : x).replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h\d)\b[^<>]*>/gi, '\n').replace(/<li\b[^>]*>/gi, '\n- ').replace(new RegExp(HTML.source, 'gi'), '')).replace(/\s*\u2022\s*/g, '\n').replace(/[ \t\u00a0]+/g, ' ').split('\n').map(l => l.trim()).filter(l => /[^\s\/>.-]/.test(l));
}
function splitNotes(text) {
  const REQ = /^\s*(description|justification|implementation plan|backout plan|test plan)\s*(:|\t|$)/i, OWN = /^\s*[A-Z][\w \/&()-]{1,40}:(\s|$)/, NOTE = /^\s*[\w \/&-]{0,30}\b(special|standing|handling|account|customer|support)\b[\w \/&-]{0,30}\b(instructions?|notes?|rules)\s*:/i;
  const keep = [], raw = []; let cur = '';
  for (const l of String(text || '').replace(/\r/g, '').split('\n')) {
    const tags = (l.match(new RegExp(HTML.source, 'gi')) || []).length;
    if (REQ.test(l)) cur = 'req'; else if (cur === 'req' ? tags > 3 && OWN.test(l) : NOTE.test(l) || tags > 1) { if (cur !== 'note') { cur = 'note'; raw.push(l.replace(/^\s*[A-Z][\w \/&()-]{1,58}:\s*/, '')); } else raw.push(l); continue; } else if (OWN.test(l) || /^\s*link\b/i.test(l)) cur = cur === 'req' ? cur : '';
    if (cur === 'note') raw.push(l); else keep.push(HTML.test(l) ? htmlText(l).join('\n').replace(/\u0001/g, '') : unEsc(l));
  }
  const house = []; htmlText(raw.join('\n')).forEach(l => { if (l[0] === '\u0001') house.push({ h: l.slice(1).replace(/:\s*$/, '').trim(), items: [] }); else { if (!house.length) house.push({ h: '', items: [] }); house.at(-1).items.push(l.replace(/^[-*]\s*/, '')); } });
  return { text: keep.join('\n'), house: house.filter(s => s.items.length) };
}
function readRequest(text) {
  const { text: t, house } = splitNotes(text), base = parseTicket(t), v = {}, first = re => (t.match(re) || [])[1] || '';
  const set = (k, x) => { if (x && !v[k]) v[k] = x.replace(/[.,;:]+$/, ''); };
  const IP = '(\\d{1,3}(?:\\.\\d{1,3}){3})', NET = '(\\d{1,3}(?:\\.\\d{1,3}){3}(?:\\/\\d{1,2})?)', re = s => new RegExp(s, 'i');
  if (base.device) v.device = base.device; if (base.vendor === 'any' && house.length) base.vendor = parseTicket(house.flatMap(s => s.items).join('\n')).vendor; // a hint, it can be changed
  const tasks = INTENTS.filter(i => i.re.test(t) || (i.id === 'policy' && RULE.test(t))).map(i => i.id), has = id => tasks.includes(id);
  if (has('nat') && has('policy') && !/\b(outbound|internal|between)\b/i.test(t)) tasks.splice(tasks.indexOf('policy'), 1); // publishing already includes its rule
  if (has('vpn') && has('ip') && !/\b(change|replace|new) (the )?(wan |public )?(ip|isp|provider|circuit)/i.test(t)) tasks.splice(tasks.indexOf('ip'), 1);
  if (has('vlan')) { set('vlan_id', first(/\bvlan(?:\s*(?:id|number|no\.?|:|#))*\s*(\d{1,4})\b/i)); set('vlan_name', first(/\b(?:vlan name|named|called)\s*[:=]?\s*["']?([\w-]{2,30})/i)); }
  if (has('ip')) { const m = t.match(re(`from\\s+${NET}\\s+to\\s+${NET}`)); if (m) { set('old_ip', m[1]); set('new_ip', m[2]); } set('new_ip', first(re(`new (?:wan |public )?ip(?: address)?\\s*(?:is|:|=)?\\s*${NET}`))); set('old_ip', first(re(`(?:old|current|existing) (?:wan |public )?ip(?: address)?\\s*(?:is|:|=)?\\s*${NET}`))); set('new_gw', first(re(`(?:new )?gateway\\s*(?:is|:|=|to)?\\s*${IP}`))); }
  if (has('vpn')) { set('peer_ip', first(re(`(?:peer|remote gateway|their public ip|remote public ip|remote ip|remote peer)(?: ip)?(?: address)?\\s*(?:is|:|=)?\\s*${IP}`))); set('local_net', first(re(`(?:local|our|source)\\s*(?:network|subnet|lan|side)?\\s*(?:is|:|=)?\\s*${NET}`))); set('remote_net', first(re(`(?:remote|their|destination)\\s*(?:network|subnet|lan|side)\\s*(?:is|:|=)?\\s*${NET}`))); }
  if (has('bgp')) { set('peer_as', first(/\bAS(?:N)?\s*:?\s*(\d{2,10})\b/i)); set('peer_ip', first(re(`(?:peer|neighbou?r)(?: ip)?\\s*(?:is|:|=)?\\s*${IP}`))); }
  if (has('route')) { set('dst_net', first(re(`(?:route|routes|network|destination)\\s*(?:to|for|:)?\\s*${NET}`))); set('next_hop', first(re(`(?:via|next[- ]hop|gateway)\\s*(?:is|:|=)?\\s*${IP}`))); }
  if (has('policy')) { const m = t.match(re(`from\\s+${NET}[^\\n]{0,40}?\\bto\\s+${NET}`)); if (m) { set('src_net', m[1]); set('dst_net', m[2]); } set('src_net', first(re(`source\\s*(?:ip|network)?\\s*[:=]?\\s*${NET}`))); set('dst_net', first(re(`destination\\s*(?:ip|network)?\\s*[:=]?\\s*${NET}`))); }
  if (has('policy') || has('nat')) { const s = t.match(/\b(tcp|udp)\s*(?:port)?s?\s*[\/: ]\s*(\d{1,5}(?:-\d{1,5})?)\b/i) || t.match(/\b(\d{2,5})\s*\/\s*(tcp|udp)\b/i), p = t.match(/\bports?\s*[:=]?\s*(\d{2,5})\b/i); if (s) set('service', /\d/.test(s[1]) ? `${s[2].toUpperCase()}/${s[1]}` : `${s[1].toUpperCase()}/${s[2]}`); else if (p) set('service', 'port ' + p[1]); }
  if (has('nat')) { const all = [...new Set(t.match(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g) || [])], pub = all.filter(x => !isPrivateIp(x)), prv = all.filter(isPrivateIp); if (pub.length === 1) set('public_ip', pub[0]); if (prv.length === 1) set('inside_ip', prv[0]); }
  if (has('upgrade')) { const m = t.match(/\bfrom\s+(?:version\s+|v)?(\d+\.\d+[\w.-]*)\s+to\s+(?:version\s+|v)?(\d+\.\d+[\w.-]*)/i); if (m) { set('cur_ver', m[1]); set('new_ver', m[2]); } else set('new_ver', first(/\bto\s+(?:fortios\s+|pan-?os\s+|version\s+|v)?(\d+\.\d+[\w.-]*)/i)); }
  if (has('size') || has('nic')) { set('vm', first(/\b(?:vm|virtual machine)\s*(?:name)?\s*[:=]?\s*["']?((?=[\w.-]*[\d-])[\w.-]{3,})/i)); set('vcpus', first(/\b(\d{1,2})\s*(?:x\s*)?(?:v?cpus?|cores?)\b/i)); const m = t.match(/\b(\d{1,3})\s*(?:gb|gib|g)\b(?:\s+(?:of\s+)?(?:ram|memory))?/i); if (m) set('memory', m[1] + 'G'); }
  if (has('wifi')) set('ssid', first(/\bssid\s*(?:name)?\s*[:=]?\s*["']?([\w-]{2,32})/i));
  if (has('url')) set('url', first(/\b((?:[a-z0-9-]+\.)+(?:com|net|org|io|eu|co|gov|edu)(?:\/\S*)?)/i));
  if (has('qos')) set('limit', first(/\b(\d+\s*(?:mbps|gbps|mbit|gbit|mb\/s|m|g))\b/i));
  set('interface', first(/(?<![\w-])(port\d{1,2}|wan\d?|internal\d?|ethernet\d+\/\d+(?:\.\d+)?|(?:ge|xe|et)-\d+\/\d+\/\d+|\d\/\d\/\d{1,2})\b/i));
  const link = (t.match(/https?:\/\/\S+/) || [''])[0].replace(/[)>\].,]+$/, '');
  if (!base.num && link) base.num = (decodeURIComponent(link).match(/\b(CHG|CTASK|SCTASK|RITM|REQ|INC|PRB|CS)\d{4,}\b/i) || [''])[0].toUpperCase();
  const body = t.replace(/https?:\/\/\S+/g, ''), flags = [...(base.dateNote ? [base.dateNote] : []), ...HARD.filter(([r]) => r.test(body)).map(x => x[1])];
  // Lines that look like a request but match nothing we know: say so instead of guessing.
  const META = /^(number|short description|company|customer|account|client|planned|start|end|scheduled|location|site|configuration item|cmdb|ci|device|assign|state|priority|risk|type|category|requested|opened|impact|subcategory|channel|case|service|due|contact|link|customer ticket|sub-?\s?state)\b[^:\t]{0,20}(:|\t|$)|^(hello|hi|dear|thanks|thank you|kind regards|regards|best regards)\b/i;
  const words = s => s.toLowerCase().match(/[a-z0-9]{3,}/g) || [], tw = new Set(words(base.title)), again = s => { const w = words(s); return tw.size > 1 && w.length <= tw.size * 2.5 && !/\b(please|need|want|would)\b/i.test(s) && [...tw].filter(x => w.includes(x)).length >= tw.size * .6; }; // the title, repeated
  const unknown = body.replace(/^\s*description\s*:?/gim, '').split(/\n|(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.split(/\s+/).length >= 4 && !META.test(s) && !again(s) && (!tasks.length || /\b(please|need|want|would like|should|must|configure|set ?up|change|add|remove|enable|make|ensure|move|connect|request|create|install|wants|needs)\b/i.test(s)) && !INTENTS.some(i => i.re.test(s)) && !(has('policy') && RULE.test(s)));
  return { ...base, text: t, house, link, tasks, vars: v, flags, unknown };
}
// "Please allow 10.1.1.0/24 to 10.2.2.5" is a firewall rule, also without the word
const RULE = /\b(allow|permit|open|block|deny|access)\b[^\n]*\d{1,3}(?:\.\d{1,3}){3}/i;
const looksLikeTicket = t => /\b(CHG|CTASK|SCTASK|RITM|REQ|INC|PRB|CS)\d{4,}\b/i.test(t) || /^\s*short description\b/im.test(t);
const recipeFor = (intent, vendor) => { const id = intent.r[vendor] || intent.r.any; return id ? RECIPES.find(r => r.id === id) : null; };
// Join several recipes into one plan. The backout runs in reverse order.
function mergeRecipes(list) {
  if (!list.length) return null; if (list.length === 1) return list[0];
  const out = { id: 'merged', n: list.map(r => r.n).join(' + '), v: list.find(r => r.v !== 'any')?.v || 'any', vars: [], pre: [], steps: [], test: [], back: [], impact: '' }, impacts = [], backs = [];
  list.forEach(r => {
    const ren = {}; r.vars.forEach(k => { let n = k; if (!SHARED_VARS.has(k)) for (let i = 2; out.vars.includes(n); i++) n = `${k}_${i}`; ren[k] = n; if (!out.vars.includes(n)) out.vars.push(n); });
    const sw = s => String(s || '').replace(TOKEN, (a, k, f) => ren[k] ? `{{${ren[k]}${f ? '|' + f : ''}}}` : a);
    ['pre', 'steps', 'test'].forEach(k => r[k].forEach(s => { const x = s.map(sw); if (!out[k].some(o => o[0] === x[0] && (o[1] || '') === (x[1] || '')) || k === 'steps') out[k].push(x); }));
    backs.unshift(...r.back.length ? [r.back.map(s => s.map(sw))] : []); if (r.impact) impacts.push(sw(r.impact));
  });
  out.back = backs.flat(); out.impact = [...new Set(impacts)].join(' '); return out;
}
function reviewRequest(q, taskIds, vendor) {
  const its = INTENTS.filter(i => taskIds.includes(i.id)), found = its.map(i => [i, recipeFor(i, vendor)]);
  return { recipes: [...new Set(found.map(f => f[1]).filter(Boolean))], noRecipe: found.filter(f => !f[1]).map(f => f[0].n),
    missing: [...new Set(its.flatMap(i => i.need))].filter(k => !q.vars[k]), ask: [...new Set(its.flatMap(i => i.ask))], tips: [...new Set(its.flatMap(i => i.tips))] };
}

/* ---------- Claude round trip ---------- */
function claudePrompt(c, request) {
  const have = Object.entries(c.vars || {}).filter(([, v]) => v).map(([k, v]) => `${label(k)}: ${v}`).join('\n');
  return `I am a Tier 2/3 network operations engineer. Help me plan the change below.

Real values were replaced with labels such as PUBLIC_IP_1, HOST_1 or NAME_1. Keep every label exactly as written.
Vendor: ${VENDORS[c.vendor] || 'not stated'}. On FortiGate, Palo Alto, Silver Peak and VeloCloud I work in the GUI, so give menu paths there. KVM hosts are CLI only.
If something is missing or you are not sure, put it under QUESTIONS. Do not guess values. Mark steps that interrupt service.

Answer only with one code block in exactly this format. Lines that start with "$ " are commands and belong to the step above them.

SUMMARY
one or two sentences on the approach
IMPACT
one sentence
QUESTIONS
- question for the customer
TIPS
- risk or advice
PRE-CHECKS
- step
$ command
IMPLEMENTATION
- step
TESTS
- step
BACKOUT
- step

--- REQUEST ---
${request || c.title || '[no text]'}${have ? `\n\n--- KNOWN VALUES ---\n${have}` : ''}`;
}
function parsePlan(text) {
  const H = [[/^summary$/, 'summary'], [/^impact$/, 'impact'], [/^(open )?questions$/, 'questions'], [/^(tips|risks|tips and risks)$/, 'tips'], [/^pre-?checks?$/, 'pre'], [/^(implementation|steps|implementation steps)$/, 'steps'], [/^tests?( plan)?$/, 'test'], [/^(backout|rollback)( plan)?$/, 'back']];
  const o = { summary: '', impact: '', questions: [], tips: [], pre: [], steps: [], test: [], back: [] }; let cur = '';
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const l = raw.trim(); if (!l || /^```/.test(l)) continue;
    const key = l.replace(/[#*:]/g, '').trim().toLowerCase(), hd = H.find(([r]) => r.test(key)); if (hd) { cur = hd[1]; continue; } if (!cur) continue;
    if (cur === 'summary' || cur === 'impact') { o[cur] += (o[cur] ? ' ' : '') + l; continue; }
    const cmd = raw.match(/^\s*\$ (.*)$/), item = l.replace(/^(?:[-*•]|\d+[.)])\s+/, '');
    if (cur === 'questions' || cur === 'tips') { if (!/^none\.?$/i.test(item)) o[cur].push(item); continue; }
    const last = o[cur].at(-1); if (cmd) { if (last) last.c += (last.c ? '\n' : '') + cmd[1]; else o[cur].push({ t: 'Run', c: cmd[1] }); }
    else if (item === l && last && last.c && /^\s/.test(raw)) last.c += '\n' + raw.trimEnd(); else o[cur].push({ t: item, c: '' });
  }
  o.ok = o.pre.length + o.steps.length + o.test.length + o.back.length > 0; return o;
}
const restorePlan = (p, map) => JSON.parse(JSON.stringify(p), (_, v) => typeof v === 'string' ? restore(v, map) : v);

/* ---------- Bulk grid ---------- */
// Continue a pattern: "Desk 1" -> "Desk 2", 110 -> 111, 10.1.110.1/24 -> 10.1.111.1/24
function nextCell(prev, cur) {
  const s = String(cur ?? ''), p = String(prev ?? ''); if (!s) return '';
  const nums = x => [...x.matchAll(/\d+/g)].map(m => ({ i: m.index, v: m[0] })), a = nums(p), b = nums(s);
  const skel = x => x.replace(/\d+/g, '#');
  if (p && skel(p) === skel(s)) { const diff = b.map((n, i) => +n.v - +a[i].v), ch = diff.map((d, i) => d ? i : -1).filter(i => i >= 0); if (!ch.length) return s; if (ch.length > 1 && !ch.every(i => diff[i] === diff[ch[0]])) return s; let out = s; [...ch].reverse().forEach(i => { const n = b[i], v = +n.v + diff[i]; out = out.slice(0, n.i) + String(Math.max(0, v)).padStart(n.v[0] === '0' ? n.v.length : 0, '0') + out.slice(n.i + n.v.length); }); const ip = out.match(/\d+(?:\.\d+){3}/); return ip && ipToInt(ip[0]) === null ? '' : out; }
  return p ? '' : s;
}
function extendRows(rows, n) { const out = rows.map(r => [...r]); for (let k = 0; k < n; k++) { const a = out.at(-2), b = out.at(-1); if (!b) break; out.push(b.map((c, i) => a ? nextCell(a[i], c) : /\d+\.\d+\.\d+\.\d+/.test(c) ? c : c.replace(/(\d+)(\D*)$/, (_, d, x) => (+d + 1) + x))); } return out; }
const gridTable = g => ({ head: g.cols, rows: g.data.filter(r => r.some(c => String(c).trim())).map(r => { const o = Object.fromEntries(g.cols.map((c, i) => [c, r[i] ?? ''])); if (g.rules && r.no) o.no = r.no; return o; }) });
function exampleToTemplate(body, picks) { // picks: [{name, value}] longest first so parts are not replaced twice
  return [...picks].filter(p => p.value).sort((a, b) => b.value.length - a.value.length).reduce((s, p) => s.split(/(\{\{[^}]*\}\})/).map(x => x.startsWith('{{') ? x : x.replace(new RegExp(`(?<![\\w])${esc(p.value)}(?![\\w])`, 'g'), `{{${p.name}}}`)).join(''), body);
}
