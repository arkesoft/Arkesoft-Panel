# @arkesoft/api

## 0.14.0

### Minor Changes

- fddac44: Kayıt ve parola sıfırlamada ortak parola politikasını (uzunluk + karmaşıklık) ve HIBP sızıntı kontrolünü uygula. Kayıt formunda parola gereksinimlerini her zaman görünür bir kural listesiyle göster, Türkçe alan hatalarını göster ve sunucunun döndürdüğü parola hatasını (zayıf veya sızmış parola) ekran okuyucuya sesli duyur. [v0.0.15.2]

### Patch Changes

- Updated dependencies [fddac44]
  - @arkesoft/integrations@0.14.0
  - @arkesoft/trpc@0.9.0
  - @arkesoft/errors@0.14.0
  - @arkesoft/db@0.14.0
  - @arkesoft/config@0.14.0
  - @arkesoft/tenancy@0.14.0

## 0.13.0

### Minor Changes

- Sunucu tarafında (`apps/api`) hata ve iz (trace) kaydı altyapısının temeli kuruldu. Artık her istek tek bir iz kimliğiyle (`traceId`) etiketleniyor; bu kimlik günlük kayıtlarında ve yanıt başlığında (`x-trace-id`) görünüyor ve dışarıdan gönderilen sahte bir kimlik hiçbir koşulda kabul edilmiyor. Hatalar artık ciddiyet seviyesine göre sınıflandırılıyor; operatöre acil müdahale gerektiren durumlar ile beklenen-ama-anormal durumlar birbirinden ayrışıyor. Operatör isterse Sentry hata izleme servisini (`SENTRY_DSN` ortam değişkeniyle, opsiyonel) devreye alabiliyor — gate turlarında bu servisin varsayılan ayarlarının müşteri form verisini (parola, kart bilgisi, kimlik numarası gibi) ve konsol kayıtlarını üçüncü tarafa taşıyabildiği tespit edildi ve yayına çıkmadan kapatıldı; aynı turlarda sahte bir iz kimliğinin günlük kayıtlarını zehirleyebileceği bir yol da kapatıldı. Hata bağlamındaki gizli alan listesi (kart numarası, güvenlik kodu, kimlik numarası, e-posta, adres vb.) genişletildi ve artık büyük/küçük harf farkından etkilenmiyor. Bu sürüm sunucu içi iz ve hata altyapısının temelini kurar; dış izleme panoları (Grafana/Loki) ve iz verisinin dışa aktarımı henüz üretim ortamı kurulmadığı için sonraki bir sürüme bırakıldı. [v0.0.17]

### Patch Changes

- Updated dependencies
  - @arkesoft/errors@0.13.0
  - @arkesoft/trpc@0.8.6
  - @arkesoft/db@0.13.0
  - @arkesoft/config@0.13.0
  - @arkesoft/tenancy@0.13.0

## 0.12.0

### Minor Changes

- Admin ve süper admin panellerindeki hata mesajları artık merkezi, sürüm kontrollü bir metin kataloğundan geliyor; bu sayede bazı hata durumları (davet ve üyelik işlemleri, iş kuyruğu bildirimleri gibi) artık jenerik bir mesaj yerine duruma özel, daha anlaşılır bir Türkçe açıklama gösteriyor. Platforma ayrıca para tutarlarını her zaman kuruş cinsinden tam sayı olarak işleyen, taşma ve yuvarlama hatalarını güvenli biçimde yakalayan bir para (Money) bileşeni ve bir para birimi kaydı (bugün için TRY) eklendi; bu altyapı kullanıcıya bu sürümde görünür bir fiyatlandırma özelliği getirmiyor ama ileride fiyat, ödeme ve kargo gibi para ile ilgili özelliklerin sağlam ve hatasız bir temel üzerine kurulmasını sağlıyor. Çoklu dil içeriği (İngilizce metinler) ve döviz kuru desteği bu sürümde yok, ileride ayrı bir sürümde geliyor. [v0.0.18]

### Patch Changes

- @arkesoft/config@0.12.0
  - @arkesoft/db@0.12.0
  - @arkesoft/errors@0.12.0
  - @arkesoft/tenancy@0.12.0
  - @arkesoft/trpc@0.8.5

## 0.11.0

### Minor Changes

