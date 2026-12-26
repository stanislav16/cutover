// Every way a secret is written in a config, a mail or a web request. S stands for the secret, \n for a new line.
const t = require('node:test'), a = require('node:assert/strict'), L = require('../src/logic.js'), S = 'Zq7SecretX9';
const SECRETS = String.raw`username admin privilege 15 secret 9 $9$@@
username bob password 0 @@
enable secret 5 $1$abc$@@
enable password @@
enable algorithm-type scrypt secret @@
snmp-server community @@ RO
snmp-server community 0 @@ RO
snmp-server host 10.1.1.1 version 2c @@
snmp-server host 10.1.1.1 @@
tacacs-server host 10.1.1.1 key 7 @@
tacacs server T1\\n key 7 @@
radius-server key @@
radius-server host 10.1.1.1 key ciphertext @@
radius server R\\n  key @@
crypto isakmp key @@ address 1.2.3.4
crypto isakmp key 6 @@ address 1.2.3.4
 pre-shared-key local @@
 pre-shared-key @@
 ikev1 pre-shared-key @@
 ikev2 remote-authentication pre-shared-key @@
 ikev2 local-authentication pre-shared-key 0 @@
neighbor 1.2.3.4 password @@
neighbor 1.2.3.4 password 7 @@
 ip ospf authentication-key @@
 ip ospf message-digest-key 1 md5 @@
 ip ospf message-digest-key 1 md5 7 @@
 standby 1 authentication @@
 standby 1 authentication md5 key-string @@
 vrrp 1 authentication text @@
 key-string 7 @@
ntp authentication-key 1 md5 @@
ntp authentication-key 1 md5 @@ 7
ppp chap password 0 @@
ppp pap sent-username x password 0 @@
aaa-server T host 10.1.1.1\\n key @@
ldap-login-password @@
failover key @@
failover ipsec pre-shared-key @@
vpn-group-policy x password @@
username bob password @@ encrypted privilege 15
passwd @@ encrypted
set psksecret ENC @@
set psksecret @@
set password ENC @@
set passwd @@
set secret ENC @@
set key @@
set auth-pwd @@
set priv-pwd ENC @@
set ppk-secret @@
set authpasswd @@
set passphrase "@@ two"
set private-key "-----BEGIN ENCRYPTED PRIVATE KEY-----\\n@@\\n-----END ENCRYPTED PRIVATE KEY-----"
set wifi-passphrase @@
set group-password @@
set ha-password ENC @@
set md5-key 1 @@
set security-key @@
set sae-password @@
set mgt-config users admin phash @@
set network ike gateway G authentication pre-shared-key key @@
set network ike gateway G authentication pre-shared-key key -AQ==@@
set shared server-profile tacplus T server S secret @@
set shared server-profile radius R server S secret "@@"
set shared server-profile ldap L bind-password @@
set deviceconfig system snmp-setting access-setting version v2c snmp-community-string @@
set deviceconfig system snmp-setting access-setting version v3 users u authpwd @@
set deviceconfig system snmp-setting access-setting version v3 users u privpwd @@
set network virtual-router default protocol bgp auth-profile P secret @@
<entry name="x"><secret>@@</secret></entry>
<snmp-community-string>@@</snmp-community-string>
<authpwd>@@</authpwd>
set system root-authentication encrypted-password "$6$@@"
set system login user x authentication plain-text-password-value @@
set system login user x authentication ssh-rsa "ssh-rsa AAAAB3@@ me@x"
set system tacplus-server 10.1.1.1 secret "$9$@@"
set system radius-server 10.1.1.1 secret @@
set snmp community @@ authorization read-only
set snmp v3 usm local-engine user u authentication-sha authentication-password @@
set snmp v3 usm local-engine user u authentication-sha authentication-key @@
set snmp v3 usm local-engine user u privacy-aes128 privacy-password @@
set security ike policy P pre-shared-key ascii-text @@
set security ike policy P pre-shared-key ascii-text "$9$@@"
set security ike policy P pre-shared-key hexadecimal @@
set protocols bgp group G authentication-key @@
set protocols ospf area 0 interface x authentication md5 1 key @@
set security authentication-key-chains key-chain K key 1 secret @@
set access profile P client c chap-secret @@
community @@ {
authentication-key "@@"; ## SECRET-DATA
user admin password ciphertext @@
user admin group administrators password plaintext @@
tacacs-server host 10.1.1.1 key plaintext @@
snmp-server community @@
snmpv3 user u auth sha auth-pass plaintext @@ priv aes priv-pass plaintext @@
snmpv3 user u auth sha auth-pass ciphertext @@
neighbor 1.2.3.4 password ciphertext @@
wpa-psk ascii 0 @@
psk=@@
PSK: @@
Pre-shared key: @@
The password is @@
curl -H "Authorization: Bearer @@"
https://user:@@@host.example.com/x
api_key=@@
X-PAN-KEY: @@
https://fw/api/?type=op&key=@@
<graphics type='vnc' port='-1' passwd='@@'/>
ip ftp password @@
copy ftp://user:@@@10.1.1.1/x flash:`.split('\n').map(l => l.replace(/\\n/g, '\n').replaceAll('@@', S));
const KEEP = `service password-encryption
set password-policy minimum-length 12
set force-password-change enable
password policy is strong
the password is wrong
aaa authentication login default group tacacs+ local
aaa group server tacacs+ TAC
show key chain
key chain EIGRP
 key 1
set community 65000:100
set policy-options community CUST members 65000:100
show system snmp user
show snmpv3 users
tail lines 50 mp-log authd.log
file x.conf backup.cfg a.sh image.bin juniper.conf.gz mp-log/ms.log report.py
ge-0/0/0.0 inet.0 17.09.04a.SPA.bin ethernet1/1.10
snmp-server host 10.1.1.1 version 3 priv user1
standby 1 authentication md5 key-chain K
set key-lifetime 3600`;
t('no secret gets through', () => a.deepEqual(SECRETS.filter(l => L.sanitize(l, {}).text.includes(S)), []));
t('normal lines stay as they are', () => a.equal(L.sanitize(KEEP, {}).text, KEEP));
t('domains of any country and names with spaces', () => { const r = L.sanitize('fw1.acme.ro corp.example.ch time.acme.ae a.b.pl\nset hostname "Acme FW 01"', {}).text; a.ok(!/acme|example|b\.pl/i.test(r), r); });
t('dates', () => { for (const [x, y] of [['12/26/2026 10:00 PM', '2026-12-26T22:00'], ['2026-12-26 10:00:00 PM', '2026-12-26T22:00'], ['12/26/2026 12:30 AM', '2026-12-26T00:30'], ['26.12.2026 22:00:00', '2026-12-26T22:00'], ['26-Dec-2026 22:00', '2026-12-26T22:00'], ['Dec 26, 2026 22:00', '2026-12-26T22:00'], ['05/12/2026 09:00', '2026-12-05T09:00'], ['05/12/2026 09:00 PM', '2026-05-12T21:00'], ['45/45/2026 09:00', ''], ['', '']]) a.equal(L.parseDate(x), y, x);
  const z = new Date(Date.UTC(2026, 11, 26, 22)), p = n => String(n).padStart(2, '0'); a.equal(L.parseDate('2026-12-26T22:00:00Z'), `${z.getFullYear()}-${p(z.getMonth() + 1)}-${p(z.getDate())}T${p(z.getHours())}:00`); });
