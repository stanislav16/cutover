const t = require('node:test'), a = require('node:assert/strict'), fs = require('fs'), R = f => fs.readFileSync(__dirname + '/../src/' + f, 'utf8');
const X = new Function('module', ['data', 'library', 'gui', 'places', 'topics'].map(f => R(f + '.js')).join('\n') + ['library', 'questions'].map(f => ';addLibrary(' + JSON.stringify(R(f + '.txt')) + ',COMMANDS)').join('') + ';addGui(' + JSON.stringify(R('gui.txt')) + ');addGuides(GUIDES,COMMANDS);addPlaces(' + JSON.stringify(R('places.txt')) + ');addTopics(' + JSON.stringify(R('topics.txt')) + ');return {COMMANDS,TOPICS,VENDORS,searchTasks,searchGui,understand,addTopics,findTopics, answer }')(undefined);
const und = (q, v = []) => X.understand(q, v, Math.max(X.searchTasks(q, X.COMMANDS, v).cover, X.searchGui(q, v).hits[0]?.cover || 0));
// everyday description | vendor | topic that has to be shown or offered
const SAY = `staff at home should reach the internet directly and not via our vpn|palo|splittunnel
remote staff keep getting logged out|palo|vpntimeout
home workers can connect but names dont work|palo|vpndns
customer wants their web server open to the world|palo|dnat
all pcs should go out with the same public ip|forti|snat
employees must not open youtube|palo|webblock
a page is blocked but it should be allowed|forti|weballow
browser says the certificate is not trusted|palo|sslinspect
limit how much speed the guest wifi can use|forti|shaping
someone is eating all our bandwidth|forti|toptalkers
if the main isp fails go to the backup|palo|wanfailover
calls sound bad so put them on the good link|sp|steer
this one network must leave through another provider|forti|pbr
if one firewall dies the other has to continue|forti|ha
i want to make the standby unit active|palo|failover
who touched the config last night|forti|audit
go back to the config from before|palo|rollback
locked out of the admin page|palo|mgmtaccess
restrict who can reach the management page|palo|mgmtaccess
time on the device is incorrect|forti|ntp
forward log messages to splunk|palo|syslog
notify me when a link goes down|sp|alerts
pcs are not receiving addresses|palo|dhcp
this laptop must keep the same address|palo|dhcpres
app cannot connect to a server and i dont know why|palo|dropped
show me the active connections|palo|sessions
save the packets to a file|forti|pcap
link the branch with headquarters securely|palo|s2s
customer has a new public ip on their vpn device|forti|vpnpeer
the vpn between the sites is dead|palo|vpndown
visitors must not see our internal network|forti|guest
the port needs more than one network on it|cisco|trunk
use two ports as one for more speed|cisco|lag
someone plugged a cable in both ends and the network died|cisco|loop
which socket is this device on|cisco|findport
link light is off|aruba|portdown
swap a dead appliance for a new one|sp|rma
provider changed our ip and gateway|forti|wanip
disable a port on the switch|cisco|portdown_admin
nobody from russia should be able to connect|palo|geo
let people sign in with their active directory account|forti|ldap
extra code when signing in|palo|mfa
i cant find the menu my colleague talks about|forti|hidden
download the config to be safe|forti|backup
update the box to the latest version|palo|upgrade
the machine is very busy and slow|palo|cpu
the virtual machine needs an extra network card|kvm|vmnic
both companies use 10.0.0.0|forti|overlap
nobody can ping the firewall|forti|allowping
computers in two networks cant talk to each other|palo|dropped
where does this packet go next|palo|routelookup
add a network to the other side of the vpn|palo|vpnnets
open a port for an application|forti|newrule
the licence is running out|forti|licence
exchange box should be reachable for customers on the road|palo|dnat
remote desktop from outside to pc in office|forti|dnat
our mails leave with the wrong public ip|forti|snat
netflix at work needs to go|palo|webblock
linkedin blocked for marketing but they need it|forti|weballow
chrome shows not private on every site since the new firewall|palo|sslinspect
teams meetings stutter|sp|steer
uploading backups kills the line for everybody else|forti|shaping
which pc is hogging the line|palo|toptalkers
everything crawls today|sp|slow
fiber got cut and lte didnt kick in|forti|wanfailover
finance should go via vodafone|palo|pbr
want no downtime when one unit breaks|palo|ha
secondary took over how do i get back to the primary|palo|failover
i messed up get me back to this morning|palo|rollback
want to keep the current settings somewhere before the change|forti|backup
https gui not loading|forti|mgmtaccess
i dont remember the password of the device|forti|adminpw
timestamps are 2 hours off|palo|ntp
soc wants our logs|palo|syslog
want a mail if the tunnel dies|forti|alerts
clients have 169 addresses|forti|dhcp
scanner keeps changing its ip|forti|dhcpres
customer says port 443 to their server doesnt work|palo|dropped
allow monitoring server to talk to all switches|palo|newrule
need to see packets|forti|pcap
partner company needs a tunnel to us|palo|s2s
remote peer moved to another isp|forti|vpnpeer
tunnel flapping|palo|vpndown
new subnet at the branch is not reachable via the tunnel|palo|vpnnets
visitor wlan must be isolated|forti|guest
hypervisor uplink needs all vlans|cisco|trunk
bond two interfaces|aruba|lag
switch goes crazy when i connect this cable|cisco|loop
interface wont come up|cisco|portdown
kill port 12|cisco|portdown_admin
faulty edge arrived replacement|velo|rma
new wan ip from the carrier|sp|wanip
line got upgraded to 1 gig|sp|wanbw
only germany should be able to log in|forti|geo
tons of failed logins from random ips|forti|attack
login with domain user|palo|ldap
azure login for admins|forti|sso
otp for vpn|forti|mfa
colleague sees more menus than me|forti|hidden
patch the firewall because of a vulnerability|palo|upgrade
fans loud and gui slow|palo|cpu
firewall was gone for 5 minutes last night|palo|crash
support ended for this unit|forti|licence
merger both have 192.168.1.0|forti|overlap
is 8443 open on that host|forti|porttest
site has no internet at all|cisco|defroute
isp says they dont receive our prefix|junos|bgpout
return traffic comes in on the slow circuit|junos|bgpprefer
vm needs another interface|kvm|vmnic
fw vm hangs at boot|kvm|vmstart
one way audio|forti|voip
citrix disconnects over vpn big files fail|palo|mtu
which rule allows this|palo|whichrule
phones dont get power|cisco|poe
apache in the dmz has to answer requests from the web|palo|dnat
vendor whitelisted a different ip than the one we show up with|palo|snat
kids at the school keep opening games sites|forti|webblock
hr cannot open a job portal because of the filter|palo|weballow
windows updates eat the whole circuit every tuesday|palo|shaping
who downloads so much|forti|toptalkers
erp is super laggy in the branch|sp|slow
cut the main fibre as a test and nothing moved to the other one|sp|wanfailover
cctv traffic out of the dsl instead of the main line|forti|pbr
we bought a second firewall as a spare how do i pair them|palo|ha
give the master role back|forti|failover
rule disappeared overnight need to know which admin|palo|audit
restore yesterdays version|sp|rollback
store the config on my laptop first|palo|backup
ssh to the box says connection refused|cisco|mgmtaccess
admin left the company|forti|adminpw
log times dont match real time|cisco|ntp
ship events to elastic|palo|syslog
wake me up if a site goes offline|sp|alerts
half the floor has no ip|cisco|dhcp
plotter should be on .50 forever|forti|dhcpres
sap stopped working after last nights change|palo|dropped
contractor needs rdp to one server|palo|newrule
vendor asks for a trace|palo|pcap
set up ipsec to our azure|forti|s2s
customer switched provider and now tunnel wont establish|palo|vpnpeer
lost the paris office this morning|forti|vpndown
have to include 10.20.0.0 in the existing tunnel|palo|vpnnets
put the coffee machines and tvs in their own vlan|forti|guest
ap needs three ssids so three vlans|aruba|trunk
wrong vlan on this desk|cisco|accessvlan
double the capacity between core and access|aruba|lag
where in the building is this ip camera|cisco|findport
new sfp no link|junos|portdown
opening a branch in madrid next month|velo|newsite
carrier migration this weekend new static addresses|palo|wanip
ordered 500 mbit but config still says 100|sp|wanbw
block everything from north korea|palo|geo
someone hammers our vpn login page|palo|attack
let staff use their windows password for vpn|forti|ldap
second factor for remote users|palo|mfa
i only see half of the menus|forti|hidden
security advisory says we must go to a fixed release|forti|upgrade
management cpu 95|palo|cpu
box restarted on its own|cisco|crash
both sides have 192.168.0.0/24|palo|overlap
upstream does not learn our /24|cisco|bgpout
vm crashed and doesnt respond|kvm|vmhang
rdp sessions freeze through the tunnel|forti|mtu
caller hears nothing|forti|voip
our shop system has to be reachable by suppliers over the web|forti|dnat
bank only trusts one of our addresses but we leave with another|palo|snat
staff spend the day on tiktok|palo|webblock
the filter stops a supplier portal|forti|weballow
outlook complains about an untrusted certificate behind the firewall|palo|sslinspect
nightly backups choke the line|sp|shaping
find out which user fills the pipe|forti|toptalkers
branch complains about bad performance|velo|slow
backup line did not take over|forti|wanfailover
voice must always use the mpls line|sp|steer
guest traffic should leave over the cheap dsl|palo|pbr
make unit b the active one|palo|failover
who deleted that rule|forti|audit
get the old config back|cisco|rollback
i get no login page on the firewall|palo|mgmtaccess
device shows yesterdays date|forti|ntp
security team needs the events in their tool|forti|syslog
send me a message when the vpn goes down|palo|alerts
new pcs dont get an address|cisco|dhcp
ticket says user cannot open the application|palo|dropped
supplier needs access to one machine on 8443|forti|newrule
i want to see the actual packets|cisco|pcap
partner wants a secure connection between our networks|palo|s2s
their firewall has a new public address|palo|vpnpeer
tunnel to the customer is not working since tonight|forti|vpndown
split cameras from the office pcs|palo|guest
server needs vlan 10 and 20 on the same cable|cisco|trunk
combine two uplinks|cisco|lag
which switch is that laptop on|aruba|findport
sfp in but port stays down|cisco|portdown
switch the port off until monday|cisco|portdown_admin
edge hardware is broken and we have a spare|velo|rma
isp changes our addresses on friday|velo|wanip
drop all traffic from china|forti|geo
people should log in with their ad account|palo|ldap
ask for a second code at login|forti|mfa
the option isnt in my menu|forti|hidden
we must install the fixed version|palo|upgrade
firewall is at 98 percent|forti|cpu
why was the switch down last night|cisco|crash
customer and we have the same 10.1.0.0 range|palo|overlap`.split('\n').map(l => l.split('|'));

