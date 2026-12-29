// Error decoder: finds known messages in pasted lines. The messages are in errors.txt.
const ERRORS = [], ERR_V = { ci: 'Cisco', asa: 'Cisco ASA', fo: 'FortiGate', pa: 'Palo Alto', ju: 'Juniper', ar: 'Aruba', any: 'Every vendor' };
function addErrors(text, list = ERRORS, user = false) {
  let e; text.split('\n').forEach((l, n) => {
    const bad = m => { throw Error(user ? `"${l.slice(0, 60)}": ${m}.` : `errors.txt line ${n + 1}: ${m}`); }, rx = s => { try { return new RegExp(s, 'i'); } catch { bad('this search pattern is not valid'); } };
    const k = l.slice(0, 2).trim(), v = l.slice(2).trim(); if (!l.trim() || l.startsWith('//') || l.startsWith('##')) return;
    if (k === '=') { const [a, ...t] = v.split('|'), [vend, q] = a.trim().split(' '); if (!ERR_V[vend]) bad(`the vendor code has to be one of ${Object.keys(ERR_V).join(', ')}`); list.push(e = { v: vend, t: t.join('|').trim(), u: q === '?', re: [], weak: [], ex: [], why: '', causes: [], cmds: [], note: '' }); }
    else if (!e) bad('start with a line like "= ci | Title"'); else if (!v) bad('there is no text after the sign');
    else if (k === '~') e.re.push(rx(v)); else if (k === '~?') e.weak.push(rx(v)); else if (k === 'e') e.ex.push(v); else if (k === '.') e.why += (e.why ? ' ' : '') + v; else if (k === '-') e.causes.push(v); else if (k === '!') e.note = v;
    else if (k === '>') { const [c, ...d] = v.split(' -- '); e.cmds.push({ c, d: d.join(' -- ') }); } else bad(`it has to start with one of these signs and a space: e . - > ! ~`);
  });
}
const ERR_SIGN = [['asa', /%(ASA|FTD)-\d-\d{6}|ERROR: % /], ['ci', /%[A-Z][A-Z0-9_]*-(?:\w+-)?[0-7]-[A-Z]|^\s*% ?[A-Z][a-z]/], ['fo', /\b(devid|logid|logdesc|policyid|subtype|devname|trace_id)=|msg="|\bike \d*:|command parse error|Return code -/], ['pa', /\bTRAFFIC\b|\bSYSTEM,|\bTHREAT,|\bflow_\w+|phase-[12] nego|interzone-default|session end reason/i], ['ju', /\b(rpd|mib2d|kmd|dcd|mgd|chassisd|alarmd|craftd|iked)\[\d+\]|RT_FLOW|SNMP_TRAP_|\[edit\b|^error: /], ['ar', /\blacp-block\b|hpe-|Invalid input: /]];
const errVendor = l => ERR_SIGN.find(([, re]) => re.test(l))?.[0] || '';
const ERR_LEVEL = ['Emergency: the device cannot be used', 'Alert: act now', 'Critical', 'Error', 'Warning', 'Normal, but worth knowing', 'Information', 'Debug'];
const ERR_FACT = { why: 'Reason', reason: 'Reason', from: 'From', to: 'To', state: 'State', proto: 'Protocol', sport: 'Source port', flags: 'TCP flags', nameif: 'Interface name', out: 'Going out of', action: 'Action', ip: 'IP address', by: 'From', word: 'Stopped at', code: 'Code', name: 'Name', offer: 'It offers', counter: 'Counter', srcintf: 'Coming in', dstintf: 'Going out', policy_id: 'Policy number', msg: 'Message', app: 'Application', as: 'AS' };

// BGP notification codes: RFC 4271, 4486, 5492, 8538, 9234 and 9384
const BGP_CODE = {
  1: ['Message header error', { 1: 'the messages lost their order', 2: 'wrong message length', 3: 'unknown message type' }, 'Rare. Think of a different BGP password, an MTU problem or a software fault.'],
  2: ['The neighbours do not agree when they open the session', { 1: 'other BGP version', 2: 'wrong AS number', 3: 'bad router ID', 4: 'unsupported option', 6: 'hold time not accepted', 7: 'a capability is not supported', 11: 'the BGP roles do not fit' }, 'Compare AS numbers, router IDs and address families on both sides.'],
  3: ['Error in a route update', { 1: 'malformed attribute list', 2: 'unknown well-known attribute', 3: 'a required attribute is missing', 4: 'attribute flags', 5: 'attribute length', 6: 'invalid origin', 8: 'invalid next hop', 9: 'optional attribute', 10: 'invalid network', 11: 'malformed AS path' }, 'One route from the neighbour is broken. Find out which one, and ask the neighbour to filter it.'],
  4: ['Hold timer expired', {}, 'No keepalive arrived for the whole hold time. Check the link, packet loss, the CPU, and the MTU if it happens just after the session comes up.'],
  5: ['State machine error', {}, 'A message came at the wrong moment. Usually it repairs itself. If it returns, look for a software fault.'],
  6: ['Session closed on purpose (Cease)', { 1: 'maximum number of routes reached', 2: 'an admin shut the session down', 3: 'the neighbour was removed from the config', 4: 'an admin reset the session', 5: 'connection rejected', 6: 'other config change', 7: 'two connections at the same time, one was closed', 8: 'out of resources', 9: 'hard reset', 10: 'BFD says the path is down' }, 'Somebody or something ended it. The subcode tells you what.'],
  7: ['Route refresh message error', { 1: 'wrong message length' }, 'Rare. Look for a software fault.']
};
const BGP_DO = { '2/2': 'Compare the AS number each side has for the other. Check "local-as" too.', '6/1': 'The neighbour receives more routes than its limit allows. Find out why there are more, then raise the limit or filter.', '6/2': 'Nothing is broken. Ask who shut it down and why.', '6/3': 'The neighbour statement is gone on one side. Ask if that was planned.', '6/4': 'Somebody cleared the session. It should come back within a minute.', '6/5': 'One side does not want this neighbour: it is not configured there, or its address is another one.', '6/7': 'Harmless. Both sides called at the same time.', '6/10': 'Look at BFD and the link, not at BGP. Short interruptions trigger it.' };
function bgpNotice(l) {
  if (!/notif|\bcease\b|^\W*bgp (error |code |notification )?\d\/\d+\W*$/i.test(l)) return null; const m = l.match(/\bcode:? (\d)\b(?:[^;,]*?(?:,? ?sub-?code:? (\d+)))?/i) || l.match(/(?:^|[\s(])([1-7])\/(\d{1,2})(?=$|[\s),;.])/); if (!m) return null;
  const c = BGP_CODE[m[1]]; if (!c) return null; const sub = +m[2] || 0, dir = l.match(/\b(sent|received|rcvd)\b/i)?.[1].toLowerCase(), ip = l.match(/\d+\.\d+\.\d+\.\d+/)?.[0], x = c[1][sub];
  return { v: 'any', t: `BGP notification ${m[1]}/${sub}: ${x || c[0].toLowerCase()}`, why: `${c[0]}. ${dir === 'sent' ? 'This device sent it, so this device found the problem or ended the session.' : dir ? 'The neighbour sent it, so the neighbour found the problem or ended the session. Its log knows more.' : 'The side that sent it found the problem or ended the session.'}`, causes: [BGP_DO[`${m[1]}/${sub}`] || c[2]], cmds: [{ c: 'show ip bgp neighbors {{peer_ip}} | include state|reset|notif', p: 'ci' }, { c: 'show bgp neighbor {{peer_ip}}', p: 'ju' }, { c: 'get router info bgp neighbors {{peer_ip}}', p: 'fo' }, { c: 'show routing protocol bgp peer', p: 'pa' }], note: '', ex: [], vals: ip ? { peer_ip: ip } : {}, key: `bgp${m[1]}/${sub}` };
}
// key=value logs, as FortiGate writes them
function errFields(l) { const o = {}; for (const m of l.matchAll(/\b([a-z_]+)=("([^"]*)"|[^\s,]+)/gi)) o[m[1].toLowerCase()] = m[3] ?? m[2]; const r = {}; Object.entries({ srcip: 'src_ip', dstip: 'dst_ip', dstport: 'dst_port', remip: 'peer_ip', vpntunnel: 'tunnel', srcintf: 'interface', dstintf: 'dstintf', policyid: 'policy_id', reason: 'reason', action: 'action', msg: 'msg' }).forEach(([a, b]) => { if (o[a] && o[a] !== 'N/A') r[b] = o[a]; }); return Object.keys(o).length > 3 ? r : {}; }
// Which of the causes does the line itself name?
const errNamed = (cause, l) => { const i = cause.indexOf(':'); if (i < 1 || i > 70) return false; const low = ` ${l.toLowerCase()} `; return cause.slice(0, i).split(/, | or | and /).some(w => { w = w.trim().toLowerCase().replace(/…/g, ''); if (w.length < 2 || /^(one side|the other|interface|a mac|ping|route|certificate|link|tunnel|temperature|power supply|server|client|better|expected|not expected|udp|tcp)$/.test(w)) return false; const j = low.indexOf(w); return j > 0 && !/[\w]/.test(low[j - 1]) && !(/^-?\d+$/.test(w) ? /[\d.]/ : /[a-z0-9]/).test(low[j + w.length] || ' '); }); };
function decodeText(text, vendor = '') {
  const lines = text.replace(/\r/g, '').split('\n').map(l => l.trim().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').slice(0, 2000)).filter(l => /[a-z0-9]{2}/i.test(l)), count = {}; lines.forEach(l => { const v = errVendor(l); if (v) count[v] = (count[v] || 0) + 1; });
  const main = vendor || Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || '', small = lines.length <= 3, found = new Map(), left = [];
  lines.forEach(l => {
    const own = vendor || errVendor(l) || main, best = [];
    ERRORS.forEach((e, i) => { if (vendor && e.v !== vendor && e.v !== 'any' && !(vendor === 'asa' && e.v === 'ci')) return; if (e.v !== 'any' && own && e.v !== own && errVendor(l) && !(vendor === 'asa')) return; for (const re of [...e.re, ...(e.v === own || (small && !own) ? e.weak : [])]) { const m = l.match(re); if (m) { best.push({ e, i, m, s: (e.mine ? 5000 : 0) + (e.v === own ? 2000 : e.v === 'any' ? 0 : 500) + Math.min(400, m[0].length) }); break; } } });
    best.sort((a, b) => b.s - a.s || a.i - b.i); const b = best[0], n = bgpNotice(l), put = (key, e, vals) => { const x = found.get(key); if (!x) found.set(key, { ...e, n: 1, lines: [l], vals, named: new Set(e.causes.filter(c => errNamed(c, l))) }); else { x.n++; if (!x.lines.includes(l)) x.lines.push(l); Object.entries(vals).forEach(([k, v]) => { if (!x.vals[k]) x.vals[k] = v; }); e.causes.filter(c => errNamed(c, l)).forEach(c => x.named.add(c)); } };
    if (n) put(n.key, n, n.vals); if (b) put(b.i, b.e, { ...errFields(l), ...Object.fromEntries(Object.entries(b.m.groups || {}).filter(([, v]) => v).map(([k, v]) => [k, v.replace(/[.,;:]+$/, '')])) }); if (b || n) return;
    const sev = l.match(/%([A-Z][A-Z0-9_]*)-(?:\w+-)?([0-7])-(\w+)/); left.push({ l, sev: sev ? +sev[2] : null, id: sev ? `${sev[1]} ${sev[3]}` : '' });
  });
  const hits = [...found.values()].map(x => ({ ...x, causes: [...x.causes.filter(c => x.named.has(c)), ...x.causes.filter(c => !x.named.has(c))] }));
  return { lines: lines.length, vendor: main, hits, left, near: hits.length ? [] : errNear(text, vendor || main) };
}
// Nothing exact: compare the words
const ERR_STOP = new Set('the and for with from this that not are was has have can cannot could error failed failure you your interface address while when into does'.split(' ')), errWords = s => [...new Set((s.toLowerCase().match(/[a-z][a-z0-9-]{2,}/g) || []).filter(w => !ERR_STOP.has(w)).map(w => w.replace(/(ing|ed|es|s)$/, '')))];
let ERR_IDX;
function errNear(text, vendor) {
  ERR_IDX ||= ERRORS.map(e => ({ e, a: new Set(errWords(`${e.t} ${e.ex.join(' ')}`)), b: new Set(errWords(`${e.why} ${e.causes.join(' ')}`)) })); const df = w => ERR_IDX.filter(x => x.a.has(w) || x.b.has(w)).length, q = errWords(text).slice(0, 40).map(w => [w, df(w)]).filter(([, n]) => n).map(([w, n]) => [w, Math.log(1 + ERR_IDX.length / n)]); if (!q.length) return [];
  const all = q.reduce((a, [, n]) => a + n, 0); return ERR_IDX.filter(x => !vendor || x.e.v === vendor || x.e.v === 'any').map(x => ({ e: x.e, s: q.reduce((a, [w, n]) => a + (x.a.has(w) ? n : x.b.has(w) ? n * .5 : 0), 0) })).filter(x => x.s >= Math.max(2.2, all * .3)).sort((a, b) => b.s - a.s).slice(0, 5).map(x => ({ ...x.e, n: 0, lines: [], vals: {}, named: new Set() }));
}
const errReport = r => r.hits.map(x => [`${x.t}${x.n > 1 ? ` (${x.n} times)` : ''}`, x.lines[0], x.why, ...x.causes.slice(0, 3).map(c => `- ${c}`)].join('\n')).join('\n\n');
if (typeof module !== 'undefined' && module) module.exports = { addErrors, decodeText, ERRORS, errReport, bgpNotice };
// Only our own words, so a client text with "constructor" or "toString" finds nothing.
[BGP_CODE, BGP_DO].forEach(o => Object.setPrototypeOf(o, null));
