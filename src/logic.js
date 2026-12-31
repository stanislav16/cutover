// Pure logic: no page access here, so it can be tested with Node.
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const unEsc = s => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot|apos|nbsp));/gi, (_, x, d, n) => { if (n) return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[n.toLowerCase()]; const c = x ? parseInt(x, 16) : +d; return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; });

/* ---------- IP helpers ---------- */
const ipToInt = s => { const p = String(s).trim().split('.'); if (p.length !== 4) return null; let n = 0; for (const x of p) { if (!/^\d{1,3}$/.test(x) || +x > 255) return null; n = n * 256 + +x; } return n; };
const intToIp = n => [24, 16, 8, 0].map(b => Math.floor(n / 2 ** b) % 256).join('.');
const maskToLen = m => { const n = ipToInt(m); if (n === null) return null; for (let l = 0; l <= 32; l++) if (2 ** 32 - 2 ** (32 - l) === n) return l; return null; };
function parseCidr(s) {
  const m = String(s).trim().match(/^(\d+\.\d+\.\d+\.\d+)(?:\s*\/\s*(\d{1,2})|[\s\/]+(\d+\.\d+\.\d+\.\d+))?$/);
  if (!m) return null;
  const ip = ipToInt(m[1]); const len = m[2] !== undefined ? +m[2] : m[3] ? maskToLen(m[3]) : 32;
  if (ip === null || len === null || len > 32) return null;
  const size = 2 ** (32 - len), net = Math.floor(ip / size) * size;
  return { addr: intToIp(ip), len, net, last: net + size - 1, size, network: intToIp(net), broadcast: intToIp(net + size - 1),
    mask: intToIp(2 ** 32 - size), wildcard: intToIp(size - 1), first: intToIp(len >= 31 ? net : net + 1), lastHost: intToIp(len >= 31 ? net + size - 1 : net + size - 2), hosts: len >= 31 ? size : size - 2 };
}
// IPv6 is kept apart: the same fields where they make sense, and big numbers for net and last.
const V6 = /(?<![a-z0-9:.])(?:[0-9a-f]{0,4}:){2,8}(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f]{1,4}|(?<=::))(?:\s*\/\s*\d{1,3})?(?!\w|:[\w:]|\.\d)/i;
const fmt6 = n => { const g = Array.from({ length: 8 }, (_, i) => Number(n >> BigInt(112 - 16 * i) & 0xffffn)); let at = -1, len = 1; for (let i = 0; i < 8; i++) { let j = i; while (j < 8 && !g[j]) j++; if (j - i > len) { at = i; len = j - i; } if (j > i) i = j; } const x = l => l.map(y => y.toString(16)).join(':'); return at < 0 ? x(g) : `${x(g.slice(0, at))}::${x(g.slice(at + len))}`; };
function parse6(s) {
  const m = String(s ?? '').trim().match(/^\[?([0-9a-f:]+(?:\d+(?:\.\d+){3})?)\]?(?:\s*\/\s*(\d{1,3}))?$/i); if (!m || !m[1].includes(':')) return null;
  let a = m[1]; const v4 = a.match(/\d+(?:\.\d+){3}$/); if (v4) { const n = ipToInt(v4[0]); if (n === null) return null; a = a.slice(0, v4.index) + Math.floor(n / 65536).toString(16) + ':' + (n % 65536).toString(16); }
  const h = a.split('::'); if (h.length > 2) return null; const g = h.map(x => x ? x.split(':') : []), k = 8 - g.flat().length; if (g.flat().some(x => !/^[0-9a-f]{1,4}$/i.test(x)) || (h.length === 2 ? k < 1 : k !== 0)) return null;
  const len = m[2] === undefined ? 128 : +m[2]; if (len > 128) return null; const n = [...g[0], ...Array(k).fill('0'), ...(g[1] || [])].reduce((r, x) => r << 16n | BigInt('0x' + x), 0n), size = 1n << BigInt(128 - len), net = n / size * size;
  return { v6: true, addr: fmt6(n), len, net, last: net + size - 1n, size, network: fmt6(net), lastHost: fmt6(net + size - 1n) };
}
const parseNet = s => parseCidr(s) || parse6(s), sameKind = (a, b) => !!a.v6 === !!b.v6, netHas = (n, x) => sameKind(n, x) && x.net >= n.net && x.net <= n.last;
// One host, written with /32 or /128. 2001:db8::/32 is a network.
const oneHost = v => /^[^:]*\/32$|:.*\/128$/.test(v), bareHost = v => oneHost(v) ? v.replace(/\/\d+$/, '') : v;
function rangeToCidrs(a, b) {
  let s = ipToInt(a); const e = ipToInt(b), out = [];
  if (s === null || e === null || s > e) return null;
  while (s <= e) { let len = 32; while (len > 0) { const sz = 2 ** (32 - len + 1); if (s % sz !== 0 || s + sz - 1 > e) break; len--; } out.push(intToIp(s) + '/' + len); s += 2 ** (32 - len); }
  return out;
}
function findOverlaps(text) {
  const nets = [], bad = [];
  text.split(/[\n,;]+/).map(x => x.trim()).filter(Boolean).forEach(l => { const p = parseNet(l); p ? nets.push({ ...p, src: l }) : bad.push(l); });
  const hits = [];
  for (let i = 0; i < nets.length; i++) for (let j = i + 1; j < nets.length; j++) if (sameKind(nets[i], nets[j]) && nets[i].net <= nets[j].last && nets[j].net <= nets[i].last) hits.push([nets[i].src, nets[j].src]);
  return { count: nets.length, bad, hits };
}
const isPrivateIp = ip => { const n = ipToInt(ip); if (n === null) return true; const inn = c => { const p = parseCidr(c); return n >= p.net && n <= p.last; };
  return ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '127.0.0.0/8', '169.254.0.0/16', '0.0.0.0/8', '224.0.0.0/3', '100.64.0.0/10'].some(inn); };

