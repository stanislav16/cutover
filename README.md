# Cutover

An offline toolkit for network changes, in one HTML file. Nothing to install.

**Use it:** download `cutover.html` from the latest release on GitHub (or take `dist/cutover.html`) and open it in Edge or Chrome.

- The notebook can have a password of any length, or none. With one it is encrypted, and there is no password reset. Without one it opens by itself, and anyone with the browser profile or a backup file can read it. Settings changes or removes it.
- Clearing browser data deletes the notebook in the browser, so turn on the automatic backup: choose a folder once on the Today page. Cutover then keeps a copy there, plus one per day for 14 days. The Mac app does this by itself, in `~/Library/Application Support/Cutover/Backups`.
- In a new or cleared browser, choose *Open a backup* and pick the file that ends in `latest`.
- Browsers without folder access, or a company policy that blocks it, get one copy a day in Downloads instead.
- To update, press *Check for updates* in Settings, or replace the HTML file yourself. The button reads the latest release of this repository, compares the file with its checksum, and writes it over the file you choose. It needs `dist/cutover.html` at the release tag to be the released file. The notebook stays, as long as you use the same browser.
- Never commit a backup file or customer data to this repository.

**Check commands before you use them.** Menu names and syntax differ between versions, and customised KVM hosts can behave differently.

## Update the knowledge
**In the app, without a build:** open *Knowledge*.

- Fill in the form for one command or one error message, or paste several entries as text.
- *Change* on a command, or *Change this* on a decoded message, opens the built-in entry. Your version replaces it. Delete yours and the built-in one is back.
- *Let Claude write it* copies a request. Paste the answer into the field; every line is checked before you save.
- *Save mine as a file* and *Open a file* move your entries to another computer or a colleague.

Your entries are in the encrypted notebook. They stay when you replace the HTML file.

**For everyone who gets the file:** put an exported file in `src/packs/` and build. A mistake in it stops the build with the reason.

The code is in `src/kb.js`. It uses the formats of `src/library.txt` and `src/errors.txt`.

## Harder requests
Paste the whole ticket, on any page. *New change* has a bookmark button that copies an open ServiceNow ticket. Cutover picks out the known tasks, asks for what is missing and shows what it did not understand. Tell it once what such a sentence means and it remembers, without an update; *Settings* lists what you taught. For the rest, use *Work it out with Claude* on the Request tab: it removes client details, and turns the answer into your plan.

## Build
- `node build.mjs` makes `dist/cutover.html`
- `./mac/build.sh` also makes `dist/Cutover.app`
- `node --test test/` runs the tests

Specific questions ("Which VRF is this interface in?") are in `src/questions.txt`, in the same format. Add a line there when the search misses something. The check packs are in `src/checks.js`: `PACKS` lists the commands per device, and `R` reads their output. The sample output in `test/checks.test.js` follows the documentation, not a real device, so replace it with real output when you have some.

Everyday descriptions are in `src/topics.txt`: `id | name of it | what to search for (vendor: other words) | description; description`. They let the search understand "make a server reachable from the internet" without the word NAT. When it misses one of yours, add your sentence to the last part of the right line.

The GUI menus are in `src/gui.txt`, one line per page: `<vendor> menu > page | field; field | extra search words || note`. A `?` after the vendor means the path is not confirmed, `~` means the path is confirmed but the field names are not, and a field that ends in `?` is not confirmed. `src/gui.js` searches them. The Silver Peak Orchestrator has two menus: both are shown. The older one (Configuration > ...) is the path, and `newer: SD-WAN > ...` in the note is the newer one. `older: ...` means that the path is the newer one and the older one is not known. When a search misses a page, add the words you used to the third part of its line, and add the search to `test/gui.test.js`. The menus follow PAN-OS 11.1, FortiOS 7.4, J-Web for SRX 23.4, FMC 7.6, ASDM 7.24, ESXi Host Client 8.0, the current Orchestrator and Aruba Central guides, read in December 2026. VeloCloud, the AOS-CX web page and the IOS-XE web page could not be checked, so they are marked.

A client's list can be opened, dropped or pasted in Bulk config: Excel, CSV, Word, a form or plain sentences. Columns are found by their titles in several languages and by what stands in them. Your corrections are remembered for that client's form. `src/sheet.js` reads the file and `src/request.js` turns the rows into firewall rules. A row is only written when all of it could be read, and the finished config is read back and compared with the rows. Lists of VLANs, switch ports, routes, addresses, published servers and DHCP reservations work the same way (`src/lists.js`). The sample in `test/request-sample.xlsx` is made up.

