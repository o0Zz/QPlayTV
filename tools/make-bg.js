// Draws the backgrounds with headless Chrome. Run: node tools/make-bg.js
//   app/img/bg.jpg            black and gray, all year
//   app/img/bg-xmas.jpg       the same with a string of lights, snow and fir trees (December)
//   app/img/bg-halloween.jpg  bunting, smiling pumpkins and small bats: soft, for children too
//   app/img/bg-easter.jpg     pastel bunting, painted eggs in the grass
// The decorations stay on the edges (top strip, bottom corners): the middle belongs to the interface.
// The pictures are drawn here, not downloaded: no third-party image in the package.
const puppeteer = require('puppeteer-core');
const path = require('path');

const BASE = `<defs>
  <linearGradient id="base" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b2b30"/><stop offset=".5" stop-color="#131315"/><stop offset="1" stop-color="#020203"/></linearGradient>
  <radialGradient id="glow1" cx="18%" cy="8%" r="55%"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="glow2" cx="88%" cy="96%" r="45%"><stop offset="0" stop-color="#9aa0ad" stop-opacity=".10"/><stop offset="1" stop-color="#9aa0ad" stop-opacity="0"/></radialGradient>
  <linearGradient id="band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".055"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="band2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".045"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <radialGradient id="vig" cx="50%" cy="50%" r="75%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  <filter id="soft"><feGaussianBlur stdDeviation="1.2"/></filter>
</defs>
<rect width="1920" height="1080" fill="url(#base)"/>
<rect width="1920" height="1080" fill="url(#glow1)"/>
<rect width="1920" height="1080" fill="url(#glow2)"/>
<g filter="url(#soft)">
  <polygon points="-200,1080 620,0 1010,0 190,1080" fill="url(#band)"/>
  <polygon points="760,1080 1420,0 1560,0 900,1080" fill="url(#band2)"/>
  <polygon points="1380,1080 1920,260 1920,640 1640,1080" fill="url(#band)"/>
  <polygon points="1120,0 1300,0 1920,900 1920,1080 1860,1080" fill="#000" opacity=".16"/>
</g>
<rect width="1920" height="1080" fill="url(#vig)"/>`;

// Same numbers at every run: the pictures do not change when the script is run again
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const between = (a, b) => a + rnd() * (b - a);

// A line hanging in loops across the top, and the points where something hangs from it
function swag(loops, depth, perLoop) {
    const w = 1920 / loops, pts = [];
    let d = 'M0,0';
    for (let i = 0; i < loops; i++) {
        d += ' Q' + (i * w + w / 2) + ',' + depth * 2 + ' ' + (i + 1) * w + ',0';
        for (let j = 0; j < perLoop; j++) {
            const t = (j + 0.5) / perLoop;
            pts.push({ x: i * w + t * w, y: 2 * (1 - t) * t * depth * 2 });
        }
    }
    return { d, pts };
}

function xmas() {
    const line = swag(8, 26, 5), colors = ['#ff5a5f', '#ffd166', '#5ad17a', '#5ab4ff', '#ff8ad1'];
    let out = '<path d="' + line.d + '" fill="none" stroke="#1d3b2a" stroke-width="4"/>';
    line.pts.forEach((p, i) => {
        const c = colors[i % colors.length];
        out += '<circle cx="' + p.x + '" cy="' + (p.y + 15) + '" r="34" fill="' + c + '" opacity=".13" filter="url(#blur)"/>' +
            '<rect x="' + (p.x - 4) + '" y="' + (p.y - 1) + '" width="8" height="8" rx="2" fill="#2b2b30"/>' +
            '<ellipse cx="' + p.x + '" cy="' + (p.y + 17) + '" rx="9" ry="12" fill="' + c + '"/>' +
            '<ellipse cx="' + (p.x - 3) + '" cy="' + (p.y + 13) + '" rx="2.5" ry="4" fill="#fff" opacity=".55"/>';
    });
    // snow: small soft dots, denser at the bottom
    for (let i = 0; i < 90; i++) {
        const y = 1080 - Math.pow(rnd(), 1.8) * 900;
        out += '<circle cx="' + between(0, 1920) + '" cy="' + y + '" r="' + between(1.5, 4.5) + '" fill="#fff" opacity="' + between(0.10, 0.45).toFixed(2) + '"/>';
    }
    // snowy ground and fir trees in the two bottom corners
    out += '<path d="M0,1080 L0,1010 Q240,960 520,1040 Q640,1070 760,1080 Z" fill="#e9eef5" opacity=".16"/>' +
        '<path d="M1920,1080 L1920,990 Q1650,940 1380,1030 Q1260,1068 1160,1080 Z" fill="#e9eef5" opacity=".16"/>';
    const fir = (x, base, h, o) => {
        let t = '<g opacity="' + o + '"><rect x="' + (x - 6) + '" y="' + (base - 16) + '" width="12" height="18" fill="#3b2a1e"/>';
        for (let k = 0; k < 3; k++) {
            const top = base - h + k * h * 0.24, bottom = base - 14 - (2 - k) * h * 0.20, half = h * (0.20 + k * 0.09);
            t += '<polygon points="' + x + ',' + top + ' ' + (x - half) + ',' + bottom + ' ' + (x + half) + ',' + bottom + '" fill="#1f5a3c"/>' +
                '<polygon points="' + x + ',' + top + ' ' + (x - half * 0.45) + ',' + (top + (bottom - top) * 0.5) + ' ' + (x + half * 0.45) + ',' + (top + (bottom - top) * 0.5) + '" fill="#eef3f8" opacity=".55"/>';
        }
        return t + '</g>';
    };
    out += fir(90, 1030, 200, 0.75) + fir(210, 1046, 130, 0.6) + fir(1820, 1016, 220, 0.75) + fir(1700, 1036, 140, 0.6) + fir(1590, 1052, 90, 0.5);
    out += '<polygon points="1820,778 1826,794 1843,794 1829,804 1835,820 1820,810 1805,820 1811,804 1797,794 1814,794" fill="#ffd166" opacity=".9"/>';
    return out;
}

