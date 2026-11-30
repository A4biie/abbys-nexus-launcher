'use strict';
// Oyunu indirir ve başlatır (minecraft-launcher-core). İlerleme OYNA kartına gerçek yüzde olarak gider.
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const { Client } = require('minecraft-launcher-core');
const { requiredJavaMajor, supportsQuickPlay } = require('./versions');
const { ensureJava } = require('./java');
const { writeServersDat } = require('./serversdat');
const { UserError } = require('./errors');

// MCLC ilerleme türleri ve toplam içindeki ağırlıkları
const W = { java: 10, 'version-jar': 6, classes: 24, natives: 4, assets: 52, launch: 4 };
const LABEL = {
  auth: 'Hesap doğrulanıyor',
  java: 'Java hazırlanıyor',
  'version-jar': 'Oyun dosyaları indiriliyor',
  classes: 'Kütüphaneler indiriliyor',
  natives: 'Kütüphaneler indiriliyor',
  assets: 'Kaynaklar indiriliyor',
  launch: 'Oyun başlatılıyor'
};

async function javaMajorFor(version) {
  try {
    const m = await (await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json', { signal: AbortSignal.timeout(10000) })).json();
    const v = m.versions.find(x => x.id === version);
    if (!v) throw new UserError(`Minecraft ${version} sürümü bulunamadı. config.json'daki minecraftVersion değerini kontrol et.`);
    const j = await (await fetch(v.url, { signal: AbortSignal.timeout(10000) })).json();
    if (j.javaVersion && j.javaVersion.majorVersion) return j.javaVersion.majorVersion;
  } catch (e) {
    if (e instanceof UserError) throw e;
  }
  return requiredJavaMajor(version);
}

class Game extends EventEmitter {
  constructor({ root, runtimeDir, logDir }) {
    super();
    this.root = root; this.runtimeDir = runtimeDir; this.logDir = logDir;
    this.state = 'idle'; this.child = null; this.startedAt = 0;
  }

  _emit(p) { this.emit('progress', p); }

  async play({ config, settings, authorization }) {
    if (this.state !== 'idle') throw new UserError('Oyun zaten açılıyor ya da açık.');
    this.state = 'busy';
    const frac = { java: 0, 'version-jar': 0, classes: 0, natives: 0, assets: 0, launch: 0 };
    let last = 0, step = 'auth';
    const push = () => {
      let tot = 0; for (const k in W) tot += W[k] * Math.min(1, frac[k]);
      last = Math.max(last, Math.min(99, tot));
      this._emit({ percent: last, label: LABEL[step] });
    };
    fs.mkdirSync(this.logDir, { recursive: true });
    const log = fs.createWriteStream(path.join(this.logDir, 'latest.log'));
    const w = s => { try { log.write(`[${new Date().toISOString()}] ${s}\n`); } catch {} };
    let lastDebug = '';
    try {
      this._emit({ percent: 0, label: LABEL.auth });
      const auth = await authorization();
      step = 'java'; push();
      const major = await javaMajorFor(config.minecraftVersion);
      const java = await ensureJava({
        major, runtimeDir: this.runtimeDir, customPath: settings.javaPath,
        onProgress: f => { frac.java = f * 0.95; this._emit({ percent: Math.max(last, W.java * f), label: `Java ${major} indiriliyor` }); }
      });
      frac.java = 1; push();
      w(`Java ${java.version} -> ${java.path}`);

      writeServersDat(this.root, { name: config.serverName, ip: `${config.serverHost}:${config.serverPort}`, acceptTextures: settings.set.rp ? true : undefined });

      const launcher = new Client();
      launcher.on('debug', m => { w(m); if (/Couldn't start|Failed/i.test(m)) lastDebug = m; });
      launcher.on('data', m => {
        w(String(m).trimEnd());
        if (this.state === 'starting' && /Setting user|Backend library|LWJGL/i.test(m)) this._ingame();
      });
      launcher.on('download-status', e => {
        if (e.type === 'version-jar' && e.total) { step = 'version-jar'; frac['version-jar'] = e.current / e.total; push(); }
      });
      launcher.on('progress', e => {
        const k = e.type === 'assets-copy' ? 'assets' : (e.type || '').startsWith('classes') ? 'classes' : e.type;
        if (!(k in frac) || !e.total) return;
        step = k; frac[k] = e.task / e.total; push();
      });
      launcher.on('close', code => this._closed(code));

      const ram = settings.maxRam, min = Math.min(settings.minRam, ram);
      const target = `${config.serverHost}:${config.serverPort}`;
      const opts = {
        root: this.root,
        version: { number: config.minecraftVersion, type: 'release' },
        authorization: auth,
        javaPath: java.path,
        memory: { max: `${Math.round(ram * 1024)}M`, min: `${Math.round(min * 1024)}M` },
        customArgs: (settings.jvmArgs || '').split(/\s+/).filter(Boolean),
        window: settings.set.full ? { fullscreen: true } : { width: 1280, height: 720 },
        quickPlay: { type: supportsQuickPlay(config.minecraftVersion) ? 'multiplayer' : 'legacy', identifier: target },
        overrides: { detached: true, maxSockets: 16 }
      };
      const child = await launcher.launch(opts);
      if (!child) throw new UserError('Oyun başlatılamadı. ' + (lastDebug.includes('Java') ? 'Java çalıştırılamadı.' : 'Dosyalar indirilemedi; bağlantını kontrol edip tekrar dene.'));
      this.child = child;
      this.state = 'starting'; step = 'launch'; frac.launch = 1;
      for (const k in frac) frac[k] = 1;
      this._emit({ percent: 100, label: LABEL.launch });
      this._fallback = setTimeout(() => this.state === 'starting' && this._ingame(), 20000);
    } catch (e) {
      w(`HATA: ${e && (e.stack || e)}`);
      this.state = 'idle'; this.child = null;
      throw e;
    }
  }

  _ingame() {
    clearTimeout(this._fallback);
    this.state = 'ingame'; this.startedAt = Date.now();
    this.emit('state', { state: 'ingame', startedAt: this.startedAt });
  }

  _closed(code) {
    clearTimeout(this._fallback);
    const was = this.state, played = this.startedAt ? Math.round((Date.now() - this.startedAt) / 1000) : 0;
    this.state = 'idle'; this.child = null; this.startedAt = 0;
    const crashed = code && code !== 0 && played < 30;
    this.emit('state', { state: 'idle', played, crashed: !!crashed && was !== 'busy', code });
  }

  stop() {
    if (this.child) { try { this.child.kill(); } catch {} }
  }
}

module.exports = { Game };
