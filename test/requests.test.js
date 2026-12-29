// How people really word requests. All made up. The first word is what Cutover must see in it.
const test = require('node:test'), a = require('node:assert/strict'), fs = require('fs'), path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
const X = require('./model.js')(new Function('module', ['data', 'intents', 'values', 'logic', 'review', 'translate', 'translate-write', 'sheet', 'request', 'lists', 'forms', 'tickets'].map(f => R(f + '.js')).join('\n') + ';return { addWording, addModel, modelFeat, sayRules, addConcepts, INTENTS, readRequest, sayWords, sayGuess, addRequests, INTENTS, RECIPES, VENDORS, recipeFor, reviewRequest, mergeRecipes, VAR_LABELS }')(undefined));
const EX = R('requests.txt').trim().split('\n').slice(1).filter(l => l[0] !== '~').map(l => [l.slice(0, l.indexOf('|')), l.slice(l.indexOf('|') + 1)]);
test('the example requests', () => { const list = EX; const bad = [], more = []; list.forEach(([id, t]) => { const k = X.readRequest(t).tasks; if (id === 'none' ? k.length : !k.includes(id)) bad.push(`${id}: ${t} -> ${k}`); else if (k.length > 1) more.push(`${id}: ${t} -> ${k}`); }); if (process.env.SHOW) console.log(`${list.length - bad.length} of ${list.length}\n${bad.join('\n')}\nMORE\n${more.join('\n')}`); a.deepEqual(bad, []); a.ok(more.length <= list.length * .08, more.join('\n')); });
// Whole tickets and emails. want: tasks, and the values that must be found.
const T = [
 ['an email with a list of rules', `From: Ann Example
Subject: Firewall change
Hello team,

Could you please add the following on our firewall:

Source: 10.1.1.0/24
Destination: 10.2.2.5
Port: TCP 443, 8443

Reason: new portal
Best regards,
Ann`, ['policy'], { src_net: '10.1.1.0/24', dst_net: '10.2.2.5', service: 'TCP/443, TCP/8443' }],
 ['a German email', `Betreff: Freischaltung
Guten Tag,
wir benötigen eine Freischaltung von 10.1.1.5 nach 10.2.2.2 auf Port TCP 1433.
Mit freundlichen Grüßen`, ['policy'], { src_net: '10.1.1.5', dst_net: '10.2.2.2', service: 'TCP/1433' }],
 ['a Bulgarian email', `Здравейте,
Моля създайте нов VLAN 210 за камерите на порт 12 на суича.
Поздрави`, ['vlan'], { vlan_id: '210' }],
 ['a new office', `Short description: New office Porto
Description: We are opening a new office in Porto on 1 February.
We need a site-to-site VPN to headquarters, peer 203.0.113.70, local network 10.70.0.0/24, remote network 10.0.0.0/16.
Create VLAN 20 for guests and VLAN 30 for phones.
The printer at 10.70.0.50 must keep a fixed IP address.
Please add the firewall to monitoring.`, ['vpn', 'vlan', 'dhcp', 'monitor', 'deploy'], { peer_ip: '203.0.113.70', local_net: '10.70.0.0/24', remote_net: '10.0.0.0/16', vlan_id: '20' }],
 ['form fields say nothing about the task', `Number: CS0700002
Short description: Switch port
Service Type: SD-WAN
Configuration item: ABC-FW-01
Category: Firewall change
Description: Please activate port 14 on the switch in the lobby.`, ['port'], { ports: '14' }],
 ['what must not happen', `Description: Please upgrade the FortiGate from 7.2.8 to 7.4.5. Do not restart the switches. No impact on the phones is allowed.`, ['upgrade'], { cur_ver: '7.2.8', new_ver: '7.4.5' }],
 ['a problem', `Short description: Users complain
Description: Since Monday the connection to the ERP system is slow and sometimes drops. Nobody changed anything on our side.`, ['trouble'], {}],
 ['several rules in sentences', `Hi, please allow 10.1.1.5 to 10.2.2.2 on tcp 443
and allow 10.1.1.6 to 10.2.2.3 on udp 53
Thanks`, ['policy'], { src_net: '10.1.1.5', dst_net: '10.2.2.2', service: 'TCP/443' }],
 ['outbound NAT', 'Traffic from 10.8.0.0/24 should leave with the public IP 203.0.113.44.', ['snat'], { src_net: '10.8.0.0/24', new_public: '203.0.113.44' }],
 ['a syslog server', 'Configure all firewalls to send logs to the syslog server 10.1.1.200', ['monitor'], { log_server: '10.1.1.200' }]
];
for (const [n, t, want, vars] of T) test(n, () => { const q = X.readRequest(t); a.deepEqual(q.tasks, want); for (const k in vars) a.equal(q.vars[k], vars[k], k); if (process.env.SHOW) console.log(n, '| unknown:', q.unknown, '| flags:', q.flags, '| rules', q.rules, JSON.stringify(q.vars)); });
test('every kind of request has a plan for every vendor', () => X.INTENTS.forEach(i => Object.keys(X.VENDORS).forEach(v => { const r = X.recipeFor(i, v); a.ok(r, `${i.id} ${v}`); })));
test('a sentence nobody taught gets useful suggestions', () => { X.addRequests(R('requests.txt')); a.ok(X.sayGuess('The scanner in the warehouse needs its own address every time').includes('dhcp')); a.throws(() => X.addRequests('nonsense|hello'), /unknown kind/); });
test('a sentence you explained is known the next time, also with other values', () => { const s = 'Please do the usual magic for our new colleague in room 12'; a.deepEqual(X.readRequest(s).tasks, []); a.equal(X.readRequest(s).unknown.length, 1);
  const list = [{ w: X.sayWords(s), ids: ['port'], t: s }]; a.deepEqual(X.readRequest('Please do the usual magic for the new colleague in room 340', list).tasks, ['port']); a.deepEqual(X.readRequest('Please open port 443 from 10.1.1.1 to 10.2.2.2', list).tasks, ['policy']); a.deepEqual(X.readRequest('Please water the plants', [{ w: X.sayWords('Please water the plants'), ids: [] }]).unknown, []); });
