// End-to-end test of the interface in headless Chrome, against tools/mock-server.js.
//   npm install
//   node tools/mock-server.js --port 8090 --video C:\\path\\to\\a-60-seconds-or-more.mp4      (another terminal)
//   node tools/e2e.js
// Screenshots go to dist/e2e/. CHROME overrides the browser path.
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');
const OUT = path.join(__dirname, '..', 'dist', 'e2e');
fs.mkdirSync(OUT, { recursive: true });
// Pauses are written for a slow machine. E2E_PACE scales the short ones (interface reactions): 1 on the CI,
// 0.5 by default on a PC. Pauses of 700 ms and more wait for video or network and keep their length.
const PACE = parseFloat(process.env.E2E_PACE || (process.env.CI ? '1' : '0.5'));
const sleep = ms => new Promise(r => setTimeout(r, ms < 700 ? Math.max(20, ms * PACE) : ms));
const T0 = Date.now();

(async () => {
    const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...(process.env.CI ? ['--no-sandbox'] : []), '--autoplay-policy=no-user-gesture-required', '--window-size=1920,1080'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    const errors = [];
    page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/webapis|missing\.jpg|404/.test(m.text() + m.location().url)) errors.push('CONSOLE ' + m.text() + ' ' + m.location().url); });

    let n = 0;
    // Screenshots cost 6 s a run: taken on the CI (kept when a run fails) or with E2E_SHOTS=1
    const SHOTS = process.env.E2E_SHOTS ? process.env.E2E_SHOTS !== '0' : !!process.env.CI;
    const shot = async name => { n++; if (!SHOTS) { return; } await page.screenshot({ path: path.join(OUT, String(n).padStart(2, '0') + '-' + name + '.png') }); };
    const key = async (k, times = 1, wait = 60) => { for (let i = 0; i < times; i++) { await page.keyboard.press(k); await sleep(wait); } };
    const txt = sel => page.$eval(sel, e => e.innerText);
    let failed = 0;
    const check = (label, cond) => { if (!cond) { failed++; } console.log((cond ? 'PASS ' : 'FAIL ') + label); };
    const active = () => page.$eval('.screen.active', e => e.id);

    // The test reads French texts; the language switch is tested further down
    // It also keeps <video> alone and MPEG-TS for live TV, as before the 'qplay' player: that one has its own checks
    await page.evaluateOnNewDocument(() => {
        if (localStorage.getItem('qp.lang')) { return; }
        localStorage.setItem('qp.lang', '"fr"');
        localStorage.setItem('qp.liveFmt', '"ts"');
        localStorage.setItem('qp.engLive', '"html"');
        localStorage.setItem('qp.engVod', '"html"');
    });
    await page.goto('http://localhost:8090/', { waitUntil: 'networkidle0' });
    const playlists = () => page.evaluate(() => JSON.parse(localStorage.getItem('qp.playlists') || '[]'));
    check('no playlist: add screen shown', await active() === 's-login' && /Ajouter/.test(await txt('#login-sub')));
    await shot('add');

    // type switch
    await key('Enter');
    check('type switched to M3U', /M3U/.test(await txt('#f-type')) && await page.$eval('#fw-user', e => e.offsetHeight) === 0);
    await key('Enter');
    check('type back to Xtream', /Xtream/.test(await txt('#f-type')) && await page.$eval('#fw-user', e => e.offsetHeight) > 0);

    // server: protocol, address and port are three fields, the port defaults to the one of the protocol
    check('server address built from its parts', await page.evaluate(() => {
        var b = QP.api.buildUrl;
        return b('http', 'box.lan', '') === 'http://box.lan' && b('http', 'box.lan', '80') === 'http://box.lan' && b('http', ' box.lan ', '8081') === 'http://box.lan:8081' &&
            b('https', 'box.lan', '') === 'https://box.lan' && b('https', 'box.lan', '443') === 'https://box.lan' && b('https', 'box.lan', '8443') === 'https://box.lan:8443' &&
            b('http', 'https://box.lan:8443/player_api.php', '') === 'https://box.lan:8443' && b('http', 'box.lan:8081', '') === 'http://box.lan:8081' && b('http', '', '80') === '';
    }));
    await key('ArrowDown', 2);
    check('server row: address focused, port shows 80', await page.evaluate(() => /focus/.test(document.getElementById('fw-host').className) && document.getElementById('f-port').placeholder === '80' && document.getElementById('f-proto').innerText === 'http://'));
    await key('ArrowLeft'); await key('Enter');
    check('protocol switched to https, port shows 443', await page.evaluate(() => /focus/.test(document.getElementById('fw-proto').className) && document.getElementById('f-proto').innerText === 'https://' && document.getElementById('f-port').placeholder === '443'));
    await key('Enter'); await key('ArrowRight');
    await key('ArrowUp', 2);

    // on-screen keyboard of a TV: the window gets shorter, the page keeps its size and moves up to the field
    await key('ArrowDown', 4); await key('Enter');
    await page.setViewport({ width: 1920, height: 600 }); await sleep(300);
    check('keyboard open: page not shrunk, password field visible', await page.evaluate(() => {
        var r = document.getElementById('fw-pass').getBoundingClientRect();
        return r.width > 890 && r.bottom <= 600 && r.top > 0;
    }));
    await page.setViewport({ width: 1920, height: 1080 }); await key('Escape'); await sleep(300);
    check('keyboard closed: page back in place', await page.evaluate(() => document.getElementById('app').style.transform === ''));
    await key('ArrowUp', 4);

    // wrong password
    await key('ArrowDown', 2);
    await key('Enter'); await page.keyboard.type('localhost:8090');
    await key('Enter'); await key('Enter'); await page.keyboard.type('test');
    await key('Enter'); await key('Enter'); await page.keyboard.type('bad');
    await key('Enter'); await key('Enter'); await sleep(500);
    check('bad password message names the step and the cause', /Connexion au serveur : .*refus.*\(auth/.test(await txt('#login-msg')));
    check('nothing saved after a failure', (await playlists()).length === 0);
    await key('ArrowUp'); await key('Enter');
    await page.$eval('#f-pass', e => { e.value = ''; }); await page.keyboard.type('test');
    // The mouse: a click in a field opens it, a click on "Add" while a text is typed presses the button
    const fieldAt = async id => page.evaluate(i => { const r = document.getElementById(i).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id);
    const hostAt = await fieldAt('fw-host'), passAt = await fieldAt('fw-pass');
    await page.mouse.click(hostAt.x, hostAt.y); await sleep(200);
    check('click in a field: the cursor is on it and it takes the keyboard', await page.evaluate(() => document.activeElement.id === 'f-host' && document.getElementById('fw-host').className === 'field focus edit'));
    await page.mouse.click(passAt.x, passAt.y); await sleep(200);
    check('click in another field: the first one is done, this one is typed in', await page.evaluate(() => document.activeElement.id === 'f-pass' && document.getElementById('fw-host').className === 'field' && document.getElementById('fw-pass').className === 'field focus edit'));
    const addBtn = await page.evaluate(() => { const r = document.querySelector('#f-go .btn').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await page.mouse.click(addBtn.x, addBtn.y); await sleep(800);
    check('one click on a button while a text is typed: text done, button pressed', await active() === 's-home');
    check('url normalized', (await playlists())[0].url === 'http://localhost:8090');
    check('home shows 4 tiles and the playlist', await page.evaluate(() => document.querySelectorAll('#h-tiles .tile').length) === 4 && /test @ localhost:8090/.test(await txt('#h-info')));
    check('home shows the expiry date with the days left', /20 j restants/.test(await txt('#h-info')) && await page.evaluate(() => !!document.querySelector('#h-info .warn')));
    check('version of the server: read when the server gives one, kept for the settings, not on the home screen', await page.evaluate(() => QP.api.info.server === '9.8.7') && !/9\.8\.7/.test(await txt('#h-info')));
    check('home: playlist under the logo, refresh next to the clock', await page.$eval('#h-info', e => e.getBoundingClientRect().top < 260) && await page.$eval('#h-refresh', e => e.getBoundingClientRect().top < 120 && e.getBoundingClientRect().left > 1700));
    check('home shows the time and the day', /^\d\d:\d\d$/.test(await txt('#h-clock')) && /^(dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi) \d+ \S+$/.test(await txt('#h-date')));
    check('home footer: name, version, licence', /QPlayTV v\d+\.\d+\.\d+(\+[0-9.-]+)? · © \d{4} o0Zz · Licence MIT/.test(await txt('#h-foot')));
    check('tiles side by side, big icons, without any style attribute', await page.evaluate(() => {
        var t = document.querySelectorAll('#h-tiles .tile'), ic = document.querySelector('#h-tiles .ic');
        return t[1].offsetLeft === 440 && t[3].offsetLeft === 1320 && ic.offsetWidth === 130 && !document.querySelector('#app [style*="font-size"], #h-tiles [style]');
    }));
    check('icons drawn', await page.evaluate(() => document.querySelectorAll('#h-tiles .ic').length) === 4 && await page.evaluate(() => document.fonts.check('40px QpIcons')));
    check('background picture loaded', await page.evaluate(() => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth === 1920); i.onerror = () => r(false); i.src = 'img/bg.jpg'; })));
    check('background of the season', await page.evaluate(() => {
        const s = (y, m, d) => QP.util.season(new Date(y, m - 1, d));
        const now = s(new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate());
        return s(2026, 12, 1) === 'xmas' && s(2027, 1, 1) === 'xmas' && s(2027, 1, 2) === '' && s(2026, 11, 30) === '' &&
            s(2026, 10, 31) === 'halloween' && s(2026, 10, 17) === '' && s(2026, 11, 2) === '' &&
            s(2026, 4, 5) === 'easter' && s(2026, 4, 6) === 'easter' && s(2026, 3, 29) === 'easter' && s(2026, 4, 7) === '' && s(2027, 3, 28) === 'easter' && s(2026, 7, 14) === '' &&
            (document.documentElement.className.indexOf('season-') >= 0) === (now !== '') && (!now || document.documentElement.className.indexOf('season-' + now) >= 0);
    }));
    check('season pictures in the package', await page.evaluate(() => Promise.all(['xmas', 'halloween', 'easter'].map(n => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth === 1920); i.onerror = () => r(false); i.src = 'img/bg-' + n + '.jpg'; }))).then(a => a.every(Boolean))));
    await shot('home');
    await key('Enter'); await sleep(800);
    check('browse from the TV tile', await active() === 's-browse');
    await shot('live');

    // live: cats -> list, epg
    check('first real category selected', /TNT/.test(await txt('#cats .cur')));
    check('27 channels loaded', await page.evaluate(() => document.querySelectorAll('#list .vg-cell').length) <= 14);
    await key('ArrowRight'); await key('ArrowDown', 20); await sleep(700);
    check('list scrolled to 21', /^21/.test((await txt('#list .cur')).trim()));
    check('epg shown', /mission n°1/.test(await txt('#epg')));
    const vid = () => page.$eval('#html-player', v => ({ src: v.src, w: v.offsetWidth, shown: v.style.display !== 'none', t: v.currentTime, loads: window.__loads }));
    await page.evaluate(() => { window.__loads = 0; document.getElementById('html-player').addEventListener('loadstart', () => { window.__loads++; }); });
    // the picture starts when the machine lets it: wait for it instead of a fixed delay
    const playing = async () => { for (let i = 0; i < 30 && !((await vid()).t > 0); i++) { await sleep(200); } return vid(); };
    await sleep(800);
    let v = await playing();
    check('preview plays the focused channel in the window', v.shown && v.w === 600 && /\/live\//.test(v.src) && v.t > 0);
    await shot('live-scrolled');
    const previewSrc = v.src, loadsBefore = v.loads;

    // play live
    await key('Enter'); await sleep(1500);
    check('player screen', await active() === 's-player');
    check('live title', /TNT 21/.test(await txt('#p-title')));
    v = await vid();
    check('full screen keeps the preview stream (no reload)', v.w === 1920 && v.src === previewSrc && v.loads === loadsBefore && v.t > 1);
    check('bar shows the programme on air and the next one', /mission n°1/.test(await txt('#p-now')) && /mission n°2/.test(await txt('#p-sub')) && /^\d\d:\d\d$/.test((await txt('#p-cur')).trim()) && await page.evaluate(() => document.getElementById('p-bar').offsetWidth === 1180 && parseFloat(document.getElementById('p-fill').style.width) > 20));
    await shot('player-live');
    await key('ArrowUp'); await sleep(1200);
    check('zap next', /TNT 22/.test(await txt('#p-title')));
    await key('Escape'); await sleep(300);
    check('back to browse', await active() === 's-browse');
    check('list follows the channel reached in full screen', /^22/.test((await txt('#list .cur')).trim()));
    v = await vid();
    const zapSrc = v.src, zapLoads = v.loads;
    check('back keeps the stream in the preview window', v.shown && v.w === 600 && v.src !== previewSrc && v.t > 0);
    await sleep(600);
    check('no reload after back', (await vid()).loads === zapLoads);
    await key('ArrowDown'); await sleep(1200);
    v = await vid();
    check('moving in the list switches the preview', /^23/.test((await txt('#list .cur')).trim()) && v.src !== zapSrc && v.w === 600 && v.t > 0);
    await shot('live-preview');

    // channel number typed with the digits, and the channel before
    const title = () => txt('#p-title');
    await key('Enter'); await sleep(800);
    await page.keyboard.press('5'); await sleep(150);
    check('a digit shows the number and the name of the channel', await page.evaluate(() => document.getElementById('num').className === 'on' && /^5\s+TNT 5$/.test(document.getElementById('num').innerText.trim())) && /TNT 23/.test(await title()));
    await shot('player-number');
    await sleep(2300);
    check('after a pause the channel of that number plays', /TNT 5$/.test((await title()).trim()) && await page.evaluate(() => document.getElementById('num').className === '') && /\/live\//.test((await vid()).src));
    await page.keyboard.press('1'); await page.keyboard.press('2'); await sleep(1200);
    check('two digits are taken at once', /TNT 12/.test(await title()));
    await page.keyboard.press('0'); await sleep(1200);
    check('0 alone goes back to the channel before', /TNT 5$/.test((await title()).trim()));
    await page.keyboard.press('l'); await sleep(1200);
    check('the last-channel key swaps again', /TNT 12/.test(await title()));
    await key('Enter'); await sleep(300); for (let i = 0; i < 3 && !(await page.$eval('#p-menu', e => e.classList.contains('on'))); i++) { await key('Enter'); await sleep(300); }
    check('options offer the channel before', /TNT 5/.test(await txt('#p-menu')) && /cha[iî]ne pr[eé]c[eé]dente/i.test(await txt('#p-menu')));
    await key('Escape'); await key('Escape'); await sleep(400);
    check('list follows the number typed in full screen', /^12/.test((await txt('#list .cur')).trim()));
    await page.keyboard.press('2'); await page.keyboard.press('3'); await sleep(1500);
    check('a number typed in the list moves the cursor', /^23/.test((await txt('#list .cur')).trim()) && await page.evaluate(() => localStorage.getItem('qp.last.p1')) !== null);

    // favourite channel: kept from the options of the full screen, its own category in the list
    const fav = () => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('qp.fav.p1') || '{}')).join());
    const menuOn = () => page.$eval('#p-menu', e => e.classList.contains('on'));
    await key('Enter'); await sleep(800);
    for (let i = 0; i < 3 && !(await menuOn()); i++) { await key('Enter'); await sleep(300); }
    check('live options start with the favourite line', /favoris/i.test(await txt('#p-menu .mn-h')) && /Ajouter aux favoris/.test(await txt('#p-menu .mn-i.focus')));
    await key('Enter'); await sleep(100);
    check('channel kept as a favourite', /^live:\d+$/.test(await fav()) && /Dans mes favoris/.test(await txt('#p-menu .mn-i.focus')));
    await shot('player-live-menu');
    await key('Escape'); await key('Escape'); await sleep(400);
    check('list shows the heart and the favourites category', await active() === 's-browse' && /Favoris/.test(await txt('#cats')) && await page.evaluate(() => !!document.querySelector('#list .cur .ch-fav') && document.querySelectorAll('#list .ch-fav').length === 1));
    await key('Escape'); await key('ArrowUp', 2); await sleep(900);
    check('favourites category lists the channel', /Favoris/.test(await txt('#cats .cur')) && /1/.test(await txt('#cats .cur .row-v')) && await page.evaluate(() => document.querySelectorAll('#list .vg-cell').length) === 1 && /TNT 23/.test(await txt('#list')));
    await shot('live-favourites');
    await key('ArrowRight'); await sleep(900); await key('Enter'); await sleep(800);
    for (let i = 0; i < 3 && !(await menuOn()); i++) { await key('Enter'); await sleep(300); }
    await key('Enter'); await sleep(100);
    check('channel removed from the favourites', await fav() === '');
    await key('Escape'); await key('Escape'); await sleep(900);
    check('favourites category gone, back on every channel', !/Favoris/.test(await txt('#cats')) && /Tout/.test(await txt('#cats .cur')) && await page.evaluate(() => document.querySelectorAll('#list .vg-cell').length) > 5);

    // films
    await key('Escape'); await key('Escape'); await sleep(200);
    check('back twice returns home, TV tile focused', await active() === 's-home' && /TV$/.test((await txt('#h-tiles .focus')).trim()));
    await key('ArrowRight'); await key('Enter'); await sleep(700);
    check('vod tab', /Films récents/.test(await txt('#cats .cur')) && /Films/.test(await txt('#b-head')));
    check('style sheet read to its end: grid and header at their place', await page.evaluate(() => document.getElementById('grid').offsetLeft === 470 && document.querySelector('#b-head .hd-t').offsetLeft === 60));
    check('no tab bar: only a title', await page.evaluate(() => !document.getElementById('tabs')));
    // sort: one line of the categories, OK goes to the next order, the choice is kept
    await key('ArrowUp', 2); await sleep(900);
    check('sort line, default order', /Tri : par défaut/.test(await txt('#cats .cur')) && /OK/.test(await txt('#b-msg')));
    await key('Enter'); await key('ArrowDown', 2); await sleep(900);
    check('sorted by rating, best first', /Tri : meilleures notes/.test(await txt('#cats')) && /9\.4/.test(await page.evaluate(() => document.querySelector('#grid .vg-cell').innerText)) &&
        await page.evaluate(() => localStorage.getItem('qp.sort.vod')) === '"rating"');
    check('sort orders', await page.evaluate(() => {
        const l = [{ name: 'Zorro', rating: 5, year: '1998', age: '12' }, { name: 'Éléphant', rating: 0, year: '', age: '0' }, { name: '[4K] Avatar', rating: 8, year: '2009', age: '' }, { name: 'Alien', rating: 8, year: '1979', age: '16' }];
        const n = m => QP.util.sortItems(l, m).map(x => x.name[0] === '[' ? 'V' : x.name[0]).join('');
        return n('') === 'ZÉVA' && n('rating') === 'VAZÉ' && n('az') === 'AVÉZ' && n('za') === 'ZÉVA' && n('year') === 'VZAÉ' && n('age') === 'ÉZAV' && l[0].name === 'Zorro';
    }));
    await key('ArrowUp', 2); await key('Enter', 5); await key('ArrowDown', 2);
    check('sort back to the default order', /Tri : par défaut/.test(await txt('#cats')) && await page.evaluate(() => localStorage.getItem('qp.sort.vod')) === '""');
    await key('ArrowUp', 6); await key('ArrowDown', 3); await sleep(900);
    check('up from the top of the categories stays there', /Films récents/.test(await txt('#cats .cur')) && await active() === 's-browse');
    check('preview stopped outside the TV tab', !(await vid()).shown);
    await shot('vod');
    await key('ArrowRight'); await key('ArrowRight', 3); await key('ArrowDown', 30, 30); await sleep(400);
    check('grid cell count bounded', await page.evaluate(() => document.querySelectorAll('#grid .vg-cell').length) <= 24);
    check('grid index 183', await page.evaluate(() => /film 184/.test(document.querySelector('#grid .cur .po-t').innerText)));
    await shot('vod-grid');
    await key('ArrowDown', 30, 20); await sleep(300);
    check('grid stops at last row', await page.evaluate(() => /film 238/.test(document.querySelector('#grid .cur .po-t').innerText)));

    // detail + play + resume
    await key('Enter'); await sleep(700);
    check('categories show their number of films', await page.evaluate(() => {
        var cur = document.querySelector('#cats .cur .row-v'), all = document.querySelectorAll('#cats .row-v');
        return all.length >= 4 && cur && parseInt(cur.textContent, 10) > 0;
    }));
    check('detail screen', await active() === 's-detail');
    check('detail plot', /Synopsis/.test(await txt('#d-plot')));
    check('detail: stars, play button above the text', await page.evaluate(() => document.querySelectorAll('#d-meta .d-stars .ic').length === 5 &&
        document.getElementById('d-btns').offsetTop < document.getElementById('d-plot').offsetTop && /main focus/.test(document.querySelector('#d-btns .btn').className)));
    // favourite: the heart marks the film, the "Favoris" category appears, and goes when the last one is removed
    await key('ArrowRight'); await key('Enter'); await sleep(100);
    check('film added to the favourites', /heart on focus/.test(await page.$eval('#d-btns .heart', e => e.className)) && /favoris/i.test(await txt('#d-btns .heart')));
    await key('Escape'); await sleep(300);
    check('favourites category appeared', /Favoris/.test(await txt('#cats')));
    // suggestions: films of the kind the user keeps, best rated first, worked out when the category opens
    check('suggestions category appeared with the first favourite', /Suggestions/.test(await txt('#cats')) && await page.evaluate(() => JSON.parse(localStorage.getItem('qp.taste')).c['films recents'] === 3));
    await key('Escape'); await key('ArrowUp', 2); await sleep(900);
    check('suggestions: films of the liked category, best rated first', /Suggestions/.test(await txt('#cats .cur')) && !/\d/.test(await txt('#cats .cur')) && await page.evaluate(() => {
        var r = [].map.call(document.querySelectorAll('#grid .po-r'), e => parseFloat(e.innerText.replace(/[^0-9.]/g, '')));
        return r.length >= 12 && r[0] === 9.4 && r.slice(0, 12).every((x, i) => i === 0 || x <= r[i - 1]);
    }));
    await shot('suggested');
    await key('ArrowUp'); await sleep(900); await key('ArrowRight'); await key('Enter'); await sleep(400); await key('ArrowRight'); await key('Enter'); await sleep(100);
    check('film removed from the favourites', await active() === 's-detail' && !/ on/.test(await page.$eval('#d-btns .heart', e => e.className)));
    await key('Escape'); await sleep(900);
    check('favourites and suggestions categories gone', !/Favoris|Suggestions/.test(await txt('#cats')) && await page.evaluate(() => QP.taste.empty()));
    await key('Escape'); await key('ArrowDown'); await sleep(900); await key('ArrowRight', 4); await key('ArrowDown', 60, 20); await sleep(300);
    check('back on the last film of the category', /Films récents/.test(await txt('#cats .cur')) && await page.evaluate(() => /film 238/.test(document.querySelector('#grid .cur .po-t').innerText)));
    await key('Enter'); await sleep(400);
    await shot('detail');
    await key('Enter'); await sleep(2500);
    check('vod playing', await active() === 's-player');
    // player options: shape of the picture and size of the subtitles, kept for the next film
    await key('ArrowUp'); await sleep(150);
    check('player menu offers picture and subtitle size', /Image/i.test(await txt('#p-menu')) && /Taille des sous-titres/i.test(await txt('#p-menu')));
    await shot('player-menu');
    await key('ArrowDown'); await key('Enter'); await key('ArrowDown', 5); await key('Enter'); await sleep(100);
    check('zoom and very large subtitles applied and kept', await page.evaluate(() => document.getElementById('html-player').style.objectFit === 'cover' &&
        document.getElementById('p-subs').className === 'sub-xl' && localStorage.getItem('qp.aspect') === '"fill"' && localStorage.getItem('qp.subSize') === '"xl"'));
    await key('ArrowUp', 6); await key('Enter'); await key('Escape'); await sleep(150);
    check('menu closed, picture back to fit', await page.evaluate(() => !document.getElementById('p-menu').classList.contains('on') && document.getElementById('html-player').style.objectFit === 'contain'));
    const dur = await page.$eval('#html-player', v => v.duration);
    console.log('video duration', dur);
    await key('ArrowRight', 3, 80); await sleep(1200);
    const pos = await page.$eval('#html-player', v => v.currentTime);
    check('seek forward ~30s (' + pos.toFixed(1) + ')', pos >= 29 || pos >= dur - 6);
    await key('Enter'); await sleep(300);
    check('paused', await page.$eval('#html-player', v => v.paused));
    await shot('player-vod');
    await key('Enter'); await sleep(300);
    await page.$eval('#html-player', v => { v.currentTime = Math.min(40, v.duration * 0.6); }); await sleep(1200);
    await key('Escape'); await sleep(400);
    check('back to detail', await active() === 's-detail');
    const resume = await page.evaluate(() => localStorage.getItem('qp.resume.p1'));
    console.log('resume', resume);
    check('resume button', dur < 62 || /Reprendre/.test(await txt('#d-btns')));
    await shot('detail-resume');
    await key('Escape'); await sleep(300);
    check('back to grid, index kept', await page.evaluate(() => /film 238/.test(document.querySelector('#grid .cur .po-t').innerText)));

    // home: what is left to watch, one row under the tiles
    await key('Escape'); await key('Escape'); await sleep(300);
    check('home lists what is left to watch', await active() === 's-home' && await page.evaluate(() => document.querySelectorAll('#h-cont .cw').length) === 1 && /film 238/.test(await txt('#h-cont')) && /Reprendre/.test(await txt('#h-cont-t')) &&
        await page.evaluate(() => document.getElementById('h-cont').offsetTop > 730 && document.querySelector('#h-cont .cw-fill').offsetWidth > 50));
    await key('ArrowDown'); await sleep(100);
    check('down from the tiles reaches it', await page.evaluate(() => !!document.querySelector('#h-cont .cw.focus') && !document.querySelector('#h-tiles .focus')));
    await shot('home-continue');
    await key('Enter'); await sleep(1800);
    check('it plays from where it stopped', await active() === 's-player' && await page.$eval('#html-player', v => v.currentTime) > 25);
    await key('Escape'); await sleep(400);
    check('back on home, cursor kept', await active() === 's-home' && await page.evaluate(() => !!document.querySelector('#h-cont .cw.focus')));
    await key('ArrowUp'); await key('Enter'); await sleep(700); await key('ArrowRight'); await sleep(200);

    // search
    await key('Escape'); check('resume category appeared', /Reprendre/.test(await txt('#cats')) && /Films récents/.test(await txt('#cats .cur'))); await key('ArrowUp', 5); await sleep(500);
    check('on search category', /Rechercher/.test(await txt('#cats .cur')));
    await key('Enter'); await page.keyboard.type('animé n°1'); await shot('search-prompt'); await key('Enter'); await sleep(900);
    const found = await page.evaluate(() => document.querySelectorAll('#grid .vg-cell').length);
    check('search results (' + found + ')', found === 11);
    await shot('search');

    // resume category: play to the end removes the entry and the category
    await key('Escape'); await key('ArrowDown', 2); await sleep(600);
    check('resume list has 1', await page.evaluate(() => document.querySelectorAll('#grid .vg-cell').length) === 1);
    await shot('resume-cat');
    await key('ArrowRight'); await key('Enter'); await sleep(500); await key('Enter'); await sleep(1500);
    await page.$eval('#html-player', v => { v.currentTime = v.duration - 0.3; }); await sleep(2000);
    check('end of movie returns to detail', await active() === 's-detail');
    check('film played to its end is kept as watched', await page.evaluate(() => /^vod:\d+$/.test(Object.keys(JSON.parse(localStorage.getItem('qp.watched.p1') || '{}')).join()) && QP.watched.has('vod', Object.keys(QP.watched.all())[0].split(':')[1])));
    await key('Escape'); await sleep(900);
    check('resume category removed', !/Reprendre/.test(await txt('#cats')));
    check('watched film is not suggested, the others of its category are', await page.evaluate(() => new Promise(done => QP.taste.suggest((err, list) => {
        var seen = Object.keys(QP.watched.all())[0].split(':')[1];
        done(!err && list.length > 10 && list.length <= 60 && list.every(f => String(f.id) !== seen && f.rating > 0));
    }))));
    check('fell back on Tout', /Tout/.test(await txt('#cats .cur')) && await page.evaluate(() => document.querySelectorAll('#grid .vg-cell').length) > 6);

    // empty category
    await key('Escape'); await key('ArrowDown', 12); await sleep(700);
    check('empty category message', /vide/i.test(await txt('#b-msg')));

    // series
    await key('Escape'); await key('ArrowRight'); await key('Enter'); await sleep(700);
    await key('ArrowDown'); await key('ArrowRight'); await key('Enter'); await sleep(700);
    check('series screen', await active() === 's-series');
    check('3 seasons', await page.evaluate(() => document.querySelectorAll('#se-seasons .vg-cell').length) === 3);
    check('series: one button to start, under the cursor', /Lire S1 E01/.test(await txt('#se-btns .btn.focus')) && await page.evaluate(() => document.getElementById('se-seasons').offsetTop > document.getElementById('se-btns').offsetTop + 60));
    await shot('series');
    await key('ArrowDown', 2); await key('ArrowRight'); await key('ArrowDown', 2); await key('Enter'); await sleep(1500);
    check('episode playing', await active() === 's-player' && /S2 E03/.test(await txt('#p-sub')));
    // end of episode -> next one
    await page.$eval('#html-player', v => { v.currentTime = v.duration - 0.3; }); await sleep(2500);
    check('auto next episode', /S2 E04/.test(await txt('#p-sub')));
    await key('Escape'); await sleep(300);
    check('back to series', await active() === 's-series');
    check('watched episode has its mark, the button offers the next one', await page.evaluate(() => document.querySelectorAll('#se-episodes .ep-w').length === 1 && /E03/.test(document.querySelector('#se-episodes .ep-w').parentNode.innerText)) && /Épisode suivant : S2 E04/.test(await txt('#se-btns')));
    await key('ArrowUp', 4); await sleep(100);
    check('up from the first episode reaches the button', await page.evaluate(() => !!document.querySelector('#se-btns .btn.focus')));
    await shot('series-next');
    await key('Escape'); await sleep(300);

    // settings: reached from home, kept choices
    await key('Escape'); await key('Escape'); await key('ArrowRight'); await key('Enter'); await sleep(300);
    check('settings open on their sections', await active() === 's-settings' && /Général/.test(await txt('#st-cats .cur')) && /Lecture/.test(await txt('#st-cats')) && /À propos/.test(await txt('#st-cats')) &&
        await page.evaluate(() => document.querySelectorAll('#sett .vg-cell').length) === 5);
    await key('ArrowRight');
    check('settings from the home tile', await active() === 's-settings' && /Playlists/.test(await txt('#sett .cur')));
    await key('ArrowDown');
    check('settings show the expiry', /Expiration/.test(await txt('#sett .cur')) && /restants/.test(await txt('#sett .cur')));
    // decorated background of the season: on by default, switched off here
    await key('ArrowDown'); await key('Enter'); await sleep(100);
    check('seasonal decoration switched off', /Décor de saison/.test(await txt('#sett .cur')) && /Non/.test(await txt('#sett .cur')) && await page.evaluate(() => localStorage.getItem('qp.decor') === 'false' && !/season-/.test(document.documentElement.className)));
    await key('Enter'); await sleep(100);
    check('seasonal decoration back on', /Oui/.test(await txt('#sett .cur')) && await page.evaluate(() => localStorage.getItem('qp.decor') === 'true' && /season-/.test(document.documentElement.className) === (QP.util.season(new Date()) !== '')));
    // profiles: a second one starts empty, is renamed, then deleted with what it kept
    const ls = k => page.evaluate(k => localStorage.getItem(k), k);
    const contBefore = await page.evaluate(() => QP.resume.list('vod').length + QP.resume.list('series').length);
    await key('ArrowDown'); await sleep(100);
    check('settings show the profile in use', /Profils/.test(await txt('#sett .cur')) && /Profil principal/.test(await txt('#sett .cur')));
    await key('Enter'); await sleep(300);
    check('profiles screen: the main profile and the add entry', await active() === 's-profiles' && await page.evaluate(() => document.querySelectorAll('#pf-list .vg-cell').length) === 2);
    await key('ArrowDown'); await key('Enter'); await sleep(300);
    await page.keyboard.type('Kids'); await key('Enter'); await sleep(500);
    check('new profile: in use, home shows its name, nothing left to watch', await active() === 's-home' && await ls('qp.profile') === '"u2"' && /^K\s+Kids/.test((await txt('#h-profile')).trim()) && (await txt('#h-cont')).trim() === '' && await page.evaluate(() => QP.resume.list('vod').length + QP.favs.list('live').length) === 0);
    await page.evaluate(() => { QP.favs.toggle({ kind: 'vod', id: 1, name: 'x' }); QP.resume.set({ kind: 'vod', id: 1, name: 'x', t: 50, d: 100 }); });
    check('what a profile keeps goes under its own keys', await ls('qp.fav.u2.p1') !== null && await ls('qp.resume.u2.p1') !== null);
    await key('ArrowUp'); await key('ArrowRight'); await sleep(100);
    await shot('home-profile');
    await key('Enter'); await sleep(300);
    check('home button opens the profiles, cursor on the one in use', await active() === 's-profiles' && /Kids/.test(await txt('#pf-list .cur')));
    await key('ArrowRight'); await key('Enter'); await sleep(300);
    await page.keyboard.type('2'); await key('Enter'); await sleep(300);
    check('profile renamed', /Kids2/.test(await txt('#pf-list .cur')) && /Kids2/.test(await ls('qp.profiles')));
    await key('ArrowRight', 2); await sleep(100);
    await shot('profiles');
    await key('Enter'); await sleep(200); await key('ArrowLeft'); await key('Enter'); await sleep(300);
    check('profile deleted with what it kept', await ls('qp.fav.u2.p1') === null && await ls('qp.resume.u2.p1') === null && await ls('qp.profile') === null && !/Kids/.test(await txt('#pf-list')));
    await key('Escape'); await sleep(400);
    check('back on the main profile: its history is there, no profile button', await active() === 's-home' && (await txt('#h-profile')).trim() === '' && await page.evaluate(() => QP.resume.list('vod').length + QP.resume.list('series').length) === contBefore);
    await key('ArrowRight', 3); await key('Enter'); await sleep(300); await key('ArrowRight'); await key('ArrowDown', 2); await sleep(100);
    check('settings again, on the decoration line', /Décor de saison/.test(await txt('#sett .cur')));
    await key('ArrowUp');
    await key('ArrowLeft'); await key('ArrowDown', 2); await key('ArrowRight');
    await shot('settings');
    await key('Enter'); await sleep(200);
    check('live format toggled', /Format/.test(await txt('#sett .cur')) && await page.evaluate(() => localStorage.getItem('qp.liveFmt')) === '"m3u8"');
    await key('ArrowLeft'); await key('ArrowUp'); await sleep(100);
    check('language section lists the languages, the one in use checked', /Langue/.test(await txt('#st-cats .cur')) && /Deutsch/.test(await txt('#sett')) && await page.evaluate(() => QP.i18n.list().length >= 10 && /Français/.test(document.querySelector('#sett .row-c').parentNode.innerText)));
    await key('ArrowRight'); await key('ArrowDown'); await key('Enter'); await sleep(200);
    check('language switched to English', await page.evaluate(() => localStorage.getItem('qp.lang')) === '"en"' && /Settings/.test(await txt('#st-head')) && /Language/.test(await txt('#st-cats .cur')) && /English/.test(await txt('#sett .cur')) && await page.evaluate(() => !!document.querySelector('#sett .cur .row-c')));
    await shot('settings-en');
    check('sections follow the language', /General/.test(await txt('#st-cats')) && /About/.test(await txt('#st-cats')));
    await key('Escape'); await key('Escape'); await sleep(200);
    check('home in English', /Live/.test(await txt('#h-tiles')) && /Settings/.test(await txt('#h-tiles .focus')));
    await key('Escape'); await sleep(200);
    check('exit confirm in English', await page.$eval('#overlay', e => e.className) === 'on' && /Exit/.test(await txt('#ov-text')) && /Yes/.test(await txt('#ov-btns')));
    await shot('confirm');
    await key('Escape');

    // start on the last channel: asked in the settings, the application opens in full screen on it
    await page.evaluate(() => QP.prefs.set('startLive', true));
    await page.reload({ waitUntil: 'networkidle0' }); await sleep(2500);
    check('start on the last channel', await active() === 's-player' && /TNT 23/.test(await txt('#p-title')) && await page.evaluate(() => JSON.parse(localStorage.getItem('qp.last.p1')).id === 23));
    await page.evaluate(() => QP.prefs.set('startLive', false));
    await key('Escape'); await sleep(400);
    check('back from it: the list, on that channel', await active() === 's-browse' && /TNT 23/.test(await txt('#list .cur')));

    // restart with one playlist: straight to home, settings kept
    await page.reload({ waitUntil: 'networkidle0' }); await sleep(600);
    check('one playlist: home after restart, language kept', await active() === 's-home' && /Movies/.test(await txt('#h-tiles')));
    await key('ArrowRight', 3); await key('Enter'); await sleep(300); await key('ArrowDown'); await key('ArrowRight'); await key('Enter'); await sleep(200);
    check('language back to French', /Langue/.test(await txt('#st-cats .cur')) && await page.evaluate(() => localStorage.getItem('qp.lang')) === '"fr"');

    // second playlist, M3U
    await key('ArrowLeft'); await key('ArrowUp'); await key('ArrowRight'); await key('Enter'); await sleep(300);
    check('playlist list shows the expiry', /Xtream Codes · .*restants/.test(await txt('#pl-list')));
    check('playlists screen lists 1 playlist and the add entry', await active() === 's-playlists' && await page.evaluate(() => document.querySelectorAll('#pl-list .vg-cell').length) === 2);
    await key('ArrowDown'); await key('Enter'); await sleep(200);
    check('add screen from playlists', await active() === 's-login');
    await key('Enter'); await key('ArrowDown', 2); await key('Enter');
    await page.keyboard.type('localhost:8090/nothing.m3u'); await key('Enter'); await key('Enter'); await sleep(600);
    check('bad M3U link refused', (await txt('#login-msg')).trim().length > 0 && (await playlists()).length === 1);
    await key('Escape'); await sleep(200);
    check('back keeps the first playlist usable', await active() === 's-playlists');
    await key('ArrowDown'); await key('Enter'); await sleep(200); await key('Enter'); await key('ArrowDown'); await key('Enter'); await page.keyboard.type('Salon M3U');
    await key('Enter'); await key('Enter'); await page.keyboard.type('localhost:8090/get.php?username=test&password=test&type=m3u_plus');
    await key('Enter'); await key('Enter'); await sleep(900);
    check('M3U playlist added, home shows its name', await active() === 's-home' && /Salon M3U/.test(await txt('#h-info')) && !/serveur/.test(await txt('#h-info')) && (await playlists()).length === 2);
    await key('Enter'); await sleep(600);
    check('M3U groups become categories', /Infos/.test(await txt('#cats .cur')) && /Sport, direct/.test(await txt('#cats')));
    check('M3U channels of the group (10)', await page.evaluate(() => document.querySelectorAll('#list .vg-cell').length) === 10 && /Chaîne M3U, numéro 1/.test(await txt('#list')));
    await key('ArrowRight'); await sleep(1300);
    v = await playing();
    check('M3U channel previews', v.shown && v.w === 600 && /\/live\/test\/test\/5001\.ts/.test(v.src) && v.t > 0);
    await shot('m3u-live');
    await key('Escape'); await key('Escape'); await key('ArrowRight'); await key('Enter'); await sleep(600);
    check('M3U movies (8)', await page.evaluate(() => document.querySelectorAll('#grid .vg-cell').length) === 8);
    await key('Escape'); await key('ArrowRight'); await key('Enter'); await sleep(600);
    check('M3U episodes grouped in 1 series', await page.evaluate(() => document.querySelectorAll('#grid .vg-cell').length) === 1 && /Ma série/.test(await txt('#grid')));
    await key('ArrowRight'); await key('Enter'); await sleep(500);
    check('M3U series: 2 seasons, 3 episodes', await active() === 's-series' && await page.evaluate(() => document.querySelectorAll('#se-seasons .vg-cell').length) === 2 && await page.evaluate(() => document.querySelectorAll('#se-episodes .vg-cell').length) === 3);
    await shot('m3u-series');

    // restart with two playlists: the choice is asked, the last one is preselected
    await page.setViewport({ width: 1280, height: 720 });
    await page.reload({ waitUntil: 'networkidle0' }); await sleep(600);
    check('two playlists: choice asked at start', await active() === 's-playlists' && /Salon M3U/.test(await txt('#pl-list .cur')));
    await shot('playlists-720');
    await key('ArrowUp'); await key('Enter'); await sleep(800);
    check('first playlist opened', await active() === 's-home' && /test @ localhost:8090/.test(await txt('#h-info')));
    await shot('home-720');

    // refresh the catalogue from the home screen
    const logins = () => page.evaluate(() => performance.getEntriesByType('resource').filter(r => /player_api\.php\?username=test&password=test$/.test(r.name)).length);
    const before = await logins();
    await key('ArrowUp'); await sleep(100);
    check('up on home focuses the refresh button', await page.evaluate(() => !!document.querySelector('#h-refresh .focus') && !document.querySelector('#h-tiles .focus')));
    await shot('home-refresh');
    await key('Enter'); await sleep(900);
    check('refresh reloads the playlist and says so', await active() === 's-home' && /actualis/.test(await txt('#toast')) && (await logins()) === before + 1 && await page.evaluate(() => !!document.querySelector('#h-refresh .focus')));
    await key('ArrowDown');

    // settings no longer hold refresh nor delete
    await key('ArrowRight', 3); await key('Enter'); await sleep(300);
    await key('ArrowDown', 2);
    check('settings: no refresh, no delete', await page.evaluate(() => /automatique/.test(document.getElementById('sett').innerText)) && !/Actualiser|Supprimer/.test(await txt('#sett')));

    // connection test: every step with its result, and the journal, without address nor credentials
    // automatic next episode: on by default, a choice kept in the settings
    await key('ArrowRight'); await key('ArrowDown');
    check('a PC offers two players, the one of the application first', /HTML5/.test(await txt('#sett .cur')) && await page.evaluate(() => QP.prefs.values('engLive').join() === 'qplay,html' && QP.t('set.eng.qplay') === 'QPlay (HLS)'));
    await key('ArrowDown', 2); await key('Enter'); await sleep(150);
    check('automatic next episode turned off', /automatique/.test(await txt('#sett .cur')) && /Non/.test(await txt('#sett .cur')) && await page.evaluate(() => localStorage.getItem('qp.autoNext')) === 'false');
    await key('Enter'); await sleep(150);
    check('automatic next episode back on', /Oui/.test(await txt('#sett .cur')) && await page.evaluate(() => localStorage.getItem('qp.autoNext')) === 'true');
    await key('ArrowDown'); await key('Enter'); await sleep(150);
    check('start on the last channel: off by default, switched on', /dernière chaîne/.test(await txt('#sett .cur')) && /Oui/.test(await txt('#sett .cur')) && await page.evaluate(() => localStorage.getItem('qp.startLive')) === 'true');
    await key('Enter'); await key('ArrowUp'); await sleep(100);
    await key('ArrowLeft'); await key('ArrowDown'); await sleep(100);
    check('posters section: the mark and the age, both shown by default', /Affiches/.test(await txt('#st-cats .cur')) && /Note/.test(await txt('#sett')) && /Âge minimum/.test(await txt('#sett')) &&
        await page.evaluate(() => QP.prefs.get('poRating') === true && QP.prefs.get('poAge') === true));
    await key('ArrowDown'); await key('ArrowRight'); await key('Enter'); await sleep(1500);
    await shot('diag');
    check('connection test: 7 steps, all OK', await active() === 's-diag' && await page.evaluate(() => document.querySelectorAll('#dg-steps .dg-row.ok').length) === 7 && /Films/.test(await txt('#dg-steps')));
    check('journal shows the requests, no address nor credentials', await page.evaluate(() => /get_live_streams: OK/.test(QP.logs.join('|')) && !/localhost|8090|username|password|test/.test(QP.logs.join('|'))));
    await key('Escape'); await sleep(200);
    check('back from the test to settings', await active() === 's-settings' && /Tester/.test(await txt('#sett .cur')));
    // backup on a USB stick (a key of the storage stands in for it in a browser)
    await key('ArrowDown', 3); await key('Enter'); await sleep(200);
    check('restore without a file says so', /qplaytv\.json/.test(await txt('#toast')) && await page.$eval('#overlay', e => e.className) === '');
    await key('ArrowUp'); await key('Enter'); await sleep(200);
    check('backup warns about the passwords first', /Sauvegarder/.test(await txt('#sett .cur')) && await page.$eval('#overlay', e => e.className) === 'on' && /mots de passe/.test(await txt('#ov-text')));
    await key('ArrowLeft'); await key('Enter'); await sleep(200);
    check('backup written: playlists a person can read, settings, what was watched', await page.evaluate(() => {
        var text = localStorage.getItem('usb:qplaytv.json'), o = JSON.parse(text), b = QP.backup.read(text);
        return /\n  "playlists": \[\n/.test(text) && o.playlists.length === 2 && o.playlists[0].user === 'test' && o.playlists[0].exp === undefined && o.settings.lang === 'fr' &&
            Object.keys(o.data).some(k => /^resume\./.test(k)) && b.playlists[0].id === o.playlists[0].id && Object.keys(b.data).length === Object.keys(o.data).length;
    }));
    check('a file that is not ours, or without a usable playlist, is refused', await page.evaluate(() => QP.backup.read('hello') === null && QP.backup.read('{"playlists":[{"url":""},{"url":"x","user":"u"}]}') === null));
    await page.evaluate(() => localStorage.removeItem('usb:qplaytv.json'));
    await key('ArrowUp', 2);
    await key('ArrowLeft'); await key('ArrowDown'); await sleep(100);
    check('about section shows the device facts', /QPlayTV \d/.test(await txt('#sett-info')));
    check('the device facts sit under the last line, server version included', await page.evaluate(() => {
        var rows = [].slice.call(document.querySelectorAll('#sett .row')).filter(function (r) { return r.offsetHeight > 0; });
        var low = Math.max.apply(null, rows.map(function (r) { return r.getBoundingClientRect().bottom; }));
        return rows.length === 2 && /Version du serveur|Server version/.test(document.getElementById('sett').innerText) && document.getElementById('sett-info').getBoundingClientRect().top >= low;
    }));
    await key('ArrowRight'); await key('Enter'); await sleep(200);
    check('terms and conditions screen fits', await active() === 's-terms' && /responsabilit/.test(await txt('#tm-text')) && await page.$eval('#tm-text', e => e.offsetTop + e.offsetHeight) < 1000);
    await key('Escape'); await sleep(200);
    await key('ArrowLeft'); await key('ArrowUp', 5); await key('ArrowRight');

    // delete from the playlists screen
    await key('Enter'); await sleep(300);
    check('playlists screen, current one selected', await active() === 's-playlists' && /test @/.test(await txt('#pl-list .cur')));
    // edit: the fields start with what is kept; a name is given, the playlist is saved once it answers
    await key('ArrowRight'); await key('Enter'); await sleep(300);
    check('edit screen starts with what is kept', await active() === 's-login' && /Modifier/.test(await txt('#login-sub')) && await page.evaluate(() => document.getElementById('f-host').value === 'localhost' && document.getElementById('f-port').value === '8090' && document.getElementById('f-user').value === 'test' && document.getElementById('login-free').offsetHeight === 0));
    await shot('playlist-edit');
    await key('Enter'); await page.keyboard.type('Maison'); await key('Enter'); await key('ArrowDown', 3); await key('Enter'); await sleep(900);
    check('edited playlist saved under the same id and opened', await active() === 's-home' && /Maison/.test(await txt('#h-info')) && await page.evaluate(() => { var l = JSON.parse(localStorage.getItem('qp.playlists')); return l.length === 2 && l[0].id === 'p1' && l[0].name === 'Maison' && l[0].user === 'test'; }));
    await key('ArrowRight', 3); await key('Enter'); await sleep(300); await key('ArrowRight'); await key('Enter'); await sleep(300);
    check('playlists screen again, on the edited one', await active() === 's-playlists' && /Maison/.test(await txt('#pl-list .cur')));
    await key('ArrowRight', 2); await sleep(100);
    check('right twice targets the bin', await page.$eval('#pl-list', e => e.classList.contains('c2')));
    await shot('playlists-delete');
    await key('Enter'); await sleep(200);
    check('delete asks first', await page.$eval('#overlay', e => e.className) === 'on');
    await key('Enter'); await sleep(200);
    check('answering no keeps it', (await playlists()).length === 2);
    await key('Enter'); await key('ArrowLeft'); await key('Enter'); await sleep(400);
    check('deleted: one playlist left, still on the playlists screen', (await playlists()).length === 1 && await active() === 's-playlists' && !/Maison/.test(await txt('#pl-list')));
    await key('Escape'); await sleep(200);
    check('no way back into the deleted playlist', await active() === 's-playlists');
    await key('Escape');

    // ---- pointer: every component takes its own clicks, the cursor goes there at once and the screen acts
    const at = (sel, i) => page.evaluate((s, n) => { const r = document.querySelectorAll(s)[n].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel, i);
    const click = async (sel, i = 0, button = 'left') => { const p = await at(sel, i); await page.mouse.click(p.x, p.y, { button }); await sleep(300); };
    await click('#pl-list .row-l'); await sleep(900);
    check('click on a line of a list: the playlist opens', await active() === 's-home');

    // ---- the player of the application: HLS read by the library, loaded when first needed
    const hls = await page.evaluate(() => new Promise(done => {
        var before = !!window.Hls, v = document.getElementById('html-player'), n = 0, timer;
        QP.player.open(location.origin + '/live/test/test/1.m3u8', { rect: { x: 1280, y: 136, w: 600, h: 338 } }, 'qplay');
        timer = setInterval(function () {
            var r;
            if (v.currentTime < 0.5 && ++n < 75) { return; }
            clearInterval(timer);
            r = { before: before, lib: !!window.Hls, src: v.src, t: v.currentTime, w: v.offsetWidth };
            QP.player.open('http://x/1.mp4', {}, 'qplay');
            r.film = v.getAttribute('src');
            QP.player.stop();
            r.left = !!v.getAttribute('src');
            done(r);
        }, 200);
    }));
    check('QPlay player: library loaded at the first HLS stream only, live TV plays in the window', !hls.before && hls.lib && /^blob:/.test(hls.src) && hls.t >= 0.5 && hls.w === 600);
    check('QPlay player: a film goes to <video> as it is, nothing left after stop', hls.film === 'http://x/1.mp4' && !hls.left);

    await click('#h-tiles .tile', 1); await sleep(800);
    check('click on a tile that is not under the cursor', await active() === 's-browse' && await page.evaluate(() => document.querySelectorAll('#grid .vg-cell').length === 8));
    const lastCat = await page.evaluate(() => document.querySelectorAll('#cats .vg-cell').length - 1);
    const catName = await page.evaluate(n => document.querySelectorAll('#cats .vg-cell')[n].innerText, lastCat);
    await click('#cats .vg-cell', lastCat); await sleep(800);
    check('click on a category', lastCat > 0 && await txt('#cats .cur') === catName && await page.evaluate(() => document.querySelectorAll('#grid .vg-cell').length === 8));
    const film = await page.evaluate(() => document.querySelectorAll('#grid .vg-cell')[7].querySelector('.po-t').innerText);
    check('the poster to click sits on the second row', await page.evaluate(() => { var c = document.querySelectorAll('#grid .vg-cell'); return c[7].getBoundingClientRect().top > c[0].getBoundingClientRect().bottom - 2; }));
    await click('#grid .vg-cell', 7); await sleep(600);
    check('click on a poster of the second row: its details', await active() === 's-detail' && (await txt('#d-title')).indexOf(film) === 0);
    // the film: a click on its button plays it, a click on its line moves the picture, a key of the legend is pressed by a click
    await click('#d-btns .btn', 0);
    for (let i = 0; i < 40 && !(await page.evaluate(() => document.getElementById('html-player').currentTime > 0.2)); i++) { await sleep(200); }
    await key('ArrowDown'); await sleep(200);
    const lineAt = await page.evaluate(() => { const r = document.getElementById('p-bar').getBoundingClientRect(); return { x: r.left + r.width / 4, y: r.top + r.height / 2 + 8 }; });
    await page.mouse.click(lineAt.x, lineAt.y); await sleep(700);
    check('click on the line of a film: the picture goes there', await active() === 's-player' && await page.evaluate(() => { const v = document.getElementById('html-player'); return v.duration > 0 && Math.abs(v.currentTime / v.duration - 0.25) < 0.08 && !v.paused; }));
    await page.mouse.click(700, 400); await sleep(300);
    check('click on the picture of a film: pause', await page.evaluate(() => document.getElementById('html-player').paused));
    await click('#p-hint [data-k="back"]'); await sleep(400);
    check('click on a key of the legend presses that key', await active() === 's-detail');
    check('the arrow of the way back shows once the mouse has moved', await page.evaluate(() => document.documentElement.classList.contains('pointer') && document.getElementById('ptr-back').offsetWidth === 48));
    await click('#d-title', 0, 'right'); await sleep(300);
    check('right click goes back', await active() === 's-browse' && (await txt('#grid .cur')).indexOf(film) >= 0);
    const overGrid = await at('#grid .vg-cell', 3);
    await page.mouse.move(overGrid.x, overGrid.y); await page.mouse.wheel({ deltaY: -120 }); await sleep(300);
    check('wheel over a list moves its cursor one line up', await page.evaluate(() => { var g = document.getElementById('grid'); return Math.abs(g.querySelector('.cur').getBoundingClientRect().top - g.querySelectorAll('.vg-cell')[0].getBoundingClientRect().top) < 2; }) && (await txt('#grid .cur')).indexOf(film) < 0);
    await click('#cats .vg-cell', lastCat); await sleep(300);
    check('click from the posters back to the category', await txt('#cats .cur') === catName && await page.evaluate(() => document.getElementById('cats').classList.contains('focused') && !document.getElementById('grid').classList.contains('focused')));
    await click('#cats .vg-cell', 0); await sleep(400);
    check('click on the search line: the question opens', await page.$eval('#overlay', e => e.className) === 'on prompt' && await page.evaluate(() => document.activeElement.id === 'ov-input'));
    await key('Escape'); await sleep(200);
    await click('#ptr-back'); await sleep(300);
    check('click on the arrow top left goes back', await active() === 's-home');
    // settings: a section, then a line
    await click('#h-tiles .tile', 3); await sleep(300);
    await click('#st-cats .vg-cell', 3); await sleep(200);
    const lineBefore = await page.evaluate(() => document.querySelectorAll('#sett .vg-cell')[0].innerText);
    await click('#sett .vg-cell', 0); await sleep(200);
    const lineAfter = await page.evaluate(() => document.querySelectorAll('#sett .vg-cell')[0].innerText);
    await click('#sett .vg-cell', 0); await sleep(200);
    check('settings: click on a section shows its lines, click on a line changes it', await active() === 's-settings' && lineBefore !== lineAfter && lineBefore === await page.evaluate(() => document.querySelectorAll('#sett .vg-cell')[0].innerText));
    await key('Escape'); await key('Escape'); await sleep(300);
    // live TV: one click brings the cursor and the preview, a click on the channel under the cursor goes full screen
    await click('#h-tiles .tile', 0); await sleep(800);
    const chan = await page.evaluate(() => document.querySelectorAll('#list .vg-cell')[1].innerText);
    await click('#list .vg-cell', 1); await sleep(300);
    check('click on a channel: the cursor is on it, the list stays', await active() === 's-browse' && await txt('#list .cur') === chan && await page.evaluate(() => document.getElementById('list').classList.contains('focused')));
    await click('#list .vg-cell', 1); await sleep(600);
    check('click on the channel under the cursor: full screen', await active() === 's-player');
    // a window that is not 16:9: the page sits in the middle, the picture fills the window
    await page.setViewport({ width: 1920, height: 800 }); await sleep(300);
    check('window not 16:9: picture fills the window, page centred', await page.evaluate(() => {
        const v = document.getElementById('html-player').getBoundingClientRect(), a = document.getElementById('app').getBoundingClientRect();
        return Math.abs(v.left) < 2 && Math.abs(v.top) < 2 && Math.abs(v.width - 1920) < 2 && Math.abs(v.height - 800) < 2 && Math.abs(a.left - (1920 - a.width) / 2) < 2 && a.left > 200;
    }));
    await page.setViewport({ width: 1920, height: 1080 }); await sleep(300);
    check('window 16:9 again: page and picture back in place', await page.evaluate(() => {
        const v = document.getElementById('html-player').getBoundingClientRect();
        return document.getElementById('app').style.transform === '' && v.left === 0 && v.width === 1920 && v.height === 1080;
    }));
    await click('#p-hint [data-k="back"]'); await sleep(400);
    check('back to the list by a click on the legend', await active() === 's-browse');
    for (let i = 0; i < 3 && await active() !== 's-home'; i++) { await key('Escape'); await sleep(200); }
    await key('ArrowRight', 3); await key('ArrowUp'); await sleep(100);
    await click('#h-tiles .tile', 0); await sleep(800);
    check('click from the round buttons down to the first tile', await active() === 's-browse');
    await key('Escape'); await sleep(200); if (await active() !== 's-home') { await key('Escape'); await sleep(200); }
    await key('Escape'); await sleep(200);
    const boxOpen = await page.$eval('#overlay', e => e.className) === 'on';
    await click('#ov-btns .btn', 1);
    check('click in a question box', boxOpen && await page.$eval('#overlay', e => e.className) === '' && await active() === 's-home');

    // ---- platform layer: the same page with a fake Samsung, then a fake LG, in front of it
    // settings saved under the old "oz." keys are carried over
    const old = await browser.newPage();
    await old.evaluateOnNewDocument(() => { localStorage.clear(); localStorage.setItem('oz.lang', '"en"'); });
    await old.goto('http://localhost:8090/', { waitUntil: 'networkidle0' });
    check('old oz.* settings carried over to qp.*', await old.evaluate(() => localStorage.getItem('qp.lang') === '"en"' && localStorage.getItem('oz.lang') === null && QP.i18n.get() === 'en'));
    await old.evaluate(() => localStorage.clear());
    await old.close();

    // first start with a stick: a file written by hand, no id, address without http://
    const first = await browser.newPage();
    await first.evaluateOnNewDocument(() => {
        if (sessionStorage.getItem('stick')) { return; } // the page starts again after the import
        sessionStorage.setItem('stick', '1');
        localStorage.clear();
        localStorage.setItem('usb:qplaytv.json', '\uFEFF{ "playlists": [ { "name": "Stick", "url": "localhost:8090/", "user": "test", "pass": "test" }, { "url": "http://localhost:8090/list.m3u" } ], "settings": { "lang": "en", "other": 1 } }');
    });
    await first.goto('http://localhost:8090/', { waitUntil: 'networkidle0' });
    await sleep(1200);
    check('first start with a stick: playlists and language come from the file', await first.evaluate(() => {
        var l = JSON.parse(localStorage.getItem('qp.playlists') || '[]');
        return l.length === 2 && l[0].id === 'p1' && l[0].type === 'xtream' && l[0].url === 'http://localhost:8090' && l[1].id === 'p2' && l[1].type === 'm3u' &&
            localStorage.getItem('qp.lang') === '"en"' && localStorage.getItem('qp.other') === null && document.querySelector('.screen.on, .screen.active, #s-playlists') !== null && /Stick/.test(document.getElementById('pl-list').innerText);
    }));
    await first.evaluate(() => localStorage.clear());
    await first.close();

    check('every language holds the same texts as English, with the same {0} {1}', await page.evaluate(() => {

        var en = QP.langs.en, keys = Object.keys(en).sort().join('|'), marks = t => (t.match(/\{\d\}/g) || []).sort().join('');

        return QP.i18n.list().every(l => { var t = QP.langs[l.code]; return Object.keys(t).sort().join('|') === keys && Object.keys(t).every(k => t[k] !== '' && marks(t[k]) === marks(en[k]) && t[k].split(',').length === en[k].split(',').length || !/^date\./.test(k) && t[k] !== '' && marks(t[k]) === marks(en[k])); });

    }));

    check('favicon served', await page.evaluate(() => fetch(document.querySelector('link[rel=icon]').href).then(r => r.ok && /png/.test(r.headers.get('content-type')))));
    // built-in demo playlist: no server, no request for the list
    const demo = await browser.newPage();
    await demo.evaluateOnNewDocument(() => { localStorage.clear(); localStorage.setItem('qp.lang', '"en"'); });
    await demo.goto('http://localhost:8090/', { waitUntil: 'networkidle0' });
    check('Free-TV preset points to the project on GitHub', await demo.evaluate(() => /^https:\/\/raw\.githubusercontent\.com\/Free-TV\/IPTV\//.test(QP.presets.freetv.url)));
    for (let i = 0; i < 6; i++) { await demo.keyboard.press('ArrowDown'); await sleep(60); }
    check('free content buttons sit under Add', await demo.evaluate(() => /Free movies/.test(document.querySelectorAll('#f-free .btn')[0].innerText) && /Free-TV USA/.test(document.querySelectorAll('#f-free .btn')[1].innerText) && document.querySelectorAll('#f-free .btn')[0].className === 'btn focus' &&
        document.querySelectorAll('#f-free .btn')[0].getBoundingClientRect().top > document.getElementById('f-go').getBoundingClientRect().bottom + 40));
    await demo.keyboard.press('ArrowRight'); await sleep(100);
    check('Free-TV button focused, with its note', await demo.evaluate(() => document.querySelectorAll('#f-free .btn')[1].className === 'btn focus' && /Free-TV\/IPTV/.test(document.getElementById('login-note').innerText)));
    await demo.keyboard.press('ArrowLeft'); await sleep(100);
    check('demo button focused, with its note', await demo.evaluate(() => document.querySelectorAll('#f-free .btn')[0].className === 'btn focus' && /Blender/.test(document.getElementById('login-note').innerText)));
    if (SHOTS) { await demo.screenshot({ path: path.join(OUT, 'add-buttons.png') }); }
    await demo.keyboard.press('Enter'); await sleep(600);
    check('demo playlist opens without a server', await demo.$eval('.screen.active', e => e.id) === 's-home' && /Free movies/.test(await demo.$eval('#h-info', e => e.innerText)));
    check('demo playlist: 1 live stream and 4 films, all https', await demo.evaluate(() => new Promise(done => {
        QP.api.streams('live', null, function (e1, live) { QP.api.streams('vod', null, function (e2, vod) {
            done(live.length === 1 && vod.length === 4 && QP.demoPlaylist.split('\n').filter(function (l) { return l.charAt(0) !== '#'; }).every(function (l) { return /^https:\/\//.test(l); }));
        }); });
    })));
    await demo.evaluate(() => localStorage.clear());
    await demo.close();

    check('browser platform on a PC', await page.evaluate(() => QP.platforms.current().name) === 'browser');
    const device = async fake => {
        const p = await browser.newPage();
        p.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
        await p.evaluateOnNewDocument(fake);
        await p.goto('http://localhost:8090/', { waitUntil: 'networkidle0' });
        return p;
    };
    const map = (p, code) => p.evaluate(c => QP.platforms.current().mapKey({ keyCode: c }, false), code);

    const tv = await device(() => {
        window.__av = [];
        window.__keys = [];
        var log = function (n) { return function () { window.__av.push(n + '(' + [].slice.call(arguments).filter(function (x) { return typeof x !== 'function' && typeof x !== 'object'; }).join(',') + ')'); }; };
        window.tizen = { tvinputdevice: { registerKey: function (k) { window.__keys.push(k); } }, application: { getCurrentApplication: function () { return { exit: function () { window.__exit = true; } }; } } };
        window.webapis = { avplay: { open: log('open'), setDisplayRect: log('rect'), setDisplayMethod: log('method'), setListener: log('listener'), setSilentSubtitle: log('silent'), setBufferingParam: log('buffer'),
            prepareAsync: function (ok) { window.__av.push('prepare'); setTimeout(ok, 10); }, play: log('play'), pause: log('pause'), stop: log('stop'), close: log('close'), getDuration: function () { return 5000; } } };
    });
    check('Samsung detected, its keys registered', await tv.evaluate(() => QP.platforms.current().name === 'tizen' && window.__keys.length === 27 && /tizen/.test(document.documentElement.className)));
    check('recent Samsung: the plug-in object is not displayed', await tv.evaluate(() => document.getElementById('av-player').offsetWidth === 0));
    check('Samsung keys: BACK, CH+, play/pause', await map(tv, 10009) === 'BACK' && await map(tv, 427) === 'CHUP' && await map(tv, 10252) === 'PLAYPAUSE' && await map(tv, 38) === 'UP');
    check('Samsung offers three players, HTML5 on request, native by default, the library of the third one not loaded', await tv.evaluate(() => {
        var before = window.__av.length, src;
        QP.player.open('http://x/1.mp4', {}, 'html');
        src = document.getElementById('html-player').getAttribute('src');
        QP.player.stop();
        return QP.platforms.current().engines().join() === 'native,html,qplay' && QP.prefs.get('engLive') === 'native' && !window.Hls && src === 'http://x/1.mp4' && window.__av.length === before;
    }));
    const avLog = await tv.evaluate(() => new Promise(done => {
        QP.player.open('http://x/1.ts', { rect: { x: 1280, y: 136, w: 600, h: 338 }, onReady: function () {
            QP.player.setRect(null);
            QP.player.pause();
            var d = QP.player.getDuration();
            QP.player.stop();
            done(window.__av.join(' ') + ' d=' + d);
        } });
    }));
    check('Samsung plays through AVPlay, picture moved without reopening', /^open\(http:\/\/x\/1\.ts\) rect\(1280,136,600,338\) .*prepare play\(\) rect\(0,0,1920,1080\) pause\(\) stop\(\) close\(\) d=5000$/.test(avLog) && (avLog.match(/open\(/g) || []).length === 1);
    check('Samsung buffer: nothing asked by default, seconds when the user chose', avLog.indexOf('buffer(') < 0 && await tv.evaluate(() => {
        var before = window.__av.length, log;
        QP.player.open('http://x/2.mkv', { buffer: 15 });
        log = window.__av.slice(before).join(' ');
        QP.player.stop();
        return /^open\(http:\/\/x\/2\.mkv\) buffer\(PLAYER_BUFFER_FOR_PLAY,PLAYER_BUFFER_SIZE_IN_SECOND,15\) buffer\(PLAYER_BUFFER_FOR_RESUME,PLAYER_BUFFER_SIZE_IN_SECOND,15\) /.test(log) &&
            QP.prefs.values('bufVod').join() === '0,2,5,10,15,30,60' && QP.prefs.values('bufLive').join() === '0,1,2,5,10' && QP.prefs.get('bufLive') === 0;
    }) && await page.evaluate(() => QP.prefs.values('bufLive').join()) === '0');
    const samsungFmt = await tv.evaluate(() => QP.platforms.current().liveFormat);
    check('Samsung exit', await tv.evaluate(() => QP.platforms.current().exit() && window.__exit === true));
    await tv.close();

    const lg = await device(() => { window.PalmSystem = {}; });
    check('LG detected, BACK is 461, <video> engine', await lg.evaluate(() => QP.platforms.current().name === 'webos' && QP.platforms.current().createEngine() instanceof QP.HtmlVideoEngine) && await map(lg, 461) === 'BACK' && await map(lg, 10009) === null);
    check('LG and a PC ask for HLS by default, a Samsung for TS', await lg.evaluate(() => QP.platforms.current().liveFormat) === 'm3u8' && await page.evaluate(() => QP.platforms.current().liveFormat) === 'm3u8' && samsungFmt === 'ts');
    const info = JSON.parse(require('fs').readFileSync(path.join(__dirname, '..', 'app', 'appinfo.json'), 'utf8'));
    const appFile = f => require('fs').existsSync(path.join(__dirname, '..', 'app', f));
    check('LG manifest: id, files and version in step with Samsung', /^[a-z0-9.]+$/.test(info.id) && appFile(info.main) && appFile(info.icon) && appFile(info.largeIcon) &&
        require('fs').readFileSync(path.join(__dirname, '..', 'app', 'config.xml'), 'utf8').indexOf('version="' + info.version + '"') > 0 &&
        /^\d+\.\d+\.\d+$/.test(await page.evaluate(() => QP.version)) && require('../package.json').version === info.version);
    await lg.close();

    console.log(errors.length ? errors.join('\n') : 'NO PAGE ERRORS');
    await browser.close();
    console.log('done in ' + Math.round((Date.now() - T0) / 1000) + ' s');
    if (failed || errors.some(e => !/401/.test(e))) { console.log(failed + ' FAILED'); process.exit(1); }
})().catch(e => { console.error('SCRIPT ERROR', e); process.exit(1); });
