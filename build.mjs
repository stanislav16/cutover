// Joins src/ into one offline HTML file: node build.mjs
import { readFileSync as r, writeFileSync as w, mkdirSync, existsSync, readdirSync } from 'fs'; import { createHash } from 'crypto'; import L from './learn.cjs'; import known from './known.cjs';
// src/packs/*.txt: knowledge files exported from the app. They become part of the built-in knowledge.
const packs = existsSync('src/packs') ? readdirSync('src/packs').filter(f => f.endsWith('.txt')).sort() : [];
// The small model that reads sentences is trained here, from src/wording.txt and src/requests.txt.
const model = () => { const R = f => r(`src/${f}`, 'utf8'), X = new Function(['data', 'intents', 'values', 'logic', 'review', 'translate', 'translate-write', 'sheet', 'request', 'lists', 'forms', 'tickets'].map(f => R(f + '.js')).join('\n') + ';return { INTENTS, modelFeat, sayRules, addWording, addConcepts }')(); X.addConcepts(R('words.txt')); X.addWording(R('wording.txt')); return L.train(X, [...L.expand(R('wording.txt')), ...L.examples(R('requests.txt'))]); };
const parts = ['data', 'intents', 'values', 'library', 'gui', 'places', 'topics', 'helper', 'logic', 'names', 'vpn', 'checks', 'review', 'translate', 'translate-write', 'sheet', 'request', 'lists', 'forms', 'decode', 'tickets', 'kb', 'backup', 'update', 'bookmark', 'app'].map(f => r(`src/${f}.js`, 'utf8') + (f === 'library' ? ['library', 'questions'].map(x => `\naddLibrary(${JSON.stringify(r(`src/${x}.txt`, 'utf8'))}, COMMANDS);`).join('') : f === 'intents' ? `\naddRequests(${JSON.stringify(r('src/requests.txt', 'utf8'))});\naddConcepts(${JSON.stringify(r('src/words.txt', 'utf8'))});\naddWording(${JSON.stringify(r('src/wording.txt', 'utf8'))});\naddModel(${JSON.stringify(model())});` : f === 'names' ? `\naddKnown(${['english.txt', 'people.txt'].map(x => JSON.stringify(r('src/' + x, 'utf8'))).join(', ')}, ${JSON.stringify(known(x => r('src/' + x, 'utf8')))});` : f === 'topics' ? `\naddTopics(${JSON.stringify(r('src/topics.txt', 'utf8'))});` : f === 'places' ? `\naddPlaces(${JSON.stringify(r('src/places.txt', 'utf8'))});` : f === 'gui' ? `\naddGui(${JSON.stringify(r('src/gui.txt', 'utf8'))});\naddGuides(GUIDES, COMMANDS);` : f === 'decode' ? `\naddErrors(${JSON.stringify(r('src/errors.txt', 'utf8'))});` : f === 'kb' ? `\nKB_PACKS.push(${packs.map(x => JSON.stringify(r(`src/packs/${x}`, 'utf8'))).join(', ')});\nconst BUILT = '${new Date().toLocaleDateString('sv')}';` : ''));
// The version is written once, in mac/build.sh.
const version = r('mac/build.sh', 'utf8').match(/CFBundleShortVersionString<\/key>\s*<string>([\d.]+)</)[1];
const js = `"use strict";\nconst APP_VERSION = "${version}";\n` + parts.join('\n');
// A mistake in the knowledge files stops the build here, not in the app.
const wrong = new Function(parts.slice(0, -1).join('\n') + ';return KB_PACKS.flatMap(p => kbSplit(p).flatMap(e => kbCheck(e).bad.map(b => kbInfo(e).name + ": " + b))).concat(kbApply([]).map(f => f.why))')();
if (wrong.length) throw Error('src/packs:\n' + wrong.join('\n'));
if (/<\/script/i.test(js)) throw Error('script end tag inside the code');
const hash = createHash('sha256').update(js).digest('base64');
const csp = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data: blob:; connect-src http://127.0.0.1:8017 https://api.github.com/repos/stanislav16/cutover/releases/latest https://raw.githubusercontent.com/stanislav16/cutover/; form-action 'none'; base-uri 'none'`;
mkdirSync('dist', { recursive: true });
w('dist/cutover.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cutover</title><link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(r('src/icon.svg')).toString('base64')}"><style>${r('src/style.css', 'utf8')}</style></head>
<body><div id="root"></div><dialog id="dlg"></dialog><dialog id="pal"></dialog><div id="toast" role="status"></div><script>${js}</script></body></html>`);
console.log('dist/cutover.html', (r('dist/cutover.html').length / 1024).toFixed(0) + ' KB');
