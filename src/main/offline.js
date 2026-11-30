'use strict';
// Sadece geliştirme: online-mode=false yerel test sunucusu için çevrimdışı hesap.
const crypto = require('crypto');

/** Vanilla sunucunun "OfflinePlayer:<ad>" UUID v3 hesaplaması. */
function getOfflineUuid(name) {
  const md5 = crypto.createHash('md5').update(`OfflinePlayer:${name}`, 'utf8').digest();
  md5[6] = (md5[6] & 0x0f) | 0x30;
  md5[8] = (md5[8] & 0x3f) | 0x80;
  const h = md5.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function offlineAuth(name, uuid) {
  return { access_token: '0', client_token: '0', uuid: uuid.replace(/-/g, ''), name, user_properties: '{}', meta: { type: 'mojang', demo: false } };
}

module.exports = { getOfflineUuid, offlineAuth };
