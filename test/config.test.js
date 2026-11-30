'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { validateConfig, loadConfig } = require('../src/main/config');

test('repo config.json geçerli', () => {
  const { config, errors } = loadConfig(path.join(__dirname, '..'));
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(config.serverName, "Abby's Nexus");
  assert.strictEqual(config.serverPort, 25565);
  assert.strictEqual(config.devOfflineAccount, false);
});

test('eksik zorunlu alanlar hata verir ve varsayılana döner', () => {
  const { config, errors } = validateConfig({ serverName: '', serverPort: 99999 });
  assert.ok(errors.some(e => e.includes('serverName')));
  assert.ok(errors.some(e => e.includes('serverPort')));
  assert.ok(errors.some(e => e.includes('serverHost')));
  assert.strictEqual(config.serverPort, 25565);
});

test('nesne olmayan config reddedilir', () => {
  assert.strictEqual(validateConfig(null).errors.length, 1);
  assert.strictEqual(validateConfig([1]).errors.length, 1);
});

test('geçersiz URL ve GUID yakalanır', () => {
  const { config, errors } = validateConfig({
    serverName: 'X', serverHost: 'mc.example.com', minecraftVersion: '1.20.4',
    newsUrl: 'ftp://nope', azureClientId: 'abc', discordUrl: 'https://discord.gg/x'
  });
  assert.ok(errors.some(e => e.includes('newsUrl')));
  assert.ok(errors.some(e => e.includes('azureClientId')));
  assert.strictEqual(config.newsUrl, '');
  assert.strictEqual(config.azureClientId, '');
  assert.strictEqual(config.discordUrl, 'https://discord.gg/x');
});

test('geçerli GUID ve port kabul edilir', () => {
  const { config, errors } = validateConfig({
    serverName: 'X', serverHost: '127.0.0.1', minecraftVersion: '1.21', serverPort: '25570',
    azureClientId: '0123abcd-4567-89ab-cdef-0123456789ab', devOfflineAccount: true
  });
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(config.serverPort, 25570);
  assert.strictEqual(config.devOfflineAccount, true);
});

test('host içinde port ya da sürüm biçimi hatası', () => {
  const { errors } = validateConfig({ serverName: 'X', serverHost: 'mc.example.com:25565', minecraftVersion: 'latest' });
  assert.ok(errors.some(e => e.includes('serverHost')));
  assert.ok(errors.some(e => e.includes('minecraftVersion')));
});
