# Play Games başarımları — sabah kurulum rehberi

32 başarımı Play Console'a **tek tek girmiyoruz**: hepsi (ad, açıklama, puan,
ikon, Türkçe/İngilizce) bu klasördeki ZIP'te hazır, "Başarımları içe aktar" ile
tek seferde yükleniyor. Toplam süre ~30-45 dakika.

| Dosya | Ne işe yarar |
|---|---|
| `panthop-achievements-en.zip` | Varsayılan dil **İngilizce** ise bunu yükle (Türkçe çeviri içinde) |
| `panthop-achievements-tr.zip` | Varsayılan dil **Türkçe** ise bunu yükle (İngilizce çeviri içinde) |
| `name-to-id.json` | Sonradan ID'leri koda eşlemek için — dokunma |

Yeniden üretmek için: `npm run store:achievements:play`

---

## Adım 1 — Play Games Services projesini oluştur

Play Console → Panthop → **Büyüme (Grow users) → Play Games Services →
Kurulum ve yönetim → Yapılandırma**

1. "Oyununuz zaten Google API'leri kullanıyor mu?" → **Hayır, yeni proje oluştur**
2. **Özellikler (Properties):** görünen ad `Panthop`, kısa açıklama (mağaza
   metninden), kategori **Arcade**. İkon/kapak isteğe bağlı.
3. Kaydet.

## Adım 2 — Kimlik bilgisi (credential) ekle

Aynı Yapılandırma sayfasında → **Kimlik bilgisi ekle → Android**

1. Önce **OAuth izin ekranı** istenecek: sayfadaki bağlantıyla Google Cloud'a git →
   Kullanıcı türü **External** → uygulama adı `Panthop`, destek e-postası, geliştirici
   e-postası → kaydet (kapsam eklemeye gerek yok) → **Yayınla (Publish app)**.
2. Play Console'a dön → Android kimlik bilgisi: paket adı `com.simpleonetap.panthop`
   otomatik gelir. **SHA-1:** Play'in uygulama imzalama anahtarını seç (Play
   App Signing). Yerelde imzalanmış derlemeyi de denemek istersen kendi upload
   anahtarının SHA-1'i için ikinci bir Android kimlik bilgisi ekle.
3. Kaydet.

> Mağazadan yüklenen uygulama Play'in anahtarıyla imzalanır. Upload anahtarının
> SHA-1'ini girmek tek başına yetmez — giriş "SIGN_IN_REQUIRED / 10" hatası verir.

## Adım 3 — Başarımları içe aktar

**Kurulum ve yönetim → Başarımlar → Başarımları içe aktar → Yükle**

1. Varsayılan dili kontrol et (Play Games projesinin dili, genelde mağaza
   girişinin varsayılan dili). İngilizce ise `-en.zip`, Türkçe ise `-tr.zip`.
2. ZIP'i seç → **Taslak olarak kaydet**.
3. Listede 32 başarım, her birinde ikon ve puan görünmeli. Toplam **810 puan**.
   "Müzisyen / Musician" **Gizli**, diğerleri **Görünür**.

Hata çıkarsa ekran görüntüsünü at; ZIP'i düzeltip yeniden üretirim.

> **"Yerel ayar desteklenmiyor" hatası (28 Ekim'de yaşandı):** Play Games
> projesine Türkçe dili eklenmemişse çeviri dosyası reddediliyor. Önce
> Yapılandırma → Özellikler → çevirilere **Türkçe (tr-TR)** ekle, sonra aynı
> ZIP'i yükle. Olmazsa `-nolocale.zip` çevirisiz yükler; Türkçe metinler
> sonradan elle girilir (`name-to-id.json`'da hepsi var).

> Yayınlandıktan sonra **Gizli/Görünür** ve **artımlı/standart** türü
> değiştirilemiyor. Hepsi standart (tek seferde açılan); oyun ilerlemeyi zaten
> kendisi sayıyor.

## Adım 4 — Test kullanıcıları

**Kurulum ve yönetim → Test kullanıcıları** → kendi Google hesabını ve kapalı
testteki kişileri ekle. Play Games projesi yayınlanana kadar yalnızca bunlar
giriş yapıp başarım açabilir.

## Adım 5 — ID'leri al ve bana ver

**Başarımlar** sayfası → **Kaynakları al (Get resources)** → **Android** sekmesi →
XML'in tamamını kopyala.

Bu klasöre `games-ids.xml` olarak kaydet (ya da sohbete yapıştır), sonra:

```bash
node tools/apply-play-ids.mjs
```

Bu tek komut şunları yapar:
- 32 ID'yi `js/services/providers/playgames.js` → `LOCAL_TO_PLAY`'e yazar
- Proje ID'sini `strings.xml` → `game_services_project_id`'ye yazar
- `AndroidManifest.xml`'e Play Games `APP_ID` meta-data satırını ekler
  (**şu an eksik** — eklenti bunsuz giriş yapamıyor)

## Adım 6 — Derle, test et, yayınla

1. `versionCode` → 4 (`android/app/build.gradle`)
2. Derle:
   ```bash
   npm run build
   npx cap sync android
   node tools/make-app-icon.mjs
   cd android && ./gradlew.bat :app:bundleRelease
   ```
3. AAB'yi **Dahili test**'e yükle → telefondan indir → oyunu aç: Play Games
   girişi çıkmalı → bir başarım aç (ör. 5 tur oyna) → Play Games uygulamasında
   görünüyor mu bak.
4. Çalışıyorsa: Play Games Services → **Yayınla (Review and publish)** — bu kısım
   anında yayına girer, ayrı inceleme beklemez.
5. Aynı AAB'yi **Üretim**'e gönder.

> Play Games projesini **oyunun üretim sürümünden önce** yayınla; yoksa gerçek
> oyuncular giriş yapamaz (yalnızca test kullanıcıları yapabilir).

---

## Puan dağılımı (toplam 810 / 1000)

Kalan 190 puan sonradan eklenecek başarımlar için boş bırakıldı.

| Grup | Puanlar |
|---|---|
| Tırmanış (25…1000 skor) | 5 · 10 · 15 · 20 · 25 · 35 · 45 · 60 |
| Parçalama (10…600) | 5 · 10 · 15 · 25 · 35 · 50 |
| Turlar (5…500) | 5 · 15 · 30 · 60 |
| Zıplama (50…5000) | 5 · 10 · 25 · 50 |
| Oyun süresi (10 dk…10 sa) | 5 · 10 · 15 · 30 · 60 |
| Hayatta kalma (30 sn…5 dk) | 10 · 15 · 30 · 50 |
| Müzisyen (gizli) | 30 |