function bunting(colors, opacity) {
    const line = swag(6, 22, 6);
    let out = '<path d="' + line.d + '" fill="none" stroke="#6b6b75" stroke-width="3"/>';
    line.pts.forEach((p, i) => {
        out += '<polygon points="' + (p.x - 17) + ',' + p.y + ' ' + (p.x + 17) + ',' + p.y + ' ' + p.x + ',' + (p.y + 36) + '" fill="' + colors[i % colors.length] + '" opacity="' + opacity + '"/>';
    });
    return out;
}

function halloween() {
    let out = '<rect width="1920" height="1080" fill="url(#warm)"/>' + bunting(['#f08a24', '#7b4bc4', '#f2b134'], 0.85);
    for (let i = 0; i < 40; i++) {
        out += '<circle cx="' + between(0, 1920) + '" cy="' + between(60, 330) + '" r="' + between(1, 2.6) + '" fill="#ffe9b0" opacity="' + between(0.12, 0.4).toFixed(2) + '"/>';
    }
    const bat = (x, y, s) => '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')" fill="#6a4fa8" opacity=".9">' +
        '<path d="M0,0 C-8,-14 -24,-16 -44,-6 C-36,-4 -34,4 -36,12 C-28,6 -22,8 -18,16 C-14,8 -6,8 0,14 C6,8 14,8 18,16 C22,8 28,6 36,12 C34,4 36,-4 44,-6 C24,-16 8,-14 0,0 Z"/>' +
        '<polygon points="-7,-6 -5,-16 -1,-8"/><polygon points="7,-6 5,-16 1,-8"/></g>';
    out += bat(880, 250, 0.9) + bat(1010, 216, 0.6) + bat(760, 228, 0.5);
    // a smiling pumpkin: round, friendly eyes, no teeth
    const pumpkin = (x, y, s) => '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
        '<ellipse cx="0" cy="66" rx="92" ry="14" fill="#000" opacity=".35"/>' +
        '<path d="M-6,-62 Q-2,-86 16,-90 L22,-78 Q10,-76 8,-60 Z" fill="#4c7a3a"/>' +
        '<ellipse cx="-44" cy="0" rx="42" ry="62" fill="#e8791c"/><ellipse cx="44" cy="0" rx="42" ry="62" fill="#e8791c"/>' +
        '<ellipse cx="-20" cy="0" rx="40" ry="66" fill="#f28a22"/><ellipse cx="20" cy="0" rx="40" ry="66" fill="#f28a22"/>' +
        '<ellipse cx="0" cy="0" rx="30" ry="68" fill="#f79a2e"/>' +
        '<circle cx="-28" cy="-12" r="11" fill="#3a1d05"/><circle cx="28" cy="-12" r="11" fill="#3a1d05"/>' +
        '<circle cx="-24" cy="-16" r="3.5" fill="#fff"/><circle cx="32" cy="-16" r="3.5" fill="#fff"/>' +
        '<path d="M-34,16 Q0,52 34,16 Q0,34 -34,16 Z" fill="#3a1d05"/>' +
        '<circle cx="-50" cy="12" r="8" fill="#ff6b3d" opacity=".35"/><circle cx="50" cy="12" r="8" fill="#ff6b3d" opacity=".35"/></g>';
    out += pumpkin(120, 960, 1) + pumpkin(270, 1000, 0.62) + pumpkin(1790, 950, 1.05) + pumpkin(1640, 1000, 0.6);
    return out;
}

