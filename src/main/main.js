'use strict';
const { app, BrowserWindow, ipcMain, screen, shell, dialog, session } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { loadConfig, isHttpUrl } = require('./config');
const { toUserMessage, UserError } = require('./errors');
const { ping } = require('./ping');
const feeds = require('./feeds');
const { Accounts } = require('./accounts');
const { Game } = require('./game');
const { probe, findInstalled } = require('./java');
const { requiredJavaMajor, pickJava } = require('./versions');

// Oyun dosyaları %APPDATA%/.abbysnexus altında; oyuncunun .minecraft klasörüne dokunulmaz.
const GAME_ROOT = (!app.isPackaged && process.env.NEXUS_HOME) || path.join(app.getPath('appData'), '.abbysnexus');
app.setPath('userData', path.join(GAME_ROOT, 'launcher'));
const RUNTIME_DIR = path.join(GAME_ROOT, 'runtime');
const LOG_DIR = path.join(GAME_ROOT, 'launcher', 'logs');

const APP_DIR = path.join(__dirname, '..', '..');
const { config, errors: configErrors } = loadConfig((!app.isPackaged && process.env.NEXUS_CONFIG_DIR) || APP_DIR);
if (app.isPackaged) config.devOfflineAccount = false; // release build'de çevrimdışı giriş tamamen kapalı

const INTRO = { w: 620, h: 370 }, FULL = { w: 1280, h: 760 }, MIN = { w: 1100, h: 660 };
const TOTAL_GB = os.totalmem() / 1024 ** 3;
const MAX_RAM = Math.max(2, Math.floor(TOTAL_GB * 0.75 * 2) / 2);

let win = null, store = null, accounts = null, grown = false;
const game = new Game({ root: GAME_ROOT, runtimeDir: RUNTIME_DIR, logDir: LOG_DIR });

function logLine(s) {
  try { fs.mkdirSync(LOG_DIR, { recursive: true }); fs.appendFileSync(path.join(LOG_DIR, 'launcher.log'), `[${new Date().toISOString()}] ${s}\n`); } catch {}
}

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });

function send(ch, payload) { if (win && !win.isDestroyed()) win.webContents.send(ch, payload); }

/** Tüm IPC çağrıları: hata asla fırlatılmaz, {ok,error} ile Türkçe mesaj döner. */
function handle(ch, fn) {
  ipcMain.handle(ch, async (e, ...args) => {
    if (!win || e.sender !== win.webContents) return { ok: false, error: 'Yetkisiz istek.' };
    try { return { ok: true, data: await fn(...args) }; }
    catch (err) { logLine(`${ch}: ${err && (err.stack || (err.ts ? JSON.stringify(err.ts) : err))}`); return { ok: false, error: toUserMessage(err), code: err && err.code }; }
  });
}

function settingsView() {
  return {
    maxRam: store.get('maxRam'), minRam: store.get('minRam'), jvmArgs: store.get('jvmArgs'), javaPath: store.get('javaPath'),
    set: store.get('set'), hasBg: !!store.get('bgImage'), playSeconds: store.get('playSeconds'), lastPlayed: store.get('lastPlayed'),
    lastNewsId: store.get('lastNewsId')
  };
}

async function initStore() {
  const { default: Store } = await import('electron-store');
  store = new Store({
    name: 'settings',
    defaults: {
      maxRam: Math.min(6, MAX_RAM), minRam: Math.min(4, MAX_RAM), jvmArgs: '-XX:+UseG1GC -XX:MaxGCPauseMillis=50', javaPath: '',
      set: { mini: false, boot: false, rp: true, full: true, news: true },
      bgImage: '', accounts: [], activeUuid: '', playSeconds: 0, lastPlayed: 0, lastNewsId: ''
    }
  });
  // sistem RAM'i değiştiyse sınırla
  if (store.get('maxRam') > MAX_RAM) store.set('maxRam', MAX_RAM);
  if (store.get('minRam') > store.get('maxRam')) store.set('minRam', store.get('maxRam'));
  accounts = new Accounts(store, config);
}

