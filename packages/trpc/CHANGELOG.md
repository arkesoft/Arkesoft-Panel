# @arkesoft/trpc

## 0.9.0

### Minor Changes

- fddac44: Kayıt ve parola sıfırlamada ortak parola politikasını (uzunluk + karmaşıklık) ve HIBP sızıntı kontrolünü uygula. Kayıt formunda parola gereksinimlerini her zaman görünür bir kural listesiyle göster, Türkçe alan hatalarını göster ve sunucunun döndürdüğü parola hatasını (zayıf veya sızmış parola) ekran okuyucuya sesli duyur. [v0.0.15.2]

### Patch Changes

- Updated dependencies [fddac44]
  - @arkesoft/errors@0.14.0

## 0.8.6

### Patch Changes

- Sunucu tarafında (`apps/api`) hata ve iz (trace) kaydı altyapısının temeli kuruldu. Artık her istek tek bir iz kimliğiyle (`traceId`) etiketleniyor; bu kimlik günlük kayıtlarında ve yanıt başlığında (`x-trace-id`) görünüyor ve dışarıdan gönderilen sahte bir kimlik hiçbir koşulda kabul edilmiyor. Hatalar artık ciddiyet seviyesine göre sınıflandırılıyor; operatöre acil müdahale gerektiren durumlar ile beklenen-ama-anormal durumlar birbirinden ayrışıyor. Operatör isterse Sentry hata izleme servisini (`SENTRY_DSN` ortam değişkeniyle, opsiyonel) devreye alabiliyor — gate turlarında bu servisin varsayılan ayarlarının müşteri form verisini (parola, kart bilgisi, kimlik numarası gibi) ve konsol kayıtlarını üçüncü tarafa taşıyabildiği tespit edildi ve yayına çıkmadan kapatıldı; aynı turlarda sahte bir iz kimliğinin günlük kayıtlarını zehirleyebileceği bir yol da kapatıldı. Hata bağlamındaki gizli alan listesi (kart numarası, güvenlik kodu, kimlik numarası, e-posta, adres vb.) genişletildi ve artık büyük/küçük harf farkından etkilenmiyor. Bu sürüm sunucu içi iz ve hata altyapısının temelini kurar; dış izleme panoları (Grafana/Loki) ve iz verisinin dışa aktarımı henüz üretim ortamı kurulmadığı için sonraki bir sürüme bırakıldı. [v0.0.17]
- Updated dependencies
  - @arkesoft/errors@0.13.0

## 0.8.5

### Patch Changes

- @arkesoft/errors@0.12.0

## 0.8.4

### Patch Changes

- 4cae8ad: Dışa açık API'nin sözleşme yüzeyi artık mekanik olarak ölçülüyor: yeni `pnpm test:contract` komutu, `packages/trpc`'nin tüm uç noktalarını (7 ad alanı, 17 prosedür) tek bir sürüm kontrollü dosyaya (`docs/api-contract-surface.json`) kaydediyor ve her değişikliği otomatik olarak sınıflandırıyor — bir alanı zorunlu hale getirmek veya kaldırmak kırıcı (MAJOR), yeni bir alan eklemek geriye uyumlu (MINOR) olarak işaretleniyor; bu kontrol artık `pnpm guards`'ın bir parçası ve `docs/api-versioning.md` ile belgelendi. [v0.0.22]
- @arkesoft/errors@0.11.0

## 0.8.3

### Patch Changes

- @arkesoft/errors@0.10.3

## 0.8.2

### Patch Changes

- @arkesoft/errors@0.10.2

## 0.8.1

### Patch Changes

- @arkesoft/errors@0.10.1

## 0.8.0

### Minor Changes

- Arkesoft ekibi için ayrı bir süper admin paneli eklendi. Platform yöneticileri artık
  kendi girişleriyle (iki faktörlü doğrulama zorunlu) bu panelden tüm mağazaların
  listesini (alan adı, plan, durum, oluşturulma tarihi) ve platform erişim denetim
  kaydını görebiliyor. Bir mağazanın verisine erişim artık görünmez bir arka kapı
  üzerinden değil, her erişimde iz bırakan açık bir kayıt mekanizmasıyla yapılıyor.
  Mağaza sahiplerinin kendi panelleri bu değişiklikten etkilenmiyor. [v0.0.20]