function easter() {
    let out = '<rect width="1920" height="1080" fill="url(#spring)"/>' + bunting(['#f7a8c4', '#a8d8f0', '#f6e08a', '#b6e3b0', '#c9b6f0'], 0.8);
    const grass = (x0, x1, y) => {
        let g = '';
        for (let x = x0; x < x1; x += 9) {
            const h = between(26, 62), lean = between(-10, 10);
            g += '<path d="M' + x + ',' + y + ' Q' + (x + lean) + ',' + (y - h * 0.6) + ' ' + (x + lean * 1.6) + ',' + (y - h) + ' Q' + (x + lean + 5) + ',' + (y - h * 0.5) + ' ' + (x + 8) + ',' + y + ' Z" fill="' + (rnd() > 0.5 ? '#3f8f4a' : '#56a85c') + '" opacity=".8"/>';
        }
        return g;
    };
    const egg = (x, y, s, c1, c2, turn) => '<g transform="translate(' + x + ',' + y + ') rotate(' + turn + ') scale(' + s + ')">' +
        '<path id="e" d="M0,-58 C30,-58 44,-12 44,14 C44,42 24,58 0,58 C-24,58 -44,42 -44,14 C-44,-12 -30,-58 0,-58 Z" fill="' + c1 + '"/>' +
        '<path d="M-41,-6 Q-20,-20 0,-6 Q20,8 41,-6 L43,10 Q20,24 0,10 Q-20,-4 -43,10 Z" fill="' + c2 + '"/>' +
        '<circle cx="-18" cy="30" r="6" fill="' + c2 + '"/><circle cx="2" cy="36" r="6" fill="' + c2 + '"/><circle cx="22" cy="30" r="6" fill="' + c2 + '"/>' +
        '<ellipse cx="-14" cy="-32" rx="7" ry="12" fill="#fff" opacity=".35"/></g>';
    const flower = (x, y, c) => {
        let f = '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y + 46) + '" stroke="#3f8f4a" stroke-width="4"/>';
        for (let k = 0; k < 5; k++) {
            const a = k * Math.PI * 2 / 5;
            f += '<circle cx="' + (x + Math.cos(a) * 11) + '" cy="' + (y + Math.sin(a) * 11) + '" r="8" fill="' + c + '"/>';
        }
        return f + '<circle cx="' + x + '" cy="' + y + '" r="6" fill="#f6d24a"/>';
    };
    out += flower(330, 978, '#f7a8c4') + flower(396, 1000, '#fff') + flower(1560, 990, '#c9b6f0') + flower(1500, 1010, '#fff');
    out += egg(100, 992, 1, '#f7a8c4', '#fff', -10) + egg(210, 1010, 0.8, '#a8d8f0', '#f6e08a', 12) + egg(1810, 986, 1.05, '#c9b6f0', '#fff', 10) + egg(1700, 1008, 0.82, '#f6e08a', '#f7a8c4', -14);
    out += grass(0, 470, 1086) + grass(1430, 1920, 1086);
    return out;
}

const EXTRA_DEFS = `<defs>
  <filter id="blur"><feGaussianBlur stdDeviation="10"/></filter>
  <radialGradient id="warm" cx="50%" cy="110%" r="80%"><stop offset="0" stop-color="#f08a24" stop-opacity=".22"/><stop offset="1" stop-color="#f08a24" stop-opacity="0"/></radialGradient>
  <radialGradient id="spring" cx="50%" cy="110%" r="80%"><stop offset="0" stop-color="#7fd08a" stop-opacity=".16"/><stop offset="1" stop-color="#7fd08a" stop-opacity="0"/></radialGradient>
</defs>`;

const svg = extra => '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">' + BASE + EXTRA_DEFS + extra + '</svg>';

const PICTURES = { 'bg.jpg': '', 'bg-xmas.jpg': xmas(), 'bg-halloween.jpg': halloween(), 'bg-easter.jpg': easter() };

(async () => {
    const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    for (const name of Object.keys(PICTURES)) {
        await page.setContent('<body style="margin:0;background:#000">' + svg(PICTURES[name]) + '</body>');
        const out = path.join(__dirname, '..', 'app', 'img', name);
        await page.screenshot({ path: out, type: 'jpeg', quality: 86 });
        console.log('written', out);
    }
    await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
