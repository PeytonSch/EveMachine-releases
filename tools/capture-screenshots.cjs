// Captures the website's screenshots (site/screenshots/) from Eve Machine's demo mode, which shows
// made-up characters, so no real account appears.
//
// 1. In the EveMachine source folder, start the web build:  npx vite --port=3002 --strictPort
// 2. From that same folder (it has Electron installed), run:
//      npx electron ..\EveMachine-releases\tools\capture-screenshots.cjs ..\EveMachine-releases\site\screenshots
//    Options, before the output folder:
//      --only=overview,flow     shoot only these (a shot's own name; the shots it builds on run too)
//      --preview=<folder>       also write small JPEGs and a sizes.json there, to look them over
// 3. Look at the new images before committing them, and update the width/height attributes in
//    site/index.html if a crop changed size (sizes.json lists them). Progress goes to capture.log
//    in the preview folder, or next to the output folder.
//
// The window is 1440x900 rendered at 2x. Whole-window shots are saved 1920px wide; crops keep
// their 2x pixels (up to 1800px wide). Everything is WebP. The whole run takes about ten minutes.
//
// Views are opened through the app's own Search views palette, by the ids in
// src/services/viewSearch.ts, so a renamed tab does not break this. Many crops are rectangles in
// window pixels: after a layout change in the app, check those and adjust them here.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const opt = (name) => { const a = args.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : ''; };
const OUT = args[args.length - 1];
const ONLY = opt('only') ? opt('only').split(',') : null;
const PREVIEW = opt('preview');
const URL = 'http://localhost:3002/';
const W = 1440, H = 900;
const FULL_WIDTH = 1920, CROP_MAX = 1800, QUALITY = 0.82;
const LOG = path.join(PREVIEW || path.dirname(OUT), 'capture.log');
const log = (...a) => fs.appendFileSync(LOG, a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ') + '\n');

app.commandLine.appendSwitch('force-device-scale-factor', '2');
// A fresh, throwaway profile, so the app starts in demo mode with nothing of yours in it.
app.setPath('userData', fs.mkdtempSync(path.join(require('os').tmpdir(), 'evemachine-shots-')));

const BUILD_LIST = 'Sabre 10\nHammerhead II 50\nScourge Fury Heavy Missile 5000';
const SHOPPING_LIST = 'Tritanium 2500000\nMexallon 180000\nNocxium 12000\nRobotics 400\nCoolant 5625\nMechanical Parts 3000\nHammerhead II 20';
const TOOL_CLOSERS = '[aria-label="Close Mining"],[aria-label="Close Combat"],[aria-label="Close Chat"],[aria-label="Close Local Intel"]';
const CLOSE_TOOLS = `(() => { document.querySelectorAll('${TOOL_CLOSERS}').forEach(b => b.click()); return true; })()`;
// Multi build: clicks every "Build" switch in the build-or-buy table.
const ALL_BUILD = `(() => { [...document.querySelectorAll('button')].filter(b => b.offsetParent !== null && b.innerText.trim() === 'Build').forEach(b => b.click()); return true; })()`;
const ZOOM_IN = `(() => { const b = [...document.querySelectorAll('button[aria-label="Zoom in"]')].find(b => b.offsetParent !== null); if (b) b.click(); return !!b; })()`;

// Each shot: `file` (also its name for --only), the `steps` that set the screen up, and what to
// save: the whole window (unless `full: false`) and any `crops`. A crop is an element (`sel`), the
// panel under a heading (`text`, optionally only its top `maxH` pixels) or a rectangle in window
// pixels (`rect: [x, y, w, h]`).
// Steps:  { view: id }          open a tab, view or floating tool through Search views
//         { click: 'Text' }     click the first button or tab whose text is (or starts with) this
//         { fill: [selector, text] }   type into a text box
//         { scroll: px }        scroll the biggest scrolling area to this offset
//         { wait: ms }          { js: 'code' }
//         { size: [w, h] }      resize the window (it goes back to 1440x900 for the next shot)
const SHOTS = [
  { file: 'overview', steps: [{ view: 'tab:overview' }, { wait: 2500 }] },
  {
    file: 'overview-tall', steps: [{ size: [1440, 2700] }, { view: 'tab:overview' }, { wait: 3500 }],
    crops: [
      { file: 'overview-attention', rect: [243, 300, 774, 600] },
      { file: 'overview-upcoming', rect: [1033, 300, 380, 440] },
      { file: 'overview-market', text: 'Market report', maxH: 420 },
    ],
  },
  { file: 'characters', full: false, steps: [{ view: 'tab:characters' }, { wait: 2500 }], crops: [{ file: 'characters-cards', rect: [240, 100, 1186, 352] }] },
  { file: 'assets', steps: [{ view: 'view:assets:inventory' }, { wait: 2500 }], crops: [{ file: 'assets-crop', rect: [228, 356, 1000, 480] }] },
  { file: 'networth', steps: [{ view: 'view:journal:networth' }, { wait: 3000 }] },
  {
    file: 'networth-tall', steps: [{ size: [1440, 2300] }, { view: 'view:journal:networth' }, { wait: 3500 }],
    crops: [
      { file: 'nw-calendar', text: 'Day by day' },
      { file: 'nw-holdings', text: 'Biggest holdings', maxH: 320 },
      { file: 'nw-liquid', text: 'How quickly it turns into ISK', maxH: 320 },
    ],
  },
  { file: 'planner', steps: [{ view: 'view:industry:planner' }, { wait: 14000 }] },
  { file: 'pipeline', steps: [{ view: 'view:stockpiles:dashboard' }, { wait: 5000 }] },
  { file: 'multibuild', steps: [{ view: 'view:industry:multi' }, { wait: 1500 }, { fill: ['textarea', BUILD_LIST] }, { wait: 14000 }] },
  // Sets every component to Build (a few rounds, as their own components then appear) and turns
  // the plan into a pipeline, so the chain shot below has a deep chain to show.
  {
    file: 'pipeline-made', full: false, needs: 'multibuild',
    steps: [{ js: ALL_BUILD }, { wait: 2500 }, { js: ALL_BUILD }, { wait: 2500 }, { js: ALL_BUILD }, { wait: 2500 }, { click: 'Create pipeline' }, { wait: 5000 }],
  },
  { file: 'chain', full: false, needs: 'pipeline-made', steps: [{ view: 'tab:stockpiles' }, { wait: 1500 }, { click: 'Full chain' }, { wait: 6000 }] },
  { file: 'flow', needs: 'chain', steps: [{ click: 'Bottom-up flow' }, { wait: 7000 }] },
  // The same flow zoomed in until the job cards can be read, cropped to the canvas.
  {
    file: 'flow-zoomed', full: false, needs: 'flow',
    steps: [{ js: ZOOM_IN }, { wait: 700 }, { js: ZOOM_IN }, { wait: 700 }, { js: ZOOM_IN }, { wait: 3000 }],
    crops: [{ file: 'flow-close', rect: [234, 494, 1190, 372] }],
  },
  { file: 'recommended', steps: [{ view: 'view:industry:recommendations' }, { wait: 10000 }] },
  { file: 'market', steps: [{ view: 'view:market:feed' }, { wait: 8000 }] },
  { file: 'item', steps: [{ view: 'view:market:history' }, { wait: 8000 }], crops: [{ file: 'item-trading', rect: [244, 340, 774, 318] }] },
  { file: 'orders', steps: [{ view: 'view:market:orders' }, { wait: 7000 }], crops: [{ file: 'orders-crop', rect: [228, 234, 744, 390] }] },
  {
    file: 'hubs', steps: [{ view: 'view:market:lookupHubs' }, { wait: 1500 }, { fill: ['textarea', SHOPPING_LIST] }, { wait: 12000 }],
    crops: [{ file: 'hubs-cards', rect: [228, 262, 1200, 282] }],
  },
  { file: 'mining', full: false, steps: [{ view: 'view:mining:ledger' }, { wait: 6000 }], crops: [{ file: 'mining-fuel', rect: [258, 200, 570, 274] }] },
  { file: 'mining-tall', steps: [{ size: [1440, 2300] }, { view: 'view:mining:ledger' }, { wait: 16000 }], crops: [{ file: 'mining-ledger', rect: [240, 654, 786, 314] }] },
  { file: 'mining-rate', steps: [{ size: [1440, 1900] }, { view: 'view:mining:rate' }, { wait: 6000 }], crops: [{ file: 'mining-live', rect: [258, 762, 560, 420] }] },
  { file: 'pi-chain', steps: [{ size: [1440, 1300] }, { view: 'view:planetary:chain' }, { wait: 4000 }], crops: [{ file: 'pi-chain-crop', rect: [258, 470, 1140, 600] }] },
  { file: 'combat', steps: [{ view: 'tab:combat' }, { wait: 1500 }, { click: 'Live' }, { wait: 4000 }] },
  {
    file: 'combat-site', steps: [{ size: [1440, 2300] }, { view: 'tab:combat' }, { wait: 1500 }, { click: 'Site' }, { wait: 5000 }],
    crops: [{ file: 'combat-report', rect: [258, 706, 760, 314] }],
  },
  { file: 'missions', steps: [{ view: 'view:missions:cheat_sheet' }, { wait: 4000 }], crops: [{ file: 'missions-crop', rect: [580, 456, 600, 430] }] },
  { file: 'hauling', steps: [{ view: 'tab:hauling' }, { wait: 5000 }], crops: [{ file: 'hauling-map', rect: [686, 60, 700, 560] }] },
  { file: 'mail', steps: [{ view: 'view:social:mail' }, { wait: 3000 }], crops: [{ file: 'mail-crop', rect: [240, 100, 780, 350] }] },
  { file: 'chat', steps: [{ view: 'view:social:chat' }, { wait: 3500 }], crops: [{ file: 'chat-crop', rect: [240, 100, 780, 380] }] },
  { file: 'projects', steps: [{ view: 'view:social:projects' }, { wait: 3500 }], crops: [{ file: 'projects-crop', rect: [240, 168, 790, 420] }] },
  // The floating tools, one at a time (they open on top of each other). `keepTools` stops the
  // tidy-up from closing the one being shot.
  {
    file: 'tool-mining-shot', full: false, keepTools: true,
    steps: [{ view: 'tab:overview' }, { wait: 1000 }, { js: CLOSE_TOOLS }, { view: 'tool:mining' }, { wait: 5000 }],
    crops: [{ file: 'tool-mining', sel: '[role="dialog"][aria-label="Mining"]' }],
  },
  {
    file: 'tool-combat-shot', full: false, keepTools: true,
    steps: [{ js: CLOSE_TOOLS }, { wait: 500 }, { view: 'tool:combat' }, { wait: 5000 }],
    crops: [{ file: 'tool-combat', sel: '[role="dialog"][aria-label="Combat"]' }],
  },
  {
    file: 'tool-chat-shot', full: false, keepTools: true,
    steps: [{ js: CLOSE_TOOLS }, { wait: 500 }, { view: 'tool:chat' }, { wait: 5000 }],
    crops: [{ file: 'tool-chat', sel: '[role="dialog"][aria-label="Chat"]' }],
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Closes the start-up disclaimer, toasts and (unless a shot wants them) the floating tools.
const tidy = (keepTools) => `(() => {
  [...document.querySelectorAll('button')].filter(b => b.innerText.trim() === 'I understand').forEach(b => b.click());
  document.querySelectorAll('[aria-label="Dismiss notification"]').forEach(b => b.click());
  ${keepTools ? '' : `document.querySelectorAll('${TOOL_CLOSERS}').forEach(b => b.click());`}
  return true;
})()`;
const openView = (id, title) => `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }));
  await wait(300);
  const input = document.querySelector('input[aria-label="Search views"]');
  if (!input) return 'no palette';
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(title)});
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await wait(300);
  const row = document.getElementById(${JSON.stringify('view-search-' + id)});
  if (!row) { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no row'; }
  row.click();
  return 'ok';
})()`;
const clickText = (label) => `(() => {
  const want = ${JSON.stringify(label)};
  const all = [...document.querySelectorAll('button, [role="tab"]')].filter(b => b.offsetParent !== null);
  const text = (b) => b.innerText.replace(/\\s+/g, ' ').trim();
  const b = all.find(b => text(b) === want) || all.find(b => text(b).startsWith(want));
  if (b) b.click();
  return !!b;
})()`;
const fill = (sel, value) => `(() => {
  const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.offsetParent !== null);
  if (!el) return false;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
})()`;
const scrollTo = (y) => `(() => {
  let best = null, area = 0;
  for (const el of document.querySelectorAll('main *, main')) {
    if (el.scrollHeight <= el.clientHeight + 40) continue;
    const o = getComputedStyle(el).overflowY;
    if (o !== 'auto' && o !== 'scroll') continue;
    const a = el.clientWidth * el.clientHeight;
    if (a > area) { area = a; best = el; }
  }
  if (best) best.scrollTop = ${y};
  return !!best;
})()`;
const rectOf = (sel) => `(() => {
  const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
})()`;
// The bordered panel around a heading: its nearest ancestor with a border on every side.
const panelOf = (text, maxH) => `(() => {
  const want = ${JSON.stringify(text)};
  const own = (el) => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').replace(/\\s+/g, ' ').trim();
  let el = [...document.querySelectorAll('main *')].find(e => e.offsetParent !== null && own(e) === want);
  if (!el) return null;
  for (el = el.parentElement; el; el = el.parentElement) {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (parseFloat(cs.borderTopWidth) > 0 && parseFloat(cs.borderLeftWidth) > 0 && r.width >= 280 && r.height >= 100) {
      const h = ${maxH || 0} ? Math.min(r.height, ${maxH || 0}) : r.height;
      return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(h) };
    }
  }
  return null;
})()`;

// Electron's own image type only writes PNG and JPEG: a hidden page's canvas makes the WebP.
async function toWebp(conv, image, maxWidth) {
  const size = image.getSize();
  const scaled = size.width > maxWidth ? image.resize({ width: maxWidth, quality: 'best' }) : image;
  const dataUrl = 'data:image/png;base64,' + scaled.toPNG().toString('base64');
  const b64 = await conv.webContents.executeJavaScript(`(async () => {
    const img = new Image(); img.src = ${JSON.stringify(dataUrl)}; await img.decode();
    const c = new OffscreenCanvas(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0);
    const blob = await c.convertToBlob({ type: 'image/webp', quality: ${QUALITY} });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(s);
  })()`);
  return { data: Buffer.from(b64, 'base64'), size: scaled.getSize() };
}

app.whenReady().then(async () => {
  const sizes = {};
  try {
    fs.mkdirSync(OUT, { recursive: true });
    if (PREVIEW) fs.mkdirSync(PREVIEW, { recursive: true });
    const conv = new BrowserWindow({ show: false, width: 200, height: 200 });
    await conv.loadURL('about:blank');
    const win = new BrowserWindow({ width: W, height: H, show: false, useContentSize: true, enableLargerThanScreen: true, backgroundColor: '#0b0e14' });
    win.setContentSize(W, H);
    // The demo pilots borrow real character IDs: show EVE's default portrait instead.
    win.webContents.session.webRequest.onBeforeRequest({ urls: ['https://images.evetech.net/characters/*'] }, (d, cb) => {
      if (/\/characters\/1\//.test(d.url)) return cb({});
      cb({ redirectURL: d.url.replace(/\/characters\/\d+\//, '/characters/1/') });
    });
    const run = (code) => win.webContents.executeJavaScript(code);
    win.loadURL(URL).catch((e) => log('load err', e.message));
    await sleep(9000);
    await run(tidy(false));
    await sleep(500);
    const entries = await run(`import('/src/services/viewSearch.ts').then(m => m.VIEW_ENTRIES.map(e => ({ id: e.id, title: e.title })))`);
    const titles = Object.fromEntries(entries.map((e) => [e.id, e.title]));

    async function save(name, image, maxWidth) {
      const { data, size } = await toWebp(conv, image, maxWidth);
      fs.writeFileSync(path.join(OUT, name + '.webp'), data);
      sizes[name] = [size.width, size.height, Math.round(data.length / 1024)];
      if (PREVIEW) fs.writeFileSync(path.join(PREVIEW, name + '.jpg'), image.resize({ width: Math.min(1200, image.getSize().width), quality: 'good' }).toJPEG(72));
      log('saved', name, sizes[name]);
    }

    // --only keeps the named shots and the ones they build on (those run, but save nothing).
    const byFile = Object.fromEntries(SHOTS.map((s) => [s.file, s]));
    const wanted = new Set();
    const want = (f) => { if (!byFile[f] || wanted.has(f)) return; wanted.add(f); if (byFile[f].needs) want(byFile[f].needs); };
    (ONLY || SHOTS.map((s) => s.file)).forEach(want);

    for (const s of SHOTS) {
      if (!wanted.has(s.file)) continue;
      const keep = !ONLY || ONLY.includes(s.file);
      log('shot', s.file);
      let resized = false;
      for (const step of s.steps) {
        let res = true;
        if (step.size) { win.setContentSize(step.size[0], step.size[1]); resized = true; await sleep(800); }
        else if (step.view) { res = await run(openView(step.view, titles[step.view] || step.view)); await sleep(700); await run(tidy(s.keepTools)); }
        else if (step.click) res = await run(clickText(step.click));
        else if (step.fill) res = await run(fill(step.fill[0], step.fill[1]));
        else if (step.scroll !== undefined) res = await run(scrollTo(step.scroll));
        else if (step.js) res = await run(step.js);
        else if (step.wait) await sleep(step.wait);
        if (res !== true && res !== 'ok') log('  step failed', step, res);
      }
      await run(tidy(s.keepTools));
      await sleep(1200);
      if (keep && s.full !== false) await save(s.file, await win.webContents.capturePage(), FULL_WIDTH);
      for (const c of keep ? s.crops || [] : []) {
        const rect = c.rect ? { x: c.rect[0], y: c.rect[1], width: c.rect[2], height: c.rect[3] }
          : c.text ? await run(panelOf(c.text, c.maxH)) : await run(rectOf(c.sel));
        if (!rect) { log('  crop not found', c.file); continue; }
        await save(c.file, await win.webContents.capturePage(rect), CROP_MAX);
      }
      if (resized) { win.setContentSize(W, H); await sleep(800); }
    }
    if (PREVIEW) fs.writeFileSync(path.join(PREVIEW, 'sizes.json'), JSON.stringify(sizes));
    log('done');
  } catch (e) {
    log('error', e && e.stack);
  }
  app.quit();
});
