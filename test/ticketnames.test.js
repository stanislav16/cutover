const { test } = require('node:test'), a = require('node:assert/strict'), fs = require('fs');
const X = require('./model.js')(new Function(['data', 'intents', 'values', 'logic', 'review', 'translate', 'translate-write', 'sheet', 'request', 'lists', 'forms', 'tickets'].map(f => fs.readFileSync(__dirname + '/../src/' + f + '.js', 'utf8')).join('\n') + ';return { addWording, addModel, modelFeat, sayRules, addConcepts, INTENTS, txNames, ticketRule, readRequest, rqRender, rqHosts, gridTable, RQ_BULK }')());
const by = t => Object.fromEntries([...X.txNames(t).by].map(([k, v]) => [k.replace(/\/32$/, ''), v]));
for (const [t, w] of [
  ['Please allow the new print server PRN01 (10.1.1.7) to reach the SAP server 10.2.2.2 on tcp 443', { '10.1.1.7': 'PRN01', '10.2.2.2': 'SAP server' }],
  ['10.1.1.5 is our mail server and 10.1.1.6 is the backup server', { '10.1.1.5': 'mail server', '10.1.1.6': 'backup server' }],
  ['Source: SAPSRV01 - 10.1.1.5\nDestination: DB-PROD-02, IP 10.2.2.2', { '10.1.1.5': 'SAPSRV01', '10.2.2.2': 'DB-PROD-02' }],
  ['server APP01 with IP address 10.1.1.5', { '10.1.1.5': 'APP01' }],
  ['The IP of WEB-02 is 10.1.1.9.', { '10.1.1.9': 'WEB-02' }],
  ['SAPSRV01\t10.1.1.5\nSAPSRV02\t10.1.1.6', { '10.1.1.5': 'SAPSRV01', '10.1.1.6': 'SAPSRV02' }],
  ['10.1.1.5 - SAPSRV01\n10.1.1.6 - SAPSRV02', { '10.1.1.5': 'SAPSRV01', '10.1.1.6': 'SAPSRV02' }],
  ['Hosts: 10.1.1.5 (SAPSRV01), 10.1.1.6 (SAPSRV02) and 10.1.1.7 (Payment terminal)', { '10.1.1.5': 'SAPSRV01', '10.1.1.6': 'SAPSRV02', '10.1.1.7': 'Payment terminal' }],
  ['from the guest wifi 10.50.0.0/24 to the internet', { '10.50.0.0/24': 'guest wifi' }],
  ['The warehouse scanners (10.60.0.0/24) cannot reach the ERP database (10.2.2.8)', { '10.60.0.0/24': 'warehouse scanners', '10.2.2.8': 'ERP database' }],
  ['Move VM fw-lon-01 from 10.1.1.5 to 10.1.1.6', {}],
  ['Allow traffic from 10.1.1.5 to 10.2.2.2 on port 443', {}],
  ['BGP peer 10.0.0.1 remote AS 65001, VLAN 120, gateway 10.1.20.1', {}],
  ['open tcp 443 10.1.1.5 and udp-53 10.1.1.6', {}],
  ['10.1.1.5 is SRV01. Later in the mail: SRV99 (10.1.1.5)', {}],
  ['route 10.9.0.0/16 via 10.1.1.1 (optional)', {}],
  ['Please use our time servers 10.1.1.123 and 10.1.1.124 everywhere', { '10.1.1.123': 'time server 10.1.1.123', '10.1.1.124': 'time server 10.1.1.124' }],
  ['access to the ERP at 10.4.4.30, SSH 10.4.4.31', { '10.4.4.30': 'ERP' }],
  ['Upgrade switch 10.1.1.2 and reboot firewall 10.1.1.3', {}],
  ['CHG0041234 10.1.1.5', {}]
]) test(t.slice(0, 70), () => a.deepEqual(by(t), w));
const C = 'name,source,destination,service,action,from,to,comment'.split(','), run = (rows, text, file) => { const x = X.txNames(text); return X.rqRender(X.RQ_BULK[0], X.gridTable({ cols: C, data: rows }), { from: 'a', to: 'b', names: Object.assign(Object.create(null), x.names, file), hints: x.by }); };
test('a list without names gets them from the ticket', () => { const q = run([['', '10.1.1.7', '10.2.2.2', 'tcp 443', '', '', '', '']], 'The print server PRN01 (10.1.1.7) must reach the SAP server 10.2.2.2'); a.equal(q.good[0].name, 'PRN01-to-SAP-server-HTTPS'); a.deepEqual(q.told, ['PRN01', 'SAP server']); a.deepEqual(q.diff, []); });
test('the file wins over the ticket', () => { const q = run([['', '10.1.1.7 (PRINTER-A)', '10.2.2.2', 'tcp 443', '', '', '', '']], 'PRN01 (10.1.1.7)'); a.ok(q.gui.adr.some(x => x.name === 'PRINTER-A')); a.deepEqual(q.told, []); });
test('a name in the list gets its address from the ticket, and says so', () => { const q = run([['', 'PRN01', '10.2.2.2', 'tcp 443', '', '', '', '']], 'PRN01 has the IP 10.1.1.7'); a.equal(q.bad.length, 0); a.ok(q.gui.adr.some(x => x.name === 'PRN01' && x.value === '10.1.1.7/32')); a.ok(q.warn.some(w => /PRN01.*10\.1\.1\.7.*the ticket/.test(w)), q.warn + ''); });
test('a name with two addresses in the ticket is not guessed', () => a.equal(run([['', 'PRN01', '10.2.2.2', 'tcp 443', '', '', '', '']], 'PRN01 (10.1.1.7)\nPRN01 (10.1.1.8)').bad.length, 1));
test('a request without a list gets a rule name', () => { const q = X.readRequest('Please allow the new print server PRN01 (10.1.1.7) to reach the SAP server 10.2.2.2 on tcp 443 on the FortiGate'), r = X.ticketRule(q); a.equal(r.name, 'PRN01-to-SAP-server-HTTPS'); a.deepEqual(r.objs, ['PRN01 = 10.1.1.7', 'SAP-server = 10.2.2.2']); a.equal(X.ticketRule(X.readRequest('Reboot the switch SW-01')), null); });
