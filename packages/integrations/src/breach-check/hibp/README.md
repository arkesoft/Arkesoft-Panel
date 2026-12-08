# HIBP Pwned Passwords adaptörü

`PasswordBreachChecker` portunun (bkz. `../types.ts`) Have I Been Pwned (HIBP) "Pwned
Passwords" sağlayıcı implementasyonu. k-anonymity modeliyle çalışır: parolanın SHA-1
özetinin **ilk 5 hex karakteri** (`range` sorgu önekinin kendisi) sunucuya gönderilir,
sunucu o önekle başlayan **tüm** süffiksleri döner; eşleştirme (tam süffiks eşitliği)
**yerelde** yapılır. Ayrıntılı mimari kararlar ve gerekçeler:
[Entegrasyon dokümanı](../../../../../docs/integrations/breach-check-hibp.md) ve
[ADR-0030](../../../../../docs/adr/0030-parola-politikasi-ve-sizinti-kontrolu.md).

## Kimlik bilgisi

Range uç noktası (`/range/{prefix}`) API anahtarı **gerektirmez** — HIBP'nin anahtar
isteyen uçları (`breachedaccount`, `pasteaccount`) burada hiç kullanılmaz. Bu adaptör
platform seviyesinde yapılandırılır; kiracı başına kimlik bilgisi, sağlayıcı kaydı veya
ayar formu yoktur (CLAUDE.md §8 adım 3/6/7 bu sağlayıcı için **muaf** — ADR-0030 §8
tablosu).

⚠ **A-PM1 — ÖLÇÜLMEDİ, ağ yok.** "Range ucu kimlik bilgisi istemez ve sabit bir oran
limiti taşımaz" varsayımı HIBP'nin kendi API dokümanına dayanır, gerçek bir ağ çağrısıyla
doğrulanmadı (bu Task'ın geliştirme/CI ortamında dış ağ erişimi yok). Bir sonraki ajan
canlı ağ erişimiyle doğrulamalı.

## Sandbox durumu

HIBP'nin resmî bir sandbox/test ortamı **yoktur** — "Pwned Passwords" canlı veri kümesine
karşı çalışan tek bir (üretim) uç noktadır. Bu adaptörün sözleşme testi
(`__tests__/contract.test.ts`, `pnpm --filter @arkesoft/integrations test:contract` ile
koşar) bu yüzden **kaydedilmiş fikstür + sahte (fake) `fetch` taşıyıcısı** kullanır — CLAUDE.md
§8 adım 2'nin "sandbox'a karşı sözleşme testi" şartından bilinçli bir **sapma**dır.

⚠⚠ **Dürüst sınır:** bu sözleşme testi bizim istek şeklimizi (URL, başlıklar, `redirect:
'error'`, zaman aşımı) ve ayrıştırma/eşleştirme mantığımızı doğrular. **Sağlayıcının canlı
davranışını doğrulamaz** — HIBP sunucusunun gerçek yanıt biçimini, dolgu (padding)
davranışını veya hata kodlarını bu test kanıtlamaz. Canlı sağlayıcı bu testin kapsamı
dışındadır.

## Bilinen kısıtlar

- Yanıt dolgusu (`Add-Padding: true`) etkinleştirilir; pozitif sayılı eşleşmeler
  (gerçek sızıntı sayısı, loglanmaz) yerelde ayrıştırılır.
- Yönlendirme (`redirect: 'error'`) kabul edilmez — bir yönlendirme `unavailable` sonucuna
  çevrilir, sessizce takip edilmez.
- Zaman aşımı **2000 ms**'dir (modül sabiti `TIMEOUT_MS`, `constants.ts`), env'den
  okunmaz — §8'in önerdiği "10 sn" varsayılanı etkileşimli kayıt/sıfırlama yolunda
  bilinçli olarak kısaltıldı (ADR-0030, KARAR 6).
- Her hata sınıfı (HTTP durumu ≠ 200, ağ hatası, zaman aşımı) ayrı bir `cause` ile
  `{outcome: 'unavailable'}`'a çevrilir; adaptör **hiçbir zaman** fırlatmaz/reject etmez
  (çağıranın devre kesicisi bunu _garanti edilmiş_ davranış saymamalı — `PasswordBreachChecker`
  arayüzü bu garantiyi taşımaz, bkz. ROADMAP teknik borç tablosu, `perf` tur 1 bulgusu).
- Ham sağlayıcı yanıtı (gerçek sızmış parolaların SHA-1 süffiksleri) hiçbir koşulda
  loglanmaz veya denetim kaydına yazılmaz (CLAUDE.md §10 madde 7).

## Oran limitleri

HIBP bu uç için **yayımlanmış, sabit bir oran limiti taşımaz** (⚠ A-PM1, ölçülmedi).
Gerçek egress tavanı bizim tarafımızdan, çağıran uçların (`sign-up/email`,
`reset-password`) IP bazlı oran sınırıyla kurulur: **bir IP için en fazla 20 HIBP
çağrısı/saat** (devre kesici hiç tetiklenmezse) — ayrıntı ve hesap kovasının bu uçta
neden etkisiz olduğu: ADR-0030 "Egress tavanı ölçümü" bölümü.

## Testler

`pnpm --filter @arkesoft/integrations test:contract` istek biçimini, eşleştirmeyi ve
hata eşlemesini sahte taşıyıcıyla doğrular. Canlı sağlayıcı bu testin kapsamı dışındadır
(yukarıdaki "Dürüstlük sınırı"na bkz.).
