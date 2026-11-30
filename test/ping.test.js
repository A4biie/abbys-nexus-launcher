'use strict';
const test = require('node:test');
const assert = require('node:assert');
const net = require('net');
const { parseStatusResponse, writeVarInt, readVarInt, writeString, packet, ping, motdText } = require('../src/main/ping');

function statusPacket(obj) {
  return packet(0x00, writeString(JSON.stringify(obj)));
}

test('VarInt gidiş-dönüş', () => {
  for (const n of [0, 1, 127, 128, 255, 25565, 2097151, 2147483647, -1]) {
    const b = writeVarInt(n);
    assert.strictEqual(readVarInt(b).value | 0, n | 0);
  }
  assert.strictEqual(readVarInt(Buffer.from([0x80])), null);
});

test('status yanıtı ayrıştırma', () => {
  const buf = statusPacket({
    version: { name: 'Paper 1.21.1', protocol: 767 },
    players: { max: 200, online: 88 },
    description: { text: '§aAbby\'s ', extra: [{ text: 'Nexus' }] }
  });
  const r = parseStatusResponse(buf);
  assert.strictEqual(r.complete, true);
  assert.deepStrictEqual(r.status, { online: 88, max: 200, version: 'Paper 1.21.1', protocol: 767, motd: "Abby's Nexus" });
});

test('eksik paket tamamlanmamış sayılır', () => {
  const buf = statusPacket({ players: { max: 1, online: 0 } });
  assert.strictEqual(parseStatusResponse(buf.slice(0, buf.length - 3)).complete, false);
  assert.strictEqual(parseStatusResponse(Buffer.alloc(0)).complete, false);
});

test('players alanı yoksa 0', () => {
  const r = parseStatusResponse(statusPacket({ version: { name: 'x', protocol: 1 }, description: 'merhaba' }));
  assert.strictEqual(r.status.online, 0);
  assert.strictEqual(r.status.motd, 'merhaba');
  assert.strictEqual(motdText(null), '');
});

test('yanlış paket kimliği hata verir', () => {
  assert.throws(() => parseStatusResponse(packet(0x05, writeString('{}'))));
});

test('sahte sunucuya gerçek ping', async () => {
  const server = net.createServer(sock => {
    sock.once('data', () => {
      const out = statusPacket({ version: { name: 'Test', protocol: 767 }, players: { max: 20, online: 3 }, description: 'hi' });
      // parçalı gönder: ayrıştırıcının birleştirmesini test eder
      sock.write(out.slice(0, 4));
      setTimeout(() => sock.write(out.slice(4)), 20);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  try {
    const s = await ping('127.0.0.1', port, 2000);
    assert.strictEqual(s.online, 3);
    assert.strictEqual(s.max, 20);
  } finally { server.close(); }
});

test('kapalı porta ping hata verir', async () => {
  const server = net.createServer();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  server.close();
  await assert.rejects(ping('127.0.0.1', port, 1000));
});
