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
// What is only similar counts when nothing in the text is sure. In a longer ticket it is often a side remark.
function sayFirm(said) {
  // A short request of two sentences that fits one pattern as a whole
  if (said.length > 1 && said.length < 5 && !said.some(q => q.taught || q.not)) { const c = sayClose(said.map(q => q.x).join(' ')); if (c && c.f > .95 && c.gap > .1) { said.forEach((q, i) => { q.like = false; q.ids = i || c.id === 'none' ? [] : [c.id]; q.none = !q.ids.length; }); return; } }
  // The same for two sentences next to each other in a longer text
  if (said.length < 12) said.slice(0, -1).forEach((q, i) => { const z = said[i + 1]; if (q.taught || z.taught || q.not || z.not) return; const c = sayClose(`${q.x} ${z.x}`); if (c && c.id !== 'none' && c.f > .95 && c.gap > .1) { q.like = z.like = false; q.ids = [c.id]; z.ids = []; z.none = true; } });
  // A short text is also read as a whole. That is surer than its sentences one by one, when they give one task or none.
  { const own = said.filter(q => !q.none && !/^\s*(?:hello|hi|hey|dear|good (?:morning|afternoon|evening))\b[^.?!]{0,30}$/i.test(q.x)), ids = new Set(said.flatMap(q => q.ids)), txt = own.map(q => q.x).join(' '); if (own.length > 1 && own.length < 4 && txt.length < 400 && ids.size < 2 && !said.some(q => q.taught || q.not || q.like === false)) { const m = sayModel(txt); if (m && m.id !== 'none' && m.known >= PAT.known && m.p >= PAT.text && !ids.has(m.id)) { own.forEach((q, i) => { q.ids = i ? [] : [m.id]; q.like = !i; q.none = !!i; q.p = m.p; q.check = !i && (m.p < PAT.calm || ids.size > 0); }); return; } } }
  const like = said.filter(q => q.like && q.ids.length); if (!like.length) return; const back = q => { if (said.length < 5 && q.p >= PAT.lost && q.ids[0] !== 'trouble' && q.ids[0] !== 'info' && !q.rule?.length) q.maybe = q.ids[0]; q.ids = q.rule || []; q.like = q.check = false; }, weight = q => q.p + (q.ids[0] === 'trouble' ? .15 : 0), best = like.reduce((a, b) => (weight(b) > weight(a) ? b : a));
  if (said.some(q => !q.like && (q.ids.length || (!q.none && !q.not && TROUBLE.test(sayPlain(q.x)))))) { const other = said.some(q => !q.like && q.ids.length); like.filter(q => !other || q.p < PAT.keep || q.ids[0] === 'trouble').forEach(back); } else like.filter(q => q !== best && (q.p < .9 || [q, best].some(y => y.ids[0] === 'trouble'))).forEach(back);
}
// A change form pasted as text: the tasks are the tables that are filled in, not the words in the empty ones.
function readForm(text, taught) {
  if ((text.match(/\t/g) || []).length < 4) return null; const rows = shCsv(text), F = formSheets([{ name: 'Form', rows, off: false, hidden: 0 }]); if (!F.form) return null;
  const S = F.sheets.filter(s => s.form), R = S.find(s => s.form === 'rules'), nat = S.find(s => s.form === 'nat'), info = formInfo(F.fields), say = F.fields.filter(f => /^(?:additional )?(?:information|comments?|notes|remarks|reason|description|summary|justification|purpose)$/i.test(fmLab(f.k))).map(f => f.v), line = r => r.filter(Boolean).map(x => x.replace(/\s*\n\s*/g, ', ')).join('\t');
  const ops = R ? R.rows.filter(r => r.some(rqStart)).map(r => { const h = rqHeader(R.rows), a = h.map.op === undefined ? {} : rqAct(r[h.map.op]); return a.hand ? 'rulemod' : 'policy'; }) : [], T = new Set([...ops, ...(nat?.rows.length > 1 ? ['nat'] : []), ...(nat?.hand || []).map(x => /outbound/.test(x.t) ? 'snat' : 'nat'), ...(S.some(s => s.form === 'groups') ? ['rulemod'] : [])]);
  const q = readRequest((R ? R.rows.filter(r => r.some(Boolean)).map(r => r.map(x => x.replace(/\s*\n\s*/g, ', ')).join('\t')) : say).join('\n') || 'Form', taught), more = say.length ? readRequest(say.join('\n'), taught) : null; more?.tasks.forEach(k => { if (k !== 'info' && k !== 'trouble') T.add(k); });
  const tasks = INTENTS.map(i => i.id).filter(x => T.has(x)), vars = ops.includes('policy') ? { ...q.vars } : {}; delete vars.device; if (info.device) vars.device = info.device; const byTask = Object.create(null); tasks.forEach(k => { byTask[k] = k === 'policy' ? q.byTask?.policy || {} : {}; });
  return { ...q, ...(more ? { flags: more.flags } : { flags: [] }), text: text.trim(), title: info.type || q.title, num: q.num || info.num, customer: info.customer || q.customer, site: info.site || q.site, tasks, vars, byTask, unknown: more?.unknown || [], said: more?.said || [], other: null, rules: q.rules, flags: [...(more?.flags || []), `This is a form with ${S.map(s => s.name).join(', ')} filled in. Open it in Bulk config to get the config for every row.`, ...(info.date ? [`Date in the form: ${info.date}.`] : [])] };
}
// IPv6: every address gets a stand-in while the text is read, and is put back afterwards. So all the wording works for both.
function readRequest(text, taught) {
  text = String(text ?? ''); let b = 251; while (b > 200 && text.includes(`10.${b}.`)) b--; const seen = new Map(), back = {}; let hosts = 0, nets = 0;
  const flat = text.replace(new RegExp(V6.source, 'gi'), m => { const x = parse6(m); if (!x || !/[0-9a-f]/i.test(m)) return m; if (!seen.has(m)) { const one = !/\//.test(m); if ((one ? hosts : nets) > 238) return m; const a = one ? `10.${b}.250.${++hosts}` : `10.${b}.${++nets}.${x.addr === x.network ? 0 : 1}`; back[a] = { a: x.addr, l: one ? 128 : x.len }; seen.set(m, one ? a : a + '/24'); } return seen.get(m); });
  if (!seen.size) return readRequest4(text, taught);
  const re = new RegExp(`10\\.${b}\\.\\d+\\.\\d+(\\/\\d+)?`, 'g'), put = s => s.replace(re, (m, l) => { const x = back[m.split('/')[0]]; return x ? x.a + (l ? '/' + x.l : '') : m; }), walk = v => typeof v === 'string' ? put(v) : Array.isArray(v) ? v.map(walk) : v instanceof Set ? new Set([...v].map(walk)) : v && Object.getPrototypeOf(v) !== RegExp.prototype && typeof v === 'object' ? Object.assign(Object.create(Object.getPrototypeOf(v)), Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))) : v;
  const q = walk(readRequest4(flat, taught)); if (q.tasks.length) q.flags.push('It has IPv6 addresses, and the commands of the steps are mostly for IPv4. Use Bulk config for rules, objects and routes: it writes both.'); return q;
}
function readRequest4(text, taught) {
  { const f = readForm(String(text ?? ''), taught); if (f) return f; }
  const { text: t, house } = splitNotes(String(text ?? '').replace(/\r\n?/g, '\n').replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u200b\u200c\u200d\ufeff]/g, '')), base = parseTicket(t), v = {}, first = re => (t.match(re) || [])[1] || '';
  const set = (k, x) => { x = String(x || '').trim(); if (x && !v[k]) v[k] = x.replace(/[.,;:]+$/, ''); };
  if (!base.title) base.title = ((t.match(/^\s*(?:subject|betreff|objet|asunto|oggetto|\u043e\u0442\u043d\u043e\u0441\u043d\u043e)\s*:\s*(.+)$/imu) || [])[1] || '').replace(/^(?:(?:re|fw|fwd|aw|wg)\s*:\s*)+/i, '').trim();
  if (base.device) v.device = base.device; if (base.vendor === 'any' && house.length) base.vendor = parseTicket(house.flatMap(s => s.items).join('\n')).vendor; // a hint, it can be changed
  const links = t.replace(/https?:\/\/\S*(?:service-?now|sys_id|\/now\/)\S*/gi, ''), said = sentences(links).flatMap(x => saySplit(x, taught)), on = (sayFirm(said), new Set(said.flatMap(q => q.ids))), found = rulesIn(t); let list = found; { const why = q => WHY.test(q.x) || (PAST.test(q.x) && !ASKS.test(q.x)); if (list?.loose && on.size && ![...on].some(x => /^(policy|nat|snat|rulemod)$/.test(x))) list = null; if (said.some(q => q.ids.length && !why(q))) said.filter(q => why(q) && !q.taught).forEach(q => { q.ids = []; q.none = true; }); on.clear(); said.forEach(q => q.ids.forEach(x => on.add(x))); } if (list && ![...on].some(x => /^(nat|snat|rulemod)$/.test(x)) && !(!list.table && on.has('vpn')) && !(list.loose && on.size && !said.some(q => !q.ids.length && (q.x.match(/\d+\.\d+\.\d+\.\d+/g) || []).length > 1))) on.add('policy');
  const tasks = INTENTS.map(i => i.id).filter(x => on.has(x)), has = id => tasks.includes(id); if (!tasks.length && said.some(q => !q.taught && !q.none && TROUBLE.test(sayPlain(q.x)))) tasks.push('trouble'); if (tasks.length > 1 && has('trouble')) tasks.splice(tasks.indexOf('trouble'), 1);
  if (has('nat') && has('policy') && !list && !said.some(q => q.ids.includes('policy') && !q.ids.includes('nat') && new Set(q.x.match(/\d+\.\d+\.\d+\.\d+/g) || []).size > 1) && !/\b(outbound|internal|between)\b/i.test(t)) tasks.splice(tasks.indexOf('policy'), 1); // publishing already includes its rule
  if (has('vpn') && has('ip') && !/\b(change|replace|new) (the )?(wan |public )?(ip|isp|provider|circuit)/i.test(t)) tasks.splice(tasks.indexOf('ip'), 1);
  // Each task reads its own part of the text: its sentences, and the lines under them. What comes before the first task counts for all.
  const byTask = Object.create(null), part = Object.fromEntries(tasks.map(k => [k, []])); let cur = null, hold = null; const item = new Set([...links.matchAll(/^\s*\d{1,2}[.)]\s+(\S.{0,24})/gm)].map(m => m[1].trim().slice(0, 14)));
  said.forEach(q => { const lab = cur && !item.has(q.x.slice(0, 14).trim()) && !(q.ids.length && !/^\W*(?:old|new|current|previous|existing)\b/i.test(q.x) && (q.x.match(/\d+\.\d+\.\d+\.\d+/g) || []).length > 1) && !/^\s*(?:task|item|step|point|request|change|part)\b|^[^:=\t]*\b(?:need|please|kindly|want|would|create|add|build|set|our|we|needed|required|change)\b|\b(?:vpn|rule|route|tunnel)\b[^:=]{0,12}[:=]/i.test(q.x) && /^\s*\p{L}[\p{L} .\/()-]{1,30}\s*[:=\t]\s*\S/u.test(q.x) && q.x.split(/\s+/).length < 11, own = q.ids.map(k => has(k) ? k : k === 'ip' && has('vpn') ? 'vpn' : k === 'policy' && has('nat') && (q.x.match(/\d+\.\d+\.\d+\.\d+/g) || []).length < 2 ? 'nat' : '').filter(Boolean); const point = item.has(q.x.slice(0, 14).trim()); if (point) hold = null; if (point && !own.length) { hold = []; cur = []; } if (hold && !own.length) { hold.push(q); return; } if (hold) { hold.forEach(z => { z.near = z.sure = new Set(own); own.forEach(k => part[k].push(z)); }); hold = null; } // a new point in the list belongs to the task it leads to
    if (own.length && !lab) cur = own; const near = new Set(own.length ? [...own, ...(lab ? cur : [])] : cur || []); q.near = near; q.sure = own.length || lab ? near : new Set(); (near.size || cur ? near : tasks).forEach(k => part[k].push(q)); });
  tasks.forEach(k => { const o = byTask[k] = {}, put = (n, x) => { x = String(x || '').trim(); if (x && !o[n]) o[n] = x.replace(/[.,;:]+$/, ''); }, mine = part[k], close = mine.filter(q => q.near?.has(k));
    // First the task's own sentences. Only what is still open is looked for in the rest of the text.
    if (k !== 'trouble') [mine.filter(q => q.sure?.has(k)), close].forEach(l => { const rows = l.map(q => q.x).join('\n'); if (l.length) sayValues(rows, l.map(q => ({ ...q, ids: [k] })), x => x === k, k !== 'policy' || !list ? null : list.table ? list : rulesIn(rows), put); });
    sayValues(tasks.length > 1 ? mine.map(q => q.x).join('\n') : t.replace(/(\S) {2,}(?=\S)/g, '$1 '), k === 'trouble' ? said : mine.map(q => ({ ...q, ids: [k] })), x => x === k, k !== 'policy' ? null : !list || list.table || (tasks.length < 2 && !close.length) ? list : rulesIn(mine.map(q => q.x).join('\n')), put); for (const n in o) set(n, o[n]); });
  set('interface', first(/(?<![\w-])(port\d{1,2}|wan\d|internal\d|(?<=\binterface )(?:wan|lan|internal|dmz)|ethernet\d+\/\d+(?:\.\d+)?|(?:ge|xe|et)-\d+\/\d+\/\d+|\d\/\d\/\d{1,2})\b/i));
  const link = (t.match(/https?:\/\/\S+/) || [''])[0].replace(/[)>\].,]+$/, '');
  if (!base.num && link) base.num = (decodeURIComponent(link).match(/\b(CHG|CTASK|SCTASK|RITM|REQ|INC|PRB|CS)\d{4,}\b/i) || [''])[0].toUpperCase();
  const body = t.replace(/https?:\/\/\S+/g, ''), flags = [...(base.dateNote ? [base.dateNote] : []), ...HARD.filter(([r]) => r.test(body)).map(x => x[1])];
  const vl = [...new Set([...t.matchAll(/\bvlan(?:\s*(?:id|number|no\.?|:|#))*\s*(\d{1,4})\b/gi)].map(m => m[1]))]; if (has('vlan') && vl.length > 1) flags.push(`It names more than one VLAN: ${vl.join(', ')}. The plan is for the first one, so repeat it or use Bulk config.`);
  const other = list ? null : lsIn(t); if (other) said.forEach(q => { if (other.rows.includes(lsFlat(q.x))) q.row = true; }); if (other) flags.push(`The text holds a list of ${other.n} ${LS_NAME[other.kind]}. Open it in Bulk config to make them all at once.`);
  said.filter(q => q.not).forEach(q => flags.push(`The client says what must not happen: "${q.x.slice(0, 160)}"`));
  // Lines that look like a request but match nothing we know: say so instead of guessing.
  const words = s => s.toLowerCase().match(/[\p{L}\d]{3,}/gu) || [], tw = new Set(words(base.title)), again = s => { const w = words(s); return tw.size > 1 && w.length <= tw.size * 2.5 && !/\b(please|need|want|would)\b/i.test(s) && [...tw].filter(x => w.includes(x)).length >= tw.size * .6; }; // the title, repeated
  const lost = q => q.maybe && !q.ids.length && q.x !== base.title && !again(q.x) && !has(q.maybe) && !(q.maybe === 'policy' && has('nat')); const unknown = said.filter(q => lost(q) || !q.row && !q.ids.length && !q.taught && !q.not && !q.none && !(tasks.length && ABOUT.test(q.x) && q.x.split(/\s+/).length < 13) && !(q.x === base.title && tasks.length)).filter(q => { const s = q.x; return lost(q) || (s.split(/\s+/).length >= 3 && !/:$/.test(s) && !again(s) && !(list && /\d+\.\d+\.\d+\.\d+/.test(s)) && (!tasks.length || /\b(please|need|want|would like|should|must|configure|set ?up|change|add|remove|enable|make|ensure|move|connect|request|create|install|wants|needs|allow|open|can you|could you|disable|delete|replace|update)\b/i.test(sayPlain(s)))); }).map(q => q.x);
  return { ...base, text: t, house, link, tasks, vars: v, byTask, flags, unknown, said, rules: list ? list.n : 0, other };
}
// Why something is asked for, not what. And sentences about the task before them: "Please install it before the 18th."
const ASKS = /\b(?:please|kindly|need\w*|want\w*|would like|must|should|can you|could you|has to|have to|required?|request\w*)\b/i, PAST = /^\W*(?:[\w-]+,? )?(?:we|i|they|it|our [\w-]+(?: [\w-]+)?|the (?:[\w-]+ ){1,3})\s*(?:have|has|had|'ve) (?:already |just |recently )?(?:been )?\w+(?:ed|lt|ht|ne|wn)\b/i;
const WHY = /^\s*(?:(?:business )?(?:justification|reason|need|purpose|case)|background|duration|grund|begr\u00fcndung|zweck|motif|raison|motivo|\u043f\u0440\u0438\u0447\u0438\u043d\u0430)\s*[:\t]/i, ABOUT = /\b(?:do|install|perform|prepare|complete|finish|schedule|plan|implement|carry out|execute|apply|start|activate|update)\b.{0,20}\b(?:it|them|this|that|the (?:change|work|config\w*|activity|updates?|upgrade))\b|\b(?:call|ring|phone|contact|inform|tell|confirm)\w*\b.{0,12}\b(?:me|us)\b|\bconfirmation\b|\bname (?:should|must|will) be\b|\badd an? exception\b/i;
const TROUBLE = /\b(intermittent\w*|dropp?(?:s|ing)?|unstable|not work\w*|does ?n[o']t work|stopped working|no longer work\w*|can ?not|can't|unable|not able|fail(?:s|ed|ing)?|issues?|problems?|down|outage|offline|slow\w*|unreachable|time ?outs?|timing out|disconnect\w*|packet loss|latency|errors?|not works)\b/i;
const META = /^(request for change|environment|requested by|number|short description|company|customer|account|client|planned|start|end|scheduled|location|site|configuration item|cmdb|ci|device|assign|state|priority|risk|type|category|requested|opened|impact|subcategory|channel|case|service|due|contact|link|customer ticket|sub-?\s?state|from|sent|to|cc|date|urgency|phone|mobile|tel|e-?mail)\b[^:\t]{0,20}(:|\t|$)|^(hello|hi|dear|thanks|thank you|many thanks|kind regards|regards|best regards|good (morning|afternoon|day)|hallo|guten tag|bonjour|cordialement|hola|saludos|gracias|ciao|mit freundlichen|\u0437\u0434\u0440\u0430\u0432\u0435\u0439\u0442\u0435|\u043f\u043e\u0437\u0434\u0440\u0430\u0432\u0438)\b.{0,30}$/iu;
// One request per sentence. Field names in front of the text are left out.
const sentences = t => t.replace(/(\S) {2,}(?=\S)/g, '$1 ').replace(/ +$/gm, '').replace(/^\s*(short description|description|subject|request|details|betreff|objet|asunto|oggetto|\u043e\u0442\u043d\u043e\u0441\u043d\u043e)\s*[:\t][ \t]*/gim, '').replace(/([^\s.:!?;])[ \t]*\n(?=\p{Ll}[^\n:]{8})/gu, (m, a, i, all) => { const up = all.slice(all.lastIndexOf('\n', i) + 1, i + 1), down = all.slice(i + m.length, i + m.length + 40); return /\d+\.\d+\.\d+\.\d+/.test(up) || META.test(up) || /^\s*\p{L}[\p{L} .\/-]{1,30}:\s/u.test(up) || /^(?:please|kindly|can you|could you|would you|we (?:need|want|would)|i (?:need|want|would)|also|bitte|wir ben|merci|veuillez|por favor|per favore|\u043c\u043e\u043b\u044f)\b/i.test(down) ? m : a + ' '; }).replace(/^[ \t]*\d{1,2}[.)][ \t]+(?=\S)/gm, '').split(/\n|(?<=[.!?;])\s+/).map(s => s.replace(/^\s*(?:[-*\u2022>]|\d{1,2}[.)])\s+/, '').trim()).filter(s => s && (!META.test(s) || (/^\s*services?\s*[:\t]/i.test(s) && typeof rqSvc === 'function' && !rqSvc(s.replace(/^[^:\t]*[:\t]/, '')).why) || (!/[:\t]/.test(s) && sayIntents(s).ids.length) || /^[^:\t]*\b(is|are|was|has|have)\b[^:\t]*$/i.test(s)));
// Several requests in one sentence: "Port 9 is dead and the Wi-Fi drops." It is only cut where both sides are clearly a request of their own, and not the same one.
const CUT = /(\s*(?:[,;:]|\s[-\u2013\u2014])\s+(?:(?:and|plus|but|also|then|oh|besides(?: that)?|by the way|on top of that|in addition|while you're at it)\b,?\s*)*|\s+(?:and|plus|but)\s+(?:(?:also|then|besides|by the way)\b,?\s*)*)/i;
const LEADIN = /^\s*(?:(?:and|also|plus|besides(?: that)?|by the way|on top of that|in addition|additionally|furthermore|separately|another thing|one more thing|while you're at it)\b\s*[,:]?\s*)+/i;
// A clause has its own verb: "and the Wi-Fi drops", not "and 10.1.1.2" or "and Wi-Fi there".
const OWNVERB = /^(?:please|kindly|could|can|would|will|who|what|which|how|when|where|is|are|do|does|we|i|you|nobody|no one|somebody|someone|everybody|add|allow|open|block|deny|create|delete|remove|disable|enable|activate|deactivate|set|give|make|send|show|tell|publish|renew|replace|restart|reboot|upgrade|update|back|bundle|join|change|limit|warn|unblock|install|move|put|extend|order|check|test|configure|build|assign|reserve|let|stop|switch|turn|shut|cancel|connect|prepare|reset)\b|\b(?:is|are|was|were|has|have|had|needs?|must|should|shall|can|can't|cannot|could|would|will|won't|wants?|doesn't|don't|didn't|isn't|aren't|keeps?|gets?|goes|go|shows?|drops?|loses?|expires?|ends?|runs?|closes?|opens?|takes?|fails?|smells?|eats?|deletes?|ought|stutters?|leaves?|works?|hangs?|seems?|became|got|went|died|broke|stopped)\b/i;
// Said about the request before it: what follows from it, or how to do it.
const SAMEREQ = /^(?:(?:please |kindly |then )*(?:tell|inform|let|call|ring|confirm|send) (?:me|us|them|you|a (?:short )?(?:confirmation|message|note))\b(?!.{0,40}\b(?:who|which|how many|list|overview)\b)|(?:needs|is|are|has|have|must|should|wants|gets|runs|was|were|will|does|do not|don't|doesn't|cannot|can't|can(?! (?:you|we|i|someone|anyone)\b)|it|here(?:'s| is| are)|they|this|that|he|she|there|these|those|its|their|nobody (?:there|can work)|customers will|the (?:old|other|previous) one (?:is|was)|as soon as|because|since|so|if|when|which|who (?:is|are|has|have) (?:it|they)|one after|both)\b|(?:please |then )*(?:put|set|name|add|remove|reset|check|make sure|ensure|call|collect|delete|pick|assign|move|connect|configure|enable|use|give|apply|test|install)\b.{0,24}\b(?:it|its|them|that|these|those|their|his|her)\b)/i;
function saySplit(x, taught) {
  let whole = { x, ...sayIntents(x, taught) }; if (!whole.taught && /^\W*(?:(?:many |a lot of )?thanks|thank you|great|perfect)\b[^.?!]*\b(?:again|now|fine|great|works?|working|solved|fixed)\b/i.test(x) && !ASKS.test(x) && !TROUBLE.test(x) && !/\b(?:add|open|allow|block|create|remove|delete|send|set|change|restart|renew)\b|\?/i.test(x)) return [{ x, ids: [], none: true }]; const lead = x.replace(LEADIN, ''); if (lead !== x && lead.length > 12 && !whole.ids.length && !whole.taught && !whole.not) whole = { x, ...sayIntents(lead, taught) }; const bits = x.split(CUT); if (whole.taught || whole.not || bits.length < 3 || x.length > 600 || WHY.test(x) || /^[^,;]{0,60}\s[-\u2013]\s*\p{L}[\p{L} ]{1,24}:/u.test(x) || /[\t|]/.test(x)) return [whole];
  // Clear enough to ask about, not to decide: it becomes a line "is this a request?" instead of getting lost.
  const maybe = t => { t = t.trim(); if (t.split(/\s+/).length < 4 || !OWNVERB.test(t)) return ''; const q = sayIntents(t, taught); return q.ids.length === 1 && !q.not && !/^(?:trouble|info)$/.test(q.ids[0]) && (!q.like || q.p >= PAT.maybe) ? q.ids[0] : ''; };
  const firm = t => { if (t.trim().split(/\s+/).length < 3 || !OWNVERB.test(t.trim())) return null; const q = sayIntents(t.trim(), taught); return q.ids.length && !q.not && !(q.like && q.p < PAT.calm) && !q.doubt ? q : null; };
  const out = [{ t: bits[0], q: firm(bits[0]) }], rest = [];
  for (let i = 2; i < bits.length; i += 2) {
    const cur = out.at(-1), join = bits[i - 1], t = bits[i], q = SAMEREQ.test(t.trim()) ? null : firm(t);
    if (q && cur.q && !q.ids.some(k => out.some(o => o.q?.ids.includes(k))) && q.ids[0] !== 'trouble') { out.push({ t, q }); continue; }
    const was = q && !cur.q && /[a-z;]/i.test(join) && maybe(cur.t); if (was && !q.ids.includes(was)) { rest.push({ x: cur.t.trim(), ids: [], maybe: was, cut: true }); out[out.length - 1] = { t, q }; continue; }
    const own = !q && !SAMEREQ.test(t.trim()) && cur.q && maybe(t); if (own && !out.some(o => o.q?.ids.includes(own) || o.own === own)) { rest.push({ x: t.trim(), ids: [], maybe: own, cut: true }); continue; } { cur.t += join + t; if (!cur.q) cur.q = firm(cur.t) || q; }
  }
  return out.length < 2 && !rest.length ? [whole] : [...out.map(o => ({ x: o.t.trim(), ...o.q, like: false, cut: true })), ...rest.filter(r => !out.some(o => o.q?.ids.includes(r.maybe)))];
}
// A form, a table or several lines of rules inside the ticket itself
function rulesIn(t) {
  if (typeof rqHeader !== 'function' || !/\d+\.\d+\.\d+\.\d+/.test(t)) return null; // In a paragraph, "We are 407 people here." is not part of the rule before it.
  const own = l => /[|;\t]/.test(l) || !/\d+\.\d+\.\d+\.\d+/.test(l) ? l : l.split(/(?<=[\p{L}\d)]\.)\s+(?=\p{Lu})/u).filter(x => /\d+\.\d+\.\d+\.\d+|\b(?:tcp|udp|ports?|protocols?|services?|https?|ssh|rdp|allow|permit|deny|block)\b/i.test(x)).join(' ');
  const rows = rqText(t.split('\n').map(own).join('\n')); if (!rows.length) return null; const h = rqHeader(rows); if (!h.rules) return null;
  const c = 'name,source,destination,service,action,from,to,comment'.split(','), d = rqRows(rows, h, h.map, c, true).data.map(x => Object.fromEntries(c.map((k, i) => [k, x[i]]))).filter(x => !rqAddrs(x.source).why || !rqAddrs(x.destination).why); if (d.some(x => /[\p{L}\d)]\.\s+\p{Lu}/u.test(x.service || '') && (h.kind === 'text' || (!h.kind && !h.n)))) return null;return d.length ? { n: d.length, first: d[0], kind: h.kind, table: d.length > 1 && !/^(?:text|form)$/.test(h.kind || '') && h.n > 0, loose: h.kind === 'text' || (!h.kind && !h.n) } : null;
}
// "Please allow 10.1.1.0/24 to 10.2.2.5" is a firewall rule, also without the word
const RULE = /\b(allow|permit|open|block|deny|access)\b[^\n]*\d{1,3}(?:\.\d{1,3}){3}/i;
const looksLikeTicket = t => /\b(CHG|CTASK|SCTASK|RITM|REQ|INC|PRB|CS)\d{4,}\b/i.test(t) || /^\s*short description\b/im.test(t);
const recipeFor = (intent, vendor) => { const id = intent.r[vendor] || intent.r.any; return id ? RECIPES.find(r => r.id === id) : null; };
// Join several recipes into one plan. The backout runs in reverse order.
function mergeRecipes(list) {
  if (!list.length) return null; if (list.length === 1) return list[0];
  const names = []; const out = { id: 'merged', names, n: list.map(r => r.n).join(' + '), v: list.find(r => r.v !== 'any')?.v || 'any', vars: [], pre: [], steps: [], test: [], back: [], impact: '' }, impacts = [], backs = [];
  list.forEach(r => {
    const ren = {}; r.vars.forEach(k => { let n = k; if (!SHARED_VARS.has(k)) for (let i = 2; out.vars.includes(n); i++) n = `${k}_${i}`; ren[k] = n; if (!out.vars.includes(n)) out.vars.push(n); });
    names.push(ren); const sw = s => String(s || '').replace(TOKEN, (a, k, f) => ren[k] ? `{{${ren[k]}${f ? '|' + f : ''}}}` : a);
    ['pre', 'steps', 'test'].forEach(k => r[k].forEach(s => { const x = s.map(sw); if (!out[k].some(o => o[0] === x[0] && (o[1] || '') === (x[1] || '')) || k === 'steps') out[k].push(x); }));
    backs.unshift(...r.back.length ? [r.back.map(s => s.map(sw))] : []); if (r.impact) impacts.push(sw(r.impact));
  });
  out.back = backs.flat(); out.impact = [...new Set(impacts)].join(' '); return out;
}
function reviewRequest(q, taskIds, vendor) {
  const its = INTENTS.filter(i => taskIds.includes(i.id)), found = its.map(i => [i, recipeFor(i, vendor)]);
  const recipes = [...new Set(found.map(f => f[1]).filter(Boolean))], names = (recipes.length > 1 && mergeRecipes(recipes).names) || [], ren = i => names[recipes.indexOf(recipeFor(i, vendor))] || {}, vars = {}, from = {};
  // Every task fills its own fields. The same field of a second task gets a number, as in the joined plan.
  const fields = new Set(names.flatMap(o => Object.values(o))), put = (i, own) => Object.entries((q.byTask || {})[i.id] || {}).forEach(([k, x]) => {
    const r = ren(i)[k] || (recipes.length === 1 && recipeFor(i, vendor) ? k : ''); if (!r === own) return; let n = r || k; const taken = y => (vars[y] && vars[y] !== x) || (!r && fields.has(y)); if (taken(n)) { if (SHARED_VARS.has(k)) return; for (let j = 2; taken(n); j++) n = `${k}_${j}`; } vars[n] = x; (from[i.id] ||= {})[k] = n; });
  its.forEach(i => put(i, true)); its.forEach(i => put(i, false)); // first what the plan asks for, then the rest
  const known = new Set(Object.values(q.byTask || {}).flatMap(o => Object.keys(o))); Object.entries(q.vars).forEach(([k, x]) => { if (!known.has(k) && !vars[k]) vars[k] = x; });
  return { vars, recipes, noRecipe: found.filter(f => !f[1]).map(f => f[0].n),
    missing: [...new Set(its.flatMap(i => i.need.map(k => from[i.id]?.[k] || ren(i)[k] || k)))].filter(k => !vars[k]), ask: [...new Set(its.flatMap(i => i.ask))], tips: [...new Set(its.flatMap(i => i.tips))] };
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
  const x6 = V6.exec(s), y6 = V6.exec(p), b6 = x6 && parse6(x6[0]), a6 = y6 && parse6(y6[0]); // hexadecimal, so ::9 is followed by ::a
  if (b6 && (!p || (a6 && a6.len === b6.len && p.replace(y6[0], '#') === s.replace(x6[0], '#')))) { if (!p) return s; const of = q => parse6(q.addr).net, n = of(b6) * 2n - of(a6); return n < 0n || n >> 128n ? '' : s.replace(x6[0], () => fmt6(n) + (/\//.test(x6[0]) ? '/' + b6.len : '')); }
  const nums = x => [...x.matchAll(/\d+/g)].map(m => ({ i: m.index, v: m[0] })), a = nums(p), b = nums(s);
  const skel = x => x.replace(/\d+/g, '#');
  if (p && skel(p) === skel(s)) { const diff = b.map((n, i) => +n.v - +a[i].v), ch = diff.map((d, i) => d ? i : -1).filter(i => i >= 0); if (!ch.length) return s; if (ch.length > 1 && !ch.every(i => diff[i] === diff[ch[0]])) return s; let out = s; [...ch].reverse().forEach(i => { const n = b[i], v = +n.v + diff[i]; out = out.slice(0, n.i) + String(Math.max(0, v)).padStart(n.v[0] === '0' ? n.v.length : 0, '0') + out.slice(n.i + n.v.length); }); const ip = out.match(/\d+(?:\.\d+){3}/); return ip && ipToInt(ip[0]) === null ? '' : out; }
  return p ? '' : s;
}
function extendRows(rows, n) { const out = rows.map(r => [...r]); for (let k = 0; k < n; k++) { const a = out.at(-2), b = out.at(-1); if (!b) break; out.push(b.map((c, i) => a ? nextCell(a[i], c) : /\d+\.\d+\.\d+\.\d+/.test(c) || parse6((V6.exec(c) || [''])[0]) ? c : c.replace(/(\d+)(\D*)$/, (_, d, x) => (+d + 1) + x))); } return out; }
// A name for the new rule when the ticket has no list: from the names in its text, else from the addresses
function ticketRule(q) {
  const v = q.vars, d = v.dst_net || v.inside_ip; if (v.policy_name || !d || !q.tasks.some(x => /^(?:policy|nat)$/.test(x))) return null; const s = q.tasks.includes('nat') && !v.src_net ? { items: [{ any: 1 }] } : rqAddrs(v.src_net), t = rqAddrs(d), p = rqSvc(v.service || 'any'); if (s.why || t.why || p.why || (q.tasks.includes('nat') && q.tasks.includes('policy'))) return null;
  const lab = txNames(`${q.title || ''}\n${q.text || ''}`).by, all = [...s.items, ...t.items].filter(x => x.v && lab.has(x.v)); return { name: rqTitle({ own: '', said: '', src: s.items, dst: t.items, svc: p.items, act: /\b(?:block|deny|drop)\b/i.test(q.text || '') ? 'deny' : 'allow' }, lab, rqStyle(), 35, { prefix: q.num }), objs: [...new Map(all.map(x => [x.v, rqTidy(lab.get(x.v))])).entries()].filter(x => x[1]).map(([a, n]) => `${n} = ${bareHost(a)}`) };
}
const gridTable = g => ({ head: g.cols, rows: g.data.filter(r => r.some(c => String(c).trim())).map(r => { const o = Object.fromEntries(g.cols.map((c, i) => [c, r[i] ?? ''])); if (r.no) o.no = r.no; if (r.net) o.net = r.net; if (r.lab) o.lab = r.lab; return o; }) });
function exampleToTemplate(body, picks) { // picks: [{name, value}] longest first so parts are not replaced twice
  return [...picks].filter(p => p.value).sort((a, b) => b.value.length - a.value.length).reduce((s, p) => s.split(/(\{\{[^}]*\}\})/).map(x => x.startsWith('{{') ? x : x.replace(new RegExp(`(?<![\\w])${esc(p.value)}(?![\\w])`, 'g'), `{{${p.name}}}`)).join(''), body);
}
