'use strict';
// Microsoft → Xbox Live → XSTS → Minecraft girişi (msmc). Refresh token'lar safeStorage ile şifrelenip saklanır.
const { safeStorage, app } = require('electron');
const { Auth } = require('msmc');
const { UserError } = require('./errors');

const REDIRECT = 'https://login.live.com/oauth20_desktop.srf';
const AZURE_HELP = 'Microsoft girişi henüz ayarlanmadı: config.json içindeki "azureClientId" boş. ' +
  'Azure Portal\'da bir uygulama kaydı oluşturup (kişisel Microsoft hesapları, public client, yönlendirme adresi ' +
  REDIRECT + ') aldığın Application (client) ID\'yi config.json\'a yaz ve Minecraft API izni için Microsoft\'a başvur. ' +
  'Adım adım anlatım: SETUP-MICROSOFT.md';

function enc(s) {
  if (!safeStorage.isEncryptionAvailable()) throw new UserError('Bu bilgisayarda güvenli depolama kullanılamıyor; hesap kaydedilemedi.');
  return safeStorage.encryptString(s).toString('base64');
}
function dec(b64) {
  return safeStorage.decryptString(Buffer.from(b64, 'base64'));
}

function publicAccount(a) {
  return a && { uuid: a.uuid, name: a.name, type: a.type, skinUrl: a.skinUrl || '' };
}

function activeSkin(profile) {
  const s = profile && profile.skins && (profile.skins.find(k => k.state === 'ACTIVE') || profile.skins[0]);
  return s ? s.url : '';
}

class Accounts {
  constructor(store, config) {
    this.store = store;
    this.config = config;
    this.session = new Map(); // uuid -> { mclc, exp }
  }

  list() { return (this.store.get('accounts') || []).map(publicAccount); }
  active() {
    const all = this.store.get('accounts') || [];
    return publicAccount(all.find(a => a.uuid === this.store.get('activeUuid')) || all[0] || null);
  }
  canOffline() { return this.config.devOfflineAccount === true && !app.isPackaged; }

  _save(acc) {
    const all = (this.store.get('accounts') || []).filter(a => a.uuid !== acc.uuid);
    all.push(acc);
    this.store.set('accounts', all);
    this.store.set('activeUuid', acc.uuid);
  }

  _auth() {
    if (!this.config.azureClientId) throw new UserError(AZURE_HELP, 'NO_CLIENT_ID');
    return new Auth({ client_id: this.config.azureClientId, redirect: REDIRECT, prompt: 'select_account' });
  }

  async loginMicrosoft() {
    const auth = this._auth();
    const xbox = await auth.launch('electron', {
      width: 520, height: 680, resizable: false, autoHideMenuBar: true, title: 'Microsoft ile giriş',
      backgroundColor: '#ffffff', webPreferences: { contextIsolation: true, nodeIntegration: false }
    });
    const mc = await xbox.getMinecraft();
    if (!mc.profile || !mc.profile.id) throw 'error.auth.minecraft.profile';
    const acc = { uuid: mc.profile.id, name: mc.profile.name, type: 'msa', enc: enc(xbox.save()), skinUrl: activeSkin(mc.profile) };
    this._save(acc);
    this.session.set(acc.uuid, { mclc: mc.mclc(), exp: Date.now() + 20 * 3600e3 });
    return publicAccount(acc);
  }

  loginOffline(name) {
    if (!this.canOffline()) throw new UserError('Çevrimdışı giriş bu sürümde kapalı.');
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name || '')) throw new UserError('Kullanıcı adı 3-16 karakter olmalı (harf, rakam, alt çizgi).');
    const { getOfflineUuid } = require('./offline');
    const acc = { uuid: getOfflineUuid(name), name, type: 'offline' };
    this._save(acc);
    return publicAccount(acc);
  }

  switchTo(uuid) {
    const all = this.store.get('accounts') || [];
    if (!all.some(a => a.uuid === uuid)) throw new UserError('Hesap bulunamadı.');
    this.store.set('activeUuid', uuid);
    return this.active();
  }

  logout(uuid) {
    const all = (this.store.get('accounts') || []).filter(a => a.uuid !== uuid);
    this.store.set('accounts', all);
    this.session.delete(uuid);
    if (this.store.get('activeUuid') === uuid) this.store.set('activeUuid', all[0] ? all[0].uuid : '');
    return this.active();
  }

  /** Aktif hesap için oyunu başlatmaya hazır MCLC yetki nesnesi. Gerekirse token yeniler. */
  async authorization() {
    const all = this.store.get('accounts') || [];
    const acc = all.find(a => a.uuid === this.store.get('activeUuid')) || all[0];
    if (!acc) throw new UserError('Önce giriş yapmalısın.');
    if (acc.type === 'offline') {
      if (!this.canOffline()) throw new UserError('Çevrimdışı hesaplar bu sürümde kullanılamaz.');
      const { offlineAuth } = require('./offline');
      return offlineAuth(acc.name, acc.uuid);
    }
    const cached = this.session.get(acc.uuid);
    if (cached && cached.exp > Date.now() + 60e3) return cached.mclc;
    let refresh;
    try { refresh = dec(acc.enc); } catch { throw new UserError('Kayıtlı oturum okunamadı. Lütfen çıkış yapıp tekrar giriş yap.'); }
    const xbox = await this._auth().refresh(refresh);
    const mc = await xbox.getMinecraft();
    const updated = { ...acc, name: mc.profile.name, enc: enc(xbox.save()), skinUrl: activeSkin(mc.profile) };
    this._save(updated);
    const mclc = mc.mclc();
    this.session.set(acc.uuid, { mclc, exp: Date.now() + 20 * 3600e3 });
    return mclc;
  }
}

module.exports = { Accounts, AZURE_HELP, REDIRECT };