Change forms with several tables and fields on one sheet are split in `src/forms.js`. No layout is built in: a table is found by what its titles mean, a field by its label. Firewall rules, NAT, address groups and the other lists each become an entry under *Table*. NAT rows that are not one public to one inside address are listed to do by hand. `test/forms.test.js` makes random forms and compares every rule.

How tickets are understood is in `src/intents.js`. A sentence with several requests is cut by `saySplit` in `src/tickets.js`, only where both sides are clearly a request of their own; a part that is less clear is asked about. `test/split.samples.txt` holds the examples. `src/wording.txt` holds many ways to word each task: `{a|b}` means one of them, so one line stands for many sentences (over 32,000 in all). Add a line there to teach every copy a new wording. `src/words.txt` is a small thesaurus of everyday words. When the page is built, `learn.cjs` trains a small model on it, which helps with wording that is in no list; the app then asks you to check what it read. `src/requests.txt` holds made-up example sentences, one per line with the kind of task in front. Add a line there to teach every copy a new wording; the tests check all of them.

Most commands are in `src/library.txt`, one short line each; the top of the file explains the format. The commands were checked against the vendors' public documentation in December 2026, not on real devices. Those that could not be found there are listed at the end of the file and marked "Not confirmed" in the app. The first commands, guides, recipes, ticket keywords and bulk templates are in `src/data.js`.

The config review is in `src/review.js`. `reviewConfig` reads the config, lists the findings (`stop`, `check`, `note`) and drafts the undo. The rule for the undo: a line is only written when it is certain, and everything else goes to "only if new" or "write these down". `test/review.test.js` applies hundreds of random changes and their undo to simple models of Juniper, Palo Alto, FortiGate and Cisco, and checks that the config comes back. These are models, not real devices.

The error decoder reads its messages from `src/errors.txt` (the format is at the top of the file) and `src/decode.js` finds them. To teach it a new message, add a block with an example line. The test checks that every example finds its own block. A `?` after the vendor means the exact text was not found in the vendor documentation.

## VPN builder

`src/vpn.js` builds an IKEv2 tunnel for FortiGate, Palo Alto, Juniper SRX, Cisco IOS-XE and Cisco ASA, for one end or both, with several networks per side. To add a vendor, add its default names to `VPN_V`, its field checks to `vpnDevCheck` and its config to `VPN_MAKE`. `test/vpn.test.js` reads the settings back out of both configs and compares them for every vendor pair, so add a reader to `READ` as well.

## Scrolling

Only `.page` scrolls. `paint()` in `src/app.js` keeps that element when the page changes, because a rebuilt one loses the soft edge bounce in the Mac app.

## Translator

Paste a FortiGate, Palo Alto, Juniper, Cisco IOS, Cisco ASA or Aruba CX config and get it for another of these vendors.

- `src/translate.js` reads each vendor into one common model. `src/translate-write.js` writes that model for the new vendor.
- Translated: interfaces, VLANs, addresses, services, static routes, firewall rules and access lists.
- Listed for you instead: NAT, VPN, dynamic routing, management access, security profiles, IPv6 and anything it does not recognise.
- A rule it cannot express exactly is never written in a looser form. It shows as "Fix first".
- Firewall rules are not written to routers or switches, because access lists there do not let answers back in.
- After every translation the new config is read back and compared with the original. A difference shows as "Fix first".
- Samples for the tests are in `test/translate.samples.js`. They are made up, and nothing was tested on real devices.

## Search helper (optional)

`src/helper.js` asks a small language model on the same computer which command and which topic a search is about. The model runs from its own folder, made by `helper/build.sh` (llama.cpp and Qwen3.5-2B, about 1.3 GB, not in git). Its answer is limited to names from the list, so it cannot write a command. Without the helper the search works as before. The page may only connect to `127.0.0.1:8017`, and the helper refuses other websites.

## Possible names in the Sanitizer

`src/names.js` offers words that may be a customer, person, place, phone number or circuit. A word counts as ordinary when it is in `src/english.txt` or anywhere in the app's own texts, which `known.cjs` collects during the build. To stop a harmless word from being offered to everyone, add it to `src/english.txt`. First names and places are in `src/people.txt`.

## Lists done by hand

A client's list always opens as "By hand in the GUI": the objects to create and every field of every rule, with the menu path. The switch at the top changes it to config. Rows that differ only in source, destination or service become one rule (`rqJoin`), when that rule allows exactly the same traffic. "One rule per row" turns this off. Both come from the same rows, in `rqRender`. The menu paths are in `RQ_GUI` (`src/request.js`) and `LS_GUI` (`src/app.js`). Names come from the client's hostnames in the file, then from the text of the open change (`txNames` in `src/request.js`), then from the patterns under "How new names look", which are kept per customer.
