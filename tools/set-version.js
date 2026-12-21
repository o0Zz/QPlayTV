// Writes one version number everywhere it lives. The CI runs it with the git tag (v1.2.3 -> 1.2.3).
//   node tools/set-version.js 1.2.3
// Files: app/js/version.js (shown in the interface), app/config.xml (Samsung), app/appinfo.json (LG), package.json.
const fs = require('fs');
const path = require('path');

const version = String(process.argv[2] || '').replace(/^v/, '');
if (!/^\d+\.\d+\.\d+$/.test(version)) {
    console.error('Usage: node tools/set-version.js <major.minor.patch>   (got "' + (process.argv[2] || '') + '")');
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
edit('app/js/version.js', /OZ\.version = '[^']*';/, "OZ.version = '" + version + "';");
edit('app/config.xml', /(<widget[^>]*\sversion=")[^"]*(")/, '$1' + version + '$2');
edit('app/appinfo.json', /("version":\s*")[^"]*(")/, '$1' + version + '$2');
edit('package.json', /("version":\s*")[^"]*(")/, '$1' + version + '$2');
