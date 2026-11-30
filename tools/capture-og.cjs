// Makes site/og.jpg (1200x630): the picture chat apps and social sites show when someone shares
// the website's link. It is the site's own hero, tightened to fit.
//
// 1. Serve the site:  python -m http.server 4173 --directory site
// 2. From the EveMachine source folder (it has Electron installed), run:
//      npx electron ..\EveMachine-releases\tools\capture-og.cjs ..\EveMachine-releases\site\og.jpg
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const OUT = process.argv[process.argv.length - 1];
const URL = 'http://localhost:4173/';
const CSS = `
  ::-webkit-scrollbar { display: none; }
  .nav, .cta, .hero .meta, .ticker { display: none !important; }
  .reveal { opacity: 1 !important; transform: none !important; transition: none !important; }
  .hero { padding-top: 38px !important; }
  .hero .logo { width: 68px !important; height: 68px !important; margin-bottom: 16px !important; animation: none !important; }
  .hero h1 { font-size: 66px !important; max-width: none !important; margin: 14px auto 14px !important; }
  .hero .lead { font-size: 21px !important; max-width: 780px !important; margin-bottom: 0 !important; }
  .hero-shot { margin-top: 36px !important; max-width: 1040px !important; }
  .hero-shot .window { transform: none !important; }
`;

app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.setPath('userData', fs.mkdtempSync(path.join(require('os').tmpdir(), 'evemachine-og-')));

app.whenReady().then(async () => {
  try {
    const win = new BrowserWindow({ width: 1200, height: 630, show: false, useContentSize: true, backgroundColor: '#05070d' });
    win.setContentSize(1200, 630);
    await win.loadURL(URL);
    await win.webContents.insertCSS(CSS);
    await new Promise((r) => setTimeout(r, 2500));
    const img = await win.webContents.capturePage({ x: 0, y: 0, width: 1200, height: 630 });
    fs.writeFileSync(OUT, img.resize({ width: 1200, height: 630, quality: 'best' }).toJPEG(86));
  } catch (e) {
    console.error(e);
  }
  app.quit();
});
