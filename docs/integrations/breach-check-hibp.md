# HIBP Pwned Passwords

Parola sızıntı kontrolünün (ROADMAP v0.0.15.2, T-029) tek sağlayıcı implementasyonu.
Mimari kararlar: [ADR-0030](../adr/0030-parola-politikasi-ve-sizinti-kontrolu.md). Paket
içi README: [`packages/integrations/src/breach-check/hibp/README.md`](../../packages/integrations/src/breach-check/hibp/README.md).

## Protokol

Adaptör, HTTPS `range` isteğinde parolanın SHA-1 özetinin ilk beş hex karakterini
(`range` sorgu öneki) gönderir. Yanıt dolgusu (`Add-Padding: true`) etkinleştirilir ve
pozitif sayılı eşleşmeler (gerçek sızıntı sayısı) **yerelde** belirlenir — sunucuya hiçbir
koşulda gerçek parola veya tam hash gönderilmez. Pwned Passwords `range` uç noktası API
anahtarı gerektirmez. Ayrıntı: [HIBP API belgeleri](https://haveibeenpwned.com/API/v3#PwnedPasswords).

SHA-1, parola **saklama** için değil, yalnızca HIBP'nin şart koştuğu sorgu öneki için
kullanılır — platformun kendi parola özeti (Better Auth, scrypt) bundan etkilenmez.
Ayrıntılı gerekçe: ADR-0030 "SHA-1 gerekçesi".

## Çekirdek sağlayıcı adını bilmez

`apps/api`, `PasswordBreachChecker` portunu (`packages/integrations/src/breach-check/types.ts`)
enjekte eder; SHA-1, k-anonymity, 5-hex önek gibi hiçbir HIBP detayı bu arayüzün imzasında
yoktur. Hangi sağlayıcının kullanıldığı yalnızca `apps/api/src/auth/password-policy/
breach-check.provider.ts` (DI dosyası) bilir — `if (provider === 'hibp')` tarzı dallanma
çekirdekte yapısal olarak yoktur.

## Fail-open davranışı

Sağlayıcı zaman aşımına uğrarsa, erişilemezse veya süreç-içi devre kesici açıksa (üç
ardışık başarısızlık sonrası 30 saniye) istek **yerel politikayı geçmiş olmak koşuluyla**
başarıyla devam eder (fail-open); yerel parola politikası (uzunluk + karmaşıklık) her
koşulda fail-closed (400) kalır. Gerekçe ve dört karşı-argüman (patlama yarıçapı, üçüncü
taraf ≠ altyapımız, DoS amplifikasyon vektörü, sızıntı kontrolünün destekleyici kontrol
olması): ADR-0030.

⚠ Makine-okunur gerekçe, sağlayıcı adı taşıyan bir tel/log jetonu **değildir** —
yapılandırılmış `outcome: 'unavailable'` log alanı ve kapalı kümeye daraltılmış `cause`
alanıdır (`http`/`timeout`/`network`/`circuitOpen`). Bu ayrımın neden ROADMAP'in AC-5
metnini düzeltmeyi gerektirdiği: ROADMAP v0.0.15.2 bölümü, "DÜZELTME (KARAR-ORK3)" notu.

## Dürüst sınır — sözleşme testi neyi kanıtlar, neyi kanıtlamaz

HIBP'nin resmî bir sandbox'ı yoktur; `pnpm --filter @arkesoft/integrations test:contract`
istek biçimini, eşleştirmeyi ve hata eşlemesini **kaydedilmiş fikstür + sahte taşıyıcıyla**
doğrular (CLAUDE.md §8 adım 2'den bilinçli bir sapma). Bu test **bizim** istek şeklimizi ve
ayrıştırmamızı doğrular — **sağlayıcının canlı davranışını doğrulamaz.** Canlı sağlayıcı bu
testin kapsamı dışındadır.

## Oran limitleri ve egress tavanı

HIBP `range` ucu için yayımlanmış sabit bir oran limiti yoktur (⚠ ölçülmedi, ağ yok — bkz.
paket içi README "A-PM1"). Gerçek tavan bizim oran sınırlayıcımızdan gelir:
`sign-up/email` ve `reset-password` her biri IP başına 10/saat ⇒ **bir IP için en fazla
20 HIBP çağrısı/saat** (devre kesici hiç tetiklenmezse). `reset-password`'un **hesap**
kovası anahtarı saldırganın verdiği opak token olduğu için (her istekte taze kova) bu uçta
gerçek bir tavan üretmez — tek etkili tavan IP kovasıdır. Ayrıntı: ADR-0030 "Egress tavanı
ölçümü".

## Loglama

Yalnızca tek satır, kapalı alan kümesiyle loglanır:
`{ outcome: 'breached'|'clean'|'unavailable', cause?, durationMs, circuit }`. Parola, SHA-1
öneki, süffiks sayısı ve ihlal sayısı hiçbir koşulda loglanmaz (CLAUDE.md §10 madde 7 +
ADR-0030'un bu konudaki ek kararı — önek _de_ yasaklıdır, CLAUDE.md'nin "önek-dışı türev"
ifadesinden daha geniş bir yasak).

## Testler

`pnpm --filter @arkesoft/integrations test:contract` istek biçimini, eşleştirmeyi ve hata
eşlemesini sahte taşıyıcıyla doğrular. Canlı sağlayıcı bu testin kapsamı dışındadır.
