'use strict';
// Teknik hataları kullanıcıya gösterilecek Türkçe mesajlara çevirir. Stack trace asla UI'ye gitmez.

class UserError extends Error {
  constructor(message, code) { super(message); this.userMessage = message; this.code = code; }
}

const NET_CODES = ['ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT'];

const MSMC = {
  'error.gui.closed': 'Giriş penceresi kapatıldı.',
  'error.auth.microsoft': 'Microsoft girişi başarısız oldu. Lütfen tekrar dene.',
  'error.auth.xboxLive': 'Xbox Live girişi başarısız oldu.',
  'error.auth.xsts.userNotFound': 'Bu Microsoft hesabının bir Xbox profili yok. xbox.com\'a bir kez giriş yapıp profil oluştur.',
  'error.auth.xsts.bannedCountry': 'Xbox Live bulunduğun ülkede kullanılamıyor.',
  'error.auth.xsts.child': 'Bu bir çocuk hesabı. Bir yetişkinin hesabı aile grubuna eklemesi gerekiyor.',
  'error.auth.xsts.child.SK': 'Bu bir çocuk hesabı. Bir yetişkinin hesabı aile grubuna eklemesi gerekiyor.',
  'error.auth.xsts': 'Xbox doğrulaması başarısız oldu.',
  'error.auth.minecraft.login': 'Minecraft girişi reddedildi. Launcher\'ın Azure kaydı Minecraft API için henüz onaylanmamış olabilir (SETUP-MICROSOFT.md).',
  'error.auth.minecraft.profile': 'Bu hesapta Minecraft Java Edition yok ya da henüz bir oyuncu adı seçilmemiş.',
  'error.auth.minecraft.entitlements': 'Bu hesap Minecraft Java Edition sahibi görünmüyor.',
  'error.auth.minecraft': 'Minecraft hesabına ulaşılamadı.',
  'error.auth': 'Giriş başarısız oldu.',
  'error.state.invalid.electron': 'Giriş penceresi açılamadı.'
};

function msmcCode(err) {
  if (typeof err === 'string' && err.startsWith('error')) return err;
  if (err && typeof err.ts === 'string') return err.ts;
  return null;
}

function toUserMessage(err, fallback = 'Beklenmeyen bir hata oluştu. Lütfen tekrar dene.') {
  if (!err) return fallback;
  if (err.userMessage) return err.userMessage;
  const code = msmcCode(err);
  if (code) {
    const parts = code.split('.');
    while (parts.length) { const k = parts.join('.'); if (MSMC[k]) return MSMC[k]; parts.pop(); }
    return 'Giriş başarısız oldu.';
  }
  const c = err.code || (err.cause && err.cause.code);
  if (c && NET_CODES.includes(c)) return 'İnternet bağlantısı yok ya da sunucuya ulaşılamıyor.';
  if (err.name === 'AbortError' || err.name === 'TimeoutError') return 'İstek zaman aşımına uğradı. Bağlantını kontrol et.';
  if (err instanceof TypeError && /fetch failed/i.test(err.message)) return 'İnternet bağlantısı yok ya da sunucuya ulaşılamıyor.';
  if (c === 'ENOSPC') return 'Diskte yeterli boş alan yok.';
  if (c === 'EACCES' || c === 'EPERM') return 'Dosyaya erişim izni yok. Launcher\'ı yeniden başlatmayı dene.';
  return fallback;
}

module.exports = { UserError, toUserMessage };