function createWindow() {
  win = new BrowserWindow({
    width: INTRO.w, height: INTRO.h, useContentSize: true, center: true, frame: false, resizable: false, maximizable: false,
    fullscreenable: false, show: false, backgroundColor: '#050506', title: "Abby's Nexus Launcher",
    icon: path.join(APP_DIR, 'build', 'icon.ico'),
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, devTools: !app.isPackaged }
  });
  win.setMenu(null);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
  win.webContents.on('before-input-event', (e, input) => {
    if (input.control && ['+', '-', '=', '0'].includes(input.key)) e.preventDefault();
    if (app.isPackaged && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i'))) e.preventDefault();
  });
  win.on('resize', applyZoom);
  win.on('closed', () => { win = null; });
  if (!app.isPackaged) {
    win.webContents.on('console-message', (e) => { const m = e.message || ''; if (e.level === 'error' || e.level === 3 || /error/i.test(m)) console.log('[renderer]', m); });
    if (process.env.NEXUS_SMOKE) smokeTest(process.env.NEXUS_SMOKE);
  }
}

/** Sadece geliştirme: NEXUS_SMOKE=<klasör> ile adım dosyasını (JSON: [{wait, js?, shot?}]) çalıştırır, ekran görüntüsü alır. */
function smokeTest(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const steps = process.env.NEXUS_SMOKE_STEPS ? JSON.parse(fs.readFileSync(process.env.NEXUS_SMOKE_STEPS, 'utf8'))
    : [{ wait: 1200, shot: 'intro' }, { wait: 1400, shot: 'intro2' }, { wait: 3900, shot: 'login' }];
  win.webContents.once('did-finish-load', async () => {
    for (const st of steps) {
      await new Promise(r => setTimeout(r, st.wait || 0));
      if (!win) return;
      try {
        if (st.js) console.log('[smoke] js', JSON.stringify(await win.webContents.executeJavaScript(st.js)));
        if (st.shot) {
          const [w, h] = win.getContentSize();
          fs.writeFileSync(path.join(dir, st.shot + '.png'), (await win.webContents.capturePage()).toPNG());
          console.log(`[smoke] shot ${st.shot} window=${w}x${h}`);
        }
      } catch (e) { console.log('[smoke] FAIL', e.message); }
    }
    if (!process.env.NEXUS_SMOKE_KEEP) app.quit();
  });
}

function applyZoom() {
  if (!win || !grown) return;
  const [w, h] = win.getContentSize();
  win.webContents.setZoomFactor(Math.min(w / FULL.w, h / FULL.h));
}

/** Açılış penceresini (620x370) merkezden büyüterek 1280x760 launcher'a dönüştürür. */
function growWindow() {
  return new Promise(resolve => {
    if (!win || grown) return resolve();
    const b = win.getContentBounds();
    const area = screen.getDisplayMatching(b).workArea;
    const k = Math.min(1, (area.width - 24) / FULL.w, (area.height - 24) / FULL.h);
    const tw = Math.round(FULL.w * k), th = Math.round(FULL.h * k);
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    let tx = Math.round(cx - tw / 2), ty = Math.round(cy - th / 2);
    tx = Math.max(area.x, Math.min(tx, area.x + area.width - tw));
    ty = Math.max(area.y, Math.min(ty, area.y + area.height - th));
    win.setResizable(true);
    win.setMinimumSize(1, 1);
    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // ≈ cubic-bezier(.65,0,.25,1)
    const start = Date.now(), dur = 760, delay = 120;
    const lerp = (a, z, t) => Math.round(a + (z - a) * t);
    const tick = () => {
      if (!win) return resolve();
      const t = Math.min(1, Math.max(0, (Date.now() - start - delay) / dur)), e = ease(t);
      win.setContentBounds({ x: lerp(b.x, tx, e), y: lerp(b.y, ty, e), width: lerp(b.width, tw, e), height: lerp(b.height, th, e) });
      if (t < 1) return setTimeout(tick, 1000 / 60);
      grown = true;
      win.setMinimumSize(Math.min(MIN.w, tw), Math.min(MIN.h, th));
      win.setAspectRatio(FULL.w / FULL.h);
      win.setContentBounds({ x: tx, y: ty, width: tw, height: th });
      applyZoom();
      resolve();
    };
    tick();
  });
}