/* ---------- Templates ---------- */
const FILTERS = { mask: v => parseCidr(v)?.mask, wildcard: v => parseCidr(v)?.wildcard, network: v => parseNet(v)?.network, first: v => parseCidr(v)?.first, last: v => parseCidr(v)?.lastHost,
  addr: v => String(v).split('/')[0].trim(), len: v => { const p = parseNet(v); return p && String(p.len); }, upper: v => v.toUpperCase(), lower: v => v.toLowerCase() };
const TOKEN = /\{\{\s*([\w ]+?)\s*(?:\|\s*(\w+)\s*)?\}\}/g;
const varsIn = s => [...new Set([...String(s || '').matchAll(TOKEN)].map(m => m[1]))];
function fill(s, vals, miss) {
  return String(s || '').replace(TOKEN, (all, k, f) => {
    let v = Object.hasOwn(vals, k) ? vals[k] : ''; if (v === undefined || v === null || v === '') { miss && miss.add(k); return all; }
    if (f) { const r = FILTERS[f] ? FILTERS[f](v) : null; if (r === null || r === undefined) { miss && miss.add(`${k}|${f}`); return all; } v = r; }
    return v;
  });
}
function parseTable(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim()); if (!lines.length) return { head: [], rows: [] };
  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const split = l => { const o = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === sep && !q) { o.push(cur.trim()); cur = ''; } else cur += ch; } o.push(cur.trim()); return o; };
  const head = split(lines[0]); return { head, rows: lines.slice(1).map(l => { const c = split(l), r = {}; head.forEach((h, i) => r[h] = c[i] ?? ''); return r; }) };
}
function bulkRender(tpl, table) {
  const miss = new Set(), make = (b, body, a) => body ? [b, ...table.rows.map(r => fill(body, r, miss)), a].filter(Boolean).join('\n') : '';
  const config = make(tpl.before, tpl.body, tpl.after), undo = make(tpl.undoBefore, tpl.undo, tpl.undoAfter);
  const warn = [], first = table.head[0], seen = {};
  table.rows.forEach((r, i) => { const k = r[first]; if (k && seen[k]) warn.push(`Row ${i + 1}: "${k}" is already used in row ${seen[k]}.`); else if (k) seen[k] = i + 1; });
  if (miss.size) warn.push('Empty or invalid values for: ' + [...miss].join(', ') + '.');
  return { config, undo, warn };
}

