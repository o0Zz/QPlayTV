// Writes the version number in the files a package is made from. The number is the last version tag of git
// (v1.2.3 -> 1.2.3), or the one given.
//   node tools/set-version.js          (the CI runs this before it builds)
//   node tools/set-version.js 1.2.3
// Files: app/config.xml (Samsung), app/appinfo.json (LG), package.json (Android reads it). In git they hold
// 0.0.0 and stay so: do not commit what this writes. The interface gets its number from tools/stamp.js, and
// build.ps1 puts it in the Samsung package by itself.
const fs = require('fs');
const path = require('path');

const version = String(process.argv[2] || require('./stamp.js').version).replace(/^v/, '');
if (!/^\d+\.\d+\.\d+$/.test(version)) {
    console.error('Usage: node tools/set-version.js [major.minor.patch]   (got "' + version + '")');
    process.exit(1);
}

const root = path.join(__dirname, '..');
function edit(file, pattern, replacement) {
    const p = path.join(root, file);
    const before = fs.readFileSync(p, 'utf8');
    if (!pattern.test(before)) { throw new Error('version not found in ' + file); }
    fs.writeFileSync(p, before.replace(pattern, replacement));
    console.log('  ' + file);
}

console.log('version ' + version);
edit('app/config.xml', /(<widget[^>]*\sversion=")[^"]*(")/, '$1' + version + '$2');
edit('app/appinfo.json', /("version":\s*")[^"]*(")/, '$1' + version + '$2');
edit('package.json', /("version":\s*")[^"]*(")/, '$1' + version + '$2');
