// Makes the screenshots of the README (docs/screenshots/*.jpg) from the demo data of tools/mock-server.js.
//   node tools/mock-server.js --port 8090      (another terminal)
//   node tools/shots.js
// The interface is in English, without the decoration of the season, with a few films watched, in progress
// and kept as favourites so that every screen shows what it can. CHROME overrides the browser path.
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...(process.env.CI ? ['--no-sandbox'] : []), '--autoplay-policy=no-user-gesture-required', '--window-size=1920,1080'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    const key = async (k, times = 1, wait = 120) => { for (let i = 0; i < times; i++) { await page.keyboard.press(k); await sleep(wait); } };
    const shot = async name => { await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 84 }); console.log(name + '.jpg'); };
    const active = () => page.$eval('.screen.active', e => e.id);

    // One playlist already there: the application opens on the home screen
    await page.evaluateOnNewDocument(() => {
        localStorage.clear();
        localStorage.setItem('qp.lang', '"en"');
        localStorage.setItem('qp.decor', 'false');
        localStorage.setItem('qp.playlists', JSON.stringify([{ id: 'p1', type: 'xtream', name: 'My server', url: 'http://localhost:8090', user: 'test', pass: 'test' }]));
    });
    await page.goto('http://localhost:8090/', { waitUntil: 'networkidle0' });
    await sleep(800);
    if (await active() !== 's-home') { throw new Error('home screen not reached: is the fake server running?'); }

    // What a user leaves behind after a few evenings
    await page.evaluate(() => new Promise(done => {
        QP.api.streams('vod', null, (e1, vod) => QP.api.streams('live', null, (e2, live) => {
            const f = vod.filter(x => x.cat === vod[0].cat);
            const keep = (x, t, d) => QP.resume.set({ kind: 'vod', id: x.id, ext: x.ext, name: x.name, icon: x.icon, t: t, d: d, cat: x.cat });
            keep(f[1], 2400, 6300); keep(f[4], 900, 5400); keep(f[7], 4100, 7200);
            QP.watched.add('vod', f[0].id); QP.watched.add('vod', f[2].id); QP.watched.add('vod', f[5].id);
            QP.favs.toggle({ kind: 'vod', id: f[3].id, name: f[3].name, icon: f[3].icon, rating: f[3].rating, ext: f[3].ext, cat: f[3].cat });
            QP.taste.note({ cat: f[0].cat }, 3);
            [1, 3].forEach(i => QP.favs.toggle({ kind: 'live', id: live[i].id, name: live[i].name, icon: live[i].icon }));
            done();
        }));
    }));

    // home: drawn again with what was just kept
    await key('ArrowRight', 3); await key('Enter'); await sleep(300); await key('Escape'); await sleep(300); await key('ArrowLeft', 3);
    await shot('home');

    // live: list, preview window, programme guide; then full screen with its bar
    await key('Enter'); await sleep(1200); await key('ArrowRight'); await key('ArrowDown', 3);
    for (let i = 0; i < 40 && !(await page.$eval('#html-player', v => v.currentTime > 1.5)); i++) { await sleep(200); }
    await sleep(600);
    await shot('live');
    await key('Enter'); await sleep(1500);
    await shot('player');
    await key('Escape'); await sleep(300); await key('Escape'); await key('Escape'); await sleep(400);

    // films: the grid, then the page of a film
    await key('ArrowRight'); await key('Enter'); await sleep(1500); await key('ArrowRight'); await sleep(800);
    await shot('films');
    await key('ArrowRight', 3); await key('Enter'); await sleep(1500);
    await shot('film');
    await key('Escape'); await sleep(300);
    // suggestions: two lines above the first category of the server
    await key('Escape'); await key('ArrowUp', 2); await sleep(1500); await key('ArrowRight'); await sleep(500);
    await shot('suggested');
    await key('Escape'); await key('Escape'); await sleep(400);

    // series
    await key('ArrowRight'); await key('Enter'); await sleep(1500); await key('ArrowRight'); await key('Enter'); await sleep(1500);
    await shot('series');
    await key('Escape'); await sleep(300); await key('Escape'); await key('Escape'); await sleep(400);

    // settings, playlists
    await key('ArrowRight'); await key('Enter'); await sleep(500); await key('ArrowRight'); await sleep(200);
    await shot('settings');
    await key('Enter'); await sleep(500);
    await shot('playlists');

    await page.evaluate(() => localStorage.clear());
    await browser.close();
})().catch(e => { console.error('SCRIPT ERROR', e); process.exit(1); });
