'use strict';
// Minecraft Server List Ping (1.7+ protokolü) — küçük, bağımlılıksız uygulama.
const net = require('net');
const dns = require('dns').promises;

function writeVarInt(value) {
  const bytes = [];
  let v = value >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v !== 0) b |= 0x80;
    bytes.push(b);
  } while (v !== 0);
  return Buffer.from(bytes);
}

/** @returns {{value:number,size:number}|null} yetersiz veri varsa null */
function readVarInt(buf, offset = 0) {
  let value = 0, size = 0, b;
  do {
    if (offset + size >= buf.length) return null;
    b = buf[offset + size];
    value |= (b & 0x7f) << (7 * size);
    size++;
    if (size > 5) throw new Error('VarInt çok uzun');
  } while (b & 0x80);
  return { value, size };
}

function writeString(s) {
  const b = Buffer.from(s, 'utf8');
  return Buffer.concat([writeVarInt(b.length), b]);
}

function packet(id, payload) {
  const body = Buffer.concat([writeVarInt(id), payload]);
  return Buffer.concat([writeVarInt(body.length), body]);
}

function handshakePacket(host, port, protocol = -1) {
  const p = Buffer.alloc(2); p.writeUInt16BE(port);
  return packet(0x00, Buffer.concat([writeVarInt(protocol), writeString(host), p, writeVarInt(1)]));
}

function motdText(desc) {
  if (desc == null) return '';
  if (typeof desc === 'string') return desc;
  let s = desc.text || '';
  if (Array.isArray(desc.extra)) s += desc.extra.map(motdText).join('');
  return s;
}

/**
 * Tamamlanmış bir status yanıt paketini (uzunluk önekli) çözer.
 * @returns {{complete:false}|{complete:true,status:object}}
 */
function parseStatusResponse(buf) {
  const len = readVarInt(buf, 0);
  if (!len) return { complete: false };
  if (buf.length < len.size + len.value) return { complete: false };
  let off = len.size;
  const id = readVarInt(buf, off); off += id.size;
  if (id.value !== 0x00) throw new Error(`Beklenmeyen paket kimliği ${id.value}`);
  const sl = readVarInt(buf, off); off += sl.size;
  const json = JSON.parse(buf.slice(off, off + sl.value).toString('utf8'));
  const players = json.players || {};
  return {
    complete: true,
    status: {
      online: Number(players.online) || 0,
      max: Number(players.max) || 0,
      version: json.version ? json.version.name : '',
      protocol: json.version ? json.version.protocol : -1,
      motd: motdText(json.description).replace(/§./g, '')
    }
  };
}

async function resolveSrv(host, port) {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host === 'localhost') return { host, port };
  try {
    const recs = await dns.resolveSrv(`_minecraft._tcp.${host}`);
    if (recs && recs.length) return { host: recs[0].name, port: recs[0].port };
  } catch { /* SRV yok */ }
  return { host, port };
}

function ping(host, port = 25565, timeout = 5000) {
  return resolveSrv(host, port).then(t => new Promise((resolve, reject) => {
    const sock = net.createConnection({ host: t.host, port: t.port });
    let buf = Buffer.alloc(0), done = false;
    const start = Date.now();
    const finish = (err, val) => { if (done) return; done = true; clearTimeout(timer); sock.destroy(); err ? reject(err) : resolve(val); };
    const timer = setTimeout(() => finish(Object.assign(new Error('Sunucu yanıt vermedi'), { code: 'ETIMEDOUT' })), timeout);
    sock.on('connect', () => {
      sock.write(handshakePacket(host, port));
      sock.write(packet(0x00, Buffer.alloc(0)));
    });
    sock.on('data', d => {
      buf = Buffer.concat([buf, d]);
      try {
        const r = parseStatusResponse(buf);
        if (r.complete) finish(null, { ...r.status, latency: Date.now() - start });
      } catch (e) { finish(e); }
    });
    sock.on('error', e => finish(e));
    sock.on('close', () => finish(Object.assign(new Error('Bağlantı kapandı'), { code: 'ECONNRESET' })));
  }));
}

module.exports = { ping, parseStatusResponse, writeVarInt, readVarInt, writeString, handshakePacket, packet, motdText };