/* ---------- ServiceNow text ---------- */
const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
// us: read 05/12 as May 12. A time with Z, UTC or GMT is turned into local time, because the window fields are local.
function parseDate(s, us = false) {
  if (!s) return ''; s = s.replace(/\s*\u0433\.?(?=\s|,)/g, ''); const p = n => String(n).padStart(2, '0'), T = '(?:T|[ ,]|\\bat\\b)+(\\d{1,2}):(\\d{2})(?::\\d{2}(?:\\.\\d+)?)?\\s*([ap]\\.?m\\b\\.?)?\\s*(Z\\b|UTC\\b(?![+-])|GMT\\b(?![+-]))?', at = d => s.match(new RegExp(d + T, 'i')), MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
  let m, y, mo, d;
  if ((m = at('(\\d{4})[-/.](\\d{1,2})[-/.](\\d{1,2})'))) [, y, mo, d] = m;
  else if ((m = at('(\\d{1,2})[./-](\\d{1,2})[./-](\\d{4})'))) { [, d, mo, y] = m; if (+mo > 12 || (+d <= 12 && m[0].includes('/') && (us || m[6]))) [d, mo] = [mo, d]; }
  else if ((m = at(`(\\d{1,2})(?:st|nd|rd|th)?[ -]+${MON}[ ,-]+(\\d{4})`))) { [, d, mo, y] = m; mo = MONTHS.indexOf(mo.toLowerCase()) + 1; }
  else if ((m = at(`${MON}[ -]+(\\d{1,2})(?:st|nd|rd|th)?,?[ -]+(\\d{4})`))) { [, mo, d, y] = m; mo = MONTHS.indexOf(mo.toLowerCase()) + 1; }
  else return '';
  let H = +m[4]; const pm = m[6]?.[0].toLowerCase(); if (pm === 'p' && H < 12) H += 12; if (pm === 'a' && H === 12) H = 0;
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || H > 23 || +m[5] > 59) return '';
  if (m[7]) { const x = new Date(Date.UTC(+y, mo - 1, +d, H, +m[5])); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`; }
  return `${y}-${p(mo)}-${p(d)}T${p(H)}:${m[5]}`;
}
function parseTicket(text) {
  const lines = text.replace(/\r/g, '').split('\n').map(l => l.trim());
  const LABELS = /^(customer ticket reference|short description|description|company|customer|account|client|planned start( date)?|planned end( date)?|start date|end date|scheduled start|scheduled end|location|site|configuration item|cmdb ci|ci|device|assignment group|assigned to|state|priority|risk|type|category|number|impact|justification|implementation plan|backout plan|test plan|requested by|case type|channel|category|subcategory|service type|due date|opened|contact|link)\s*[:\t]?\s*(.*)$/i;
  const get = (...names) => { for (const n of names) for (let i = 0; i < lines.length; i++) { const m = lines[i].match(LABELS); if (!m || m[1].toLowerCase() !== n) continue; if (m[m.length - 1]) return m[m.length - 1].replace(/^[:\s]+/, ''); const nx = lines.slice(i + 1).find(Boolean); if (nx && !LABELS.test(nx)) return nx; } return ''; };
  const NUM = /\b(CHG|CTASK|SCTASK|RITM|REQ|INC|PRB|CS)\d{5,}\b/i, num = ((get('number').match(NUM) || text.match(NUM) || [''])[0]).toUpperCase();
  const t = text.toLowerCase(), v = /forti/.test(t) ? 'forti' : /palo|pan-?os|\bpa-\d{3}/.test(t) ? 'palo' : /juniper|junos|\bsrx|\bex\d{4}|\bmx\d/.test(t) ? 'junos' : /silver ?peak|edgeconnect/.test(t) ? 'sp' : /velo ?cloud/.test(t) ? 'velo' : /aruba|aos-cx/.test(t) ? 'aruba' : /\bcisco\b|\bcatalyst\b|\bnexus\b|\bios[- ]?xe\b|\bnx-?os\b|\basa ?\d{4}/.test(t) ? 'cisco' : /\bkvm\b|virsh/.test(t) ? 'kvm' : /esxi|vmware/.test(t) ? 'esxi' : 'any';
  const when = [get('planned start date', 'planned start', 'start date', 'scheduled start'), get('planned end date', 'planned end', 'end date', 'scheduled end')], parts = when.map(x => x.match(/(\d{1,2})\/(\d{1,2})\/\d{4}/)).filter(Boolean);
  // 01/14 in one of the dates tells how to read the other one too
  const us = parts.some(x => +x[2] > 12), unsure = !us && !/\b[ap]\.?m\b/i.test(when.join(' ')) && parts.length && parts.every(x => +x[1] <= 12 && +x[2] <= 12 && x[1] !== x[2]);
  return { num, dateNote: unsure ? `I read ${parts[0][0]} as day/month/year. Check the window on the Details tab.` : '', title: get('short description'), customer: get('company', 'customer', 'account', 'client'), site: get('location', 'site'), device: get('configuration item', 'cmdb ci', 'ci', 'device'),
    start: parseDate(when[0], us), end: parseDate(when[1], us), vendor: v };
}

/* ---------- Sanitizer ---------- */
// Every country ending except .sh .py .md .ps .so .do, which are file names far more often.
const DOMAINS = new RegExp('(?<![\\w/.-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+(?:com|net|org|info|biz|gov|edu|mil|int|io|app|dev|tech|online|site|shop|cloud|global|group|network|systems|services|solutions|local|lan|corp|internal|intra|intranet|home|ad|ae|af|ag|ai|al|am|ao|ar|at|au|az|ba|bd|be|bf|bg|bh|bj|bn|bo|br|bs|bw|by|bz|ca|cd|cg|ch|ci|cl|cm|cn|co|cr|cu|cv|cy|cz|de|dj|dk|dz|ec|ee|eg|es|et|eu|fi|fj|fo|fr|ga|ge|gg|gh|gi|gl|gm|gn|gr|gt|gy|hk|hn|hr|ht|hu|id|ie|il|im|in|iq|ir|is|it|je|jm|jo|jp|ke|kg|kh|kr|kw|kz|la|lb|li|lk|lr|ls|lt|lu|lv|ly|ma|mc|me|mg|mk|ml|mm|mn|mo|mr|mt|mu|mv|mw|mx|my|mz|na|ne|ng|ni|nl|no|np|nz|om|pa|pe|ph|pk|pl|pr|pt|py(?=/)|qa|re|ro|rs|ru|rw|sa|sc|sd|se|sg|si|sk|sl|sm|sn|sr|sv|sy|sz|td|tg|th|tj|tm|tn|to|tr|tt|tv|tw|tz|ua|ug|uk|us|uy|uz|va|ve|vn|ws|ye|za|zm|zw)(?![\\w-]|\\.\\w)', 'gi');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Will is a person and will is a word, so a name that is also an ordinary word counts only as it is written.
const nameRe = n => new RegExp(`(?<![A-Za-z0-9])${esc(n)}(?![A-Za-z0-9])`, typeof NM !== 'undefined' && /^\p{Lu}\p{Ll}+$/u.test(n) && nmKnown(n) ? 'g' : 'gi');
function sanitize(text, o = {}) {
  const map = [], idx = {}, count = {}; let secrets = 0;
  const lab = (kind, val) => { const key = kind + '|' + val.toLowerCase(); if (!idx[key]) { count[kind] = (count[kind] || 0) + 1; idx[key] = `${kind}_${count[kind]}`; map.push([idx[key], val]); } return idx[key]; };
  let s = text; const X = '<SECRET_REMOVED>';
  s = s.replace(/-----BEGIN [^-]+-----[\s\S]*?-----END [^-]+-----/g, () => { secrets++; return X; });
  const sec = (re, keep = 1) => { s = s.replace(re, (...m) => { if (m[0].includes(X)) return m[0]; secrets++; return m[keep] + X; }); };
  // Cisco style keys, where a number or a word stands between the keyword and the secret
  sec(/(\bcrypto\s+isakmp\s+key\s+(?:[0-9]\s+)?)(\S+)/gi); sec(/(\b(?:tacacs|radius)(?:-server)?\b[^\n]*?\bkey\s+(?:(?:[0-9]|plaintext|ciphertext)\s+)?)(\S+)/gi);
  sec(/(^[ \t]*(?:failover|set)[ \t]+key[ \t]+)("[^"\n]+"|\S+)/gim); sec(/(\bmd5-key\s+\d+\s+)("[^"\n]+"|\S+)/gi); sec(/(\bmd5\s+\d+\s+key\s+)("[^"\n]+"|[^\s;]+)/gi); sec(/(\b(?:standby|vrrp)\s+(?:\d+\s+)?authentication\s+(?:text\s+)?)(?!md5\b|text\b)(\S+)/gi);
  // any setting whose name ends like a secret: auth-pwd, chap-secret, ldap-login-password, wifi-passphrase
  sec(/((?:^|[\s"'{])(?:[a-z0-9]+-)*(?:auth-?|priv-?|[a-z0-9]+-)(?:passwd|password|passphrase|pwd|secret|psk|password-value|community-string|security-key)["']?[ \t]+(?:ENC[ \t]+)?)(?!(?:is|was|are|for|and|enable|disable|yes|no|level|policy|ascii|hex|text|plaintext|ciphertext|local|remote|key|ascii-text|hexadecimal|md5|sha\d*)\b|[<{]|[0-9]\s)("[^"\n]+"|'[^'\n]+'|[^\s;"'<]+)/gim); sec(/(\bsecurity-key\s+)(\S+)/gi);
  sec(/(\bssh-(?:rsa|dss|ecdsa|ed25519)\s+"?(?:ssh-\S+\s+)?)([A-Za-z0-9+\/=]{16,}[^"\n;]*)/g); sec(/(^[ \t]*community[ \t]+)("[^"\n]+"|[^\s;{]+)(?=[ \t]*\{)/gim);
  // written in a mail, a web request or a VM definition
  sec(/(\b(?:pre-?shared[ -]key|shared secret|password|passphrase|passcode|psk)\s*(?:is|are|was|:|=)\s+)(?!(?:not|now|the|a|an|to|in|on|wrong|correct|incorrect|different|expired|missing|needed|required|empty|set|sent|shared|agreed|below|above|as|still|already|invalid|too|used|same)\b)("[^"\n]+"|'[^'\n]+'|[^\s;,<]+)/gi);
  sec(/(\b(?:proxy-)?authorization\s*:\s*(?:bearer|basic|digest|token)\s+)([^\s"']+)/gi); sec(/(\bx-[a-z-]*(?:key|token)\s*:\s*)([^\s"']+)/gi); sec(/([?&](?:key|token|sig|signature|auth|pass)=)([^\s&"'<]+)/gi); sec(/(\b(?:passwd|password)\s*=\s*)('[^'\n]+')/gi); sec(/(\bkey\s+[05-9]\s+)(\S+)/gi); sec(/(^[ \t]*key[ \t]+)(?!\d+[ \t]*$|chain\b|config-key\b|["'{:=])([^\s{]+)(?=[ \t]*\r?$)/gim);
  sec(/(\bpre-shared-key\s+(?:local|remote)\s+(?:[0-9]\s+)?)(\S+)/gi); sec(/(\b(?:authentication-key|message-digest-key)\s+\d+\s+(?:md5|sha1|sha2|hmac-\S+|cmac-\S+)\s+(?:[0-9]\s+)?)(\S+)/gi); sec(/(\bwpa-psk\s+(?:ascii|hex)\s+(?:[0-9]\s+)?)(\S+)/gi); sec(/(\b(?:password|secret)\s+level\s+\d+\s+(?:[0-9]\s+)?)(\S+)/gi);
  sec(/(\bsnmp-server\s+user\b[^\n]*?\bauth\s+(?:md5|sha(?:-?\d+)?)\s+)(\S+)/gi); s = s.replace(/(\bsnmp-server\s+user\b[^\n]*?\bpriv\s+(?:des|3des|aes)(?:\s+(?:128|192|256))?\s+)(?!<)(\S+)/gi, (_, k) => { secrets++; return k + X; });
  sec(/(\bsnmp-server\s+host\s+\S+(?:\s+(?:vrf\s+\S+|use-vrf\s+\S+|traps|informs|community))*(?:\s+version\s+(?:1|2c))?\s+)(?!version\b|traps\b|informs\b|vrf\b|use-vrf\b|community\b)(\S+)/gi);
  sec(/(\bENC\s+)("[^"\n]*"|[^\s"<]\S*)/g);
  sec(/((?:^|[\s"'{])(?:psksecret|passwd|password(?!\s+level\s)|passphrase|secret(?!\s+level\s)|private-key|ppk-secret|pre-shared-key(?!\s+(?:local|remote)\s)(?:\s+(?:ascii-text|hexadecimal|key))?|encrypted-password|authentication-key(?!\s+\d+\s+(?:md5|sha|hmac|cmac))|auth-key|privacy-key|api[-_]?key|token|phash|bind-password|shared-secret|wpa-passphrase|key-string|plaintext|ciphertext)["']?[ \t]*[:=]?[ \t]+(?!<|(?:is|was|are|for|and|policy)\b)(?:(?:sha256|sha512|plaintext|ciphertext|ascii-text|hash|0|5|7|8|9)\s+)?)("[^"\n]+"|'[^'\n]+'|[^\s;"'<]+)/gim);
  sec(/((?:password|passwd|secret|token|psk|api[-_]?key|pwd)["']?\s*[:=]\s*)("[^"\n]+"|[^\s;,"'<]+)/gi);
  sec(/(<(phash|password|key|secret|private-key|passphrase|auth-password|priv-password|bind-password|authpwd|privpwd|snmp-community-string|community|pre-shared-key|api-?key|token)>)([^<\n]+)(?=<\/)/gi);
  sec(/((?:snmp-server\s+community|set\s+snmp\s+community|snmp\s+community|community-string|rocommunity|rwcommunity)[ \t]+(?:[0-9]\s+(?=\S+\s*(?:\n|$|r[ow]\b)))?)("[^"\n]+"|[^\s;<{]+)/gi);
  sec(/(\bset\s+community\s+)(?!\d+:\d+|no-export|no-advertise|internet|additive)("[^"\n]+"|[^\s;<]+)/gi);
  sec(/()(\$(?:1|5|6|8|9)\$[^\s";<]+)/g); sec(/()(-AQ==[^\s"<]+)/g);
  (o.names || []).map(n => n.trim()).filter(n => n.length > 1).sort((a, b) => b.length - a.length).forEach(n => { s = s.replace(nameRe(n), () => lab('NAME', n)); });
  const hosts = new Set(); [/^\s*(?:set\s+)?(?:system\s+|deviceconfig\s+system\s+)?host-?name\s*[:=]?\s+"([^"\n]*\s[^"\n]*)"/gim, /^\s*(?:set\s+)?(?:system\s+|deviceconfig\s+system\s+)?host-?name\s*[:=]?\s+(?!"[^"\n]*\s)"?([\w.-]{3,})"?/gim, /<hostname>([^<]+)<\/hostname>/gi, /^([\w.-]{3,63})(?:\s*\([\w .-]+\))?\s*[#$]\s/gm, /^[\w.-]+@([\w.-]{3,63}?)(?:\([\w-]+\))?[>#:]/gm].forEach(re => { for (const m of s.matchAll(re)) if (!/^(NAME|HOST)_\d+$/.test(m[1]) && !/^\d+$/.test(m[1])) hosts.add(m[1]); });
  [...hosts].sort((a, b) => b.length - a.length).forEach(h => { s = s.replace(new RegExp(`(?<![A-Za-z0-9.])${esc(h)}(?![A-Za-z0-9])`, 'gi'), () => lab('HOST', h)); });
  s = s.replace(/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g, m => lab('EMAIL', m));
  s = s.replace(/\b(?:CHG|CTASK|SCTASK|INC|RITM|REQ|PRB|CS)\d{4,}\b/gi, m => lab('TICKET', m));
  s = s.replace(/\b[A-Z]{2,6}\/\d{6,}\b/g, m => lab('SERVICE', m));
  s = s.replace(/\b((?:serial(?:[ -]?number)?|S\/N)\s*[:=]?\s*)([A-Z0-9]{8,})\b/gi, (_, a, b) => a + lab('SERIAL', b));
  s = s.replace(/\bFG[A-Z0-9]{2,6}T[A-Z0-9]{8,12}\b/g, m => lab('SERIAL', m));
  s = s.replace(/\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b|\b[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}\b/gi, m => lab('MAC', m));
  s = s.replace(/(?<![\w:.])(?:[23][0-9a-f]{3}:(?:[0-9a-f]{0,4}:){1,6}[0-9a-f]{0,4})(?![\w:])/gi, m => lab('PUBLIC_IPV6', m));
  s = s.replace(/(?<![\w.])(\d{1,3}(?:\.\d{1,3}){3})(?![\w]|\.\d)/g, m => { if (ipToInt(m) === null) return m; if (!isPrivateIp(m)) return lab('PUBLIC_IP', m); return o.privateIps && !/^(0\.|127\.|22[4-9]\.|2[3-5]\d\.)/.test(m) ? lab('PRIVATE_IP', m) : m; });
  s = s.replace(DOMAINS, m => /(^|\.)(fortinet|fortiguard|paloaltonetworks|juniper|arubanetworks|silver-peak|cisco|vmware)\.(com|net)$/i.test(m) ? m : lab('DOMAIN', m));
  const review = []; s.split('\n').forEach((l, i) => { if (/\b(description|comments?|remark|alias|banner|location|contact|snmp-location|user|username|full-name|organi[sz]ation)\b/i.test(l) && !/^\s*[!#]?\s*$/.test(l) && review.length < 40) review.push([i + 1, l.trim().slice(0, 140)]); });
  const groups = {}; map.filter(m => m[0].startsWith('PUBLIC_IP_')).forEach(([l, v]) => (groups[v.split('.').slice(0, 3).join('.')] ||= []).push(l));
  const legend = Object.values(groups).filter(g => g.length > 1).map(g => g.join(', ') + ' are in the same /24.');
  return { text: s, map, secrets, review, legend };
}
const restore = (text, map) => { const m = new Map(map); return text.replace(/(?<![A-Za-z0-9])(?:NAME|HOST|EMAIL|TICKET|SERVICE|SERIAL|MAC|PUBLIC_IPV6|PUBLIC_IP|PRIVATE_IP|DOMAIN)_\d+(?![A-Za-z0-9])/g, x => m.get(x) ?? x); };

/* ---------- Before / after ---------- */
const BAD = /\b(down|idle|active|connect|opensent|openconfirm|failed?|error|inactive|not-?ready|unreachable|disabled|expired|init|exstart|suspended|shut off|paused|crashed|out-of-sync)\b/i;
const GOOD = /\b(up|established|estab|full|running|active\/active|ready|connected|synchroni[sz]ed|in-sync|ok|normal|functional)\b/i;
const TIMEISH = /\b(?:\d+w\d+d|\d+d\d+h(?:\d+m)?|\d+h\d+m(?:\d+s)?|\d+d\s+\d{1,2}:\d{2}(?::\d{2})?|\d{1,3}:\d{2}:\d{2}(?:\.\d+)?|\d{4}-\d{2}-\d{2}|\d+\s+(?:days?|hours?|minutes?|mins?|seconds?|secs?))\b/gi;
const IPISH = /\d+\.\d+\.\d+\.\d+(?:\/\d+)?/g;
function normLine(l) {
  const ips = []; let s = l.trim().replace(/\s+/g, ' ').replace(IPISH, m => { ips.push(m); return `\u0001${String.fromCharCode(0xe000 + ips.length - 1)}`; });
  s = s.replace(TIMEISH, '#').replace(/(?<![\w\/.:-])\d+(?:\.\d+)?%?(?![\w\/:-])/g, '#');
  return s.replace(/\u0001([\ue000-\uf8ff])/g, (_, c) => ips[c.charCodeAt(0) - 0xe000]);
}
const lineKey = l => { const ip = l.match(/\d+\.\d+\.\d+\.\d+(?:\/\d+)?/); if (ip) return ip[0]; const w = l.trim().split(/\s+/); return /^\d+$/.test(w[0]) && w[1] ? w[1] : w[0]; };
function compareOutputs(a, b) {
  const L = t => t.replace(/\r/g, '').split('\n').map(x => x.trimEnd()).filter(x => x.trim() && !/^[-=\s+|]+$/.test(x));
  let A = L(a), B = L(b); const res = { attention: [], missing: [], added: [], changed: [], numbers: [], same: 0 };
  const take = (keyf, on) => { const m = new Map(); B.forEach((l, i) => { const k = keyf(l); if (!m.has(k)) m.set(k, []); m.get(k).push(i); }); const usedB = new Set(), leftA = []; A.forEach(l => { const q = m.get(keyf(l)); if (q && q.length) { const i = q.shift(); usedB.add(i); on(l, B[i]); } else leftA.push(l); }); A = leftA; B = B.filter((_, i) => !usedB.has(i)); };
  take(l => l.trim().replace(/\s+/g, ' '), () => res.same++);
  take(normLine, (x, y) => res.numbers.push([x, y]));
  const uniq = arr => { const n = {}; arr.forEach(l => { const k = lineKey(l); n[k] = (n[k] || 0) + 1; }); return n; };
  const ua = uniq(A), ub = uniq(B), mb = new Map(B.map(l => [lineKey(l), l])), gone = new Set();
  A.forEach(l => { const k = lineKey(l); if (ua[k] === 1 && ub[k] === 1) { const n = mb.get(k); gone.add(n);
      const worse = BAD.test(n) && (!BAD.test(l) || (GOOD.test(l) && !GOOD.test(n))); (worse ? res.attention : res.changed).push([l, n]); }
    else res.missing.push(l); });
  res.added = B.filter(l => !gone.has(l)); return res;
}

/* ---------- KVM host map ---------- */
function parseKvm(text) {
  const vms = {}, links = {}, order = []; let sec = '', cur = null, tbl = '', ovsBr = '', disks = [];
  const vm = n => vms[n] || (order.push(n), vms[n] = { name: n, state: '', nics: [], disks: [], info: {} });
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const l = raw.trimEnd(); let m;
    if ((m = l.match(/^### (\w+)\s*(.*)$/))) { sec = m[1]; tbl = ''; cur = sec === 'VM' ? vm(m[2].trim()) : null; continue; }
    if ((m = l.match(/(?:^|[#$]\s*)(?:sudo\s+)?virsh\s+(dominfo|domiflist|domblklist)\s+(?:--domain\s+)?["']?([^\s"']+)/))) { cur = vm(m[2]); tbl = ''; continue; }
    if (/^\s*Id\s+Name\s+State/.test(l)) { tbl = 'list'; continue; }
    if (/^\s*Interface\s+Type\s+Source/.test(l)) { tbl = 'if'; continue; }
    if (/^\s*Target\s+Source/.test(l)) { tbl = 'blk'; continue; }
    if (!l.trim()) { continue; } if (/^\s*-{5,}/.test(l)) continue;
    if (tbl === 'list' && (m = l.match(/^\s*(\d+|-)\s+(.+?)\s+(running|shut off|paused|idle|crashed|in shutdown|pmsuspended)\s*$/))) { vm(m[2]).state = m[3]; continue; }
    if (cur && (m = l.match(/^(Name|State|CPU\(s\)|Max memory|Used memory|Autostart|Persistent):\s+(.+)$/))) { cur.info[m[1]] = m[2]; if (m[1] === 'State') cur.state = m[2]; continue; }
    if (tbl === 'if' && cur && (m = l.trim().match(/^(\S+)\s+(bridge|network|direct|hostdev|ethernet|vhostuser|user|internal)\s+(\S+)\s+(\S+)\s+([0-9a-f:]{17})$/i))) { cur.nics.push({ dev: m[1], type: m[2], source: m[3], model: m[4], mac: m[5] }); continue; }
    if (tbl === 'blk' && cur && (m = l.trim().match(/^((?:[vsh]d|xvd|fd)[a-z]\d*)\s+(\S.*)$/))) { cur.disks.push({ t: m[1], p: m[2] }); continue; }
    if ((m = l.match(/^\d+:\s+([^\s:@]+)(?:@([^\s:]+))?:\s+<([^>]*)>.*?\bmaster\s+(\S+)/))) { const k = links[m[1]] ||= {}; k.master = m[4]; k.parent = m[2]; if (/NO-CARRIER/.test(m[3])) k.state = 'DOWN'; continue; }
    if ((m = l.match(/^([\w.-]+)(?:@([\w.-]+))?\s+(UP|DOWN|UNKNOWN|LOWERLAYERDOWN|DORMANT)\b/))) { const k = links[m[1]] ||= {}; k.state = m[3]; if (m[2]) k.parent = m[2]; continue; }
    if ((m = l.match(/^\s+Bridge\s+"?([^\s"]+)"?/))) { ovsBr = m[1]; continue; }
    if (ovsBr && (m = l.match(/^\s+Port\s+"?([^\s"]+)"?/))) { if (m[1] !== ovsBr) { (links[m[1]] ||= {}).master = ovsBr; links[m[1]].ovs = true; } continue; }
    if ((m = l.match(/^\S+\s+(?:\S+\s+){5}(\d{1,3})%\s+(\/\S*)$/)) || (m = l.match(/^\S+\s+\S+\s+\S+\s+\S+\s+(\d{1,3})%\s+(\/\S*)$/))) { disks.push({ pct: +m[1], mount: m[2] }); }
  }
  const virt = n => /^(vnet|tap|macvtap|vif|lo$|virbr|docker|veth|patch-)/.test(n), up = {};
  Object.entries(links).forEach(([n, k]) => { if (k.master && !virt(n)) (up[k.master] ||= []).push({ n, state: k.state || '', parent: k.parent }); });
  // bond members and VLAN parents: follow one level down so the real port is visible
  const phys = b => (up[b] || []).map(u => ({ ...u, members: (up[u.parent || u.n] || []).map(x => ({ n: x.n, state: x.state })), parentState: u.parent ? links[u.parent]?.state || '' : '' }));
  const warn = [];
  order.forEach(n => { const v = vms[n]; if (v.state && v.state !== 'running') warn.push(`${n} is ${v.state}.`); if (v.info.Autostart === 'disable') warn.push(`${n} will not start by itself after a host reboot (autostart is off).`);
    v.nics.forEach((x, i) => { x.up = phys(x.source); if (x.type === 'hostdev') warn.push(`${n} NIC ${i + 1} is passthrough. It skips the bridge, so tcpdump on the host will not see it.`);
      if (x.type === 'bridge' && Object.values(links).some(k => k.master) && !x.up.length) warn.push(`${n} NIC ${i + 1}: bridge ${x.source} has no physical port. This can be normal for VM-to-VM links.`);
      x.up.forEach(u => { if (/DOWN/.test(u.state) || /DOWN/.test(u.parentState)) warn.push(`${n} NIC ${i + 1}: physical port ${u.parent || u.n} on ${x.source} is down.`); u.members.forEach(q => { if (/DOWN/.test(q.state)) warn.push(`${u.n}: member port ${q.n} is down.`); }); }); }); });
  disks.filter(d => d.pct >= 85).forEach(d => warn.push(`Disk ${d.mount} is ${d.pct}% full.`));
  return { vms: order.map(n => vms[n]), warn: [...new Set(warn)] };
}

/* ---------- Texts for ServiceNow and the customer ---------- */
const stepText = (list, vals) => (list || []).map((s, i) => `${i + 1}. ${fill(s.t, vals)}${s.c ? '\n' + fill(s.c, vals).split('\n').map(x => '   ' + x).join('\n') : ''}`).join('\n');
const fmt = (d, tz) => { if (!d) return '[time]'; const x = new Date(d); if (isNaN(x)) return '[time]'; return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(tz ? { timeZone: tz } : {}) }).format(x).replace(' at ', ', '); };
const windowText = c => `${fmt(c.start, 'UTC')} to ${fmt(c.end, 'UTC')} UTC`;
const logText = c => (c.log || []).map(l => `${fmt(l.at, 'UTC')} UTC  ${l.t}`).join('\n');
function changeTexts(c) {
  const v = c.vars || {}, name = c.customer || 'customer', sum = c.title || '[summary]', dev = v.device || '[device]', P = c.plan || {}, issues = (c.log || []).filter(l => l.kind === 'issue');
  const result = { success: 'completed successfully', issues: 'completed with issues', backout: 'backed out', cancelled: 'cancelled' }[c.result] || '[completed successfully / backed out]';
  const steps = [...(P.steps || []), ...(P.test || [])], open = steps.filter(s => !s.done).length;
  return [
   ['Implementation plan', 'ServiceNow', `Pre-checks\n${stepText(P.pre, v)}\n\nImplementation\n${stepText(P.steps, v)}`],
   ['Test plan', 'ServiceNow', stepText(P.test, v)], ['Backout plan', 'ServiceNow', stepText(P.back, v)],
   ['Risk and impact', 'ServiceNow', `Device: ${dev}\nImpact: ${fill(c.impact, v) || '[impact]'}\nWindow: ${windowText(c)}\nBackout: ${(P.back || []).length} steps, documented in the backout plan.`],
   ['Maintenance notice', 'Customer', `Hello,\n\nWe have planned the following work:\n\nReference: ${c.num || '[CHG number]'}\nWork: ${sum}\nLocation: ${c.site || '[site]'}\nWindow: ${windowText(c)}\nExpected impact: ${fill(c.impact, v) || '[impact]'}\n\nPlease tell us before the window starts if this time does not work for you, and share a contact who can test afterwards.\n\nKind regards,`],
   ['Work started', 'Customer', `Hello,\n\nWe are now starting ${c.num || '[CHG number]'}: ${sum}.\nExpected impact: ${fill(c.impact, v) || '[impact]'}\nWe will update you when the work is finished.\n\nKind regards,`],
   ['Work finished', 'Customer', `Hello,\n\n${c.num || '[CHG number]'}: ${sum}\n\nThe change was ${result}.${issues.length ? '\n\nNotes:\n' + issues.map(i => '- ' + i.t).join('\n') : ''}\n\nPlease test your services and let us know if anything does not look right.\n\nKind regards,`],
   ['Work notes', 'ServiceNow', `${c.num || ''} ${sum}\nDevice: ${dev}\n\nTimeline\n${logText(c) || '[no entries yet]'}${(c.evidence || []).length ? '\n\nEvidence\n' + c.evidence.map(e => `- ${e.phase}: ${e.label}`).join('\n') : ''}`],
   ['Closure notes', 'ServiceNow', `Change ${result}.\n${steps.length - open} of ${steps.length} implementation and test steps completed.${open ? '\nNot ticked off: ' + steps.filter(s => !s.done).map(s => fill(s.t, v)).join('; ') : ''}${issues.length ? '\nIssues: ' + issues.map(i => i.t).join('; ') : '\nNo issues recorded.'}${c.notes ? '\n\n' + c.notes : ''}`],
   ['RFO draft', 'Customer', `Reason for outage\n\nCustomer: ${name}\nReference: ${c.num || '[number]'}\nService / device: ${dev}\nStart: [start of impact, UTC]\nEnd: [end of impact, UTC]\nImpact: [what the customer could not do]\n\nSummary\n[Two sentences: what happened and how it was fixed.]\n\nTimeline\n${logText(c) || '[no entries yet]'}\n\nRoot cause\n[Confirmed cause. Say "under investigation" if it is not confirmed.]\n\nResolution\n[What restored the service.]\n\nPrevention\n[What will change, who does it, by when.]`]
  ].map(([title, to, text]) => ({ title, to, text }));
}
function handover(changes) {
  const open = changes.filter(c => c.status !== 'closed'); if (!open.length) return 'No open changes.';
  return `Handover ${fmt(new Date(), 'UTC')} UTC\n\n` + open.map(c => { const all = ['pre', 'steps', 'test'].flatMap(k => c.plan?.[k] || []), next = all.find(s => !s.done), last = (c.log || []).at(-1);
    return `${c.num || 'No number'} | ${c.customer || 'No customer'} | ${c.title || 'Untitled'}\n  Status: ${c.status === 'running' ? 'in progress' : 'planned'}, ${all.filter(s => s.done).length} of ${all.length} steps done\n  Window: ${windowText(c)}\n  Next: ${next ? fill(next.t, c.vars || {}) : 'close the change'}${last ? `\n  Last note: ${last.t}` : ''}${c.next ? `\n  To do: ${c.next}` : ''}`; }).join('\n\n');
}
// Turn a finished plan back into a reusable recipe by swapping values for their names.
function toRecipe(c, name) {
  const pairs = Object.entries(c.vars || {}).filter(([, v]) => v && String(v).length >= 3).sort((a, b) => b[1].length - a[1].length);
  const back = s => pairs.reduce((t, [k, v]) => t.split(/(\{\{[^}]*\}\})/).map(p => p.startsWith('{{') ? p : p.replace(new RegExp(`(?<![\\w.])${esc(v)}(?![\\w]|\\.\\d)`, 'g'), `{{${k}}}`)).join(''), s || '');
  const conv = l => (l || []).map(s => s.c ? [back(s.t), back(s.c)] : [back(s.t)]), P = c.plan || {};
  const r = { id: 'my-' + uid(), n: name, v: c.vendor || 'any', impact: back(c.impact), pre: conv(P.pre), steps: conv(P.steps), test: conv(P.test), back: conv(P.back), mine: true };
  r.vars = varsIn([r.impact, ...['pre', 'steps', 'test', 'back'].flatMap(k => r[k].flat())].join('\n')); return r;
}
if (typeof module !== 'undefined') module.exports = { BAD, parseDate, fmt, ipToInt, intToIp, maskToLen, esc, parseCidr, parse6, rangeToCidrs, findOverlaps, fill, varsIn, parseTable, bulkRender, parseTicket, sanitize, restore, compareOutputs, parseKvm, changeTexts, handover, toRecipe, normLine, stepText };