t.test('everyday descriptions find the right topic', () => {
  const bad = SAY.filter(([q, v, id]) => { const u = und(q, [v]); return u.topic?.id !== id && !u.others.some(x => x.id === id); }); a.deepEqual(bad, []);
  const first = SAY.filter(([q, v, id]) => und(q, [v]).topic?.id === id).length; a.ok(first / SAY.length > .85, `${first} of ${SAY.length} are answered at once`);
});
t.test('step by step answers come first for causes and checks, and stay away from how-to questions', () => {
  const first = (q, v) => X.answer(q, X.COMMANDS, [v]).hits[0]?.id;
  for (const v of ['palo', 'forti', 'junos', 'cisco']) for (const [q, id] of [['traffic to zone', 's-zone'], ['which zone does this ip belong to', 's-zone'], ['which rule will this traffic hit', 's-rule'], ['user cannot reach an application', 's-stop'], ['why is the vpn down', 's-vpndown'], ['tunnel is up but no traffic', 's-tunnel'], ['why is the interface down', 's-portdown'], ['before adding a static route', 's-newroute'], ['before a reboot', 's-beforereboot'], ['what to check before upgrading', 's-upgrade'], ['can i delete this address object', 's-objuse'], ['is this ip free', 's-freeip'], ['connection is slow', 's-slow'], ['high cpu', 's-busy'], ['why did the device reboot', 's-crash'], ['names do not resolve', 's-nodns'], ['who changed the config', 's-whodid'], ['computers do not get an address', 's-noip'], ['siem does not get logs', 's-nologs']]) a.equal(first(q, v), id, `${v}: ${q}`);
  for (const q of ['allow this ip', 'block a bad ip', 'customer asks to open ports', 'publish a server', 'turn a port off', 'install a new certificate', 'block youtube', 'new tunnel', 'customer has a new public ip on their vpn device', 'update to the latest version', 'use the second internet line when the first is down', 'send logs to a server', 'add an ntp server']) for (const v of ['palo', 'forti']) a.doesNotMatch(first(q, v) || '', /^s-(?!do(?!t1x))/, `${v}: ${q}`);
  for (const v of ['palo', 'forti']) for (const [q, id] of [['customer asks to open ports', 's-dorule'], ['publish a server', 's-dopublish'], ['add a static route', 's-doroute'], ['add a network to the vpn', 's-dovpnnet'], ['customer has a new public ip on their vpn device', 's-dovpnpeer'], ['block a bad ip', 's-doblock'], ['update to the latest version', 's-doupgrade'], ['replace the certificate on the login page', 's-docert'], ['switch to the other firewall', 's-dohaswitch'], ['add a bgp neighbor', 's-dobgppeer'], ['disable a rule', 's-dodelrule']]) a.equal(first(q, v), id, `${v}: ${q}`);
  for (const v of ['kvm', 'esxi']) for (const [q, id] of [['vm has no network', 's-vmnonet'], ['vm does not start', 's-vmstart'], ['vm is frozen', 's-vmhang'], ['before i reboot the host', 's-hostreboot'], ['which vm has this mac', 's-vmfind'], ['add nic to vm', 's-vmaddnic'], ['vm is slow', 's-vmslow'], ['host disk is full', 's-hostfull'], ['which bridge does this vm use', 's-vmtrace'], ['new vlan for a vm', 's-vmnewvlan'], ['more memory for the vm', 's-vmresize']]) a.equal(first(q, v), id, `${v}: ${q}`);
});
t.test('precise searches are left alone', () => {
  for (const [q, v] of [['virsh list', 'kvm'], ['how do I check the vrf', ''], ['which vrf is ge-0/0/1 in', 'junos'], ['reset bgp', ''], ['bgp neighbor password', 'forti'], ['change dns on global protect', 'palo'], ['spanning tree', ''], ['arp table', 'aruba'], ['snmp community', 'forti'], ['phase 2 selectors', 'forti'], ['qwxzzy', 'palo'], ['hello', 'palo']]) a.equal(und(q, v ? [v] : []).topic || null, null, q);
});
t.test('every topic leads somewhere, and its name finds it', () => {
  for (const x of X.TOPICS) {
    a.equal(und(x.t).topic?.id, x.id, x.t); const hit = (q, v) => X.searchTasks(q, X.COMMANDS, v).hits.length || X.searchGui(q, v).hits.length; a.ok(hit(x.q, []), x.id);
    for (const [v, q] of Object.entries(x.by)) a.ok(hit(q, [v]), `${x.id} ${v}`);
  }
});
t.test('a broken line in topics.txt stops the build', () => { for (const l of ['x | y', 'dnat | Again | nat | words', 'new | Name | q; xx: nat | words']) a.throws(() => X.addTopics(l), /line 1/); });
