# Microsoft girişini ayarlama (Azure + Minecraft API onayı)

Launcher, oyuncuları **Microsoft → Xbox Live → XSTS → Minecraft** zinciriyle giriş yaptırır. Bunun için launcher'ın
Microsoft'ta kayıtlı bir uygulaması (client ID) olması **ve** bu uygulamanın Minecraft API'sini kullanmak için
Microsoft tarafından **onaylanmış** olması gerekir.

> **Önemli:** Onay gelmeden gerçek giriş ÇALIŞMAZ. Microsoft girişi ve Xbox adımları başarılı olur, ama son adımda
> Minecraft sunucusu (`api.minecraftservices.com`) isteği reddeder. Launcher bu durumda
> "Minecraft girişi reddedildi. Launcher'ın Azure kaydı Minecraft API için henüz onaylanmamış olabilir" der.
> Onay beklerken yerel test için `devOfflineAccount` kullanılabilir (aşağıda).

---

## 1. Azure'da uygulama kaydı oluştur

1. <https://portal.azure.com> adresine bir Microsoft hesabıyla gir. (Hesabının bir Azure/Entra kiracısı yoksa ücretsiz
   Azure hesabı açman istenebilir; uygulama kaydı ücretsizdir.)
2. Arama çubuğuna **"Uygulama kayıtları"** (App registrations) yaz ve aç.
3. **+ Yeni kayıt** (New registration):
   - **Ad:** `Abby's Nexus Launcher`
   - **Desteklenen hesap türleri:** **"Yalnızca kişisel Microsoft hesapları"**
     (*Personal Microsoft accounts only*). Minecraft hesapları kişisel Microsoft hesaplarıdır.
   - **Yeniden yönlendirme URI'si (Redirect URI):**
     - Platform: **"Ortak istemci/yerel (mobil ve masaüstü)"** (*Public client/native (mobile & desktop)*)
     - Adres: `https://login.live.com/oauth20_desktop.srf`
4. **Kaydet** (Register).

## 2. Public client akışını aç

1. Uygulamanın sayfasında sol menüden **Kimlik doğrulama** (*Authentication*) bölümüne gir.
2. Yönlendirme adresinin **Mobil ve masaüstü uygulamaları** altında `https://login.live.com/oauth20_desktop.srf`
   olarak durduğunu kontrol et.
3. **Gelişmiş ayarlar** → **"Ortak istemci akışlarına izin ver"** (*Allow public client flows*) → **Evet**.
4. **Kaydet**.

> İstemci gizli anahtarı (*client secret*) OLUŞTURMA. Masaüstü uygulamaları gizli anahtar saklayamaz; launcher
> public client olarak çalışır.

## 3. Client ID'yi config.json'a yaz

1. Uygulamanın **Genel bakış** (*Overview*) sayfasından **Uygulama (istemci) kimliği** (*Application (client) ID*)
   değerini kopyala. `1234abcd-12ab-34cd-56ef-1234567890ab` biçiminde bir GUID'dir.
2. Repo kökündeki `config.json` dosyasında:

   ```json
   "azureClientId": "1234abcd-12ab-34cd-56ef-1234567890ab"
   ```

3. Değişikliği commit'le ve yeni bir sürüm yayınla (README → "Release alma"). Client ID gizli bir bilgi değildir;
   repoda durabilir.

`azureClientId` boşsa launcher çökmez; giriş düğmesine basıldığında bu belgeye yönlendiren bir açıklama gösterir.

## 4. Minecraft API için Microsoft'a onay başvurusu yap

Microsoft, 2022'den beri yeni Azure uygulamalarının Minecraft hizmetlerine erişimini **elle onaylıyor**.

1. Başvuru formu: <https://aka.ms/mce-reviewappid> (Minecraft "AppID Review" formu).
2. Formda genellikle şunlar istenir:
   - **Application (client) ID** (adım 3'teki GUID)
   - **Directory (tenant) ID** (Genel bakış sayfasında)
   - Uygulamanın adı ve ne yaptığı: *"Abby's Nexus adlı Minecraft Java sunucusu için launcher. Oyuncular Microsoft
     hesabıyla giriş yapar, vanilla Minecraft Java Edition indirilip başlatılır ve oyuncu doğrudan sunucuya bağlanır."*
   - İletişim e-postası, web sitesi / Discord bağlantısı, varsa GitHub reposu.
3. Gönder ve bekle. Onay **günler ile birkaç hafta** sürebilir. Sonuç e-postayla gelir.
4. Onay gelene kadar gerçek Microsoft girişi son adımda reddedilir (yukarıdaki not). Onay geldikten sonra ek bir şey
   yapmana gerek yok; aynı client ID ile giriş çalışmaya başlar.

## 5. Onay beklerken yerel test

`config.json` içinde `"devOfflineAccount": true` yaparsan, **sadece geliştirme modunda** (`npm start`) giriş ekranında
kullanıcı adıyla çevrimdışı giriş görünür. Bu hesap yalnızca `server.properties` içinde `online-mode=false` olan
yerel bir test sunucusuna bağlanabilir. Paketlenmiş (release) sürümde bu seçenek her durumda kapalıdır.

## Sık karşılaşılan hatalar

| Launcher'daki mesaj | Anlamı |
| --- | --- |
| "Microsoft girişi henüz ayarlanmadı" | `azureClientId` boş ya da GUID değil. |
| "Minecraft girişi reddedildi…" | Uygulama Minecraft API için henüz onaylı değil (adım 4). |
| "Bu Microsoft hesabının bir Xbox profili yok" | Oyuncu bir kez <https://xbox.com>'a girip profil oluşturmalı. |
| "Bu hesapta Minecraft Java Edition yok" | Hesap oyunu satın almamış ya da hiç oyuncu adı seçmemiş. |
| Giriş penceresinde "redirect_uri geçersiz" | Adım 1/2'deki yönlendirme adresi tam olarak `https://login.live.com/oauth20_desktop.srf` olmalı. |
