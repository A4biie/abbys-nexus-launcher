'use strict';
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  serverName: "Abby's Nexus",
  serverHost: 'play.abbysnexus.com',
  serverPort: 25565,
  minecraftVersion: '1.21.1',
  newsUrl: '',
  friendsUrl: '',
  azureClientId: '',
  discordUrl: '',
  websiteUrl: '',
  youtubeUrl: '',
  instagramUrl: '',
  tiktokUrl: '',
  devOfflineAccount: false
};

const URL_KEYS = ['newsUrl', 'friendsUrl', 'discordUrl', 'websiteUrl', 'youtubeUrl', 'instagramUrl', 'tiktokUrl'];

function isHttpUrl(s) {
  try { const u = new URL(s); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; }
}

/**
 * Ham config nesnesini doğrular. Hatalı alanlar varsayılana döner, uyarılar listelenir.
 * @returns {{config: object, errors: string[]}}
 */
function validateConfig(raw) {
  const errors = [];
  const out = { ...DEFAULTS };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { config: out, errors: ['config.json bir JSON nesnesi olmalı.'] };
  }
  const str = (k, required) => {
    if (raw[k] === undefined) { if (required) errors.push(`${k} eksik.`); return; }
    if (typeof raw[k] !== 'string') { errors.push(`${k} metin olmalı.`); return; }
    if (required && !raw[k].trim()) { errors.push(`${k} boş olamaz.`); return; }
    out[k] = raw[k].trim();
  };
  str('serverName', true);
  str('serverHost', true);
  str('minecraftVersion', true);
  str('azureClientId', false);

  if (raw.serverPort !== undefined) {
    const p = Number(raw.serverPort);
    if (!Number.isInteger(p) || p < 1 || p > 65535) errors.push('serverPort 1-65535 arasında bir tam sayı olmalı.');
    else out.serverPort = p;
  }
  if (out.minecraftVersion && !/^\d+\.\d+(\.\d+)?$/.test(out.minecraftVersion)) {
    errors.push('minecraftVersion "1.21.1" biçiminde olmalı.');
    out.minecraftVersion = DEFAULTS.minecraftVersion;
  }
  if (out.serverHost && /[\s/:]/.test(out.serverHost)) {
    errors.push('serverHost sadece alan adı ya da IP olmalı (port ayrı yazılır).');
    out.serverHost = DEFAULTS.serverHost;
  }
  if (out.azureClientId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(out.azureClientId)) {
    errors.push('azureClientId bir GUID olmalı (ör. 1234abcd-....).');
    out.azureClientId = '';
  }
  for (const k of URL_KEYS) {
    if (raw[k] === undefined || raw[k] === '') continue;
    if (typeof raw[k] !== 'string' || !isHttpUrl(raw[k])) errors.push(`${k} geçerli bir http(s) adresi olmalı.`);
    else out[k] = raw[k];
  }
  if (raw.devOfflineAccount !== undefined) {
    if (typeof raw.devOfflineAccount !== 'boolean') errors.push('devOfflineAccount true/false olmalı.');
    else out.devOfflineAccount = raw.devOfflineAccount;
  }
  return { config: out, errors };
}

function loadConfig(baseDir) {
  const file = path.join(baseDir, 'config.json');
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return { config: { ...DEFAULTS }, errors: [`config.json okunamadı: ${e.message}`] };
  }
  return validateConfig(raw);
}

module.exports = { validateConfig, loadConfig, DEFAULTS, isHttpUrl };
