# @arkesoft/errors

## 0.14.0

### Minor Changes

- fddac44: Kayıt ve parola sıfırlamada ortak parola politikasını (uzunluk + karmaşıklık) ve HIBP sızıntı kontrolünü uygula. Kayıt formunda parola gereksinimlerini her zaman görünür bir kural listesiyle göster, Türkçe alan hatalarını göster ve sunucunun döndürdüğü parola hatasını (zayıf veya sızmış parola) ekran okuyucuya sesli duyur. [v0.0.15.2]

## 0.13.0

### Minor Changes

- Sunucu tarafında (`apps/api`) hata ve iz (trace) kaydı altyapısının temeli kuruldu. Artık her istek tek bir iz kimliğiyle (`traceId`) etiketleniyor; bu kimlik günlük kayıtlarında ve yanıt başlığında (`x-trace-id`) görünüyor ve dışarıdan gönderilen sahte bir kimlik hiçbir koşulda kabul edilmiyor. Hatalar artık ciddiyet seviyesine göre sınıflandırılıyor; operatöre acil müdahale gerektiren durumlar ile beklenen-ama-anormal durumlar birbirinden ayrışıyor. Operatör isterse Sentry hata izleme servisini (`SENTRY_DSN` ortam değişkeniyle, opsiyonel) devreye alabiliyor — gate turlarında bu servisin varsayılan ayarlarının müşteri form verisini (parola, kart bilgisi, kimlik numarası gibi) ve konsol kayıtlarını üçüncü tarafa taşıyabildiği tespit edildi ve yayına çıkmadan kapatıldı; aynı turlarda sahte bir iz kimliğinin günlük kayıtlarını zehirleyebileceği bir yol da kapatıldı. Hata bağlamındaki gizli alan listesi (kart numarası, güvenlik kodu, kimlik numarası, e-posta, adres vb.) genişletildi ve artık büyük/küçük harf farkından etkilenmiyor. Bu sürüm sunucu içi iz ve hata altyapısının temelini kurar; dış izleme panoları (Grafana/Loki) ve iz verisinin dışa aktarımı henüz üretim ortamı kurulmadığı için sonraki bir sürüme bırakıldı. [v0.0.17]

## 0.12.0

No changes in this release.

## 0.11.0

No changes in this release.

## 0.10.3

No changes in this release.

## 0.10.2

No changes in this release.

## 0.10.1

No changes in this release.

## 0.10.0

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.0

No changes in this release.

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

## 0.5.0

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.0

No changes in this release.

## 0.1.1

No changes in this release.

## 0.1.0

### Minor Changes

- b072657: Uçtan uca tipli ilk tRPC endpoint'leri eklendi. İstemciler `@arkesoft/trpc` paketinden tipi alıyor. `session.me` ve `tenant.current` prosedürleri çalışıyor.

  **Yeni ana bağımlılık:** `@trpc/server@11.19.0` + `@trpc/client@11.19.0` — **exact ve birebir aynı sürüm**. Aynı sürüm zorunluluğu paketin kendi şartı: `@trpc/client`'ın `peerDependencies`'i `@trpc/server`'ın tam olarak aynı sürümünü istiyor (ikisi tel protokolünü paylaşıyor, ayrı kayan aralıklar sessiz uyumsuzluk üretir).

  `latest` (**11.22.1**) **seçilmedi:** teslim gününden yalnızca **1 gün önce** yayınlanmıştı ve depodaki tedarik zinciri koruması (`minimumReleaseAge`, 7 gün) bu kadar yeni bir sürüme izin vermiyor. 11.19.0 yayından 43 gün sonra seçildi ve koruma eşiğini **istisna kaydı olmadan** geçti. **Sonraki geliştirici `latest`'e çekmemeli** — v0.0.5'teki `nodemailer` kararıyla aynı gerekçe.

  Operatör kırılması yok — yeni ortam değişkeni yok, migration yok, şema değişikliği yok. `@arkesoft/errors` iç imza daralması (`toErrorBody` üçüncü parametresi kaldırıldı, `details` artık `AppError.publicDetails`'ten geliyor) platform için kırıcı değil çünkü dönüş değeri birebir aynı.

  Güvenlik iyileştirmesi: `/trpc` yanıtları `Cache-Control: no-store, private` ve `Vary: Cookie` taşıyor (paylaşımlı önbellek üzerinden guard atlatmayı kapatıyor).

  [v0.0.6]
