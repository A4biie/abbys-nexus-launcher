'use strict';

/** "1.20.5" -> [1,20,5]; "26.1" -> [26,1,0] */
function parseVersion(v) {
  const m = String(v).match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3] || 0)];
}

function compareVersions(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  if (!x || !y) throw new Error(`Geçersiz sürüm: ${!x ? a : b}`);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}

/**
 * Minecraft sürümüne göre gereken Java ana sürümü.
 * Çalışma anında Mojang'ın sürüm JSON'undaki javaVersion.majorVersion önceliklidir; bu tablo yedektir.
 */
function requiredJavaMajor(mcVersion) {
  const v = parseVersion(mcVersion);
  if (!v) throw new Error(`Geçersiz sürüm: ${mcVersion}`);
  if (v[0] >= 26) return 25;                       // yıl tabanlı yeni sürümler (26.x)
  if (compareVersions(mcVersion, '1.20.5') >= 0) return 21;
  if (compareVersions(mcVersion, '1.18') >= 0) return 17;
  if (compareVersions(mcVersion, '1.17') >= 0) return 16;
  return 8;
}

/** 1.20 ve üstü quickPlay, altı --server/--port kullanır. */
function supportsQuickPlay(mcVersion) {
  return compareVersions(mcVersion, '1.20') >= 0;
}

/** `java -version` çıktısından ana sürümü ve mimariyi çıkarır. */
function parseJavaVersionOutput(text) {
  const s = String(text || '');
  const m = s.match(/version "([^"]+)"/);
  if (!m) return null;
  const raw = m[1];
  let major;
  if (raw.startsWith('1.')) major = Number(raw.split('.')[1]);
  else major = Number(raw.split(/[.+-]/)[0]);
  if (!Number.isFinite(major)) return null;
  return { major, version: raw, is64: /64-Bit/i.test(s) };
}

/**
 * Aday Java kurulumları arasından gerekeni seçer.
 * 1.17+ için ana sürüm tam eşleşmeli değil, en az gereken olmalı; ama Minecraft yeni Java'larla
 * sorun çıkarabildiği için önce tam eşleşme, sonra en küçük uyumlu üst sürüm tercih edilir.
 * Java 8 isteyen eski sürümler için sadece 8 kabul edilir.
 * @param {{path:string,major:number,is64:boolean}[]} candidates
 */
function pickJava(candidates, required) {
  const ok = (candidates || []).filter(c => c && c.is64 && Number.isFinite(c.major));
  const exact = ok.find(c => c.major === required);
  if (exact) return exact;
  if (required === 8) return null;
  const higher = ok.filter(c => c.major > required).sort((a, b) => a.major - b.major);
  return higher[0] || null;
}

module.exports = { parseVersion, compareVersions, requiredJavaMajor, supportsQuickPlay, parseJavaVersionOutput, pickJava };