// ---------- güncelleme ----------
let updaterStarted = false;
function startUpdater() {
  if (updaterStarted) return; updaterStarted = true;
  const ev = (type, extra) => send('updater:event', { type, ...extra });
  if (!app.isPackaged || process.env.PORTABLE_EXECUTABLE_DIR) {
    // Geliştirmede ve portable sürümde otomatik güncelleme yok
    setTimeout(() => ev('none', { version: app.getVersion(), reason: app.isPackaged ? 'portable' : 'dev' }), 400);
    return;
  }
  const { autoUpdater } = require('electron-updater');
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  let settled = false;
  const timeout = setTimeout(() => { if (!settled) { settled = true; ev('none', { version: app.getVersion(), reason: 'timeout' }); } }, 20000);
  autoUpdater.on('update-available', i => { settled = true; clearTimeout(timeout); ev('available', { version: i.version }); });
  autoUpdater.on('update-not-available', () => { if (settled) return; settled = true; clearTimeout(timeout); ev('none', { version: app.getVersion() }); });
  autoUpdater.on('download-progress', p => ev('progress', { percent: p.percent }));
  autoUpdater.on('update-downloaded', i => {
    ev('downloaded', { version: i.version });
    setTimeout(() => autoUpdater.quitAndInstall(true, true), 900);
  });
  autoUpdater.on('error', err => {
    logLine(`updater: ${String((err && err.message) || err).split('\n')[0].slice(0, 300)}`);
    if (settled && game.state === 'idle') return; settled = true; clearTimeout(timeout);
    ev('none', { version: app.getVersion(), reason: 'error' });
  });
  autoUpdater.checkForUpdates().catch(() => {});
}

