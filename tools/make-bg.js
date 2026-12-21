// Draws app/img/bg.jpg, the black and gray background, with headless Chrome. Run: node tools/make-bg.js
// The picture is drawn here, not downloaded: no third-party image in the package.
const puppeteer = require('puppeteer-core');
const path = require('path');

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
<defs>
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
<rect width="1920" height="1080" fill="url(#vig)"/>
</svg>`;

(async () => {
    const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    await page.setContent('<body style="margin:0;background:#000">' + SVG + '</body>');
    const out = path.join(__dirname, '..', 'app', 'img', 'bg.jpg');
    await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
    await browser.close();
    console.log('written', out);
})().catch(e => { console.error(e); process.exit(1); });
