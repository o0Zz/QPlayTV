// Checks that every script of the application is valid ES5 (the 2015-2016 TVs run nothing newer).
const acorn = require('acorn');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'app', 'js');
const files = [];
(function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p); else if (/\.js$/.test(e.name)) files.push(p);
    });
})(root);

let bad = 0;
files.forEach(f => {
    try {
        acorn.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 5 });
    } catch (e) {
        bad++;
        console.error('NOT ES5: ' + path.relative(root, f) + ': ' + e.message);
    }
});
// A Samsung TV ignores style="..." attributes (default security policy): sizes go through CSS classes
files.concat([path.join(root, '..', 'index.html')]).forEach(f => {
    if (/\b(style|on[a-z]+)\s*=\s*\\?["']/.test(fs.readFileSync(f, 'utf8').replace(/\/\/.*$/gm, ''))) {
        bad++;
        console.error('STYLE OR EVENT ATTRIBUTE: ' + path.relative(root, f) + ' (a Samsung TV ignores style="..." and onerror="...": use a CSS class or a listener)');
    }
});
console.log(files.length + ' files checked, ' + bad + ' not ES5');
process.exit(bad ? 1 : 0);
