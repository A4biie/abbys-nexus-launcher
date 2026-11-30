'use strict';
// Oyunun çoklu oyuncu listesine (servers.dat, sıkıştırılmamış NBT) sunucuyu ekler.
// acceptTextures=1 ise sunucunun kaynak paketi sorulmadan kabul edilir.
const fs = require('fs');
const path = require('path');

function nbtString(s) { const b = Buffer.from(s, 'utf8'); const l = Buffer.alloc(2); l.writeUInt16BE(b.length); return Buffer.concat([l, b]); }
function tag(type, name, payload) { return Buffer.concat([Buffer.from([type]), nbtString(name), payload]); }
const TAG_END = Buffer.from([0]);

function buildServersDat(servers) {
  const entries = servers.map(s => {
    const fields = [tag(8, 'name', nbtString(s.name)), tag(8, 'ip', nbtString(s.ip))];
    if (s.acceptTextures !== undefined) fields.push(tag(1, 'acceptTextures', Buffer.from([s.acceptTextures ? 1 : 0])));
    return Buffer.concat([...fields, TAG_END]);
  });
  const count = Buffer.alloc(4); count.writeInt32BE(entries.length);
  const list = tag(9, 'servers', Buffer.concat([Buffer.from([10]), count, ...entries]));
  return Buffer.concat([tag(10, '', Buffer.concat([list, TAG_END]))]);
}

/** Sadece launcher'ın kendi oyun klasöründeki servers.dat yazılır (oyuncunun .minecraft'ına dokunulmaz). */
function writeServersDat(gameDir, { name, ip, acceptTextures }) {
  fs.mkdirSync(gameDir, { recursive: true });
  fs.writeFileSync(path.join(gameDir, 'servers.dat'), buildServersDat([{ name, ip, acceptTextures }]));
}

module.exports = { buildServersDat, writeServersDat };