- 4cae8ad: Dışa açık API'nin sözleşme yüzeyi artık mekanik olarak ölçülüyor: yeni `pnpm test:contract` komutu, `packages/trpc`'nin tüm uç noktalarını (7 ad alanı, 17 prosedür) tek bir sürüm kontrollü dosyaya (`docs/api-contract-surface.json`) kaydediyor ve her değişikliği otomatik olarak sınıflandırıyor — bir alanı zorunlu hale getirmek veya kaldırmak kırıcı (MAJOR), yeni bir alan eklemek geriye uyumlu (MINOR) olarak işaretleniyor; bu kontrol artık `pnpm guards`'ın bir parçası ve `docs/api-versioning.md` ile belgelendi. [v0.0.22]

### Patch Changes

- Updated dependencies [4cae8ad]
  - @arkesoft/trpc@0.8.4
  - @arkesoft/config@0.11.0
  - @arkesoft/db@0.11.0
  - @arkesoft/errors@0.11.0
  - @arkesoft/tenancy@0.11.0

## 0.10.3

### Patch Changes

- f98a3bf: Çapraz-site istek koruması (CSRF) güçlendirildi: `Referer` başlığı üzerinden yapılan
  kontrol, güvenli HTTP metotlarında (`GET`/`HEAD`/`OPTIONS`) da sıkı kalacak şekilde
  açıkça pinlendi ve testle doğrulandı. Operatörler artık güvenilir kaynak (origin)
  listesine isteğe bağlı olarak ek alan adları ekleyebiliyor (yeni opsiyonel
  `ADDITIONAL_TRUSTED_ORIGINS` ortam değişkeni, virgülle ayrılmış, en fazla 8 adet;
  tanımlanmazsa davranış bugünküyle bayt-birebir aynı kalır). Yanlış yapılandırma
  nedeniyle reddedilen istekler artık işletme kayıtlarında teşhis edilebiliyor (hangi
  kontrolün reddettiği, kaç güvenilir kaynak tanımlı olduğu) — isteğin gerçek
  `Origin`/`Referer` değeri hiçbir zaman kayda yazılmıyor. Süper admin uçtan uca
  testleri artık varsayılan olmayan bir geliştirme portunda da sorunsuzca çalışabiliyor.
  [v0.0.21.1]
- @arkesoft/config@0.10.3
  - @arkesoft/db@0.10.3
  - @arkesoft/errors@0.10.3
  - @arkesoft/tenancy@0.10.3
  - @arkesoft/trpc@0.8.3

## 0.10.2

### Patch Changes

- Updated dependencies
  - @arkesoft/db@0.10.2
  - @arkesoft/config@0.10.2
  - @arkesoft/errors@0.10.2
  - @arkesoft/tenancy@0.10.2
  - @arkesoft/trpc@0.8.2

## 0.10.1

### Patch Changes

- İki faktörlü kimlik doğrulama kurulum sihirbazında sayfa yeniden yüklendiğinde
  QR kodunun ve gizli anahtarın değişmesine yol açan hata düzeltildi — artık devam
  eden bir kuruluma aynı anahtarla sorunsuzca dönülüyor (yedek kodların bu durumda
  tekrar gösterilemeyeceği açıkça belirtiliyor). Ayrıca iki iç bakım kalemi
  kapatıldı: `//` ile başlayan isteklerin sunucuda beklenmeyen hataya (500) yol
  açması engellendi; sürekli entegrasyon (CI) kontrolleri artık test
  başarısızlıklarını daha güvenilir şekilde tespit ediyor. [v0.0.20.1]
- @arkesoft/config@0.10.1
  - @arkesoft/db@0.10.1
  - @arkesoft/errors@0.10.1
  - @arkesoft/tenancy@0.10.1
  - @arkesoft/trpc@0.8.1

## 0.10.0

### Minor Changes

- Arkesoft ekibi için ayrı bir süper admin paneli eklendi. Platform yöneticileri artık
  kendi girişleriyle (iki faktörlü doğrulama zorunlu) bu panelden tüm mağazaların
  listesini (alan adı, plan, durum, oluşturulma tarihi) ve platform erişim denetim
  kaydını görebiliyor. Bir mağazanın verisine erişim artık görünmez bir arka kapı
  üzerinden değil, her erişimde iz bırakan açık bir kayıt mekanizmasıyla yapılıyor.
  Mağaza sahiplerinin kendi panelleri bu değişiklikten etkilenmiyor. [v0.0.20]

### Patch Changes