// ---------- IPC ----------
function registerIpc() {
  handle('app:init', () => ({
    version: app.getVersion(), isPackaged: app.isPackaged, configErrors,
    config: {
      serverName: config.serverName, serverHost: config.serverHost, serverPort: config.serverPort, minecraftVersion: config.minecraftVersion,
      hasClientId: !!config.azureClientId,
      links: { web: !!config.websiteUrl, discord: !!config.discordUrl, youtube: !!config.youtubeUrl, instagram: !!config.instagramUrl, tiktok: !!config.tiktokUrl }
    },
    canOffline: accounts.canOffline(),
    accounts: accounts.list(), active: accounts.active(),
    settings: settingsView(),
    system: { totalGB: TOTAL_GB, maxRam: MAX_RAM, javaMajor: safeMajor() },
    gameDir: GAME_ROOT
  }));

  handle('updater:check', () => { startUpdater(); return true; });
  handle('win:grow', () => growWindow());
  handle('win:minimize', () => { win.minimize(); return true; });
  handle('win:close', () => { app.quit(); return true; });
  handle('sys:mem', () => ({ totalGB: TOTAL_GB, freeGB: os.freemem() / 1024 ** 3, maxRam: MAX_RAM }));

  handle('auth:login', () => accounts.loginMicrosoft());
  handle('auth:offline', name => accounts.loginOffline(String(name || '').trim()));
  handle('auth:switch', uuid => accounts.switchTo(String(uuid)));
  handle('auth:logout', uuid => ({ active: accounts.logout(String(uuid)), accounts: accounts.list() }));
  handle('auth:list', () => ({ active: accounts.active(), accounts: accounts.list() }));
  handle('auth:skin', async url => {
    if (typeof url !== 'string' || !/^https?:\/\/textures\.minecraft\.net\/texture\/[0-9a-f]+$/i.test(url)) return '';
    const r = await fetch(url.replace(/^http:/, 'https:'), { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return '';
    return 'data:image/png;base64,' + Buffer.from(await r.arrayBuffer()).toString('base64');
  });

  handle('server:status', async () => {
    try {
      const s = await ping(config.serverHost, config.serverPort, 5000);
      return { online: true, players: s.online, max: s.max, version: s.version, motd: s.motd, latency: s.latency };
    } catch (e) {
      return { online: false, network: !['ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH'].includes(e.code) };
    }
  });

  handle('feeds:news', () => feeds.news(config.newsUrl));
  handle('feeds:friends', () => feeds.friends(config.friendsUrl));

  handle('settings:set', patch => {
    if (!patch || typeof patch !== 'object') throw new UserError('Geçersiz ayar.');
    const num = (v, lo, hi) => { const n = Number(v); if (!Number.isFinite(n)) throw new UserError('Geçersiz sayı.'); return Math.min(hi, Math.max(lo, Math.round(n * 2) / 2)); };
    if ('maxRam' in patch) store.set('maxRam', num(patch.maxRam, 1, MAX_RAM));
    if ('minRam' in patch) store.set('minRam', num(patch.minRam, 0.5, store.get('maxRam')));
    if ('jvmArgs' in patch) {
      const a = String(patch.jvmArgs || '').slice(0, 1000);
      if (/(^|\s)-(Xmx|Xms)/i.test(a)) throw new UserError('Bellek ayarını kaydırıcılardan yap; -Xmx/-Xms ekleme.');
      store.set('jvmArgs', a);
    }
    if ('lastNewsId' in patch) store.set('lastNewsId', String(patch.lastNewsId).slice(0, 64));
    if (patch.set && typeof patch.set === 'object') {
      const cur = store.get('set');
      for (const k of Object.keys(cur)) if (typeof patch.set[k] === 'boolean') cur[k] = patch.set[k];
      store.set('set', cur);
      if ('boot' in patch.set && app.isPackaged) app.setLoginItemSettings({ openAtLogin: cur.boot });
    }
    return settingsView();
  });

  handle('java:info', async () => {
    const major = safeMajor();
    const custom = store.get('javaPath');
    let sel = null;
    if (custom) sel = await probe(custom);
    if (!sel || !pickJava([sel], major)) sel = pickJava(await findInstalled(RUNTIME_DIR), major) || (custom ? sel : null);
    return { major, selected: sel, custom: !!custom };
  });
  handle('java:pick', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Java seç', properties: ['openFile'], filters: [{ name: 'Java', extensions: ['exe'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const info = await probe(r.filePaths[0]);
    if (!info) throw new UserError('Seçilen dosya çalışan bir Java değil.');
    if (!info.is64) throw new UserError('64-bit Java gerekiyor.');
    store.set('javaPath', info.path);
    return { info, ok: !!pickJava([info], safeMajor()) };
  });
  handle('java:reset', () => { store.set('javaPath', ''); return true; });

  handle('bg:get', () => readBg());
  handle('bg:pick', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Arka plan görseli seç', properties: ['openFile'], filters: [{ name: 'Görseller', extensions: ['png', 'jpg', 'jpeg', 'webp'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const src = r.filePaths[0];
    if (fs.statSync(src).size > 15 * 1024 * 1024) throw new UserError('Görsel 15 MB\'tan küçük olmalı.');
    const dest = path.join(app.getPath('userData'), 'background' + path.extname(src).toLowerCase());
    for (const f of fs.readdirSync(app.getPath('userData'))) if (f.startsWith('background.')) fs.rmSync(path.join(app.getPath('userData'), f), { force: true });
    fs.copyFileSync(src, dest);
    store.set('bgImage', dest);
    return readBg();
  });
  handle('bg:reset', () => { const p = store.get('bgImage'); if (p) fs.rmSync(p, { force: true }); store.set('bgImage', ''); return true; });

  handle('game:play', async () => {
    await game.play({ config, settings: settingsView(), authorization: () => accounts.authorization() });
    return true;
  });
  handle('game:stop', () => { game.stop(); return true; });

  handle('open:link', key => {
    const map = { web: config.websiteUrl, discord: config.discordUrl, youtube: config.youtubeUrl, instagram: config.instagramUrl, tiktok: config.tiktokUrl };
    const url = map[key];
    if (!url) throw new UserError('Bu bağlantı henüz ayarlanmadı.');
    return shell.openExternal(url);
  });
  handle('open:url', url => {
    if (!isHttpUrl(url) || !/^https:/i.test(url)) throw new UserError('Geçersiz bağlantı.');
    return shell.openExternal(url);
  });
  handle('open:gameDir', () => shell.openPath(GAME_ROOT));
}

function safeMajor() { try { return requiredJavaMajor(config.minecraftVersion); } catch { return 21; } }

function readBg() {
  const p = store.get('bgImage');
  if (!p || !fs.existsSync(p)) return '';
  const ext = path.extname(p).slice(1).replace('jpg', 'jpeg');
  return `data:image/${ext};base64,${fs.readFileSync(p).toString('base64')}`;
}

game.on('progress', p => send('game:progress', p));
game.on('state', s => {
  if (s.state === 'ingame' && store.get('set').mini && win) win.minimize();
  if (s.state === 'idle' && s.played) {
    store.set('playSeconds', store.get('playSeconds') + s.played);
    store.set('lastPlayed', Date.now());
  }
  send('game:state', { ...s, playSeconds: store.get('playSeconds'), lastPlayed: store.get('lastPlayed'), logDir: LOG_DIR });
});

process.on('uncaughtException', e => logLine(`uncaught: ${e && e.stack}`));
process.on('unhandledRejection', e => logLine(`unhandled: ${e && (e.stack || e)}`));

app.whenReady().then(async () => {
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(false));
  await initStore();
  registerIpc();
  createWindow();
});

app.on('window-all-closed', () => app.quit());
