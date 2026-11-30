'use strict';
// Sistemdeki Java kurulumlarını bulur; uygun olan yoksa Adoptium'dan indirip veri klasörüne kurar.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const { parseJavaVersionOutput, pickJava } = require('./versions');
const { UserError } = require('./errors');

function probe(javaExe) {
  return new Promise(resolve => {
    // javaw sürüm yazdırmaz; aynı klasördeki java.exe ile sorgula
    const exe = javaExe.replace(/javaw(\.exe)?$/i, m => m.replace(/javaw/i, 'java'));
    execFile(exe, ['-version'], { timeout: 8000, windowsHide: true }, (err, stdout, stderr) => {
      if (err && !stderr) return resolve(null);
      const info = parseJavaVersionOutput(stderr || stdout);
      if (!info) return resolve(null);
      resolve({ ...info, path: toJavaw(exe) });
    });
  });
}

function toJavaw(p) {
  if (process.platform !== 'win32') return p;
  const w = p.replace(/java(\.exe)?$/i, 'javaw.exe');
  return fs.existsSync(w) ? w : p;
}

function listDirs(dir) {
  try { return fs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => path.join(dir, d.name)); } catch { return []; }
}

function candidatePaths(runtimeDir) {
  const exe = process.platform === 'win32' ? 'java.exe' : 'java';
  const set = new Set();
  const add = home => { const p = path.join(home, 'bin', exe); if (fs.existsSync(p)) set.add(p); };
  for (const d of listDirs(runtimeDir)) add(d);
  if (process.env.JAVA_HOME) add(process.env.JAVA_HOME);
  if (process.platform === 'win32') {
    const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean);
    const vendors = ['Java', 'Eclipse Adoptium', 'Eclipse Foundation', 'Microsoft', 'Zulu', 'BellSoft', 'Amazon Corretto', 'Semeru', 'AdoptOpenJDK'];
    for (const r of roots) for (const v of vendors) for (const d of listDirs(path.join(r, v))) add(d);
  }
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    const p = path.join(dir, exe);
    if (dir && fs.existsSync(p) && !/javapath/i.test(dir)) set.add(p);
  }
  return [...set];
}

async function findInstalled(runtimeDir) {
  const res = await Promise.all(candidatePaths(runtimeDir).map(probe));
  return res.filter(Boolean);
}

async function downloadJava(major, runtimeDir, onProgress) {
  const api = `https://api.adoptium.net/v3/assets/latest/${major}/hotspot?architecture=x64&image_type=jre&os=windows&vendor=eclipse`;
  let assets;
  try {
    const r = await fetch(api, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    assets = await r.json();
  } catch (e) {
    throw new UserError(`Java ${major} bilgisi alınamadı. İnternet bağlantını kontrol et.`);
  }
  // Bazı sürümlerde JRE yok; JDK'ya düş
  let pkg = assets && assets[0] && assets[0].binary && assets[0].binary.package;
  if (!pkg) {
    const r = await fetch(api.replace('image_type=jre', 'image_type=jdk'), { signal: AbortSignal.timeout(20000) });
    const a = r.ok ? await r.json() : [];
    pkg = a[0] && a[0].binary && a[0].binary.package;
  }
  if (!pkg) throw new UserError(`Adoptium'da Windows için Java ${major} bulunamadı.`);

  fs.mkdirSync(runtimeDir, { recursive: true });
  const zipPath = path.join(runtimeDir, `java-${major}.zip.part`);
  const res = await fetch(pkg.link, { signal: AbortSignal.timeout(15 * 60 * 1000) });
  if (!res.ok || !res.body) throw new UserError(`Java ${major} indirilemedi (HTTP ${res.status}).`);
  const total = Number(res.headers.get('content-length')) || pkg.size || 0;
  let got = 0;
  const hash = crypto.createHash('sha256');
  const body = Readable.fromWeb(res.body);
  body.on('data', c => { got += c.length; hash.update(c); if (total) onProgress && onProgress(got / total); });
  await pipeline(body, fs.createWriteStream(zipPath));
  if (pkg.checksum && hash.digest('hex') !== pkg.checksum) {
    fs.rmSync(zipPath, { force: true });
    throw new UserError('İndirilen Java dosyası bozuk. Tekrar dene.');
  }
  const target = path.join(runtimeDir, `java-${major}`);
  const tmp = target + '.tmp';
  fs.rmSync(tmp, { recursive: true, force: true });
  const extract = require('extract-zip');
  await extract(zipPath, { dir: tmp });
  fs.rmSync(zipPath, { force: true });
  // Zip içinde tek bir üst klasör var (jdk-21.0.5+11-jre); onu hedefe taşı
  const inner = listDirs(tmp);
  fs.rmSync(target, { recursive: true, force: true });
  fs.renameSync(inner.length === 1 ? inner[0] : tmp, target);
  fs.rmSync(tmp, { recursive: true, force: true });
  const exe = path.join(target, 'bin', 'java.exe');
  const info = await probe(exe);
  if (!info) throw new UserError('Java kuruldu ama çalıştırılamadı.');
  return info;
}

/**
 * Gereken Java'yı hazırlar. Kullanıcı elle yol seçtiyse ve sürümü uyuyorsa onu kullanır.
 */
async function ensureJava({ major, runtimeDir, customPath, onProgress }) {
  if (customPath) {
    const info = await probe(customPath);
    if (info && pickJava([info], major)) return info;
  }
  const found = pickJava(await findInstalled(runtimeDir), major);
  if (found) return found;
  return downloadJava(major, runtimeDir, onProgress);
}

module.exports = { ensureJava, findInstalled, probe, downloadJava };