- Updated dependencies
  - @arkesoft/db@0.10.0
  - @arkesoft/trpc@0.8.0
  - @arkesoft/config@0.10.0
  - @arkesoft/errors@0.10.0
  - @arkesoft/tenancy@0.10.0

## 0.9.0

### Minor Changes

- Artık yeni müşteriler panelde kendi başlarına kayıt olup birkaç adımda (hesap →
  mağaza adı → mağaza adresi → site tipi) kendi mağazalarını oluşturabiliyor.
  Mağaza adresi (alt alan adı) seçilirken müsaitlik anında kontrol ediliyor;
  alınmış, yasaklı (www, api, admin gibi) veya Türkçe karakter içeren adlar
  doğru şekilde işleniyor ve kullanıcıya anlaşılır bir hata gösteriliyor.
  Kayıt tamamlandığında mağaza "kurulum bekliyor" durumunda doğuyor ve panelde,
  mağazanızı ziyaretçilere açmak için kalan adımları gösteren bir kurulum
  kontrol listesi görünüyor. [v0.1.0]

### Patch Changes

- Updated dependencies
  - @arkesoft/db@0.9.0
  - @arkesoft/tenancy@0.9.0
  - @arkesoft/trpc@0.7.0
  - @arkesoft/config@0.9.0
  - @arkesoft/errors@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies
  - @arkesoft/db@0.8.0
  - @arkesoft/config@0.8.0
  - @arkesoft/errors@0.8.0
  - @arkesoft/tenancy@0.8.0
  - @arkesoft/trpc@0.6.1

## 0.7.0

### Minor Changes

- Hesabım → Güvenlik ekranına aktif oturumlarınızı gösteren yeni bir kart eklendi: hangi
  tarayıcı ve işletim sisteminden, hangi IP adresinden ve en son ne zaman giriş
  yaptığınızı görebilir, şu an kullandığınız cihazı ayırt edebilir; istediğiniz oturumu
  veya diğer tüm oturumlarınızı tek tıkla uzaktan sonlandırabilirsiniz.

  Hesabınızı etkileyen altı hassas işlem (oturum sonlandırma — tek veya tümü, iki
  faktörlü doğrulamayı kapatma, yedek kodları yenileme, kimlik doğrulayıcı kurulum
  bilgisini yeniden alma ve doğrulama kodu girme) artık oturumunuz açık olsa bile
  parolanızı yeniden doğrulamadan tamamlanmıyor; bu, çalınan bir oturum çerezinin
  hesabınıza kalıcı zarar vermesini önlüyor. [v0.0.15.1]

### Patch Changes

- Updated dependencies
  - @arkesoft/trpc@0.6.0
  - @arkesoft/config@0.7.0
  - @arkesoft/db@0.7.0
  - @arkesoft/errors@0.7.0
  - @arkesoft/tenancy@0.7.0

## 0.6.0

### Minor Changes

- İki faktörlü kimlik doğrulama (TOTP) eklendi: QR kodla kurulum, girişte doğrulama kodu
  isteme, yedek kodlarla kurtarma ve 2FA'yı kapatma. Mağaza sahipleri (owner) için 2FA'yı
  zorunlu kılma kuralı sisteme kazandırıldı — bu kuralı açıp kapatan panel ekranı sonraki
  bir sürümde gelecek. Art arda 10 başarısız doğrulama denemesinde hesap bir süreliğine
  kilitleniyor. 2FA ile ilgili tüm işlemler (kurulum, doğrulama, kapatma, yedek kod
  oluşturma) artık otomatik olarak sınırlandırılıyor; 2FA'yı kapatma ve yedek kodları
  yenileme işlemleri artık güvenlik kayıtlarına doğru şekilde yazılıyor. Panel, 2FA
  durumunu artık sunucudan güvenilir biçimde okuyor — birden fazla sekme açıkken kurulum
  sihirbazının kazara tekrar çalışması giderildi. [v0.0.15]

### Patch Changes

- Updated dependencies
  - @arkesoft/db@0.6.0
  - @arkesoft/errors@0.6.0
  - @arkesoft/trpc@0.5.0
  - @arkesoft/config@0.6.0
  - @arkesoft/tenancy@0.6.0

## 0.5.0

### Minor Changes

