// Many ways clients write the same thing. All made up. Each list has the rules it must give, or the rows it must ask about.
const test = require('node:test'), a = require('node:assert/strict'), fs = require('fs'), path = require('path');
const X = require('./model.js')(new Function(['data', 'intents', 'values', 'logic', 'review', 'translate', 'translate-write', 'sheet', 'request', 'lists', 'forms', 'tickets'].map(f => fs.readFileSync(path.join(__dirname, '../src', f + '.js'), 'utf8')).join('\n') + ';return { addWording, addModel, modelFeat, sayRules, addConcepts, INTENTS, readSheets, rqHeader, rqRows, rqRender, rqHosts, trKey, gridTable, RQ_BULK, rqSig, rqPrompt, rqText, BULK, parseTable, lsMap, lsKind, lsRows, lsRun, readRequest }')());
const COLS = 'name,source,destination,service,action,from,to,comment'.split(','), tpl = X.RQ_BULK.find(b => b.rules === 'forti');
const run = async (text, o = {}) => { const S = typeof text === 'string' ? await X.readSheets(o.file || 'x.csv', new TextEncoder().encode(text).buffer) : text, si = S.map((s, i) => [X.rqHeader(s.rows).s || 0, i]).sort((x, y) => y[0] - x[0])[0][1], h = X.rqHeader(S[si].rows); if (!h.rules) return { h, got: ['no rules'] };
  const r = X.rqRows(S[si].rows, h, h.map, COLS, true, o), q = X.rqRender(tpl, X.gridTable({ rules: 'forti', cols: COLS, data: r.data }), { from: 'a', to: 'b', names: X.rqHosts(S, si), ...o }); a.deepEqual(q.diff || [], []);
  const ip = l => l.map(x => x.any ? 'any' : x.v.replace(/\/32$|^fqdn:/g, '')).join('+'); return { h, r, q, got: [...q.good.map(g => [g.no, `${g.act === 'allow' ? '' : 'deny '}${ip(g.src)} > ${ip(g.dst)} ${g.svc.map(X.trKey).join('+')}`]), ...q.bad.map(b => [b.no, `ask ${b.no}`]), ...q.hand.map(b => [b.no, `${b.what} ${b.no}`])].sort((x, y) => x[0] - y[0]).map(x => x[1]) }; };
