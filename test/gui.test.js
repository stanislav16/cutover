const t = require('node:test'), a = require('node:assert/strict'), fs = require('fs'), R = f => fs.readFileSync(__dirname + '/../src/' + f, 'utf8');
const { GUI, searchGui, addGui } = new Function('module', R('library.js') + R('gui.js') + ';addGui(' + JSON.stringify(R('gui.txt')) + ');return {GUI,searchGui,addGui}')(undefined);
// question | vendor | the page that has to be in the first two (part of its path)
const ASK = `change dns on global protect|palo|GlobalProtect > Gateways > [gateway] > Agent > Network Services
globalprotect dns suffix|palo|GlobalProtect > Gateways > [gateway] > Agent > 
global protect split tunnel|palo|Client Settings > [config]
globalprotect ip pool|palo|Agent > Client IP Pool
globalprotect idle timeout|palo|Agent > Connection Settings
globalprotect certificate|palo|GlobalProtect > 
where are connected globalprotect users|palo|GlobalProtect > Gateways
change ntp server|palo|Device > Setup > Services
add static route|palo|Static
change management ip|palo|Device > Setup > Interfaces
proxy id|palo|IPSec Tunnels > Proxy IDs
ike gateway pre-shared key|palo|IKE Gateways > General
dead peer detection|palo|IKE Gateways > Advanced Options
snmp|palo|SNMP
syslog server|palo|Server Profiles > Syslog
add vlan subinterface|palo|subinterface
dhcp relay|palo|DHCP > Relay
export config backup|palo|Setup > Operations
login banner|palo|Setup > Management
source nat|palo|Policies > NAT
url category allow list|palo|URL
packet capture|palo|Monitor > Packet Capture
bgp peer|palo|BGP
ha priority|palo|High Availability > General
upgrade panos|palo|Device > Software
adjust tcp mss|palo|Network > Interfaces
who changed the config|palo|Logs > Configuration
zone protection syn flood|palo|Flood Protection
change dns|forti|Network > DNS
ssl vpn dns server|forti|SSL-VPN
ssl vpn split tunneling|forti|SSL-VPN Portals
dns for ipsec vpn users|forti|IPsec Tunnels
port forward|forti|Virtual IP
ip pool|forti|IP Pools
phase 2 selectors|forti|Phase 2 Selectors
change dh group|forti|Phase
add vlan|forti|Network > Interfaces
dhcp reservation|forti|DHCP
lease time|forti|DHCP Server
menu is missing advanced routing|forti|Feature Visibility
trusted hosts|forti|System > Administrators
admin idle timeout|forti|System > Settings
change admin https port|forti|System > Settings
syslog|forti|Log Settings
sd-wan sla|forti|Performance SLAs
sd-wan rule|forti|SD-WAN Rules
packet capture|forti|Packet Capture
backup config|forti|Configuration > Backup
upgrade firmware|forti|Firmware
ha heartbeat interface|forti|System > HA
deep inspection exemption|forti|SSL/SSH Inspection
block a website|forti|Web Filter
ldap server|forti|LDAP
bgp neighbor password|forti|Network > BGP
snmp community|forti|System > SNMP
fortianalyzer|forti|Fabric Connectors
change wan ip|sp|Deployment
change bandwidth of a wan link|sp|Deployment
bgp peer|sp|Routing > BGP
static route|sp|Routing > Routes
port forwarding|sp|Inbound Port Forwarding
internet breakout|sp|Business Intent Overlays
maintenance mode|sp|Maintenance Mode
packet capture|sp|Packet Capture
dhcp leases|sp|DHCP Leases
appliance dns|sp|Setup > DNS
who changed|sp|Audit Logs
upgrade appliance|sp|Upgrade Appliances
vrf segment|sp|Routing Segmentation
flows|sp|Bandwidth > Flows
broadcast cli|sp|Broadcast CLI
rma|sp|RMA Wizard
dns|velo|DNS
static route|velo|Static Route
wan link bandwidth|velo|WAN Link Configuration
1:1 nat|velo|1:1 NAT
netflow|velo|Netflow
bgp neighbor|velo|BGP
business policy link steering|velo|Business Policy
reboot edge|velo|Remote Actions
traceroute|velo|Remote Diagnostics
static nat|junos|NAT > Static
port forward|junos|NAT > Destination
ipsec vpn|junos|VPN > IPsec VPN
dns server|junos|Basic Settings
rollback|junos|Rollback
reboot|junos|Operations > Reboot
zones|junos|Zones/Screens
routing instance|junos|Routing Instances
ping host|junos|Ping Host
asdm static route|cisco|Static Route
fmc nat rule|cisco|NAT
anyconnect dns server|cisco|Group Polic
fmc site to site vpn|cisco|Site to Site
fmc access control rule|cisco|Access Control
fmc platform settings syslog|cisco|Platform Settings
asdm syslog server|cisco|Logging
asdm access rules|cisco|Access Rules
snmp|aruba|SNMP
ntp server|aruba|Properties
add vlan|aruba|VLAN
lag|aruba|LAG
stp priority|aruba|S
dns of the host|esxi|TCP/IP stacks
port group vlan id|esxi|Port groups
take a snapshot|esxi|Snapshots
enable ssh|esxi|Services
mtu vswitch|esxi|Virtual switches`.split('\n').map(l => l.split('|'));
t('every line of the menu list can be read and none is there twice', () => { a.ok(GUI.length > 1700); a.equal(new Set(GUI.map(p => p.v + p.path)).size, GUI.length); a.deepEqual(GUI.filter(p => p.seg.some(s => !s.trim()) || /<\/?\w+>|\bundefined\b/.test(p.path) || p.f.some(f => f.t.length > 200)).map(p => p.path), []); });
t('every vendor with a GUI is in the list', () => { ['forti', 'palo', 'junos', 'cisco', 'aruba', 'sp', 'velo', 'esxi'].forEach(v => a.ok(GUI.filter(p => p.v === v).length > 20, v)); });
for (const [q, v, want] of ASK) t(`${v}: ${q}`, () => { const h = searchGui(q, [v]).hits.slice(0, 2).map(x => x.p.path); a.ok(h.some(p => p.includes(want)), JSON.stringify(h)); });
t('shows the fields that match', () => { const x = searchGui('change dns on global protect', ['palo']).hits.find(h => /Agent > Network Services$/.test(h.p.path)); a.deepEqual(x.fields.slice(0, 2).map(f => f.t), ['Primary DNS', 'Secondary DNS']); });
t('a vendor in the question wins over the chosen one', () => a.equal(searchGui('fortigate dns', ['palo']).hits[0].p.v, 'forti'));
t('without a vendor the best page of each comes first', () => { const h = searchGui('static route').hits.slice(0, 5).map(x => x.p.v); a.equal(new Set(h).size, 5); });
t('forgives one typing mistake', () => a.match(searchGui('globalprotekt dns', ['palo']).hits[0].p.path, /GlobalProtect/));
t('nothing for nonsense', () => a.equal(searchGui('qwxzzy', ['palo']).hits.length, 0));
t('a broken line says which one it is', () => a.throws(() => addGui('\nxx Something'), /line 2/));
t('is fast', () => { const s = performance.now(); for (let i = 0; i < 20; i++) searchGui('change dns on global protect' + ' '.repeat(i)); a.ok((performance.now() - s) / 20 < 60); });
t('the guides for VMs are found by the same search', () => {
  const X = new Function('module', ['data', 'library', 'gui'].map(f => R(f + '.js')).join('\n') + ['library', 'questions'].map(f => ';addLibrary(' + JSON.stringify(R(f + '.txt')) + ',COMMANDS)').join('') + ';addGuides(GUIDES,COMMANDS);return {COMMANDS,searchTasks}')(undefined), top = (q, v) => X.searchTasks(q, X.COMMANDS.filter(x => !/^s-/.test(x.id)), v ? [v] : []).hits.slice(0, 2).map(x => x.t).join(' / ');
  a.equal(new Set(X.COMMANDS.map(c => c.id)).size, X.COMMANDS.length);
  for (const [q, v, w] of [['virsh list', 'kvm', /Find a VM/], ['restart vm', 'kvm', /Restart a VM/], ['snapshot', 'kvm', /snapshot/i], ['add nic', 'kvm', /virtual NIC/], ['vm will not start', 'kvm', /will not start/], ['snapshot', 'esxi', /Snapshot/], ['console of a vm', '', /console/], ['restart bgp', 'forti', /BGP/i], ['dns for vpn users', 'palo', /DNS for remote/]]) a.match(top(q, v), w, q);
});
t.test('the older Silver Peak menu, as it is on screen', () => {
  const S = 'Configuration > Overlays & Security > Security > ', sp = GUI.filter(p => p.v === 'sp');
  for (const x of ['Firewall Zone Matrix', 'Firewall Zone Definition', 'Firewall Zone Security Policies', 'Firewall Protection Profiles', 'IPSec Key Rotation', 'Inbound Port Forwarding', 'Advanced Security Settings', 'IDS/IPS', 'Roles', 'Custom CA Certificate Trust Store', 'End Entity Certificates', 'Clients Table', 'Network Access Control (NAC)', 'Cipher Settings']) { const p = sp.find(p => p.path === S + x); a.ok(p, x); a.ok(!p.u, x); a.equal(p.two.k, 'newer', x); a.match(p.two.t, / > /); }
  for (const [q, w] of [['policies', 'Firewall Zone Security Policies'], ['firewall policies', 'Firewall Zone Security Policies'], ['appliance firewall policies', 'Firewall Zone Security Policies'], ['global firewall policies', 'Firewall Zone Matrix'], ['port forwarding', 'Inbound Port Forwarding']]) a.equal(searchGui(q, ['sp']).hits[0].p.path, S + w, q);
  for (const p of sp) { a.ok(p.two, p.path); a.equal(p.two.k, /^Configuration > /.test(p.path) ? 'newer' : 'older', p.path); a.doesNotMatch(p.note, /newer|older/); }
});