- Parola, oturum ve doğrulama belirteçlerini tutan tablolar artık veritabanı seviyesinde de
  ayrı ve en az yetkili bir kimlik doğrulama rolüyle korunuyor; uygulamanın günlük
  çalıştığı rol bu tablolara artık hiç erişemiyor. Operatör notu: kurulumunuzda yeni bir
  ortam değişkeni (`DATABASE_AUTH_URL`) zorunlu hale geldi — `.env` dosyanıza
  `.env.example`'daki satırı ekleyip `pnpm db:bootstrap`'i yeniden çalıştırmanız gerekiyor,
  aksi halde giriş/kayıt akışı açılışta hata verir. [v0.0.14.1]

### Patch Changes

- Updated dependencies
  - @arkesoft/db@0.5.0
  - @arkesoft/config@0.5.0
  - @arkesoft/errors@0.5.0
  - @arkesoft/tenancy@0.5.0
  - @arkesoft/trpc@0.4.1

## 0.4.0

### Minor Changes

- Ekip yönetimi geldi: mağaza sahibi artık ekibini panele davet edebiliyor, davet e-posta ile
  gidiyor, davet edilen kişi kabul ettiğinde üyeliği oluşuyor; üyelerin rolü değiştirilebiliyor ve
  üyeler ekipten çıkarılabiliyor.

  Beş mağaza rolü (`owner`, `admin`, `staff`, `support`, `readonly`) bu sürümle gerçekten
  uygulanmaya başladı. Bir rolün ne yapabileceği tek bir izin kataloğundan okunuyor; izni olmayan
  istek, isteği yapan kişi mağazanın üyesi olsa bile 403 ile reddediliyor. Salt okunur bir üye
  hiçbir yazma ucunu çağıramaz. Yeni bir rol eklendiğinde rolün izinleri yazılmadan proje
  derlenmiyor, yani bir rolün yanlışlıkla izinsiz (ya da fazla izinli) kalması mümkün değil.

  Her yetki değişikliği denetim kaydına yazılıyor: kim, hangi mağazada, hangi zaman, kimi davet
  etti, kimin rolünü değiştirdi, kimi çıkardı. Denetim kaydı yalnızca eklenir — güncellenmez ve
  silinmez; her kaydın içeriği kapalı bir sözlükten geçtiği için parola, oturum belirteci veya
  e-posta adresi gibi veriler kayda sızamıyor. İstek IP'si ve tarayıcı bilgisi denetim kaydında
  saklanıyor ama hiçbir log satırına geçmiyor.

  Her mağazanın her zaman tam olarak bir sahibi var: son sahip ekipten çıkarılamıyor, sahiplik
  devri iki adım yerine tek bir atomik işlemde yapılıyor ve eşzamanlı iki devir denemesinden
  yalnızca biri başarılı oluyor. Böylece sahipsiz mağaza oluşması engellendi.

  Davet, kabul ve denetim kayıtları mağazaya kapsamlı: bir mağazanın davetleri ve denetim izi başka
  bir mağazadan ne okunabiliyor ne yazılabiliyor (veritabanı seviyesinde RLS ile zorlanıyor).
  Mağaza başına bekleyen davet sayısı sınırlı ve aynı davet çok kısa aralıkla tekrar gönderilemiyor.

  Operatör notu: bu sürüm yeni bir ortam değişkeni veya yeni bir kurulum adımı getirmiyor; mevcut
  kurulumlar yalnızca veritabanı göçünü uygular. [v0.0.14]

### Patch Changes

- Updated dependencies
- Updated dependencies
  - @arkesoft/trpc@0.4.0
  - @arkesoft/db@0.4.0
  - @arkesoft/config@0.4.0
  - @arkesoft/errors@0.4.0
  - @arkesoft/tenancy@0.4.0

## 0.3.0

### Minor Changes

