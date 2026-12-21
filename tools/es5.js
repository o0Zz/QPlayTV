// Checks that every script of the application is valid ES5 (the 2015-2016 TVs run nothing newer).
const { execFileSync } = require('child_process');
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
        execFileSync('npx', ['-y', 'acorn@8', '--ecma5', '--silent', f], { stdio: 'pipe', shell: true });
    } catch (e) {
        bad++;
        console.error('NOT ES5: ' + path.relative(root, f) + '\n' + String(e.stderr || e.message).trim());
    }
});
console.log(files.length + ' files checked, ' + bad + ' not ES5');
process.exit(bad ? 1 : 0);
