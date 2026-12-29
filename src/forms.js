/* ---------- Change forms: several tables and fields on one sheet ---------- */
// No layout is built in. A table is found by what its titles mean, a field by its label, wherever they stand.
// formParts gives [{ kind, title, n, rows, at, fields, rest }]. The rows of a part keep their place, so row numbers stay those of the file.
const FM_KIND = { rules: 'Firewall rules', nat: 'NAT rules', groups: 'Address groups' };
const FM_LABEL = /^(?:(?:the|your|our|customer|client|company|technical|tech|site|local|requested|desired|preferred|example|[\p{L}\d]+ service) )*(?:(?:[\p{L}\d]+ )?service (?:type|id)|change (?:type|category|number|window|date|reason)|type of change|time category|date|date (?:desired|requested|required|of change)|(?:desired|requested|required|implementation|start|end) (?:date|time)|estimated lead time|lead time|company(?: name)?|customer(?: name)?|client(?: name)?|contact(?: name| number| person| details)?|name|phone(?: number)?|telephone|mobile|e ?mail(?: address)?|(?:device|firewall|host)(?: name| id)?|hostname|site(?: name| id)?|location|address|city|country|priority|urgency|impact|risk|reason|justification|business (?:reason|justification)|purpose|description|summary|(?:additional )?(?:information|comments|notes|remarks)|requester|requested by|requestor|approver|approved by|approval|ticket(?: number| id)?|reference(?: number)?|circuit id|maintenance window|department|role|kunde|firma|ansprechpartner|telefon|datum|standort|gerät|grund|beschreibung|société|contact technique|téléphone|raison|empresa|contacto|teléfono|fecha|motivo|dispositivo)$/iu;
const FM_BLANK = /^(?:(?:please )?(?:select|choose|pick|enter|fill in)\b.{0,40}|<[^<>\d]*>|\[[^\[\]\d]*\]|[-_.\u2026]{2,}|\u2610)$/i, fmLab = s => rqDash(s).replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\d]+/gu, ' ').trim();
const fmSegs = r => { const o = []; r.forEach((v, c) => { if (v && !(o.length && o.at(-1).v === v && o.at(-1).e === c - 1)) o.push({ v, c, e: c }); else if (v) o.at(-1).e = c; }); return o; };
const fmIsLabel = s => /[^\d\s]\s*:\s*\*?$/.test(s) && s.length < 60 || FM_LABEL.test(fmLab(s));
// NAT: what a title means. original and translated address and service, or the names people use for them
function fmNat(head) {
  const m = {}, put = (k, i) => { m[k] ??= i; }; head.forEach((x, i) => {
    const t = ` ${rqWords(x).join(' ')} `, re = r => r.test(t), src = re(/ (source|src|quelle|origen) /), dst = re(/ (destination|dest|dst|ziel|destino) /), svc = re(/ (services?|ports?|protocols?) /), tr = re(/ (translated|xlated|mapped|post nat|after nat|new|natted|nat (source|src|destination|dest|dst|ip|address|services?|ports?)) /), or = re(/ (original|orig|real|pre nat|before nat) /);
    if (re(/ nat type | type of nat /)) return put('type', i); if (re(/ (bi ?directional|both ways|two way|bidirektional) /)) return put('both', i); if (re(/ (zone|interface) /) && (src || dst)) return put(src ? 'from' : 'to', i);
    if (re(/ (description|comments?|remarks?|notes?) /)) return put('note', i); if (re(/ (add remove|action|operation|add delete) /)) return put('op', i); if (!tr && !or && !(src || dst || svc)) return;
    if (svc && !(src && !tr && !or)) return put(tr ? 'tsvc' : 'osvc', i); if (src || dst) put((tr ? 't' : 'o') + (src ? 'src' : 'dst'), i); });
  return (m.tsrc !== undefined || m.tdst !== undefined) && (m.osrc !== undefined || m.odst !== undefined) ? m : null;
}
function fmGroups(head, rows = []) {
  const m = {}, val = i => rows.filter(r => r[i]).length; head.forEach((x, i) => { const w = rqWords(x), t = ` ${w.join(' ')} `, g = / (groups?|gruppe|groupe|grupo) /.test(t); if (g && !/ (members?|address(es)?|hosts?|ips?|action) /.test(t.replace(/ (address|object|host|network|ip) (?=(object )?groups? )/g, ' '))) { if (m.group === undefined || (head[m.group] !== x && val(i) >= val(m.group))) m.group = i; } else if (/ (action|add remove|operation|request type) /.test(t)) m.op ??= i; else if (/ (members?|ips?|address(es)?|networks?|subnets?|hosts?|adressen?|direcci(ó|o)n) /.test(t)) m.ip ??= i; else if (/ (description|comments?|remarks?|notes?) /.test(t)) m.note ??= i; });
  return m.group !== undefined && m.ip !== undefined ? m : null;
}
const fmNumbered = s => /^(?:[\p{L}][\p{L} ]{0,30})?[ #.:-]*(?:no\.? ?)?\d{1,3}[.):]?$/u.test(s);
function fmHead(rows, i) {
  const r = rows[i], s = fmSegs(r); if (s.length < 2 || r.some(rqStart) || s.some(x => x.v.length > 90)) return null; const own = [...new Set(r.map((x, c) => x && c).filter(c => c !== ''))];
  const nat = fmNat(r); if (nat) return { kind: 'nat', m: nat }; const m = rqMap(r); if (m.source !== undefined && m.destination !== undefined && !s.some(x => /:\s*$/.test(x.v))) return { kind: 'rules', m };
  const g = fmGroups(r, rows.slice(i + 1, i + 40)); if (g) return { kind: 'groups', m: g }; if (own.length < 3 || s.length < 3 || s.some(x => /:\s*$/.test(x.v))) return null;
  const nx = rows.slice(i + 1).find(x => x.some(Boolean)), l = lsRead(r); return l.kind && l.kind !== 'nat' && Object.keys(l.m).length >= Math.max(2, s.length * .5) && nx && fmSegs(nx).length >= 2 && !fmSegs(nx).some(x => /:\s*$/.test(x.v)) ? { kind: 'list:' + l.kind, m: l.m } : null;
}
function formParts(rows0) {
  const rows = rows0.map(r => r.map(c => FM_BLANK.test(c) ? '' : c)), any = r => r.some(Boolean), heads = []; if (rows.length > 3000) return null;
  rows.forEach((r, i) => { const h = fmHead(rows, i); if (h) heads.push({ at: i, ...h }); }); const parts = [], used = new Set();
  heads.forEach((h, k) => {
    let end = heads[k + 1]?.at ?? rows.length; const head = rows[h.at], mc = Object.entries(h.m).filter(([q, v]) => q !== 'guess' && typeof v === 'number').map(([, v]) => v); let left = head.findIndex(Boolean), low = Math.min(...mc), lab = -1;
    // A column in front that only numbers the lines ("Rule change #1") is not data, and its title is the name of the table.
    if (!h.kind.startsWith('list')) { const v = rows.slice(h.at + 1, Math.min(end, h.at + 60)).map(r => r[left]).filter(Boolean), q = rqField(head[left])?.[0], real = mc.filter(c => c !== left); if ((!v.length || fmNumbered(v[0])) && real.length > 1 && !/^(source|destination)$/.test(q) && !(q === 'name' && !v.length) && !/^\W*(?:#|no|nr|id|line|row)\W*$/i.test(head[left]) && !(q === 'name' && v.length && !/\b(?:change|rules?|request|line|row|entry)\b[^\d]*#?\d/i.test(v[0]))) { lab = left; low = Math.min(...real); } else if (!head[0] && rows.slice(h.at + 1, end).some(r => { const f = r.findIndex(Boolean); return f >= 0 && f < left && fmNumbered(r[f]); })) lab = rows.slice(h.at + 1, end).map(r => r.findIndex(Boolean)).filter(f => f >= 0 && f < left)[0]; }
    // The table ends where something else begins after an empty line
    let gap = false; for (let i = h.at + 1; i < end; i++) { const s = fmSegs(rows[i]); if (!s.length) { gap = true; continue; } if (!s.some(x => rqStart(x.v)) && fmIsLabel(s[0].v) && (gap ? s.length < 4 || s.filter(x => fmIsLabel(x.v)).length > 1 : /:\s*\*?$/.test(s[0].v))) { end = i; break; } const f = s[0].c, num = fmNumbered(s[0].v); if ((gap || f < Math.min(low, left)) && !num && (f < low || (s.length === 1 && s[0].e - s[0].c > 1) || (s.length <= 3 && fmIsLabel(s[0].v))) && !(f >= low && s.some(x => rqStart(x.v)))) { end = i; break; } if (s.some(x => x.c >= low)) gap = false; }
    while (end > h.at + 1 && !(any(rows[end - 1]) && fmSegs(rows[end - 1]).length > 1)) { const s = fmSegs(rows[end - 1]); if (s.length === 1 && (fmNumbered(s[0].v) || (s[0].c >= low && rqStart(s[0].v)))) break; end--; }
    let title = lab >= 0 && fmLab(head[lab]).split(' ').length > 1 ? head[lab] : ''; for (let i = h.at - 1, n = 0; !title && i >= 0 && n < 3; i--, n++) { const s = fmSegs(rows[i]); if (used.has(i)) break; if (s.length === 1 && s[0].v.length < 80 && !rqStart(s[0].v) && !FM_LABEL.test(fmLab(s[0].v))) { title = s[0].v; used.add(i); } else if (s.length) break; }
    const R = rows.map((r, i) => i >= h.at && i < end ? r.map((x, c) => c === lab ? '' : x) : r.map(() => '')), body = R.slice(h.at + 1, end), main = h.kind === 'rules' ? ['source', 'destination'] : h.kind === 'nat' ? ['osrc', 'odst', 'tsrc', 'tdst'] : h.kind === 'groups' ? ['group', 'ip'] : Object.keys(h.m), n = body.filter(r => main.some(q => h.m[q] !== undefined && r[h.m[q]])).length;
    for (let i = h.at; i < end; i++) used.add(i); parts.push({ kind: h.kind, title: title.replace(/[:*\s]+$/, ''), n, at: h.at, end, rows: R, m: h.m, lab });
  });
  // The rest of the sheet: labels with a value next to them, or under them
  const fields = [], rest = [], form = !parts.length && rqHeader(rows).kind === 'form'; for (let i = 0; i < rows.length; i++) { if (used.has(i)) continue; const s = fmSegs(rows[i]); if (!s.length) continue; const nx = rows[i + 1] && !used.has(i + 1) ? fmSegs(rows[i + 1]) : [];
    if (s.length > 1 && s.every(x => fmIsLabel(x.v)) && nx.length && nx.some(x => s.some(y => y.c === x.c)) && !nx.some(x => fmIsLabel(x.v))) { s.forEach(x => fields.push({ k: x.v, v: rows[i + 1][x.c], c: x.c, r: i })); i++; continue; }
    for (let j = 0; j < s.length; j++) { const x = s[j], one = x.v.match(/^([^:\n]{2,40}):\s+(\S[\s\S]*)$/); if (one && FM_LABEL.test(fmLab(one[1]))) { fields.push({ k: one[1], v: one[2], c: x.c, r: i }); continue; } if (fmIsLabel(x.v)) { const y = s[j + 1], v = y && !fmIsLabel(y.v) ? y.v : ''; if (form && rqField(x.v) && !FM_LABEL.test(fmLab(x.v))) continue; fields.push({ k: x.v, v, c: x.c, r: i }); if (v) j++; } else if (!form) rest.push(x.v); } }
  const F = fields.map(f => ({ ...f, k: f.k.replace(/[:*\s]+$/, '') })).sort((a, b) => a.c - b.c || a.r - b.r); if (!parts.length && F.filter(f => f.v).length < 2) return null;
  return { parts, fields: F, rest: [...new Set(rest)] };
}
// The details a change needs, from the fields
function formInfo(fields) {
  const get = re => fields.find(f => f.v && re.test(fmLab(f.k)))?.v || ''; return { customer: get(/^(?:company|firma|empresa|société)(?: name)?$/i) || get(/^(?:company|customer|client|firma|kunde|empresa|société)(?: name)?$/i), device: get(/\b(?:device|firewall|host ?name|gerät|dispositivo)\b/i), site: get(/^(?:site|location|standort)\b/i), num: get(/\b(?:ticket|change number|case)\b/i).match(/\b[A-Z]{2,6}\d{5,}\b/)?.[0] || '', type: get(/\b(?:change type|type of change)\b/i) || get(/\bservice type\b/i), date: get(/\bdate desired\b|\b(?:desired|requested|required|implementation|start) date\b|\bdate (?:requested|required)\b/i) || get(/^date$/i) };
}
const FM_NEW = /\b(?:add(?:ed|ing|ition|itions)?|new|create|created|allow|allowed|permit|permitted|change|changes)\b/i;
const FM_ADD = s => { const a = rqAct(s); return !s ? '' : a.hand || (/^(deny|allow)$/.test(a.act) && !a.word ? 'add' : 'odd'); };
// NAT rows. One public address to one inside address becomes a published server. Everything else is listed to do by hand.
function formNat(p) {
  const rows = [], hand = [], g = (r, k) => p.m[k] === undefined ? '' : rqDash(r[p.m[k]]).replace(/\s*\n\s*/g, ', '), NO = /^(?:none|no|n\/?a|-+|original|same|unchanged|not translated)$/i;
  p.rows.forEach((r, i) => { if (i <= p.at || i >= p.end) return; const v = {}; ['type', 'both', 'from', 'to', 'osrc', 'odst', 'osvc', 'tsrc', 'tdst', 'tsvc', 'op', 'note'].forEach(k => { v[k] = g(r, k); }); if (!['osrc', 'odst', 'osvc', 'tsrc', 'tdst', 'tsvc'].some(k => v[k])) return;
    const nn = k => NO.test(v[k]) || v[k] === v['o' + k.slice(1)] ? '' : v[k], ts = nn('tsrc'), td = nn('tdst'), tp = NO.test(v.tsvc) ? '' : v.tsvc, no = i + 1, host = s => { const a = rqAddrs(s); return !a.why && a.items.length === 1 && /\/32$/.test(a.items[0].v || '') ? a.items[0].v.slice(0, -3) : ''; };
    const by = why => { const L = [['Type', v.type], ['Both directions', v.both], ['Source zone', v.from], ['Destination zone', v.to], ['Original source', v.osrc], ['Original destination', v.odst], ['Original service', v.osvc], ['Translated source', v.tsrc], ['Translated destination', v.tdst], ['Translated service', v.tsvc], ['Request', v.op], ['Comment', v.note]].filter(x => x[1]); hand.push({ no, t: `NAT rule from row ${no}: ${why}\n${L.map(([a, b]) => `  ${(a + ':').padEnd(24)}${b}`).join('\n')}` }); }, op = FM_ADD(v.op);
    if (op && op !== 'add') return by(op === 'odd' ? `it is not clear what "${v.op}" means` : op === 'remove' ? 'remove it' : 'change the existing rule'); if (td && !ts) {
      const pub = host(v.odst), inn = host(td), a = rqSvc(v.osvc), b = tp ? rqSvc(tp) : a, one = s => !s.why && s.items.every(x => /^(tcp|udp)$/.test(x.p) && /^\d+$/.test(x.d)); if (/^(?:yes|y|x|true|ja|oui|si|sí)$/i.test(v.both)) return by('translate in both directions'); if (v.osrc && !(rqAddrs(v.osrc).items || []).some(x => x.any)) return by('publish the server for this source only');
      if (!pub || !inn) return by('publish the server. The addresses are not one public and one inside address'); if (!v.osvc || !one(a) || !one(b) || (b.items.length !== a.items.length)) return by('publish the server. The ports need to be entered as they are');
      if (b.items.some((x, j) => x.p !== a.items[j].p)) return by('publish the server. The two services use different protocols'); a.items.forEach((x, j) => { const o = [v.note || `${inn}-${x.d}`, pub, inn, x.p, x.d, b.items[j].d, v.from]; o.no = no; rows.push(o); }); return; }
    if (ts && !td) return by(/^(?:yes|y|x|true|ja|oui|si|sí)$/i.test(v.both) ? 'translate this address in both directions (static NAT)' : 'hide the source behind this address (outbound NAT)'); by(ts && td ? 'translate source and destination' : 'no translated address is given, so ask the client or exclude this traffic from NAT'); });
  return { head: ['Name', 'Public IP', 'Inside IP', 'Protocol', 'Public port', 'Inside port', 'Zone'], rows, hand };
}
// Address groups: one row per address. A line without a group name belongs to the group above it.
function formGroups(p) {
  const rows = [], hand = [], names = {}; let grp = '', act = ''; p.rows.forEach((r, i) => { if (i <= p.at || i >= p.end) return; const g = k => p.m[k] === undefined ? '' : rqDash(r[p.m[k]]), ip = g('ip'), no = i + 1; if (!g('group') && !ip) { grp = ''; act = ''; return; } if (g('group')) { grp = g('group').replace(/\s+/g, ' '); act = g('op'); } else if (g('op')) act = g('op');
    const a = rqAddrs(ip), op = p.m.op === undefined ? 'add' : FM_ADD(act), by = w => hand.push({ no, t: `Address group from row ${no}: ${w}\n  Group:      ${grp || '-'}\n  Action:     ${act || '-'}\n  Addresses:  ${ip.replace(/\s*\n\s*/g, ', ') || '-'}` });
    if (!grp) return by('the group has no name'); if (op !== 'add') return by(!op ? 'the form does not say if these are added or removed' : op === 'remove' ? 'remove these from the group. Check first which rules use it' : op === 'odd' ? `it is not clear what "${act}" means` : 'change the group'); if (a.why || a.items.some(x => x.any || /^fqdn|-/.test(x.v))) return by(a.why ? `the address ${a.why}` : 'add these to the group. A range, a name or "any" is entered by hand');
    a.items.forEach(x => { const o = [grp, rqObj(x), x.v]; o.no = no; rows.push(o); if (p.m.op === undefined || /^\W*(?:new|create|created)\b/i.test(act)) (names[rqKey(grp)] ||= []).push(x.v.replace(/\/32$/, '')); }); });
  // A rule may name a group of this form. That is only safe when the form gives the whole group, not when it adds to one.
  return { head: ['Group', 'Name', 'IP address'], rows, hand, names };
}
// A file as the app shows it: every table of every sheet is one entry, filled ones first.
function formSheets(sheets) {
  const out = [], fields = [], rest = [], empty = [], raw = []; let form = false;
  sheets.forEach(s => {
    const f = formParts(s.rows); if (!f) { if (sheets.length > 1 && s.rows.length && !s.rows.slice(1).some(r => r.some(Boolean)) && rqHeader(s.rows).rules) empty.push(s.name); else out.push(s); return; }
    if (sheets.length > 1 && f.parts.length && f.parts.every(p => !p.n) && f.fields.filter(x => x.v).length < 2) { empty.push(s.name); return; }
    const real = f.fields.filter(x => x.v), odd = f.parts.some(p => p.kind === 'nat' && fmNat(p.rows[p.at]).tdst !== undefined || p.kind === 'groups' || p.lab >= 0) || real.length > 2 || new Set(f.parts.map(p => p.kind)).size > 1 || f.parts.some(p => fmTitleAct(p)); if (real.length > 1) { fields.push(...f.fields); rest.push(...f.rest); }
    if (!f.parts.length || !odd) { out.push(s); return; } form = true; raw.push(s); if (real.length < 2) rest.push(...f.rest);
    f.parts.forEach(p => { const name = `${sheets.length > 1 ? s.name + ': ' : ''}${p.title || FM_KIND[p.kind] || 'List'}`; if (!p.n) { empty.push(p.title || FM_KIND[p.kind] || s.name); return; }
      if (p.kind === 'nat' || p.kind === 'groups') { const c = p.kind === 'nat' ? formNat(p) : formGroups(p); out.push({ ...s, name, rows: [c.head, ...c.rows], hand: c.hand, names: c.names, form: p.kind, made: true }); return; }
      const t = fmTitleAct(p); let R = p.rows; if (t) R = R.map((r, i) => [...r, i === p.at ? t[0] : i > p.at && i < p.end && r.some(Boolean) ? t[1] : '']); out.push({ ...s, name, rows: R, form: 'rules', n: p.n }); }); });
  return { sheets: out, fields: fields.filter((x, i) => x.v && fields.findIndex(y => y.k === x.k && y.v === x.v) === i), rest: [...new Set(rest)], empty, form, raw };
}
// "Rules to remove" above a table without such a column counts for every row in it.
function fmTitleAct(p) { if (p.kind !== 'rules') return null; const t = p.title.toLowerCase(), add = FM_NEW.test(t); if (p.m.op === undefined && RQ_GONE.test(t) && !add) return ['Request type', 'Remove']; if (p.m.op === undefined && p.m.action === undefined && RQ_STOP.test(t) && !add) return ['Action', 'Deny']; return null; }
const formIn = t => (t.match(/\t/g) || []).length > 3 && formSheets([{ name: 'Form', rows: shCsv(t), off: false, hidden: 0 }]).form;
// Which way a rule goes: "in" from public addresses, "out" to public addresses
function rqWay(src, dst) { const pub = l => l.length && l.every(x => x.v && !/^fqdn/.test(x.v) && !isPrivateIp(x.v.split(/[-\/]/)[0])), a = pub(src), b = pub(dst); return a && !b ? 'in' : b && !a ? 'out' : ''; }
BULK.push(
  { n:'FortiGate: address groups', head:'group,name,ip', rows:'BLOCKED-IPS,H-203.0.113.50,203.0.113.50/32', before:'', body:'config firewall address\n    edit "{{name}}"\n        set subnet {{ip|network}} {{ip|mask}}\n    next\nend\nconfig firewall addrgrp\n    edit "{{group}}"\n        append member "{{name}}"\n    next\nend', after:'', undoBefore:'', undo:'config firewall addrgrp\n    edit "{{group}}"\n        unselect member "{{name}}"\n    next\nend\nconfig firewall address\n    delete "{{name}}"\nend', undoAfter:'', tip:'A group that does not exist yet is made. FortiGate does not accept an empty group, so delete a group that the undo would leave empty.' },
  { n:'Palo Alto: address groups', head:'group,name,ip', rows:'BLOCKED-IPS,H-203.0.113.50,203.0.113.50/32', before:'', body:'set address "{{name}}" ip-netmask {{ip}}\nset address-group "{{group}}" static "{{name}}"', after:'', undoBefore:'', undo:'delete address-group "{{group}}" static "{{name}}"\ndelete address "{{name}}"', undoAfter:'', tip:'A group that does not exist yet is made. If the undo leaves a new group empty, delete the group as well.' },
  { n:'Juniper: address groups', head:'group,name,ip', rows:'BLOCKED-IPS,H-203.0.113.50,203.0.113.50/32', before:'', body:'set security address-book global address {{name}} {{ip}}\nset security address-book global address-set {{group}} address {{name}}', after:'', undoBefore:'', undo:'delete security address-book global address-set {{group}} address {{name}}\ndelete security address-book global address {{name}}', undoAfter:'', tip:'Does the device keep addresses inside its zones? Then add them there instead.' },
  { n:'Cisco: address groups (ASA)', head:'group,ip', rows:'BLOCKED-IPS,203.0.113.50/32', before:'configure terminal', body:'object-group network {{group}}\n network-object {{ip|network}} {{ip|mask}}\n exit', after:'end', undoBefore:'configure terminal', undo:'object-group network {{group}}\n no network-object {{ip|network}} {{ip|mask}}\n exit', undoAfter:'end', tip:'A group that does not exist yet is made.' }
);