- Arka plan iş altyapısı kuruldu: uzun süren işler artık HTTP isteğinin dışına taşınabiliyor.
  BullMQ tabanlı bir kuyruk, kendi Redis bağlantısı, üst sınırlı exponential backoff ile tekrar
  deneme ve başarısız işlerin düştüğü ayrı bir ölü mektup kuyruğu (DLQ) eklendi. İşler ayrı bir
  worker sürecinde (`pnpm dev:worker`) koşuyor; `pnpm dev` worker'ı bilinçli olarak başlatmaz.

  Her iş artık veritabanında birinci sınıf, mağazaya kapsamlı bir kayıt: durum, ilerleme (0-100),
  hata ve zaman damgaları saklanıyor. İlk iş türü olarak "mağaza kurulumu" iskeleti eklendi —
  adımlarını loglayıp ilerlemesini yazıyor, gerçek kurulum işini henüz yapmıyor (o iş v0.2.0'da).
  `Job` tablosu Postgres RLS ile korunuyor; bir mağazanın işleri başka bir mağazadan ne okunabilir
  ne yazılabilir, worker her işi işin kendi mağaza bağlamı altında koşturuyor.

  SIGTERM sonrası temiz kapanış garantisi (v0.0.4) yeni worker süreci için de korundu: devam eden
  iş sınırlı süre beklenir, kuyruk ve Redis bağlantıları kapatılır, açık handle bırakılmaz.

  Operatör notu: kuyruk testleri `pnpm infra:up` ile gelen compose Redis'ini gerektirir. Redis
  `appendonly yes` ve `noeviction` ile yapılandırılmamışsa kuyruk testleri Türkçe, okunur bir
  mesajla **başlamadan** durur — 6379 portunda ikinci bir Redis (ör. `brew services start redis`)
  çalışıyorsa onu durdurmak gerekiyor. Ayrıntı: `docs/development.md` → "Kuyruk worker'ı". [v0.0.11]

### Patch Changes

- Updated dependencies
- Updated dependencies
  - @arkesoft/db@0.3.0
  - @arkesoft/trpc@0.3.0
  - @arkesoft/config@0.3.0
  - @arkesoft/errors@0.3.0
  - @arkesoft/tenancy@0.3.0

## 0.2.0

### Minor Changes

- Mağazanın seçtiği tema artık kendi vitrininde gerçekten render ediliyor: ilk tema paketi
  (`modern`) ana sayfa ve "sayfa bulunamadı" şablonlarıyla storefront'a bağlandı, tema rengi ve
  yazı tipi ayarları sayfaya otomatik uygulanıyor. Mağaza sahibi bu sürümde henüz bir yüzey
  görmüyor (tema seçimi her mağaza için şimdilik sabit) — bu, "tema seç, siteyi kur" vaadinin
  temel alt yapısını kuruyor. [v0.0.10]

### Patch Changes

- Updated dependencies
  - @arkesoft/db@0.2.0
  - @arkesoft/trpc@0.2.0
  - @arkesoft/config@0.2.0
  - @arkesoft/errors@0.2.0
  - @arkesoft/tenancy@0.2.0

## 0.1.1

### Patch Changes

- Updated dependencies
  - @arkesoft/config@0.1.1
  - @arkesoft/db@0.1.1
  - @arkesoft/errors@0.1.1
  - @arkesoft/tenancy@0.1.1
  - @arkesoft/trpc@0.1.1

## 0.1.0

### Minor Changes

- 7b41a06: Yönetim paneli (admin) açıldı. Mağaza sahibi artık kendi tarayıcısından e-posta ve şifresiyle
  panele giriş yapabiliyor; oturumu sayfa yenilendiğinde korunuyor, çıkış yapınca güvenli şekilde
  sonlanıyor ve oturumsuz erişim otomatik olarak giriş ekranına yönlendiriliyor. Hatalar (yanlış
  şifre, bağlantı sorunu vb.) Türkçe, anlaşılır mesajlarla gösteriliyor; teknik kodlar veya İngilizce
  sistem mesajları ekrana çıkmıyor. Panelin tamamı klavyeyle ve ekran okuyucuyla kullanılabilir
  (yalnızca fare gerektiren hiçbir işlem yok).

  Operatör notu: mevcut `.env` dosyalarında `AUTH_BASE_URL` değerinin portu `:3000`'den `:5173`'e
  güncellenmesi gerekiyor — bkz. `docs/development.md` → "Panel (`apps/admin`) Geliştirme".

  [v0.0.7]

- 5d720cd: Kayıt, giriş, çıkış ve oturum yönetimi Better Auth kütüphanesiyle tamamlandı. Mağaza sahibi panele bir hesapla giriş yapabilir, e-posta doğrulaması gerçekleştirir ve kendi oturumlarını yönetir.

  Yeni özellikler:

  - **Hesap açma ve giriş** — e-posta + şifre kaydı, e-posta doğrulaması (Mailpit üzerinden), şifre sıfırlama
  - **Oturum yönetimi** — birden fazla aygıttan girişleri sonlandırabilme; şifre sıfırlama tüm oturumları öldürür
  - **Oran sınırlama** — Giriş 5 başarısız denemeden sonra 15 dakika kilitli (hesap bazında) + 20 denemesi ayrı IP kısıtı; şifre sıfırlama ve doğrulama e-postası saatte 3 istek (e-posta) + 10 istek (IP)
  - **Güvenlik** — Oturum çerezi `HttpOnly` + `SameSite=Lax` (`Secure` üretimde); çapraz kiracı oturumu 403 döner; loglar ve yanıtlar parola, belirteç, tam e-posta içermez

  ⚠ **OPERATÖR KIRILMASI:** `.env` dosyasına iki yeni zorunlu değişken gerekiyor. Olmadan `apps/api` açılmaz (Zod fail-fast):

  - `BETTER_AUTH_SECRET` — en az 32 karakter (rastgele string)
  - `AUTH_BASE_URL` — panel ana sayfası URL'i (örn. `http://panel.arkesoft.localhost:3000`)

  **Yeni ana bağımlılık:** `nodemailer@10.2.1` (e-posta gönderimine) · Mailpit geliştirme ortamında `infra:up` ile kalkıyor

  [v0.0.5]

- Mağaza vitrini (storefront) açıldı. Müşteriler artık kendi alt alan adlarından
  (`magaza-adi.arkesoft.app`) veya bağladıkları özel alan adından mağazalarına
  ulaşabiliyor; adres doğru çözülemezse Türkçe bir "mağaza bulunamadı" sayfası, API
  geçici olarak erişilemezse Türkçe bir "şu an kullanılamıyor" sayfası gösteriliyor.
  Her sayfa arama motorlarına kendi mağaza adresine göre doğru `robots.txt` ve site
  haritası bildiriyor. Vitrin tarayıcıda hiçbir kiracı/sır bilgisi taşımıyor; önbellek
  başlıkları mağazalar arası veri sızıntısını önleyecek şekilde ayarlandı.

  [v0.0.8]

- b072657: Uçtan uca tipli ilk tRPC endpoint'leri eklendi. İstemciler `@arkesoft/trpc` paketinden tipi alıyor. `session.me` ve `tenant.current` prosedürleri çalışıyor.

  **Yeni ana bağımlılık:** `@trpc/server@11.19.0` + `@trpc/client@11.19.0` — **exact ve birebir aynı sürüm**. Aynı sürüm zorunluluğu paketin kendi şartı: `@trpc/client`'ın `peerDependencies`'i `@trpc/server`'ın tam olarak aynı sürümünü istiyor (ikisi tel protokolünü paylaşıyor, ayrı kayan aralıklar sessiz uyumsuzluk üretir).

  `latest` (**11.22.1**) **seçilmedi:** teslim gününden yalnızca **1 gün önce** yayınlanmıştı ve depodaki tedarik zinciri koruması (`minimumReleaseAge`, 7 gün) bu kadar yeni bir sürüme izin vermiyor. 11.19.0 yayından 43 gün sonra seçildi ve koruma eşiğini **istisna kaydı olmadan** geçti. **Sonraki geliştirici `latest`'e çekmemeli** — v0.0.5'teki `nodemailer` kararıyla aynı gerekçe.

  Operatör kırılması yok — yeni ortam değişkeni yok, migration yok, şema değişikliği yok. `@arkesoft/errors` iç imza daralması (`toErrorBody` üçüncü parametresi kaldırıldı, `details` artık `AppError.publicDetails`'ten geliyor) platform için kırıcı değil çünkü dönüş değeri birebir aynı.

  Güvenlik iyileştirmesi: `/trpc` yanıtları `Cache-Control: no-store, private` ve `Vary: Cookie` taşıyor (paylaşımlı önbellek üzerinden guard atlatmayı kapatıyor).

  [v0.0.6]

### Patch Changes

- 16c1035: CI/CD ve Changesets kurulumu. Dört bağımsız uygulama hattı, otomatik sürüm yönetimi, Türkçe özet disiplini. [v0.0.12]
- Updated dependencies [7b41a06]
- Updated dependencies [08ba11d]
- Updated dependencies
- Updated dependencies [b072657]
  - @arkesoft/config@0.1.0
  - @arkesoft/db@0.1.0
  - @arkesoft/tenancy@0.1.0
  - @arkesoft/trpc@0.1.0
  - @arkesoft/errors@0.1.0
