// Writes app/js/build.js: the revision shown after the version number, as in "1.0.0+21".
//   revision = number of commits since the last version tag (vX.Y.Z); nothing on the tag itself.
//   Files changed and not committed yet: the date and time of the build follow, "1.0.0+21.1223-2315".
// The file is not kept in git. Run by build.ps1, by the test server when it starts, and by the CI.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = path.join(__dirname, '..');
function git(args) {
    try { return execSync('git ' + args, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { return ''; }
}

function revision() {
    const described = /-(\d+)-g[0-9a-f]+$/.exec(git('describe --tags --long --match "v*"'));
    let rev = described ? described[1] : git('rev-list --count HEAD');
    if (rev === '0') { rev = ''; }
    if (git('status --porcelain -- app android')) {
        const d = new Date(), p = n => String(n).padStart(2, '0');
        rev = (rev || '0') + '.' + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
    }
    return rev;
}

const rev = revision();
fs.writeFileSync(path.join(root, 'app', 'js', 'build.js'),
    '// Written by tools/stamp.js at build time. Not kept in git.\nvar QP = window.QP || {};\nQP.revision = \'' + rev + '\';\n');
if (require.main === module) { console.log('revision ' + (rev || '(none: on a version tag)')); }
