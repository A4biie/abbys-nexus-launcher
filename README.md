# Abby's Nexus Launcher

Abby's Nexus (Minecraft Java Edition City RP, Paper sunucu) için Windows masaüstü launcher'ı.
Oyuncu Microsoft hesabıyla giriş yapar, launcher doğru Minecraft sürümünü ve Java'yı indirir, oyunu başlatır ve
oyuncuyu doğrudan sunucuya bağlar. Mod yok; istemci vanilla, kaynak paketini sunucu dağıtır.

- Electron + düz HTML/CSS/JS (framework yok). Tasarım: [`design/launcher-prototype.html`](design/launcher-prototype.html)
- Giriş: Microsoft → Xbox Live → XSTS → Minecraft ([msmc](https://github.com/Hanro50/MSMC)), token'lar `safeStorage` ile şifreli
- Oyun: [minecraft-launcher-core](https://github.com/Pierce01/MinecraftLauncher-core), gerçek indirme yüzdesi OYNA kartında
- Java: sürüme göre otomatik seçim (1.20.5+ → Java 21); yoksa Adoptium'dan indirilip veri klasörüne kurulur
- Sunucu durumu: Server List Ping, 30 sn'de bir
- Otomatik güncelleme: `electron-updater` + GitHub Releases

## Kurulum (oyuncular için)

1. [Releases](../../releases/latest) sayfasından `AbbysNexusLauncher-Setup-x.y.z.exe` dosyasını indir ve çalıştır.
   Kurulum gerektirmeyen sürüm: `AbbysNexusLauncher-Portable-x.y.z.exe` (portable sürüm kendini otomatik güncellemez).
2. Launcher açılır, güncellemeleri kontrol eder, Microsoft hesabınla giriş yaparsın ve **OYNA**'ya basarsın.

Oyun dosyaları `%APPDATA%\.abbysnexus` klasörüne iner; normal `.minecraft` klasörüne dokunulmaz.
Launcher ayarları ve şifreli oturumlar `%APPDATA%\.abbysnexus\launcher` altındadır, günlükler `...\launcher\logs`.

### "Windows bilgisayarınızı korudu" (SmartScreen) uyarısı

Launcher bir kod imzalama sertifikasıyla imzalanmadığı için Windows SmartScreen ilk çalıştırmada
"Tanınmayan uygulama" uyarısı gösterir. Bu, dosyanın zararlı olduğu anlamına gelmez; Microsoft yalnızca yayıncıyı
doğrulayamadığını söyler. **Ek bilgi → Yine de çalıştır** ile devam edilir. Uyarının kalıcı olarak kalkması için bir
(tercihen EV) kod imzalama sertifikası alınıp `electron-builder`'a tanıtılması ya da uygulamanın zamanla
SmartScreen itibarı kazanması gerekir.

## Geliştirme

Gereken: Node.js 20+ ve npm, Windows 10/11.

```powershell
npm install
npm start
```

- `npm test` — config doğrulama, Java sürüm seçimi ve sunucu ping ayrıştırma testleri (`node:test`).
- `npm run icon` — `build/icon.svg` → `icon.png` (256 px) → `icon.ico` üretir (ABN logosundan).
- Geliştirme modunda DevTools: `Ctrl+Shift+I`.
- Microsoft girişi için önce [SETUP-MICROSOFT.md](SETUP-MICROSOFT.md). Onay beklerken `config.json` içinde
  `"devOfflineAccount": true` ile kullanıcı adıyla giriş yapıp `online-mode=false` yerel bir sunucuda test edebilirsin
  (sadece `npm start`; paketlenmiş sürümde her zaman kapalı).

Geliştirme için ortam değişkenleri (paketlenmiş sürümde yok sayılır):

| Değişken | İşlev |
| --- | --- |
| `NEXUS_HOME` | Oyun/ayar klasörünü `%APPDATA%\.abbysnexus` yerine başka bir yere alır. |
| `NEXUS_CONFIG_DIR` | `config.json`'ı bu klasörden okur. |
| `NEXUS_SMOKE`, `NEXUS_SMOKE_STEPS` | Duman testi: adım dosyasını çalıştırıp ekran görüntüsü alır, sonra kapanır. |

### Proje yapısı

```
config.json            sunucuya özel tüm değerler
data/                  haber ve arkadaş listesi örnek JSON'ları (URL yoksa bunlar kullanılır)
design/                tasarım spesifikasyonu (prototip)
src/main/              ana süreç: pencere, IPC, giriş, Java, oyun, ping, güncelleme
src/preload.js         contextBridge ile güvenli API (window.nexus)
src/renderer/          arayüz (prototipten port)
test/                  otomatik testler
.github/workflows/     v* etiketiyle Windows build + GitHub Release
```

Güvenlik: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, katı CSP, sadece izinli IPC kanalları.
Ana süreçteki her IPC çağrısı hatayı yakalar ve arayüze teknik ayrıntı değil Türkçe bir mesaj döndürür.

## Build

```powershell
npm run dist
```

`dist\` klasörüne şunlar çıkar:

- `AbbysNexusLauncher-Setup-<sürüm>.exe` — NSIS kurulum (tek tık, kullanıcı başına)
- `AbbysNexusLauncher-Portable-<sürüm>.exe` — kurulumsuz sürüm
- `latest.yml` ve `.blockmap` — otomatik güncelleme meta verisi

Build imzasızdır (yukarıdaki SmartScreen notu).

## Release alma

GitHub reposu public olmalı (otomatik güncelleme token'sız indirir).

1. `package.json` içindeki `version` değerini artır (ör. `0.1.1`) ve commit'le.
2. Etiketi oluşturup gönder:

   ```powershell
   git tag v0.1.1
   ```
   ```powershell
   git push origin main --tags
   ```

3. `.github/workflows/release.yml` çalışır: testler → Windows build → `.exe`'ler ve `latest.yml` GitHub Release'e
   yüklenir. Etiket ile `package.json` sürümü aynı değilse iş durur.
4. Kurulu launcher'lar bir sonraki açılışta güncellemeyi bulur, açılış ekranında indirir ve kendini yeniden başlatır.

### İlk kez GitHub'a yükleme

Bu repo yerelde hazırlandı ama GitHub'a gönderilmedi (makinede `gh` CLI yoktu). [GitHub CLI](https://cli.github.com)
kurup `gh auth login` ile giriş yaptıktan sonra repo kökünde tek komut:

```powershell
gh repo create abbys-nexus-launcher --public --source . --remote origin --push; git push origin v0.1.0
```

Repo başka bir kullanıcı/organizasyon altında açılırsa `package.json` → `build.publish.owner` ve `repository.url`
değerlerini güncelle (workflow, CI'da owner/repo'yu zaten otomatik geçersiz kılar; yerel `npm run dist` bu değerleri
`app-update.yml`'a yazar).

## config.json alanları

| Alan | Tür | Açıklama |
| --- | --- | --- |
| `serverName` | metin | Sunucu adı. Açılış başlığında, OYNA kartında ve oyunun sunucu listesinde görünür. |
| `serverHost` | metin | Sunucu alan adı ya da IP'si (port olmadan). SRV kaydı varsa ping için kullanılır. Şu an yer tutucu: `play.abbysnexus.com`. |
| `serverPort` | sayı | Sunucu portu (varsayılan 25565). |
| `minecraftVersion` | metin | İndirilecek vanilla sürüm (ör. `1.21.1`). Java sürümü ve quickPlay/`--server` seçimi buna göre yapılır. |
| `newsUrl` | URL | Haberler JSON'u. Boşsa ya da ulaşılamazsa `data/news.json` kullanılır. |
| `friendsUrl` | URL | Arkadaş listesi JSON'u. Boşsa ya da ulaşılamazsa `data/friends.json` kullanılır. |
| `azureClientId` | GUID | Azure uygulama kaydının client ID'si. Boşsa giriş ekranı kurulum talimatı gösterir. Bkz. SETUP-MICROSOFT.md. |
| `discordUrl`, `websiteUrl` | URL | Sağdaki sosyal düğmeler. |
| `youtubeUrl`, `instagramUrl`, `tiktokUrl` | URL | İsteğe bağlı sosyal düğmeler. Boşsa düğme "henüz ayarlanmadı" der. |
| `devOfflineAccount` | true/false | Sadece geliştirme: kullanıcı adıyla çevrimdışı giriş. Release build'de her zaman kapalı. |

### Haber JSON biçimi

```json
[
  { "id": "v0.3.2", "tag": "Güncelleme", "title": "v0.3.2 · Telefon geldi", "desc": "Kısa açıklama", "url": "https://...", "image": "https://.../kapak.jpg" }
]
```

İlk üç haber gösterilir. `image` yoksa kart prototipteki gibi şehir sahnesinden bir kesit gösterir; `url` varsa karta
tıklayınca tarayıcıda açılır. `id` değişince (ve "Haber bildirimleri" açıksa) launcher "Yeni haber" bildirimi verir.

### Arkadaş JSON biçimi

```json
[
  { "name": "Selin", "status": "Kafede · Liman Mah.", "state": "online", "skin": 2 }
]
```

`state`: `online` (yeşil), `busy` (sarı), `offline` (gri, soluk). `skin`: 0-5 arası piksel yüz.

## Bilinen eksikler

Bkz. [DECISIONS.md](DECISIONS.md) — her tasarım/teknik karar ve varsayım tek satır olarak orada.
