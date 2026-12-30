/* ---------- Your own knowledge ----------
   Commands and error messages you add in the app, in the same text format as library.txt and errors.txt.
   They live in the notebook, travel as one text file, and win over the built-in ones. */
const KB_CODE = Object.fromEntries(Object.entries(LIB_V).map(([a, b]) => [b, a]));
const KB_PACKS = []; let kbBase = null;
const kbCut = s => String(s || '').replace(/\s*\n\s*/g, ' ').trim();
const kbSlug = t => 'my-' + (t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'task');
const kbIsErr = first => { const m = first.match(/^= *(\w+) *\??(?: *\||$)/); return !!m && !!ERR_V[m[1]]; };

/* Text to entries. An entry starts with "= ". A "## Category" line above it belongs to it. */
function kbSplit(text) {
  let t = String(text || '').replace(/\r/g, '').replace(/\u00a0/g, ' ').replace(/\u200b/g, ''); const fences = [...t.matchAll(/^[ \t]*```[^\n]*\n([\s\S]*?)^[ \t]*```/gm)].map(m => m[1]).filter(x => /^= /m.test(x)); if (fences.length) t = fences.join('\n');
  let cat = '', cur = null; const out = [];
  t.split('\n').forEach(l => {
    l = l.trimEnd(); if (!l.trim() || /^\s*\/\//.test(l) || /^\s*```/.test(l)) return; l = l.replace(/^\s+/, '');
    if (/^## /.test(l)) { cat = l.slice(3).trim(); cur = null; return; }
    if (/^= /.test(l)) { cur = { err: kbIsErr(l), L: [...(cat && !kbIsErr(l) ? ['## ' + cat] : []), l] }; out.push(cur); } else if (cur) cur.L.push(l);
  });
  return out.map(e => ({ k: e.err ? 'err' : 'cmd', s: e.L.join('\n') }));
}
/* What an entry is: its name and the key that makes two entries the same one. */
function kbInfo(e) {
  const l = e.s.split('\n').find(x => /^= /.test(x)) || '= ', p = l.slice(2).split('|').map(x => x.trim());
  if (e.k === 'err') { const v = p[0].split(' ')[0], t = p.slice(1).join('|').trim(); return { v, t, key: `err|${v}|${t.toLowerCase()}`, name: t || 'No title', sub: ERR_V[v] || v }; }
  const base = (kbBase?.tasks || COMMANDS).find(x => x.id === p[0]), adds = !p[1], vs = [...new Set(e.s.split('\n').map(x => LIB_V[x.match(/^(any|\w\w)[>*]? /)?.[1]]).filter(Boolean))];
  return { id: p[0], t: p[1] || '', adds, key: `cmd|${p[0]}${adds ? '|+' : ''}`, name: p[1] || base?.t || p[0], sub: vs.map(v => VENDORS[v]).join(', '), over: !adds && !!base };
}
const KB_CHANGES = /^(clear|reload|reset|delete|commit|write|erase|set (?!cli)|install|boot|restart|interface|router|vlan|shutdown|no (?!page)|request (system (reboot|halt|software (add|install|download))|restart|shutdown)|execute (reboot|shutdown|restore|factoryreset)|config |virsh (shutdown|destroy|undefine|reboot|start|set|attach|detach)|copy \S+ (start|run))/;
/* Checks one entry. bad: it cannot be used. warn: it works, but look at it. */
function kbCheck(e, tasks = COMMANDS) {
  const bad = [], warn = []; let show = null;
  try {
    if (e.k === 'err') {
      const list = []; addErrors(e.s, list, true); show = list[0]; if (!show) throw Error('There is no line that starts with "= ".');
      if (!show.t) bad.push('Give the message a title: "= ci | Title".'); if (!show.why) bad.push('Say what it means, in a line that starts with ". ".');
      const all = [...show.re, ...show.weak]; if (!all.length && !show.ex.length) bad.push('Add an example of the message, in a line that starts with "e ".');
      if (!all.length && show.ex.length) show.re = show.ex.map(x => new RegExp(errPattern(x, show.cmds.map(c => c.c).join(' ')), 'i'));
      else show.ex.filter(x => !all.some(r => r.test(x.slice(0, 2000)))).forEach(x => bad.push(`The search pattern does not find your own example: ${x.slice(0, 90)}`));
      if (show.re.some(r => r.test('') || r.test('show version'))) bad.push('The search pattern fits every text. Make it more exact.'); if (!show.causes.length && !show.cmds.length) warn.push('There is no cause and no command yet.');
    } else {
      const list = tasks.map(x => x); show = addLibrary(e.s, list, { user: true }); if (!show) throw Error('There is no line that starts with "= ".');
      if (!Object.keys(show.v).length) bad.push('Add at least one command or GUI path.');
      const own = []; addLibrary(`= x | x\n${e.s.split('\n').filter(l => /^(any|\w\w)[>*]? /.test(l)).join('\n')}`, own, { user: true }); const risky = Object.values(own[0]?.v || {}).flatMap(y => y.cli || []).filter(z => z.r === 'ro' && KB_CHANGES.test(z.cmd)); if (risky.length) warn.push(`This looks like more than reading: ${risky.slice(0, 3).map(z => z.cmd.split('\n')[0]).join(', ')}. Mark it as a change.`);
    }
  } catch (x) { bad.push(x.message); }
  const c = sanitize(e.s.replace(/^~.*$/gm, ''), {}), real = c.map.filter(([l]) => /^(PUBLIC_IP|EMAIL|SERIAL|TICKET)/.test(l)).map(x => x[1]).filter(x => !/^(192\.0\.2|198\.51\.100|203\.0\.113)\./.test(x) && !/^2001:db8/i.test(x) && !/^(1\.1\.1\.1|8\.8\.[48]\.[48]|9\.9\.9\.9)$/.test(x));
  if (real.length || c.secrets) warn.push(`${c.secrets ? 'There may be a password or key in here. ' : ''}${real.length ? `Real values: ${[...new Set(real)].slice(0, 4).join(', ')}. ` : ''}Use a placeholder such as {{peer_ip}} before you share this.`);
  return { bad, warn, show };
}
/* Makes a search pattern from one example. A message code is enough. Without one, everything that changes becomes a wildcard. */
function errPattern(example, cmds = '') {
  const x = example.trim().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"'), IP = '\\d{1,3}(?:\\.\\d{1,3}){3}', IF = '\\b(?:[A-Z][A-Za-z-]*?\\d+(?:\\/\\d+)*(?:\\.\\d+)?|(?:ge|xe|et|ae|irb|reth|st0)[-.]?\\d*(?:\\/\\d+)*(?:\\.\\d+)?|port\\d+|wan\\d*|ethernet\\d+\\/\\d+(?:\\.\\d+)?|\\d+\\/\\d+\\/\\d+)(?![\\w.])';
  const ip = ['peer_ip', 'src_ip', 'dst_ip'].find(k => cmds.includes(`{{${k}}}`)), iface = cmds.includes('{{interface}}');
  const code = x.match(/%((?:ASA|FTD))-\d-(\d{6})|%([A-Z][A-Z0-9_]*(?:-\w+)??)-[0-7]-([A-Z0-9_]+)|\b([A-Z][A-Z0-9]+(?:_[A-Z0-9]+){2,})\b/);
  if (code) {
    const rest = x.slice(code.index + code[0].length), want = [iface && ['interface', rest.search(new RegExp(IF)), IF.replace('(?![\\w.])', '')], ip && [ip, rest.search(new RegExp(IP)), IP]].filter(w => w && w[1] >= 0).sort((a, b) => a[1] - b[1]);
    return (code[1] ? `%(?:ASA|FTD)-\\d-${code[2]}\\b` : code[3] ? `%${esc(code[3])}-[0-7]-${code[4]}\\b` : `\\b${code[5]}\\b`) + (want.length ? `(?:${want.map(([k, , r]) => `.*?(?<${k}>${r})`).join('')})?` : '');
  }
  let body = x.replace(/^(?:\*?\w{3}\s+\d+\s+(?:\d{4}\s+)?[\d:.]+(?:\s+[A-Z]{2,4})?:?\s+|\d{4}[-\/]\d\d[-\/]\d\d[T ][\d:.]+\S*\s+)/, '').replace(/^\S+(?:\[\d+\])?:\s+(?=\S+ \S+ \S+)/, m => /\[\d+\]/.test(m) ? '' : m); if (body.length > 160) body = body.slice(0, 160).replace(/\s+\S*$/, '');
  let gotIp = !ip, gotIf = !iface; const RE = new RegExp(`(${IP}(?:\\/\\d+)?)|((?:[0-9a-f]{2}:){5}[0-9a-f]{2}|[0-9a-f]{4}\\.[0-9a-f]{4}\\.[0-9a-f]{4}|0x[0-9a-f]+)|(${IF})|("[^"]*"|'[^']*')|(\\d+(?:[.:]\\d+)*)`, 'g'); let out = '', i = 0;
  const lit = s => esc(s).replace(/\//g, '\\/').replace(/\s+/g, '\\s+');
  for (const m of body.matchAll(RE)) { out += lit(body.slice(i, m.index)); i = m.index + m[0].length; out += m[1] ? (gotIp ? '[\\d.]+(?:\\/\\d+)?' : (gotIp = true, `(?<${ip}>[\\d.]+)`)) : m[3] ? (gotIf ? '[\\w\\/.\\-]+' : (gotIf = true, '(?<interface>[\\w\\/.\\-]+)')) : m[4] ? `${m[4][0]}[^${m[4][0]}]*${m[4][0]}` : m[2] ? '[0-9a-fx:.]+' : '[\\d.:]+'; }
  return out + lit(body.slice(i));
}
/* Built-in knowledge first, then the packs from the build, then yours. */
function kbApply(own = []) {
  if (!kbBase) { kbBase = { tasks: structuredClone(COMMANDS), errors: ERRORS.slice() }; }
  const failed = []; COMMANDS.length = 0; COMMANDS.push(...kbBase.tasks); ERRORS.length = 0; ERRORS.push(...kbBase.errors); ERR_IDX = null;
  const one = (e, mine) => { try {
    if (e.k === 'err') { const l = [], c = kbCheck(e); if (c.bad.length) throw Error(c.bad[0]); l.push(c.show); l.forEach(x => { if (mine) x.mine = true; const i = ERRORS.findIndex(y => y.v === x.v && y.t.toLowerCase() === x.t.toLowerCase()); if (i >= 0) ERRORS.splice(i, 1); ERRORS.unshift(x); }); }
    else { const x = addLibrary(e.s, COMMANDS, { user: true }); if (x && mine) { x.mine = true; x.cat ||= 'My own'; } else if (x) x.cat ||= 'Added'; }
  } catch (x) { failed.push({ e, why: x.message }); } };
  KB_PACKS.forEach(p => kbSplit(p).forEach(e => one(e, false))); own.forEach(e => one(e, true)); return failed;
}
/* Puts entries into a list. The same entry is replaced, a new one is added. */
function kbMerge(own, add) {
  const list = own.map(e => ({ ...e })), n = { added: 0, changed: 0, same: 0, bad: [] };
  add.forEach(e => { const c = kbCheck(e, kbBase?.tasks || COMMANDS); if (c.bad.length) { n.bad.push({ e, why: c.bad[0] }); return; } const k = kbInfo(e).key, i = list.findIndex(x => kbInfo(x).key === k); if (i < 0) { list.push(e); n.added++; } else if (list[i].s === e.s) n.same++; else { list[i] = e; n.changed++; } });
  return { list, ...n };
}
/* A task or a message back to text, to change it. */
function kbSource(x) {
  if (x.re) return [`= ${x.v}${x.u ? ' ?' : ''} | ${x.t}`, ...x.re.map(r => '~ ' + r.source), ...x.weak.map(r => '~? ' + r.source), ...x.ex.map(e => 'e ' + e), ...(x.why ? ['. ' + x.why] : []), ...x.causes.map(c => '- ' + c), ...x.cmds.map(c => `> ${c.c}${c.d ? ' -- ' + c.d : ''}`), ...(x.note ? ['! ' + x.note] : [])].join('\n');
  const M = { chg: '~', dis: '!', del: '!!' }, one = s => s.replace(/\n/g, '\\n'), out = [...(x.cat ? ['## ' + x.cat] : []), `= ${x.id} | ${x.t}${x.k ? ' | ' + x.k : ''}`];
  Object.entries(x.v).forEach(([v, y]) => { const c = KB_CODE[v]; if (y.gui) out.push(`${c}> ${kbCut(y.gui)}`); (y.cli || []).forEach(z => out.push(`${c} ${z.p ? `[${z.p}] ` : ''}${M[z.r] || ''}${z.g !== undefined ? '@' + z.g : one(z.cmd)}${z.d ? ' -- ' + z.d : ''}`)); if (y.note) out.push(`${c}* ${kbCut(y.note)}`); });
  Object.entries(x.v).forEach(([v, y]) => (y.cli || []).filter(z => z.u).forEach(z => out.push(`?${KB_CODE[v]} ${z.p ? `[${z.p}] ` : ''}${one(z.cmd)}`))); return out.join('\n');
}
/* The two forms */
function kbFromCmd(f) {
  const M = { ro: '', chg: '~', dis: '!', del: '!!' }, id = f.id || kbSlug(f.t || ''), L = [...(f.cat ? ['## ' + kbCut(f.cat)] : []), `= ${id} | ${kbCut(f.t).replace(/\|/g, '/')}${f.k?.trim() ? ' | ' + kbCut(f.k) : ''}`];
  f.rows.forEach(r => { const c = KB_CODE[r.v]; if (r.g?.trim()) L.push(`${c}> ${kbCut(r.g)}`); const cmd = (r.c || '').replace(/\r/g, '').trim(); if (cmd) (r.block ? [cmd.replace(/\n/g, '\\n')] : cmd.split('\n').map(x => x.trim()).filter(Boolean)).forEach((x, i) => L.push(`${c} ${M[r.r] || ''}${x}${!i && r.d?.trim() ? ' -- ' + kbCut(r.d) : ''}`)); }); return L.join('\n');
}
function kbFromErr(f) {
  const lines = s => (s || '').replace(/\r/g, '').split('\n').map(x => x.trim().replace(/^[-*•] +/, '')).filter(Boolean);
  return [`= ${f.v || 'any'} | ${kbCut(f.t).replace(/\|/g, '/')}`, ...lines(f.ex).map(x => 'e ' + x), ...(f.why?.trim() ? ['. ' + kbCut(f.why)] : []), ...lines(f.causes).map(x => '- ' + x), ...lines(f.cmds).map(x => '> ' + x)].join('\n');
}
/* The old "Add my own" commands */
const kbFromMine = (m, i) => ({ k: 'cmd', s: kbFromCmd({ id: `${kbSlug(m.t || 'task')}-${i + 1}`, t: m.t || 'Task', k: m.k, rows: [{ v: VENDORS[m.v] ? m.v : 'any', g: m.gui, c: m.cmd, r: 'ro', block: true }] }) });
const kbFile = own => `// Cutover knowledge, ${new Date().toLocaleDateString('sv')}. Open it in Cutover under Knowledge, or put it in src/packs/ and build.\n\n${own.map(e => e.s).join('\n\n')}\n`;
const KB_HELP = { cmd: [['## Routing', 'Category (optional)'], ['= my-task | Title | search words', 'Starts a task. "= vrf" with only the id of an existing task adds to that task'], ['ci show ip route', 'A command. Codes: fo FortiGate, pa Palo Alto, ju Juniper, ci Cisco, ar Aruba, sp Silver Peak, ve VeloCloud, kv KVM, es ESXi, any'], ['ci show ip route -- Explanation', 'A command with an explanation'], ['ci ~vlan {{vlan_id}}', 'Mark before a command: ~ changes config, ! interrupts service, !! can lose data'], ['ci [NX-OS] show vrf', 'Only for one platform'], ['fo> Network > Interfaces', 'GUI path'], ['fo* Note', 'Note under the commands']],
  err: [['= ci | Title', 'Starts a message. Codes: ci, asa, fo, pa, ju, ar, any'], ['e %FAC-3-NAME: example', 'An example. The search pattern is made from it'], ['. Meaning', 'What it means'], ['- Cause', 'Likely cause, most likely first'], ['> show logging -- Explanation', 'What to run next'], ['! Warning', 'Warning (optional)'], ['~ regular expression', 'Own search pattern (optional)']] };
function kbPrompt(want) {
  return `I keep a small offline knowledge base for network devices. Write new entries for it.

What I need: ${want.trim() || '[describe the task or paste the error message here]'}

Answer with one code block and nothing else, in exactly this format.

For a task ("how do I ..."):
## Category
= short-id | Title | extra search words
${KB_HELP.cmd.slice(2).map(x => `${x[0]}     (${x[1]})`).join('\n')}

For an error or log message:
${KB_HELP.err.slice(0, 6).map(x => `${x[0]}     (${x[1]})`).join('\n')}

Rules:
- One line per item. Do not copy the remarks in brackets.
- Use these placeholders for values: {{interface}} {{src_ip}} {{dst_ip}} {{dst_port}} {{peer_ip}} {{vlan_id}} {{vrf}} {{tunnel}} {{mac}} {{search}} {{dst_net}} {{policy_name}}
- Mark every command that changes something with ~, that interrupts service with !, that can lose data with !!
- For FortiGate, Palo Alto, Silver Peak and VeloCloud give the GUI path too.
- Only commands you are sure of. Leave out what you are not sure of, and do not invent syntax.
- No real customer names, IP addresses or keys.`;
}
if (typeof module !== 'undefined' && module) module.exports = { kbSplit, kbInfo, kbCheck, kbApply, kbMerge, kbSource, kbFromCmd, kbFromErr, kbFromMine, errPattern, kbFile, kbPrompt };