for (const [t, want] of require('./values.samples.js')) test('values: ' + t.slice(0, 70), () => { const q = X.readRequest(t); for (const k in want) a.equal(q.vars[k], want[k], k); });
test('typos, short forms and short titles', () => { for (const [id, t] of [['policy', 'Pls opne port 443 form 10.1.1.5 to 10.2.2.2'], ['vlan', 'new vlna for cctv, id 40'], ['upgrade', 'FW upg 7.2.8 -> 7.4.5'], ['cert', 'Certifcate renewal portal'], ['ip', 'ISP migration'], ['rulemod', 'Firewall rule removal'], ['decom', 'Site closure'], ['replace', 'HW replacement'], ['trouble', 'Interent not wroking'], ['admin', 'Admin access to switch'], ['url', 'URL whitelisting']]) a.deepEqual(X.readRequest(t).tasks, [id], t); });

// 80 whole tickets: exactly these tasks, and these values.
test('whole tickets', () => { const bad = []; require('./tickets.samples.js').forEach(({ ids, vars, text }) => { const q = X.readRequest(text), got = [...q.tasks].sort().join(), v = Object.entries(vars).filter(([k, x]) => q.vars[k] !== x); if (got !== [...ids].sort().join() || v.length) bad.push(`${ids} but got ${got} ${v}: ${text.slice(0, 80)}`); }); a.deepEqual(bad, []); });
// Several requests in one sentence, and single requests that only look like several.
test('requests joined with "and" are each found', () => { const bad = []; fs.readFileSync(__dirname + '/split.samples.txt', 'utf8').trim().split('\n').forEach(l => { const i = l.indexOf('|'), got = [...X.readRequest(l.slice(i + 1)).tasks].sort().join() || 'none'; if (got !== l.slice(0, i)) bad.push(`${l} -> ${got}`); }); a.deepEqual(bad, []); });
test('each request keeps its own values', () => {
  let q = X.readRequest('Publish 10.1.2.3 on 203.0.113.20 port 443, and let 10.9.0.0/24 talk to 10.1.2.4 on 22.'); a.deepEqual([...q.tasks].sort(), ['nat', 'policy']); a.match(JSON.stringify(q.byTask.policy), /10\.9\.0\.0\/24/); a.doesNotMatch(JSON.stringify(q.byTask.policy), /203\.0\.113\.20/); a.doesNotMatch(JSON.stringify(q.byTask.nat), /10\.9\.0\.0/);
  q = X.readRequest('Certificate for the shop expires Friday, firewalls need the current patch, and we want a mail when a line fails.'); a.ok(q.tasks.includes('upgrade') || q.unknown.some(x => /patch/.test(x)), 'asks instead of losing it');
  q = X.readRequest('Please allow 10.1.1.1, 10.1.1.2 and 10.1.1.3 to reach 10.2.2.2 on 80, 443 and 8443.'); a.deepEqual(q.tasks, ['policy']); a.equal(q.said.length, 1); });
test('dates, times and amounts are not ports', () => {
  for (const b of ['Allow 10.1.1.1 to 10.2.2.2', 'Please let 10.1.1.1 talk to 10.2.2.2']) { for (const e of ['on May 5', 'on 5 May', 'until 22 June', 'on 05/05/2027', 'on 2027-05-05', 'on 5.5.2027', 'at 22:00', 'for 5 users', 'from 1 March to 30 April', 'for 3 months']) { a.equal(X.readRequest(`${b} ${e}.`).vars.service, undefined, `${b} ${e}`); a.match(X.readRequest(`${b} on 443 ${e}.`).vars.service || '', /^(?:TCP\/|port )443$/, `${b} on 443 ${e}`); } }
  a.equal(X.readRequest('Allow 10.1.1.1 to 10.2.2.2 on 22, 80 and 8443 until 5 May 2027.').vars.service, 'TCP/22, TCP/80, TCP/8443'); a.equal(X.readRequest('Allow 10.1.1.1 to 10.2.2.2 on tcp 5000-5010.').vars.service, 'TCP/5000-5010'); });