### Patch Changes

- @arkesoft/errors@0.10.0

## 0.7.0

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

- @arkesoft/errors@0.9.0

## 0.6.1

### Patch Changes

- @arkesoft/errors@0.8.0

## 0.6.0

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

- @arkesoft/errors@0.7.0

## 0.5.0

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
  - @arkesoft/errors@0.6.0

## 0.4.1

### Patch Changes

- @arkesoft/errors@0.5.0

## 0.4.0

### Minor Changes

- Public API'ye `member` namespace'i eklendi: `member.invite` bir e-posta adresini belirli bir role
  davet eder, `member.acceptInvitation` daveti kabul edip üyeliği oluşturur, `member.updateRole` bir
  üyenin rolünü değiştirir, `member.remove` üyeyi ekipten çıkarır. Bunlar sözleşmenin ilk yazma
  uçlarıdır; dördü de mağaza bağlamını zorunlu kılar.

  Sözleşmeye ayrıca izin kataloğu (`job:read`, `member:write`) ve rol → izin eşlemesi girdi. İzin
  gerektiren prosedürler yeni `permissionProcedure` basamağından geçiyor; yetkisi olmayan çağrı tele
  `PERMISSION_DENIED` ve 403 olarak dönüyor, istenen iznin adı ve çağıranın rolü yanıta **girmiyor**
  (yalnızca sunucu logunda görünüyor). Hangi prosedürün hangi izni istediği kapalı bir yüzey
  tablosunda tutuluyor, yani izin istemeyi unutmuş yeni bir prosedür eklemek mümkün değil.

  `job.get` ve `job.list` de izinli basamağa taşındı; `job:read` izni beş rolün beşine de verildiği
  için dün bu uçları çağırabilen her istemci bugün de çağırabiliyor — hiçbir yetenek kaldırılmadı.

  Bu bir **yalnızca ekleme** sürümüdür: var olan dört namespace'in hiçbir prosedürü, alanı veya tipi
  değişmedi, zorunlu hâle gelmedi, kaldırılmadı. Mevcut istemciler değişiklik yapmadan çalışmaya
  devam eder. [v0.0.14]

### Patch Changes

- @arkesoft/errors@0.4.0

## 0.3.0

### Minor Changes

- Public API'ye salt okunur `job` namespace'i eklendi: `job.get` bir işin durumunu, ilerlemesini ve
  hatasını döndürür, `job.list` mağazanın işlerini sayfalı olarak listeler. İkisi de mağaza
  bağlamını zorunlu kılar; başka bir mağazanın iş kimliği, var olmayan bir kimlikle **aynı** hatayı
  alır (bir işin varlığı sızdırılmaz).

  Bu bir **yalnızca ekleme** sürümüdür: var olan hiçbir prosedür, alan veya tip değişmedi,
  kaldırılmadı. Mevcut istemciler değişiklik yapmadan çalışmaya devam eder. [v0.0.11]

### Patch Changes

- @arkesoft/errors@0.3.0

## 0.2.0

### Minor Changes

- Mağazanın seçtiği tema artık kendi vitrininde gerçekten render ediliyor: ilk tema paketi
  (`modern`) ana sayfa ve "sayfa bulunamadı" şablonlarıyla storefront'a bağlandı, tema rengi ve
  yazı tipi ayarları sayfaya otomatik uygulanıyor. Mağaza sahibi bu sürümde henüz bir yüzey
  görmüyor (tema seçimi her mağaza için şimdilik sabit) — bu, "tema seç, siteyi kur" vaadinin
  temel alt yapısını kuruyor. [v0.0.10]

### Patch Changes

- @arkesoft/errors@0.2.0

## 0.1.1

### Patch Changes

- @arkesoft/errors@0.1.1

## 0.1.0

### Minor Changes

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

- Updated dependencies [b072657]
  - @arkesoft/errors@0.1.0
