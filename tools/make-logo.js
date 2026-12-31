// Draws the QPlayTV logo with headless Chrome. Run: node tools/make-logo.js
//   app/icon.png      512x512, the application icon shown by a Samsung TV
//   app/img/icon-80.png, icon-130.png   the same, at the two sizes an LG TV asks for
//   android/.../icon.png (192x192, the mark alone on a transparent background) and banner.png (320x180), for Android TV and Fire TV
//   app/img/logo.png  mark + name on a transparent background, drawn at twice the displayed size (440x120). The mark is the Q of the name.
// Drawn here, not downloaded: no third-party artwork in the package.
const puppeteer = require('puppeteer-core');
const path = require('path');

const DEFS = `<defs>
  <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset=".5" stop-color="#ec4899"/><stop offset="1" stop-color="#f59e0b"/></linearGradient>
  <linearGradient id="gt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ec4899"/><stop offset="1" stop-color="#f59e0b"/></linearGradient>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2a31"/><stop offset="1" stop-color="#0a0a0c"/></linearGradient>
</defs>`;

// The mark on a 120x120 grid: a Q whose bowl holds a play triangle
const MARK = `<circle cx="56" cy="56" r="38" fill="none" stroke="url(#g)" stroke-width="15"/>
<line x1="84" y1="84" x2="99" y2="99" stroke="#f59e0b" stroke-width="15" stroke-linecap="round"/>
<polygon points="46,38 46,74 76,56" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>`;

const ICON = size => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">${DEFS}
<rect width="512" height="512" fill="url(#bg)"/>
<g transform="translate(76,76) scale(3)">${MARK}</g></svg>`;

const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="240" viewBox="0 0 440 120">${DEFS}
${MARK}
<text x="116" y="82" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="74" font-weight="700" letter-spacing="-1">
<tspan fill="#ffffff">Play</tspan><tspan fill="url(#gt)" font-weight="400">TV</tspan></text></svg>`;

// A Fire TV draws the icon of an application that does not come from its store as a square in the middle of
// a wide grey tile, whatever the banner: a background of its own would show as a dark square between two
// grey bands (seen on a Fire TV Stick, Fire OS 7). So the mark alone, as large as the square allows, on nothing.
const ICON_TV = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 512 512">${DEFS}
<g transform="translate(10,10) scale(4.2)">${MARK}</g></svg>`;

// Android TV shows a 320x180 banner on its home screen, not the icon
const BANNER = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">${DEFS}
<rect width="320" height="180" fill="url(#bg)"/>
<g transform="translate(22,45) scale(0.63)">${LOGO.replace(/^<svg[^>]*>/, '').replace('</svg>', '').replace(DEFS, '')}</g></svg>`;

(async () => {
    const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
    const page = await browser.newPage();
    const shot = async (svg, w, h, file, transparent) => {
        await page.setViewport({ width: w, height: h });
        await page.setContent('<body style="margin:0;background:transparent">' + svg + '</body>');
        await page.screenshot({ path: path.join(__dirname, '..', 'app', file), type: 'png', omitBackground: transparent });
        console.log('written', file);
    };
    await shot(ICON(512), 512, 512, 'icon.png', false);          // Samsung
    await shot(ICON(80), 80, 80, 'img/icon-80.png', false);       // LG, appinfo.json "icon"
    await shot(ICON(130), 130, 130, 'img/icon-130.png', false);   // LG, appinfo.json "largeIcon"
    await shot(LOGO, 880, 240, 'img/logo.png', true);
    await shot(ICON_TV, 192, 192, '../android/app/src/main/res/mipmap-xxxhdpi/icon.png', true);       // Android, Fire TV
    await shot(BANNER, 320, 180, '../android/app/src/main/res/drawable-xhdpi/banner.png', false);     // Android TV home screen
    await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
