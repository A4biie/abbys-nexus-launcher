'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { requiredJavaMajor, supportsQuickPlay, parseJavaVersionOutput, pickJava, compareVersions } = require('../src/main/versions');

test('sürüme göre Java ana sürümü', () => {
  assert.strictEqual(requiredJavaMajor('1.8.9'), 8);
  assert.strictEqual(requiredJavaMajor('1.16.5'), 8);
  assert.strictEqual(requiredJavaMajor('1.17.1'), 16);
  assert.strictEqual(requiredJavaMajor('1.18'), 17);
  assert.strictEqual(requiredJavaMajor('1.20.4'), 17);
  assert.strictEqual(requiredJavaMajor('1.20.5'), 21);
  assert.strictEqual(requiredJavaMajor('1.21.1'), 21);
  assert.strictEqual(requiredJavaMajor('26.1'), 25);
  assert.throws(() => requiredJavaMajor('abc'));
});

test('sürüm karşılaştırma', () => {
  assert.strictEqual(compareVersions('1.20', '1.20.0'), 0);
  assert.strictEqual(compareVersions('1.9', '1.10'), -1);
  assert.strictEqual(compareVersions('1.21.1', '1.20.6'), 1);
});

test('quickPlay 1.20 ve üstünde', () => {
  assert.strictEqual(supportsQuickPlay('1.19.4'), false);
  assert.strictEqual(supportsQuickPlay('1.20'), true);
  assert.strictEqual(supportsQuickPlay('1.21.1'), true);
});

test('java -version çıktısı ayrıştırma', () => {
  const j8 = 'java version "1.8.0_401"\nJava(TM) SE Runtime Environment (build 1.8.0_401-b10)\nJava HotSpot(TM) 64-Bit Server VM (build 25.401-b10, mixed mode)';
  assert.deepStrictEqual(parseJavaVersionOutput(j8), { major: 8, version: '1.8.0_401', is64: true });
  const j21 = 'openjdk version "21.0.5" 2024-10-15 LTS\nOpenJDK Runtime Environment Temurin-21.0.5+11 (build 21.0.5+11-LTS)\nOpenJDK 64-Bit Server VM Temurin-21.0.5+11 (build 21.0.5+11-LTS, mixed mode, sharing)';
  assert.deepStrictEqual(parseJavaVersionOutput(j21), { major: 21, version: '21.0.5', is64: true });
  assert.strictEqual(parseJavaVersionOutput('openjdk version "17" 2021-09-14\nOpenJDK Client VM').is64, false);
  assert.strictEqual(parseJavaVersionOutput('garbage'), null);
});

test('uygun Java seçimi', () => {
  const c = [
    { path: 'a', major: 8, is64: true },
    { path: 'b', major: 17, is64: true },
    { path: 'c', major: 21, is64: false },
    { path: 'd', major: 22, is64: true },
    { path: 'e', major: 25, is64: true }
  ];
  assert.strictEqual(pickJava(c, 17).path, 'b');
  assert.strictEqual(pickJava(c, 21).path, 'd'); // 32-bit 21 atlanır, en küçük üst sürüm
  assert.strictEqual(pickJava(c, 8).path, 'a');
  assert.strictEqual(pickJava([{ path: 'x', major: 17, is64: true }], 8), null);
  assert.strictEqual(pickJava([], 21), null);
});