const L = {
  'plain': ['Source,Destination,Port\n10.1.1.5,10.2.2.2,tcp/443', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'camel case export': ['ruleName;srcIP;dstIP;dstPort;ipProtocol;ruleAction\nx;10.1.1.5;10.2.2.2;443;TCP;ALLOW', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'run-together names': ['srcaddr,dstaddr,dstport,proto,action\n10.1.1.5,10.2.2.2,53,udp,deny', 'deny 10.1.1.5 > 10.2.2.2 udp/53'],
  'port type and port number': ['Type of change,Rule Action,Source,Destination,Port Type,Service Name or Port number,Description\nNew rule,Allow,10.1.1.5,10.2.2.2,TCP,443,x\nNew rule,Allow,10.1.1.5,10.2.2.2,TCP,,x', '10.1.1.5 > 10.2.2.2 tcp/443', 'ask 3'],
  'german': ['Quell-IP;Ziel-IP;Zielport;Protokoll;Aktion;Begründung\n10.1.1.5;10.2.2.2;443;TCP;erlauben;Portal', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'german compound': ['Quelladresse;Zieladresse;Dienst;Aktion\n10.1.1.0/24;alle;HTTPS;Freigabe', '10.1.1.0/24 > any tcp/443'],
  'french': ['Adresse source,Adresse de destination,Port de destination,Protocole,Action\n10.1.1.5,10.2.2.2,22,TCP,autoriser', '10.1.1.5 > 10.2.2.2 tcp/22'],
  'spanish': ['Origen,Destino,Puerto,Protocolo,Acción,Motivo\n10.1.1.5,10.2.2.2,3389,TCP,permitir,x\n10.1.1.6,10.2.2.2,3389,TCP,denegar,x', '10.1.1.5 > 10.2.2.2 tcp/3389', 'deny 10.1.1.6 > 10.2.2.2 tcp/3389'],
  'italian': ['Sorgente,Destinazione,Porta,Protocollo,Azione\n10.1.1.5,10.2.2.2,443,TCP,consentire', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'dutch': ['Bron,Bestemming,Poort,Protocol,Actie\n10.1.1.5,10.2.2.2,443,TCP,toestaan', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'bulgarian': ['Източник,Дестинация,Порт,Протокол,Действие\n10.1.1.5,10.2.2.2,443,TCP,разреши', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'from and to': ['From,To,Service\n10.1.1.5,10.2.2.2,SSH', '10.1.1.5 > 10.2.2.2 tcp/22'],
  'titles that say nothing': ['Field 1,Field 2,Field 3,Field 4\n10.1.1.5,10.2.2.2,TCP,443\n10.1.1.6,10.2.2.2,UDP,53', '10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.6 > 10.2.2.2 udp/53'],
  'no titles at all': ['10.1.1.5,10.2.2.2,tcp,443\n10.1.1.6,10.2.2.2,tcp,8443', '10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.6 > 10.2.2.2 tcp/8443'],
  'names in Source, addresses elsewhere': ['Source,Client address,Destination,Server address,Port\nLaptop,10.1.1.5,Portal,10.2.2.2,443', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'a running number is not a port': ['No,Source,Destination,Details\n1,10.1.1.5,10.2.2.2,tcp 443\n2,10.1.1.6,10.2.2.2,tcp 443', '10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.6 > 10.2.2.2 tcp/443'],
  'tcp and udp in their own columns': ['Source,Destination,TCP Ports,UDP Ports\n10.1.1.5,10.2.2.2,"80, 443",53\n10.1.1.6,10.2.2.2,,123', '10.1.1.5 > 10.2.2.2 tcp/80+tcp/443+udp/53', '10.1.1.6 > 10.2.2.2 udp/123'],
  'service and port, one often empty': ['Source,Destination,Service,Port\n10.1.1.5,10.2.2.2,HTTPS,\n10.1.1.5,10.2.2.3,Portal,8443', '10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.5 > 10.2.2.3 tcp/8443'],
  'first and last address': ['Source IP Start,Source IP End,Destination IP,Port\n10.1.1.5,10.1.1.9,10.2.2.2,443', '10.1.1.5-10.1.1.9 > 10.2.2.2 tcp/443'],
  'masks and wildcard masks': ['Source,Destination,Port\n10.1.1.0 255.255.255.0,10.2.0.0 0.0.255.255,443', '10.1.1.0/24 > 10.2.0.0/16 tcp/443'],
  'port behind the address': ['Source,Destination\n10.1.1.5,10.2.2.2:8443\n10.1.1.5,https://portal.example.com/login', '10.1.1.5 > 10.2.2.2 tcp/8443', '10.1.1.5 > portal.example.com tcp/443'],
  'labels next to ports': ['Source,Destination,Service\n10.1.1.5,10.2.2.2,HTTPS (8443)\n10.1.1.5,10.2.2.2,SAP GUI 3200\n10.1.1.5,10.2.2.2,"SQL Server, 1434"\n10.1.1.5,10.2.2.2,DNS (UDP 53)', '10.1.1.5 > 10.2.2.2 tcp/8443', '10.1.1.5 > 10.2.2.2 tcp/3200', '10.1.1.5 > 10.2.2.2 tcp/1433+tcp/1434', '10.1.1.5 > 10.2.2.2 udp/53'],
  'add, modify, delete': ['Request Type,Source,Destination,Port\nAdd,10.1.1.5,10.2.2.2,443\nModify existing rule,10.1.1.5,10.2.2.2,443\nDelete,10.1.1.5,10.2.2.2,80', '10.1.1.5 > 10.2.2.2 tcp/443', 'change 3', 'remove 4'],
  'a type of change that is about something else': ['Type of change,Source,Destination,Port,Action\nStandard,10.1.1.5,10.2.2.2,443,Allow', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'never guess an action': ['Source,Destination,Port,Action\n10.1.1.5,10.2.2.2,443,Do not allow\n10.1.1.5,10.2.2.2,443,Allow until Monday\n10.1.1.5,10.2.2.2,443,Allow/Deny', 'ask 2', 'ask 3', 'ask 4'],
  'a form, titles on the left': ['Firewall request form,\nRequested by:,Ann\nSource IP:,10.1.1.5\nDestination IP:,10.2.2.2\nProtocol:,TCP\nPort:,443\nReason:,Portal', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'a form with rules side by side': ['Rule,1,2\nSource,10.1.1.5,10.1.1.6\nDestination,10.2.2.2,10.2.2.3\nPort,443,udp 53\nAction,Allow,Block', '10.1.1.5 > 10.2.2.2 tcp/443', 'deny 10.1.1.6 > 10.2.2.3 udp/53'],
  'a form that repeats': ['Source,10.1.1.5\nDestination,10.2.2.2\nPort,443\n\nSource,10.1.1.6\nDestination,10.2.2.3\nPort,22', '10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.6 > 10.2.2.3 tcp/22'],
  'a form with sections': ['Source,\nHostname,PC1\nIP address,10.1.1.5\nDestination,\nHostname,SRV\nIP address,10.2.2.2\nPort,443\nProtocol,TCP', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'lines from an email': ['Hello,\n\nSource: 10.1.1.5\nDestination: 10.2.2.2\nPort: TCP 443\n\nThanks', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'sentences': ['Please allow 10.1.1.5 to 10.2.2.2 on tcp 443\nblock 10.1.1.6 -> 10.2.2.2 port 22\nThanks', '10.1.1.5 > 10.2.2.2 tcp/443', 'deny 10.1.1.6 > 10.2.2.2 tcp/22'],
  'titles repeated in another order': ['Source,Destination,Port\n10.1.1.5,10.2.2.2,443\nDestination,Source,Port\n10.2.2.2,10.1.1.6,22', '10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.6 > 10.2.2.2 tcp/22'],
  'an example row': ['Source,Destination,Port,Comment\ne.g. 10.0.0.1,10.0.0.2,443,x\n10.1.1.5,10.2.2.2,443,x', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'an example inside the title': ['Source (e.g. 10.1.1.0/24),Destination (e.g. 10.2.2.2),Port\n10.1.1.5,10.2.2.2,443', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'nat and owner columns': ['Source IP,Source NAT IP,Source Owner,Destination IP,Destination Site,Destination Port\n10.1.1.5,192.0.2.1,Ann,10.2.2.2,Town,443', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'pipes': ['| Source | Destination | Port |\n| 10.1.1.5 | 10.2.2.2 | 443 |', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'routes are not rules': ['Destination,Next Hop,Interface\n10.5.0.0/16,192.0.2.1,port1', 'no rules'],
  'addresses are not rules': ['Name,IP,Backup IP\nA,10.1.1.5,10.1.1.6\nB,10.1.1.7,10.1.1.8', 'no rules'],
  'vlans are not rules': ['VLAN ID,Name,Port\n110,STAFF,1/1/1', 'no rules'],
  'unclear things are asked about': ['Source,Destination,Port\nHR laptops,10.2.2.2,443\n10.1.1.5,10.2.2.2,the usual\n10.1.1.5,10.2.2.2,TCP\n10.1.1.5/16,10.2.2.2,443\n10.1.1.5,,443', 'ask 2', 'ask 3', 'ask 4', 'ask 5', 'ask 6']
};
Object.assign(L, {
  'change request export': ['Ref|Src Host|Src Address|Dst Host|Dst Address|Proto/Port|Perm/Temp|Business reason\nR1|PC|10.1.1.5|APP|10.2.2.2|TCP/443|Perm|Portal\nR2|PC|10.1.1.5|APP|10.2.2.2|UDP/514|Temp|Logs', '10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.5 > 10.2.2.2 udp/514'],
  'access matrix words': ['Source System;Source IP Address(es);Target System;Target IP Address(es);Port(s);TCP/UDP;Allow/Deny\nA;10.1.1.5;B;10.2.2.2;1521;TCP;Allow', '10.1.1.5 > 10.2.2.2 tcp/1521'],
  'initiator and responder': ['Initiator IP,Responder IP,Listening port,Transport\n10.1.1.5,10.2.2.2,8080,TCP\n10.1.1.6,10.2.2.2,161,UDP', '10.1.1.5 > 10.2.2.2 tcp/8080', '10.1.1.6 > 10.2.2.2 udp/161'],
  'local and remote': ['Local IP,Remote IP,Remote Port,Protocol\n10.1.1.5,10.2.2.2,443,TCP', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'client and server': ['Client,Server,Ports\n10.1.1.5,10.2.2.2,"443,8443"', '10.1.1.5 > 10.2.2.2 tcp/443+tcp/8443'],
  'source port of any': ['Source IP,Source Port,Destination IP,Destination Port,Protocol\n10.1.1.5,Any,10.2.2.2,443,TCP\n10.1.1.5,1234,10.2.2.2,443,TCP', '10.1.1.5 > 10.2.2.2 tcp/443', 'ask 3'],
  'numbered titles': ['1. Source,2. Destination,3. Port/Protocol,4. Reason\n10.1.1.5,10.2.2.2,443/TCP,x', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'required marks': ['*Source IP,*Destination IP,*Port,Protocol*\n10.1.1.5,10.2.2.2,443,TCP', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'long questions as titles': ['What is the source IP address?,What is the destination IP address?,Which port do you need?,Which protocol?\n10.1.1.5,10.2.2.2,443,TCP', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'fortigate export': ['policyid,name,srcintf,dstintf,srcaddr,dstaddr,service,action,schedule,nat\n5,Web,port2,wan1,10.1.1.5,10.2.2.2,HTTPS,accept,always,enable', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'palo export': ['Name,Tags,Type,Source Zone,Source Address,Source User,Destination Zone,Destination Address,Application,Service,Action\nWeb,none,universal,trust,10.1.1.5,any,untrust,10.2.2.2,ssl,tcp-443,Allow', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'both ways': ['Source,Destination,Port,Direction\n10.1.1.5,10.2.2.2,443,Outbound\n10.1.1.6,10.2.2.2,443,Bidirectional', '10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.6 > 10.2.2.2 tcp/443', '10.2.2.2 > 10.1.1.6 tcp/443'],
  'inbound turned around is not guessed': ['Source,Destination,Port,Direction\n10.1.1.5,10.2.2.2,443,Inbound', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'several per cell, mixed': ['Source,Destination,Port\n"WEB01 10.1.1.5\nWEB02 10.1.1.6","10.2.2.2 / 10.2.2.3","TCP: 80, 443\nUDP: 53"', '10.1.1.5+10.1.1.6 > 10.2.2.2+10.2.2.3 tcp/80+tcp/443+udp/53'],
  'range words': ['Source,Destination,Port\n10.1.1.5 to 10.1.1.9,10.2.2.2,TCP 5000 through 5010', '10.1.1.5-10.1.1.9 > 10.2.2.2 tcp/5000-5010'],
  'polish': ['Źródło;Cel;Port;Protokół;Akcja\n10.1.1.5;10.2.2.2;443;TCP;zezwól', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'portuguese': ['IP de origem;IP de destino;Porta;Protocolo;Ação\n10.1.1.5;10.2.2.2;443;TCP;Permitir', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'turkish, words not known': ['Kaynak;Hedef;Bağlantı Noktası;İşlem\n10.1.1.5;10.2.2.2;443;İzin', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'japanese, words not known': ['送信元,宛先,ポート,プロトコル\n10.1.1.5,10.2.2.2,443,TCP\n10.1.1.6,10.2.2.2,53,UDP', '10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.6 > 10.2.2.2 udp/53'],
  'one text column holds it all': ['Ticket,Request\n1,Allow 10.1.1.5 to 10.2.2.2 on TCP 443\n2,Open 10.1.1.6 to 10.2.2.2 port 22', '10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.6 > 10.2.2.2 tcp/22'],
  'status and approval columns': ['Source,Destination,Port,Approved,Status,Rule Action\n10.1.1.5,10.2.2.2,443,Yes,Open,Deny', 'deny 10.1.1.5 > 10.2.2.2 tcp/443'],
  'disabled rule': ['Source,Destination,Port,Action,Enabled\n10.1.1.5,10.2.2.2,443,Allow,No', '10.1.1.5 > 10.2.2.2 tcp/443'],
  'title above, blank lines between': ['Site A firewall request,,\n,,\nSource,Destination,Port\n,,\n10.1.1.5,10.2.2.2,443\n,,\n10.1.1.6,10.2.2.2,443', '10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.6 > 10.2.2.2 tcp/443']
});
for (const [n, [text, ...want]] of Object.entries(L)) test(n, async () => a.deepEqual((await run(text)).got, want));
test('a web table saved as .xls', async () => a.deepEqual((await run('<html><table><tr><th rowspan=2>Source<th colspan=2>Destination</tr><tr><th>IP</th><th>Port</th></tr><tr><td>10.1.1.5</td><td>10.2.2.2<br>10.2.2.3</td><td>tcp&nbsp;443</td></tr></table></html>', { file: 'export.xls' })).got, ['10.1.1.5 > 10.2.2.2+10.2.2.3 tcp/443']));
test('empty cells that mean "same as above", only when you say so', async () => { const t = 'Source,Destination,Port\n10.1.1.5,10.2.2.2,443\n,10.2.2.3,443'; let r = await run(t); a.deepEqual(r.got, ['10.1.1.5 > 10.2.2.2 tcp/443', 'ask 3']); a.deepEqual(r.r.blank, [3]); r = await run(t, { fill: true }); a.deepEqual(r.got, ['10.1.1.5 > 10.2.2.2 tcp/443', '10.1.1.5 > 10.2.2.3 tcp/443']); });
test('server names are looked up on another sheet', async () => { const S = [{ name: 'Rules', rows: [['Source', 'Destination', 'Port'], ['WEB01', 'DB', '443'], ['WEB02', 'DB', '443']] }, { name: 'Hosts', rows: [['Name', 'Address'], ['WEB01', '10.1.1.5'], ['DB', '10.2.2.2'], ['DB', '10.2.2.3']] }], r = await run(S); a.deepEqual(r.got, ['10.1.1.5 > 10.2.2.2+10.2.2.3 tcp/443', 'ask 3']); a.match(r.q.warn.join(), /from sheet "Hosts"/); });
test('what you teach is used', async () => { const t = 'Source,Destination,Port,Action\nHR,10.2.2.2,the usual,Freeze\n10.1.1.5,10.2.2.2,443,Later', r = await run(t); a.deepEqual(r.q.bad[0].ask, [['adr', 'HR'], ['svc', 'the usual'], ['act', 'Freeze']]); const o = await run(t, { words: { adr: { hr: '10.1.1.0/24' }, svc: { 'the usual': 'tcp 8443' }, act: { freeze: 'deny', later: 'skip' } } }); a.deepEqual(o.got, ['deny 10.1.1.0/24 > 10.2.2.2 tcp/8443']); a.match(o.q.warn.join('\n'), /as you taught it/); });
test('the same form is recognised again', () => { const s = t => X.rqSig(X.rqHeader(t.split('\n').map(l => l.split(',')))); a.equal(s('Source IP,Destination,Port\n10.1.1.1,10.1.2.1,443'), s('source ip,Destination ,PORT\n10.3.1.1,10.4.2.1,80')); });

/* Lists that are not firewall rules */
const LIST = (v, kind, t, all) => { const rows = X.rqText(t), h = X.rqHeader(rows), b = X.BULK.find(b => b.n.startsWith(v) && X.lsKind(b) === kind && !/descriptions/.test(b.n)), cols = b.head.split(','); a.equal(h.kind2, kind); const m = X.lsMap(b, cols, h.head, rows.slice(h.at + h.n)); return X.lsRun(b, X.gridTable({ cols, data: X.lsRows(rows, h, m, { ...b, cols }).data }), all); };
test('lists of VLANs, routes, ports, addresses, servers and reservations', () => {
  let o = LIST('FortiGate', 'vlans', 'ID;Name;IP range;Default GW\n10;Office;10.1.10.0/24;10.1.10.1\n20;Lab;10.1.20.0/24;10.9.20.1\n5000;X;10.1.30.0/24;10.1.30.1', { parent: 'port2' }); a.match(o.config, /interface "port2"\n\s+set vlanid 10\n\s+set ip 10\.1\.10\.1 255\.255\.255\.0/); a.deepEqual(o.bad.map(b => b.no), [3, 4]); a.doesNotMatch(o.config, /Lab|5000/);
  o = LIST('Cisco', 'vlans', 'VLAN,Bezeichnung,Netz,Gateway\n10,Büro 1,10.1.10.0/24,10.1.10.1'); a.match(o.config, /vlan 10\n name Buro-1\n/);
  o = LIST('Cisco', 'routes', 'Netzwerk,Maske,Next Hop\n10.5.0.0,255.255.0.0,10.1.1.1\n10.6.0.5,/16,10.1.1.1\n10.7.0.0,,10.1.1.1'); a.match(o.config, /ip route 10\.5\.0\.0 255\.255\.0\.0 10\.1\.1\.1/); a.deepEqual(o.bad.map(b => b.no), [3, 4]);
  o = LIST('Cisco', 'phones', 'Port,Data VLAN,Voice VLAN,Remark\nGi1/0/1-3,10,20,Desk\n4,10,20,x\nge-0/0/1,10,20,x'); a.equal(o.good.length, 3); a.equal(o.bad.length, 2);
  o = LIST('FortiGate', 'nat', 'Public IP,Private IP,Public Port,Private Port,Protocol\n203.0.113.9,10.1.1.5,443,8443,TCP\n203.0.113.9,10.1.1.6,80-90,,TCP'); a.match(o.config, /extport 443\n\s+set mappedport 8443/); a.equal(o.bad.length, 1);
  o = LIST('FortiGate', 'dhcp', 'Device,MAC Address,Reserved IP\nPrinter,0011.2233.4455,10.1.1.9\nBad,0011,10.1.1.8', { server: '2' }); a.match(o.config, /edit 2\n[\s\S]*set mac 00:11:22:33:44:55/); a.equal(o.bad.length, 1);
  o = LIST('Palo Alto', 'objects', 'Server Name,IP Address\nWEB1,10.1.1.5\nA"B,10.1.1.0/24\nC,10.1.1.5/24'); a.match(o.config, /"AB" ip-netmask 10\.1\.1\.0\/24/); a.equal(o.bad.length, 1); a.doesNotMatch(o.config, /description/); });
test('the example rows of every template are clean', () => X.BULK.filter(b => !b.rules).forEach(b => { const cols = b.head.split(','), o = X.lsRun(b, X.gridTable({ cols, data: X.parseTable(b.head + '\n' + b.rows).rows.map(r => cols.map(c => r[c])) })); a.deepEqual(o.bad, [], b.n); a.deepEqual(o.warn, [], b.n); a.doesNotMatch(o.config, /\{\{|<[A-Z]/, b.n); }));
test('a list inside an email ends where the text goes on', () => { const q = X.readRequest('Hello team,\n\nPlease create these VLANs:\n\nVLAN,Name,Gateway\n10,Office,10.1.10.1/24\n20,Lab,10.1.20.1/24\n\nThe desk in room 204 has no network, please enable Gi2/0/14.\n\nThanks, Tom'); a.equal(q.other.kind, 'vlans'); a.equal(q.other.n, 2); a.equal(q.said.filter(x => x.row).length, 3); a.deepEqual(q.tasks, ['vlan', 'port']); a.equal(X.readRequest('Hello, we need port, vlan and gateway changes.\nRegards, Tom, Network team').other, null); });
