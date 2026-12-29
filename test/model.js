// Gives the tests the same wording and the same trained model as the page.
const fs = require('fs'), path = require('path'), L = require('../learn.cjs'), R = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
module.exports = X => { const w = R('wording.txt'), e = R('requests.txt'); X.addConcepts(R('words.txt')); X.addWording(w); X.addModel(L.train(X, [...L.expand(w), ...L.examples(e)])); return X; };
