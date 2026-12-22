# XP Desktop

Tarayıcıda çalışan bir Windows XP (Luna) masaüstü: **[mihrimatrix.github.io/xp-clone-react](https://mihrimatrix.github.io/xp-clone-react/)**

Energy Star logolu BIOS ekranıyla başlar, Hoş Geldiniz ekranından oturum açılır ve MSN Messenger kendiliğinden bağlanır. Masaüstündeki pencereler sürüklenir, boyutlandırılır, simge durumuna küçültülür ve ekranı kaplar. Uygulamalar gerçekten çalışır ve tarayıcıda saklanan ortak bir dosya sistemini kullanır.

React 19, TypeScript, Bun, [xp.css](https://botoxparty.github.io/XP.css/), react-rnd ve zustand ile yazıldı. Arka uç yok: sunucu yalnızca uygulama paketini, isteğe bağlı duvar kâğıdını ve ses dosyalarını sunar.

![Başlat menüsü ve Belgelerim açık masaüstü](docs/screenshots/desktop.png)

| BIOS                                                                    | MSN Messenger 7.5                                                               |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![BIOS ekranı](docs/screenshots/bios.png)                               | ![MSN Messenger ve bir sohbet](docs/screenshots/messenger.png)                  |
| **Açılış**                                                              | **Hoş Geldiniz**                                                                |
| ![Açılış ekranı](docs/screenshots/boot.png)                             | ![Hoş Geldiniz ekranı](docs/screenshots/login.png)                              |
| **Paint, Notepad, Hesap Makinesi, Mayın Tarlası**                       | **Internet Explorer ve Komut İstemi**                                           |
| ![Uygulamalar](docs/screenshots/apps.png)                               | ![Internet Explorer ve Komut İstemi](docs/screenshots/internet.png)             |
| **Denetim Masası ve Görüntü Özellikleri**                               | **WordPad, Resim ve Faks Görüntüleyicisi, Görev Yöneticisi**                    |
| ![Denetim Masası ve Görüntü Özellikleri](docs/screenshots/settings.png) | ![WordPad, Resim Görüntüleyici ve Görev Yöneticisi](docs/screenshots/tools.png) |
| **Solitaire ve Windows Media Player**                                   | **Outlook Express ve bilimsel Hesap Makinesi**                                  |
| ![Solitaire ve Media Player](docs/screenshots/games.png)                | ![Outlook Express ve Hesap Makinesi](docs/screenshots/mail.png)                 |
| **3D Pipes ekran koruyucusu**                                           | **Ekran koruyucu ayarları**                                                     |
| ![3D Pipes](docs/screenshots/pipes.png)                                 | ![3D Text ayarları](docs/screenshots/savers.png)                                |

> Arayüz, gerçek XP gibi İngilizcedir. Bu belgede Türkçe adlarının yanında arayüzdeki İngilizce adları da verildi.

## Özellikler

**Oturum**

- 2003 model bir bilgisayarın BIOS ekranı: bellek sayımı, disk listesi, sağ üstte Energy Star. Tıklama, Esc ya da Enter bu ekranı atlar.
- DEL, mavi CMOS Setup ekranını açar. F10 ile kaydedilen ayarlar gerçekten işler (örneğin hızlı bellek testi, açılış sırası).
- Ardından ilerleme çubuklu açılış ekranı ve Hoş Geldiniz ekranı gelir. Oturum açmak için kullanıcı kutucuğuna tıklayın.
- Oturumu Kapat penceresi (Switch User / Log Off) ve Bilgisayarı Kapat penceresi (Stand By / Turn Off / Restart). Pencere açıkken arkadaki masaüstü XP'deki gibi griye döner.
- Açılış, oturum açma, oturum kapatma ve kapanış sesleri Web Audio ile üretilir. İsterseniz kendi ses dosyalarınızı koyabilirsiniz.
- Görüntü Özellikleri'nde ayarlanan bekleme süresinden sonra ekran koruyucu açılır. XP'deki on birinin hepsi var: 3D FlowerBox, 3D Flying Objects, 3D Pipes, 3D Text, Beziers, Blank, Marquee, My Pictures Slideshow, Mystify, Starfield ve Windows XP. Ayarlanabilenlerin kendi ayar penceresi vardır. İstenirse dönüşte Hoş Geldiniz ekranı gelir.

**Kabuk**

- Masaüstünde Belgelerim, Bilgisayarım, Geri Dönüşüm Kutusu ve Internet Explorer'ın yanında programların oklu kısayolları durur. Kısayollar gerçek `.lnk` dosyalarıdır: silinir, taşınır, yeniden adlandırılır. Yenisi "Create Shortcut", "Paste Shortcut" ya da "Send To ▸ Desktop (create shortcut)" ile yapılır.
- Simgeler bir ızgaraya oturur:
  - fareyle alan seçme ve sürükleyip taşıma,
  - F2 ile yeniden adlandırma,
  - sağ tık menüsü: New ▸ Folder / Bitmap Image / Rich Text Document / Text Document, Arrange Icons By, Refresh, Properties.
- Pencereler:
  - sürükleme ve boyutlandırma,
  - başlık çubuğuna çift tıklayınca ekranı kaplama,
  - görev çubuğuna küçültme ve Alt+F4 ile kapatma,
  - 640 px'ten dar ekranlarda (telefon) boyutlandırılabilen pencereler ekranı kaplayarak açılır, diğerleri ekrana sığacak yere konur. Sabit boyutlu bir pencere ekrandan büyükse küçültülerek çizilir. Telefon döndürülünce pencereler yeniden yerleşir,
  - başlık simgesinde ve görev çubuğu düğmesinin sağ tık menüsünde pencere menüsü,
  - görev çubuğunun sağ tık menüsünden basamaklama ve döşeme,
  - küçültürken ve büyütürken XP'deki gibi uçan başlık çubuğu.
- Görev çubuğu: başlat düğmesi, görev düğmeleri ve bildirim alanı. Bildirim alanında şunlar bulunur:
  - gizli simgeleri açan "<" düğmesi,
  - MSN Messenger simgesi: durum değiştirme, oturumu açıp kapatma,
  - Güvenlik Merkezi ve ağ simgeleri, ilk açılıştaki uyarı balonu,
  - tıklayınca ses düzeyi penceresini açan ses simgesi,
  - çift tıklayınca Tarih ve Saat Özellikleri'ni açan saat.
- Başlat menüsü:
  - en son kullanılan programları öne alan sık kullanılanlar listesi,
  - sabit Internet ve E-mail girişleri,
  - All Programs (Accessories, Games, Startup),
  - Belgelerim, Son Kullanılan Belgelerim, Resimlerim, Müziğim ve Bilgisayarım,
  - Denetim Masası, Yazıcılar ve Fakslar, Yardım ve Destek, Ara ve Çalıştır.
- Geri Dönüşüm Kutusu: silinen öğeler geri yüklenebilir veya kalıcı olarak silinebilir.
- Üç Luna renk şeması: Default (blue), Olive Green ve Silver.
- Dokunmatik ekranda basılı tutmak sağ tıktır.

**Uygulamalar**

| Uygulama            | Neler çalışıyor                                                                                                                                                                                                                                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows Gezgini     | Görev bölmesi, klasör ağacı (Folders), arama bölmesi, Geri/İleri/Yukarı, adres çubuğu, beş görünüm (Thumbnails, Tiles, Icons, List, Details), sıralama; Bilgisayarım, C: sürücüsü, Ağ Bağlantılarım ve gizli sistem klasörleri; dosya özellikleri; kes-kopyala-yapıştır, yeniden adlandır, sil                 |
| Notepad             | XP tarzı dosya penceresiyle Aç / Kaydet / Farklı Kaydet, Bul / Değiştir / Git, yazı tipi, Word Wrap, durum çubuğu, Sayfa Yapısı ve yazdırma, Saat/Tarih (F5), `.LOG` dosyaları, kaydedilmemiş değişiklik uyarısı                                                                                               |
| Hesap Makinesi      | Standart görünüm; işlem önceliği, parantez, trigonometri, Hex/Dec/Oct/Bin, bit işlemleri ve İstatistik Kutusu olan Bilimsel görünüm; basamak gruplama                                                                                                                                                          |
| Mayın Tarlası       | Beginner / Intermediate / Expert / Custom seviyeleri, bayrak ve ? işaretleri, en iyi süreler, F2 ile yeni oyun                                                                                                                                                                                                 |
| Paint               | XP'nin on altı aracı (seçim, serbest seçim, metin, eğri, çokgen… dahil), saydam seçim, yakınlaştırma ve ızgara, Döndür / Uzat-Eğ / Ters Çevir / Öznitelikler, Renkleri Düzenle penceresi, geri alma, yazdırma, masaüstü arka planı yapma; File > Send… resmi gerçek bilgisayara indirir                        |
| Resim Görüntüleyici | Klasördeki resimler arasında Önceki/Sonraki, Best Fit / Actual Size / yakınlaştırma, döndürme (dosyaya kaydedilir), slayt gösterisi (F11), sil, Copy To, masaüstü arka planı yap, Paint'te düzenle                                                                                                             |
| WordPad             | Yazı tipi ve boyutu, kalın/italik/altı çizili, renk, hizalama, madde işaretleri; Bul / Değiştir, Paragraf, Tarih ve Saat, Seçenekler pencereleri; araç çubuğu, biçim çubuğu, cetvel ve durum çubuğu; `.rtf` olarak kaydetme                                                                                    |
| Görev Yöneticisi    | Applications (End Task, Switch To, New Task), Processes (End Process kaydetmeden kapatır), Performance, Networking ve Users sekmeleri. Görev çubuğunda sağ tık ya da Ctrl+Shift+Esc                                                                                                                            |
| Solitaire           | Klondike: sürükle-bırak (dokunmatik de), çift tıkla temele gönderme, sağ tıkla uygun bütün kartları gönderme, Draw One / Draw Three, Standard / Vegas / None puanlaması, süre, sekiz kart arkası, geri alma, zıplayan kartlarla kazanma                                                                        |
| Media Player 9      | Now Playing ve Media Library, çalma listesi, sarma, ses, karıştır, tekrarla; Bars / Scope / Ambience görselleştirmeleri; File > Open ile bilgisayardaki ses dosyaları                                                                                                                                          |
| Internet Explorer 7 | Sekmeler, geçmiş, Giriş, Yenile/Durdur, arama kutusu, sık kullanılanlar. Çerçeve içinde açılmayı reddeden siteler için "görüntülenemiyor" sayfası ve "Open in Real Browser Tab" bağlantısı                                                                                                                     |
| Outlook Express     | Klasörler, ileti listesi ve önizleme, yazma / yanıtlama / iletme, taslaklar, Adres Defteri, arama. Posta sunucusu yoktur: Send, iletiyi gerçek bilgisayarın e-posta programında açar (`mailto:`) ve bir kopyasını Sent Items'a koyar                                                                           |
| MSN Messenger 7.5   | Oturum açılınca kendiliğinden bağlanır. Sekiz kişilik liste, durumlar, kişisel ileti, görüntü resmi; Türkçe ve İngilizce konuşan kişiler, 50 ifade, titreşim, göz kırpma, sohbet arka planı, dosya gönderme, Tic-Tac-Toe; bildirim balonları ve sesleri. Kişiler uydurmadır, hiçbir ileti bilgisayardan çıkmaz |
| Komut İstemi        | Ortak dosya sistemi üzerinde `CD DIR TREE TYPE COPY MOVE REN MD RD DEL ECHO CLS COLOR TITLE DATE TIME VER VOL IPCONFIG TASKLIST SHUTDOWN START HELP EXIT` komutları, ↑/↓ ile komut geçmişi                                                                                                                     |
| Görüntü Özellikleri | Themes, Desktop, Screen Saver, Appearance ve Settings sekmeleri; canlı önizleme ile duvar kâğıdı (hazır, Resimlerim'den ya da yüklenen), renk şeması, arka plan rengi, ekran koruyucu                                                                                                                          |
| Denetim Masası      | Kategori ve Klasik görünüm; Görüntü, Sistem (Aygıt Yöneticisi dahil), Tarih ve Saat (dünya haritasıyla), Ses, Erişilebilirlik, Klasör Seçenekleri, Program Ekle/Kaldır, Güvenlik Merkezi, Kullanıcı Hesapları                                                                                                  |
| Yardım ve Destek    | Konular, arama ve ilgili pencereleri açan bağlantılar                                                                                                                                                                                                                                                          |

**Klavye**

- Ctrl+Esc başlat menüsünü açar, Alt+F4 etkin pencereyi kapatır, Esc menüleri ve iletişim kutularını kapatır.
- Ctrl+Shift+Esc Görev Yöneticisi'ni açar (tarayıcı tuşu bırakırsa).
- Dosyalarda Enter, Del, F2 ve Ctrl+A / C / X / V çalışır.
- Gezgin'de Backspace bir üst klasöre çıkar.

## Docker ile çalıştırma

```bash
docker compose up -d --build
```

Uygulama 3000 numaralı portu dinler. Nginx Proxy Manager'da yönlendirme adresi olarak `http://<sunucu>:3000` girin.

Yerelde denemek için ayar gerekmez: <http://localhost:3000>. Başka bir port için `PORT=8080 docker compose up -d --build` yazın.

Yayına alırken sitenin herkese açık adresini `SITE_URL` ile verin. Bunun için `docker-compose.yml` dosyasının yanına bir `.env` koyun:

```
SITE_URL=https://xp.example.com
```

Canonical bağlantısı, Open Graph adresleri ve site haritası bundan üretilir; paylaşım önizlemeleri mutlak adres ister. Boş bırakılırsa sunucu isteğin kendi adresini kullanır (ters vekil arkasında `X-Forwarded-Proto` ve `X-Forwarded-Host` başlıklarına bakar).

Ana makinede port açmak istemiyorsanız container'ı NPM ile aynı Docker ağına alın:

1. [docker-compose.yml](docker-compose.yml) içindeki `networks` bloğunun yorumunu kaldırın.
2. `ports` bölümünü silin.
3. NPM'de yönlendirme adresini `http://xp-desktop:3000` yapın.

İmaj hakkında:

- `oven/bun:1.5-distroless` tabanlıdır ve diskte yaklaşık 290 MB tutar. İçinde yalnızca Bun ve C kitaplığı vardır; kabuk ve paket yöneticisi yoktur, bu yüzden `docker exec … sh` çalışmaz.
- `docker scout cves xp-desktop` 22 Aralık 2026'da kritik, yüksek ya da orta düzeyde açık bulmadı. Alpine tabanlı imajda 17 açık vardı.
- root olmayan bir kullanıcıyla, salt okunur dosya sistemiyle ve hiçbir Linux yetkisi olmadan çalışır. Health check içerir.
- Bun, uygulamayı container açılırken paketleyip küçültür.
- Hash'li dosyalar `Cache-Control: immutable` başlığıyla sunulur.

## Geliştirme

[Bun](https://bun.sh) 1.4 veya üstü gerekir.

```bash
bun install
bun run dev        # http://localhost:3000, anında yenilemeli
bun test           # dosya sistemi ve lib/ içindeki saf mantık (Hesap Makinesi, Paint, Solitaire, Komut İstemi, posta, ...)
bun run e2e        # Playwright ile tarayıcı testleri (ilk seferde: bunx playwright install chromium)
bun audit          # paketlerdeki bilinen açıklar
bun run typecheck
bun run lint       # ESLint (typescript-eslint + react-hooks) ve Prettier kontrolü
bun run format     # Prettier ile biçimlendir (printWidth 120)
bun run build      # dist/ içine statik paket
bun start          # production sunucusu (Docker imajıyla aynı)
```

`main`'e her push ve her pull request'te [ci.yml](.github/workflows/ci.yml) tip kontrolünü, lint'i, birim testlerini ve Playwright testlerini çalıştırır. Playwright testleri `e2e/` klasöründedir ve `.e2e.ts` ile biter, böylece `bun test` onları almaz. Masaüstü (1280×800) ve telefon (Pixel 7) görünümü için ayrı projeler var.

`dist/` herhangi bir statik sunucuda, alt klasörde de çalışır. Tek fark: `public/wallpapers/` içinde fotoğraf yoksa Bliss yerine düz renk görünür (çizilmiş tepe yalnızca sunucuda). `main`'e her push [GitHub Pages](https://mihrimatrix.github.io/xp-clone-react/)'e yayınlanır ([pages.yml](.github/workflows/pages.yml)). Kendi adresinizde yayınlarken `SITE_URL=https://alan.adi bun run build` ile derleyin; adres verilmezse canonical bağlantısı, paylaşım görseli ve site haritası eksik kalır.

## Kendi duvar kâğıdınız ve sesleriniz

Sunucu bu dosyaları `public/` klasöründen okur, yeniden derleme gerekmez:

- **Duvar kâğıdı:** `public/wallpapers/bliss.jpg` (veya .png / .bmp / .webp) Bliss duvar kâğıdı olarak kullanılır. Dosya yoksa çizilmiş bir benzeri gösterilir.
- **Telif uyarısı:** Orijinal Bliss fotoğrafının telif hakkı Microsoft'a aittir. Yalnızca kendi kopyanızı kullanın. Bu dosyayı herkese açık depolara ve hakkınız olmayan herkese açık yayınlara koymayın.
- **Sesler:** `public/sounds/<ad>.wav|mp3|ogg` dosyası ilgili üretilmiş sesin yerine geçer. Ses adları: `startup logon logoff shutdown error exclamation ding notify recycle navigate online message nudge beep`.

## Proje yapısı

```
src/
  index.ts          Bun sunucusu: HTML paketi, /wallpapers/bliss, /sounds/*
  site.ts           sitenin tanıtımı: başlık, Open Graph, manifest, site haritası, robots.txt, 404 sayfası
  App.tsx           masaüstü, pencere katmanı, görev çubuğu, iletişim kutuları
  components/shell/ Window, Taskbar, StartMenu, Desktop, Bios, Session (açılış/Hoş Geldiniz/oturum kapatma), Messenger (bildirimler), menüler
  components/apps/  uygulama bileşenleri (Notepad.tsx, Paint.tsx, ...)
  lib/              React'siz mantık ve testleri (calculator, cmd, minesweeper, paint, grid, sound, files) + registry.ts
  styles/           global.css ve uygulama başına bir CSS dosyası
  store/            zustand store'ları: fs (sanal dosya sistemi), windows, settings, mail, messenger, hepsi kalıcı
  assets/icons/     SVG simgeler (styles/icons.css içindeki .ico-<ad> sınıfları)
  assets/cards/     Solitaire'in resimli kartları ve kart arkaları (styles/cards.css)
  assets/samples/   Resimlerim'e konan özgün örnek resimler (SVG)
e2e/                Playwright testleri (playwright.config.ts)
```

Durum `localStorage`'da (dosyalar, ayarlar, iletiler) ve `sessionStorage`'da (açık pencereler) tutulur. Makineyi sıfırlamak için sitenin verilerini temizleyin.

## Nasıl çalışır

**Sunucu ve paketleme.** `src/index.ts` bir `Bun.serve` sunucusudur. `index.html` dosyasını doğrudan import eder ve Bun, sayfanın kullandığı TSX ve CSS dosyalarını istek geldiğinde paketler (geliştirmede anında yenilemeyle). xp.css içinde Bun'ın katı CSS ayrıştırıcısının reddettiği birkaç seçici var. `xp-css-fix.ts` eklentisi bu seçicileri dosya yüklenirken düzeltir. Eklenti geliştirme sunucusu için `bunfig.toml` ile, `dist` paketi için `build.ts` (Bun.build API) ile bağlanır.

**SEO ve Open Graph.** Arama motorlarına, paylaşım önizlemelerine ve ana ekrana eklemeye söylenen her şey `src/site.ts` içindedir. `index.html` yalnızca bir `<meta name="site-head" />` yer tutucusu taşır. Sunucu onu her istekte, `build.ts` ise `dist/` için bir kez doldurur; yer tutucu bulunamazsa derleme hata verir.

- Üretilenler: başlık, açıklama, canonical, Open Graph ve Twitter etiketleri, JSON-LD (`WebApplication`), `site.webmanifest`, `robots.txt`, `sitemap.xml` ve Internet Explorer'ın "The page cannot be found" sayfası (`404.html`).
- Simge ve manifest bağlantıları görelidir, çünkü GitHub Pages siteyi `/xp-clone-react/` klasöründen sunar. Canonical, `og:url` ve `og:image` ise mutlak olmak zorundadır.
- Paylaşım görseli `public/og.png` (1200×630) uygulamanın kendi ekran görüntüsüdür.
- Arama motorları `robots.txt` dosyasını yalnızca alan adının kökünde arar, `mihrimatrix.github.io/xp-clone-react/robots.txt` okunmaz. Site haritasını bu yüzden [Search Console](https://search.google.com/search-console)'a elle ekleyin: `https://mihrimatrix.github.io/xp-clone-react/sitemap.xml`.

**Durum (zustand store'ları).**

- `useFs`, sanal diskin tamamıdır: `Record<id, FsNode>` biçiminde düz bir tablo. Her düğüm `parentId` tutar. Yollar, alt öğeler ve ağaç bu bağlardan türetilir. Ad karşılaştırması Windows'taki gibi büyük/küçük harf duyarsızdır.
  - Her işlem (oluşturma, taşıma, silme, geri yükleme…) tablonun bir kopyası üzerinde çalışır ve sonucu tek bir `set` ile yazar. Bu sayede yarıda atılan bir hata diski bozmaz. Arayüz hatayı yakalar ve XP mesaj kutusu olarak gösterir.
  - Silinen öğe `BIN` altına taşınır ve eski yerini `origParentId`'de saklar. `SYSTEM` içindeki klasörler "Access is denied" verir.
- `useWindows`, açık pencerelerin konumunu, boyutunu, z-sırasını, durumunu (normal/min/max) ve oturum aşamasını (`phase`) tutar.
  - Odak, küçültme ve büyütme hep `show()` üzerinden geçer. Etkin pencere hesaplanır: küçültülmemiş pencerelerin en üstteki.
  - Kaydedilmemiş işi olan uygulamalar `useCloseGuard` ile kapanmayı geciktirir. Pencereler `sessionStorage`'da tutulduğu için sekme kapanınca kaybolur.
- `useSettings`; duvar kâğıdını, ekran koruyucuyu, sesi, masaüstü simge konumlarını ve Mayın Tarlası rekorlarını `localStorage`'da tutar. zustand'ın varsayılan sığ birleştirmesi sayesinde sonradan eklenen ayarlar, eski kayıtlı veride varsayılan değerlerine düşer.

**Oturum.** Aşamalar `bios → boot → login → desktop → logoff/shutdown/restart → …` sırasıyla ilerler. `Session.tsx` masaüstü dışındaki her ekranı çizer, ilgili sesi çalar ve zamanlayıcıyla sonraki aşamaya geçer. Zamanlayıcı React 19'un `useEffectEvent`'iyle yazıldı: effect yeniden çalışmadan her zaman en güncel callback'i çağırır.

**Pencereler.** Her pencere bir `react-rnd` öğesidir ve `memo` ile sarılıdır. Bir pencereyi taşımak yalnızca o pencerenin `Win` nesnesini değiştirir, diğerleri yeniden çizilmez. Uygulamalar şu hook'ları kullanır:

- `useTitle`: başlık çubuğu ve görev çubuğu metni,
- `useCloseGuard`: "Değişiklikleri kaydetmek istiyor musunuz?",
- `useFitWindow`: pencereyi içeriğe göre boyutlama (Hesap Makinesi, Mayın Tarlası).

**Kabuk.**

- Masaüstü simgeleri 75 px'lik bir ızgaradadır. `grid.ts` içindeki saf fonksiyonlar her simgeyi kayıtlı hücresine ya da ilk boş hücreye yerleştirir. Bir simge dolu hücreye bırakılırsa en yakın boş hücreyi halka halka arar.
- `files.tsx`, masaüstü ve Gezgin için ortak dosya katmanıdır: açma, pano, silme/geri dönüşüm, sağ tık menüsü ve klavye kısayolları.
- Sürükle-bırak yerel HTML5 olaylarıyla yapılır. Bütün pencereler tek bir belgede olduğu için sürüklenen id'ler bir modül değişkeninde tutulur.
- Sağ tık menüleri ve iletişim kutuları (`msgBox`, `confirmBox`, `formBox`, `fileDialog`) aynı kalıbı kullanır. Fonksiyon bir store'a kayıt ekler ve bir Promise döner. Ekrandaki tek "Host" bileşeni bu kaydı çizer ve kullanıcının seçimiyle Promise'i çözer. Böylece uygulama kodu `if (await confirmBox(...))` diye yazabilir.

**Uygulamalar.** `apps/registry.ts` her uygulamanın id'sini (Çalıştır komutu da budur), başlığını, simgesini, bileşenini, boyutunu ve açtığı uzantıları listeler. `useWindows.open(appId, props)` bir pencere kaydı oluşturur. Bileşen pencerenin tamamını `{ win }` olarak alır.

- **Saf mantık modülleri:** Hesap Makinesi, Mayın Tarlası, Komut İstemi ve Paint'te mantık React'ten ayrı, saf modüllerdedir (`logic.ts`, `shell.ts`, `tools.ts`). Bu yüzden `bun test` onları tarayıcı olmadan doğrular.
  - **Hesap Makinesi:** `press(state, key)` bir durum makinesidir.
  - **Mayın Tarlası:** İlk tıklama her zaman güvenlidir, çünkü mayınlar ilk açılışta yerleştirilir.
  - **Komut İstemi:** `exec(line, cwd)` komutu sanal disk üzerinde çalıştırır. Sonuç olarak çıktı satırlarını ve arayüze talimatları döner.
- **Paint:** Ana tuval ile şeffaf bir önizleme tuvali kullanır. Kalem ve dolgu araçları kenarları yumuşatılmamış pikseller basar (Bresenham çizgi, satır tabanlı flood fill). Dosyalar sanal diske PNG data URL olarak yazılır.
- **Internet Explorer 7:** Her sekmenin kendi geçmişi ve yükleme durumu vardır. Siteler sandbox'lı bir `<iframe>` içinde açılır. 15 saniyede yüklenmeyen sayfa hata sayfasına düşer. `about:home` ile `about:tabs` React bileşenleridir.

**Yeni uygulamalar.**

- **Solitaire:** Kurallar ve puanlama `lib/solitaire.ts` içinde saf fonksiyonlardır; her hamle yeni bir `Game` nesnesi döner, bu yüzden geri alma eski durumları bir yığında tutmaktan ibarettir. Oyun numarası tohumlu bir PRNG'ye gider, aynı numara aynı dağıtımı verir (e2e testi buna dayanır). Sürükleme pointer olaylarıyla yapılır; bırakılan kart, kabul eden yığınlar içinde en çok üst üste bindiği yığına gider. Dar pencerede masa `scale` ile küçülür.
- **Media Player ve `.tune`:** Müziğim'deki şarkılar `.tune` dosyalarıdır: Notepad'de okunabilen küçük bir nota metni (`lib/tune.ts` formatı açıklar). Media Player bunları Web Audio osilatörleriyle çalar; bilgisayardan açılan ses dosyaları `<audio>` ile çalınır. İkisi de aynı `AnalyserNode`'dan geçer ve görselleştirmeler oradan beslenir. Şarkılar bu proje için yazılmış özgün ezgilerdir.
- **Hesap Makinesi (Bilimsel):** `lib/scientific.ts` ayrı bir durum makinesidir: işlem önceliği için bir yığın tutar, 10 dışındaki tabanlarda `BigInt` ile Qword/Dword/Word/Byte genişliğinde hesaplar.
- **WordPad:** Belgeler `.rtf` uzantılı dosyalarda izin listesine göre süzülmüş HTML olarak saklanır. Sanal diskteki her dosya (Notepad ile yazılmış olanlar dahil) açılırken `lib/wordpad.ts` ile temizlenir: yalnızca biçim etiketleri ve güvenli `style` özellikleri kalır.
- **Resim Görüntüleyici:** Resimlere çift tıklayınca artık Paint yerine bu açılır, XP'deki gibi. SVG örnek resimler vektör olarak döndürülür, piksele çevrilmez.
- **Görev Yöneticisi:** Süreç listesi açık pencerelerden üretilir (`lib/taskmgr.ts`). CPU grafiği bir benzetimdir; sayfa dosyası göstergesi ise `localStorage`'ın gerçek doluluğunu da sayar.
- **MSN Messenger:** Kişiler, konular ve cevaplar `lib/messenger.ts` ile `lib/messenger-talk.ts` içindedir: gelen iletinin dili ve konusu bulunur, kişinin henüz söylemediği bir cevap seçilir. Zamanlama, bildirimler ve oturum `store/messenger.ts` içindedir. Oturum bilgisi `sessionStorage`'dadır; Sign Out, sayfa yenilense de geçerli kalır.
- **Kısayollar:** Bir `.lnk` dosyasının içeriği hedefinin id'sidir. Bu yüzden hedef taşınsa da yeniden adlandırılsa da kısayol çalışır; hedef silinirse XP'nin "Problem with Shortcut" sorusu çıkar.
- **Eski kayıtlar:** `useFs` artık sürüm 4'tür. Daha önce kaydedilmiş bir disk açıldığında hiçbir dosyası silinmez, yalnızca sonradan eklenen örnek dosyalar (resimler, şarkılar, Welcome.rtf, sistem klasörleri, masaüstü kısayolları) eklenir.

**Ekran koruyucular.** `lib/saver-options.ts` listeyi ve varsayılan ayarları tutar; `useSettings` yalnızca değiştirilenleri saklar. Düz olanlar 2B tuvale (`lib/savers.ts`), üç boyutlular WebGL 2 ile (`lib/savers3d.ts`) çizilir. `lib/gl.ts` bunun için küçük bir çizicidir: `sheet()`, birim kareden bir yüzeye giden her fonksiyonu aydınlatılmış bir ağa çevirir. 3D Pipes her karede yalnızca borunun yeni uzayan parçasını çizer ve resmi silmez. Yol bulma `lib/pipes.ts` içinde, tarayıcı olmadan test edilir. XP'deki gibi top eklerin binde biri çaydanlık olur.

**Sesler.** `sound.ts` önce `public/sounds/` altındaki dosyayı dener. Dosya yoksa (sunucu 204 döner) özgün tonları Web Audio osilatörleriyle sentezler.

**Stiller.** Temel XP görünümü xp.css'ten gelir. `styles/global.css` yalnızca xp.css'in kapsamadıklarını ekler: kabuk, menüler ve iletişim kutuları. Simge sınıfları `styles/icons.css` içindedir. `global.css` xp.css dosyasını bir `@layer` içine import eder, bu yüzden uygulama kuralları dosyaların yüklenme sırasından bağımsız olarak onu ezer. Her uygulama `styles/` altındaki kendi CSS dosyasını, kendi sınıf önekiyle import eder. Kendi çizilen butonlar `.flat` sınıfıyla xp.css buton stilinden çıkar.

**Kod kuralları.** ESLint (typescript-eslint + react-hooks 7) ve Prettier (`printWidth: 120`) kullanılır. Kontrol için `bun run lint` yeterlidir. Projede iki tuzak var:

- `useEffect` gövdeleri her zaman süslü parantezle yazılır. zustand persist'in `set`'i ve Chrome'un `scrollIntoView`'u Promise döner. Effect bunu döndürürse React onu bozuk bir cleanup sanıp hata fırlatır.
- typescript-eslint henüz TS 7'yi desteklemiyor. Bu yüzden `typescript` paketi TS 6 API'sine (`@typescript/typescript6`) yönlendirilmiş durumda. `tsc` ise `@typescript/native` üzerinden TS 7 ile çalışır.

## Yeni uygulama ekleme

1. `src/components/apps/<Ad>.tsx` dosyasını oluşturun (stili varsa `src/styles/<ad>.css`, saf mantığı varsa `src/lib/<ad>.ts`). Dosya `({ win }: AppProps) => JSX` biçiminde bir bileşeni default export etmeli.
2. `src/lib/registry.ts` içindeki `list` dizisine bir kayıt ekleyin:
   - `id` aynı zamanda Çalıştır ve Komut İstemi'ndeki komut adıdır.
   - `opens`, dosya uzantılarını bu uygulamaya bağlar. Dosya simgeleri de buradan belirlenir.
   - `edits`, sağ tık menüsüne bu uygulamayla açan bir "Edit" ekler (Paint resimler için böyle).
3. İsteğe bağlı:
   - bir simge: `src/assets/icons/<ad>.svg` dosyası ve `src/styles/icons.css` içine bir `.ico-<ad>` satırı,
   - başlat menüsünde bir yer: `src/components/shell/StartMenu.tsx` içindeki `PROGRAMS` listesi.

## Yasal not

Bu proje eğlence ve nostalji için yapılmış bir hayran çalışmasıdır. Microsoft ile bağlantısı yoktur ve Microsoft tarafından onaylanmamıştır. Windows, Windows XP, Windows logosu ve MSN Microsoft Corporation'ın; ENERGY STAR ABD Çevre Koruma Ajansı'nın (EPA); Award ve Phoenix, Phoenix Technologies'in ticari markalarıdır. Hiçbiriyle bağlantı yoktur. Buradaki tüm simgeler ve açılış logosu SVG olarak sıfırdan çizildi; projede Microsoft'a ait dosya yoktur.

BIOS ekranının yazı tipi [VT323](https://fontsource.org/fonts/vt323), SIL Open Font License 1.1 ile dağıtılır.
