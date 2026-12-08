# T-029 — `security` gate, tur 1

- **Tarih:** 2026-12-08
- **Sürüm:** v0.0.15.2 (parola politikası + HIBP sızıntı kontrolü)
- **Denetlenen hâl:** `fddac44` (main, push edilmemiş) — 52 dosya / +2615/−53
- **Kapsam:** tenant izolasyonu (IDOR) · kimlik doğrulama/yetkilendirme · girdi doğrulama ·
  enjeksiyon · sır yönetimi · oran sınırlama · SSRF/dosya · bağımlılık · KVKK

```
GATE: security
SONUÇ: FAIL
```

**FAIL gerekçesi (AGENT_BASELINE §4, kuralı uyguluyorum — karar vermiyorum):** `critical`/`high`
bulgu **YOK**; **üç `medium`** var → "3 veya daha fazla `medium` → FAIL".

---

## 1. Kabul kriteri kararları (her biri ayrı, `dosya:satır` kanıtıyla)

| AC        | Karar              | Kanıt                                                                                                                                                                                                                                                                                                                                                                                      |
| --------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **AC-3**  | ✅ karşılandı       | İki ayrı makine kodu: `apps/api/src/errors/domain/password-breached.error.ts:22-24` (`PASSWORD_BREACHED`, 400) ↔ `password-policy-violation.error.ts:33-35` (`PASSWORD_POLICY_NOT_MET`, 400). Guard iki ayrı dalda fırlatır: `password-policy.guard.ts:41` (politika) ve `:73` (sızıntı). Tel kanıtı `__tests__/auth-flow.test.ts:706-712`; ayrım pini `password-policy-errors.test.ts:105-111`. |
| **AC-4**  | ✅ karşılandı       | Ham parola/tam hash ağa **gitmiyor**: `packages/integrations/src/breach-check/hibp/adapter.ts:14-16` (digest yerelde, yalnızca `slice(0, PREFIX_LENGTH)` dışarı), `client.ts:14` (URL = sabit `RANGE_URL` + şemadan geçmiş önek), `schemas.ts:5-8` (`length(5)` + `^[0-9A-F]+$`). Pin: `__tests__/contract.test.ts:15` (`…/range/5BAA6`). **Telemetri ayağı:** `observability/instrumentation.ts:185` yalnızca `HttpInstrumentation`/IORedis/Prisma kurar; `fetch` (undici) `node:http`'den GEÇMEZ ⇒ ölçülen CLIENT span sayısı 0 (`password-breach-telemetry.test.ts:57-59`). Sentry kanalı da kapalı: `observability/sentry.ts:211` (`tracesSampleRate: 0`) + `:241` (`beforeBreadcrumb: () => null`, `nativeNodeFetchIntegration`'ın breadcrumb'ını da kapatır). ⚠ Bkz. BULGU L3 (pin üretim fabrikasına bağlı değil). |
| **AC-5a** | ✅ karşılandı       | `password-policy.guard.ts:70-74` — `unavailable` iken `return true` (kayıt sürer) + `warn`; log mesajı `:84` `'hibpUnavailable'`. Uçtan uca: `auth-flow.test.ts:717-726` (3× 200 + `"msg":"hibpUnavailable"`).                                                                                                                                                                                       |
| **AC-5b** | ✅ karşılandı       | Devre açıkken taşıyıcı **hiç** çağrılmaz: `password-policy.guard.ts:45-48` (`check`'ten ÖNCE kısa devre). Ölçüm: `auth-flow.test.ts:728-730` (`checkCount` 4'te sabit kalır) + `password-policy-guard.test.ts:59-63` (4 denemede 3 çağrı).                                                                                                                                                      |
| **AC-6**  | ✅ karşılandı       | Log alan kümesi **kapalı**: `password-policy.guard.ts:82-85` — dört literal alan (`outcome`/`cause`/`durationMs`/`circuit`), `...context` yayılımı YOK, `error.cause` yayılımı YOK. Önek/tam hash/süffiks **modül dışına hiç çıkmıyor** (`client.ts`'in `prefix` parametresi yerel; `adapter.ts:16` yalnızca `PasswordBreachResult` döner). Hata nesneleri etiket/boş: `password-breached.error.ts:20-27` (`context` yok) · `password-policy-violation.error.ts:36` (yalnızca `reasons`). Parola logda yok: `auth-flow.test.ts:731`. |
| **AC-9**  | ✅ karşılandı       | Yeni kiracıya bağlı tablo/migration **yok** (`git show --stat fddac44` → `packages/db` dokunulmamış); yeni modüllerde `prisma`/`tenant` jetonu **0** (ölçüldü). Yeni dış kaynak öneki/arama indeksi/S3 anahtarı yok. Tek yeni anahtar uzayı `platform:auth:post-auth-reset-password:*` — PLATFORM kapsamlı (önceki ADR/R1 kararı) ve değerler HMAC'li (`rate-limit.service.ts:122-131`). HIBP kiracıdan bağımsız platform kuralı (ADR-0030).         |

---

## 2. Sızıntı zincirinin beş ayağı — ayrı ayrı

| Ayak                    | Sonuç                 | Ölçüm                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Ağ isteği**        | temiz                 | `client.ts:14-19`: URL `RANGE_URL + rangePrefixSchema.parse(prefix)`; gövde YOK (GET); başlıklar `Add-Padding: true` (yanıt boyutundan çıkarım yapılmasını da engeller — olumlu) + sabit `User-Agent`. `redirect: 'error'` ⇒ önek üçüncü bir hedefe yeniden yönlendirilemez. Sorgu dizesi/çerez/`Authorization` yok.          |
| **2. Log**              | temiz                 | Tek log satırı `password-policy.guard.ts:82-85` (kapalı alan kümesi). `cause` değerleri kapalı literal kümesi (`types.ts:5` + guard'ın `'circuitOpen'`'ı) — taşıyıcı mesajı buraya **hiç** taşınmaz (`client.ts:25` fırlatılan nesneyi tamamen düşürür).                                                                      |
| **3. Telemetri**        | temiz (bugün)         | 0 CLIENT span ölçüldü; Sentry span+breadcrumb kanalları kapalı. ⚠ L3: pin üretim fabrikasına (`createArkesoftInstrumentations()`) bağlı değil; ADR-0030 bu riski yazıyor.                                                                                                                                                    |
| **4. Hata mesajı**      | temiz                 | `PasswordBreachedError.context = {}`; `PasswordPolicyViolationError.context = { reasons }` (yalnızca kural etiketi). Telde `code` + i18n anahtarı; `packages/i18n/src/tr-tr-errors.ts` metinleri sayı/parola/önek taşımaz.                                                                                                     |
| **5. İstisna yığını**   | temiz                 | `client.ts:13-27`: `parse` + `fetch` + `response.text()` **tamamı** `try` içinde; `catch` fırlatılan nesneyi yukarı taşımaz ⇒ URL/önek taşıyan bir `TypeError`/`cause` zinciri AppExceptionFilter'a veya Sentry'ye ulaşamaz. `AbortSignal.timeout` çağrısı fırlatmaz. `mapPasswordRange` fırlatmaz (`safeParse`).            |

---

## 3. KARAR 7 — ölçümle doğrulandı (uygulandı)

- `apps/api/src/auth/rate-limit/rate-limit.policy.ts:361-371` — `buildPolicy('POST /auth/reset-password', 'reset', EMAIL_ACCOUNT_LIMIT, EMAIL_IP_LIMIT, false, 'resetTokenBody')` ⇒ rota sayısı **15 → 16** (`:374-381` doküman metni de güncel).
- Eşikler **yeniden kullanıldı** (`EMAIL_ACCOUNT_LIMIT`/`EMAIL_IP_LIMIT` = 3/10, `'reset'` penceresi) — yeni eşik ailesi icat edilmedi.
- Kapsam kaynağı `'resetTokenBody'`, opak okuma: `rate-limit.guard.ts:140-146`; HMAC'leme `rate-limit.service.ts:101-131` (ham token Redis anahtarına ve loga **girmiyor**; loga yalnızca HMAC'in ilk 8 hanesi — `:129`).
- **Guard sırası doğru ama PİNLENMEMİŞ:** `auth.module.ts:267` (`rateLimitGuardProvider`) → `:269` (`PasswordPolicyGuard`). Nest `APP_GUARD`'ları sağlayıcı tarama sırasına göre uygular (`@nestjs/core@12.2.0/scanner.js:374-392` → `application-config.js:69` `globalGuards.push`), yani oran sınırı parola politikasından **önce** koşar. Hiçbir test bu sırayı pinlemiyor → **BULGU M2**.
- Fail-CLOSED emsali **bozulmadı**: `rate-limit.service.ts:153-158` değişmedi (Redis yoksa `RateLimitStoreUnavailableError`, 503, fırlatılır). Sıra sayesinde Redis arızasında istek HIBP'ye **hiç** ulaşmaz.
- Devre kesici gerçekten **süreç-içi** (`password-policy.guard.ts:20` örnek alanı; Redis yok) ve eşikler/zaman aşımı gerçekten **sabit** (`:13-14` modül sabitleri; `hibp/constants.ts:3` `TIMEOUT_MS = 2000`) — env'den okunmuyor (ölçüldü: yeni dosyalarda `process.env` jetonu 0).

---

## 4. BULGULAR

```
BULGULAR:
  - [SEV: medium] apps/api/src/auth/password-policy/password-policy.guard.ts:31-38 —
    Zorlama noktası iki yol literalini GÖMÜLÜ taşıyor; architect KARAR 2'nin bağlayıcı
    `PASSWORD_FIELD_BY_ROUTE` + "anahtarlar modül yüklenirken AUTH_DELEGATED_PATHS'e karşı
    doğrulanır, sapmada modül yüklenemez" mekanizması UYGULANMAMIŞ (grep: depoda
    `PASSWORD_FIELD_BY_ROUTE` jetonu 0). Bugün kapsam TAM (parola yazan tek iki delege uç
    `auth-delegated-paths.ts:110,116`). Saldırı/regresyon senaryosu: ileride Better Auth'un
    `POST /auth/change-password` (veya `set-password`) ucu `AUTH_DELEGATED_PATHS`'e eklenirse
    guard o yolu SESSİZCE kapsamaz — uzunluk Better Auth'un kendi `assertPasswordNotToo*`
    kontrolünden geçer ama KARMAŞIKLIK ve SIZINTI kontrolü tamamen atlanır; kullanıcı
    (veya hesabı devralmış bir saldırgan) sızmış bir parolayı kalıcı olarak kurabilir ve
    hiçbir test/kapı kırmızıya düşmez. Bu, KARAR 7'nin bu sürümde ONARMAK ZORUNDA KALDIĞI
    boşluğun (reset-password 15 rotanın hiçbirinde değildi) BİREBİR aynı sınıfı: iki liste
    arasında mekanik çapraz kontrol yokluğu. — Önerilen düzeltme: `password-policy.ts`'e
    `PASSWORD_FIELD_BY_ROUTE: Readonly<Record<string, 'password' | 'newPassword'>>` ekle,
    modül yüklenirken her anahtarı `AUTH_DELEGATED_PATHS`'e karşı doğrula (emsal:
    `auth/step-up/sensitive-operations.ts:82-88`, `rate-limit/trpc-rate-limited-paths.ts`)
    ve guard yolu bu haritadan çözsün (`'password' in body.data` örtük eşlemesi de böyle
    kalkar). — Sorumlu ajan: backend (test pini: qa)
  - [SEV: medium] apps/api/src/auth/auth.module.ts:267-269 — İki `APP_GUARD`'ın koşum sırası
    (oran sınırı → parola politikası) YALNIZCA sağlayıcı dizisindeki konuma bağlı ve hiçbir
    testle pinlenmemiş. Sıra güvenlik yükü taşıyor: tersine dönerse (tek satır yer değişimi,
    inceleme sırasında zararsız görünür) kimliksiz bir saldırgan `POST /auth/reset-password`'e
    çöp token + rastgele parola göndererek oran sınırına HİÇ takılmadan HIBP'ye sınırsız dış
    çağrı sürdürebilir — yani KARAR 7'nin kapattığı egress-kota tüketimi vektörü geri açılır
    (ayrıca Redis arızasında `RateLimitStoreUnavailableError`'ın 503 fail-CLOSED yolu HIBP
    çağrısından sonra işlemeye başlar). Mevcut testler bunu göremez: `rate-limit.test.ts:1112+`
    429 vakası politikaya UYGUN bir parola gönderiyor, `password-policy-guard.test.ts` guard'ı
    doğrudan `new` ile kuruyor. — Önerilen düzeltme: `createTestApp()` üzerinden tek
    entegrasyon vakası — `POST /auth/reset-password`'e eşiği aşacak sayıda **politikayı İHLAL
    EDEN** parola gönder; eşiği aşan istek `429` (ve `PASSWORD_POLICY_NOT_MET` DEĞİL) dönmeli +
    sahte breach checker'ın çağrı sayısı eşik kadar kalmalı. — Sorumlu ajan: qa
  - [SEV: medium] apps/api/src/auth/rate-limit/rate-limit.guard.ts:140-146 —
    `reset-password` HESAP kapsamı yalnızca GÖVDEDEKİ `token`'a bakıyor; Better Auth ise
    token'ı `ctx.body.token || ctx.query?.token` ile okur
    (`better-auth@1.7.14/dist/api/routes/password.mjs:149`) ve `AuthController` sorgu dizesini
    olduğu gibi iletir (`auth.controller.ts:57,68` — `new URL(req.url, …)`). Senaryo: saldırgan
    (veya ileride sorgu-parametreli bir istemci) `POST /auth/reset-password?token=XYZ` +
    `{"newPassword":"…"}` gönderir; `extractResetTokenScopeValue` `undefined` döner, hesap
    kovası (3/pencere) HİÇ artırılmaz, yalnızca IP kovası (10/pencere) kalır — aynı sonuç
    `{"token":"   "}` ile de alınır (`trim().min(1)` düşer, Better Auth ise boşluklu dizeyi
    truthy görür). Yani bu sürümde eklenen hesap bazlı sınır, üretimdeki en olası istemci
    şeklinde (Better Auth'un KENDİ `?token=` yönlendirme URL'i) sessizce ÖLÜ kalabilir;
    kalan tek bariyer 3× daha gevşek IP kovasıdır. — Önerilen düzeltme:
    `extractResetTokenScopeValue` gövde `token`'ı yoksa (veya trim sonrası boşsa) sorgu
    dizesindeki `token`'a düşsün (yol normalizasyonundan BAĞIMSIZ, `req.url`'den
    `new URL(...).searchParams` ile; değer AYNI şekilde OPAK kalır, HMAC'leme değişmez) +
    her iki şekil için birer test. — Sorumlu ajan: backend (test pini: qa)
  - [SEV: low] apps/api/src/auth/password-policy/password-policy.guard.ts:50-68 —
    Yarı-açık (half-open) problama `try/finally` ile korunmuyor: `this.checker.check()`
    beklenmedik şekilde REDDEDERSE `circuit.probing` kalıcı olarak `true` kalır ve guard
    o noktadan sonra HER istekte `:45-48` dalına girip sızıntı kontrolünü süresiz atlar
    (süreç yeniden başlatılana kadar kalıcı fail-open; ayrıca o isteğe 500 döner). Bugün
    somut değil — `hibp/client.ts:13-27` tüm fırlatmaları yutup tipli sonuç döndürüyor,
    yani üretim taşıyıcısı reddetmez. — Önerilen düzeltme: `check()` çağrısını
    `try { … } finally { if (this.circuit === circuit) circuit.probing = false }` ile sarmala.
    — Sorumlu ajan: backend · **Vade:** v0.0.16
  - [SEV: low] packages/integrations/src/breach-check/types.ts:1-6 +
    apps/api/src/auth/password-policy/password-policy.guard.ts:54,70,73 — KARAR 9'un
    "exhaustive switch + assertNever" şartı uygulanmamış (union `kind` yerine `outcome`
    alanıyla kuruldu ve iki tüketici de `if (… === 'unavailable')`/`=== 'breached'`
    zinciri kullanıyor). Sonuç: birleşime dördüncü bir `outcome` eklenirse derleme
    geçer ve yeni durum sessizce FAIL-OPEN dalına düşer (CLAUDE.md §4 "discriminated
    union + exhaustive switch (+assertNever)" ihlali). `low` çünkü birleşim bugün kapalı
    ve genişletmek `packages/integrations`'ta görünür bir düzenleme gerektirir.
    — Önerilen düzeltme: guard'daki sonuç ele alışını `switch (result.outcome)` +
    `assertNever` ile yaz. — Sorumlu ajan: backend/solid · **Vade:** v0.0.16
  - [SEV: low] apps/api/src/__tests__/password-breach-telemetry.test.ts:18 — AC-4'ün
    TELEMETRİ ayağı, üretimin tek enstrümantasyon kaynağı olan
    `createArkesoftInstrumentations()` (`observability/instrumentation.ts:151-188`) YERİNE
    elle kurulmuş bir `HttpInstrumentation` örneğine karşı pinlenmiş. Bugün sonuç doğru
    (0 CLIENT span) ama ADR-0030'un kendisinin uyardığı regresyon (undici/fetch
    enstrümantasyonu eklenmesi ⇒ `url.full` span attribute'unda 5-hex önek + aynı span'de
    userId korelasyonu) bu testi KIRMAZ; tek mekanik bariyer fabrikanın dönüş tipi olan
    üçlü tuple'ın derleme zamanında değişmek zorunda olması. — Önerilen düzeltme: testi
    `createArkesoftInstrumentations()` üzerinden kur (veya fabrikanın uzunluğunu/üyeliğini
    pinleyen bir değişmezlik testi ekle). — Sorumlu ajan: qa · **Vade:** v0.0.16
  - [SEV: low] apps/api/src/auth/password-policy/password-policy.guard.ts:84 —
    KARAR 5'in mekanik pini ("`apps/api/src/**` içinde `hibp`/`pwnedpasswords` jetonu 0,
    tek istisna DI dosyası") UYGULANMAMIŞ: ne `scripts/guards.sh` ne bir test bu taramayı
    yapıyor (grep: `guards.sh`'te `hibp|pwned|breach` → 0 satır) ve jetonun kendisi
    çekirdekte VAR — log mesajı `'hibpUnavailable'` (ayrıca `rate-limit.policy.ts:69`
    yorumunda). Güvenlik etkisi düşük (sağlayıcı adı yalnızca iç log metninde), ama
    sağlayıcı-nötrlüğü iddiası bugün ölçülmüyor. — Önerilen düzeltme: ya log mesajını
    sağlayıcıdan bağımsız bir ada çevir (ör. `passwordBreachCheckUnavailable`) ve jeton
    taramasını `guards.sh`'e ekle, ya da KARAR 5'in pinini ADR-0030'da açıkça daralt.
    — Sorumlu ajan: backend + devops · **Vade:** v0.0.16
  - [SEV: low] apps/api/src/auth/password-policy/password-policy.guard.ts:20,56-62 —
    Devre kesici SÜREÇ-İÇİ ve PLATFORM kapsamlı: bir kaynaktan gelen üç ardışık arıza,
    30 saniye boyunca TÜM kiracıların kayıt/sıfırlama isteklerinde sızıntı kontrolünü
    kapatır (kiracılar arası kullanılabilirlik/kontrol bağlanması). Veri sızıntısı DEĞİL
    (fail-open kullanıcı kararı, ADR-0030) ve saldırganın HIBP'yi doğrudan arızalandırma
    yolu yok; kayda geçirilmesi gereken bilinen sınır. — Önerilen düzeltme: yok (kabul
    edilmiş tasarım); izlenebilirlik için `hibpUnavailable` oranına uyarı eşiği önerilir.
    — Sorumlu ajan: devops · **Vade:** v0.0.18 (gözlemlenebilirlik kapsamı)
  - [SEV: low] pnpm-lock.yaml (değişmemiş satırlar) — `pnpm audit` bugün
    **1 critical / 4 high / 4 moderate / 2 low** veriyor. HİÇBİRİ bu değişiklik tarafından
    getirilmedi: lock diff'i yalnızca workspace link'i (`apps/api` → `@arkesoft/integrations`)
    ve catalog'dan `zod@4.6.7` + `vitest@5.0.5` ekliyor; yeni üçüncü taraf bağımlılık YOK.
    ROADMAP'te KAYITSIZ iki kalem var: `cross-spawn` (critical + 2× high, zincir
    `packages/theme-sdk > eslint > cross-spawn`; yalnızca Windows'ta ve saldırganın komut/argüman
    kontrol ettiği durumda — CI Linux, geliştirme zinciri) ve `effect` ReDoS (high, zincir
    `better-auth > @better-auth/prisma-adapter > @prisma/client > prisma > @prisma/config > effect`;
    `Schema.TemplateLiteral` bu depoda hiç kullanılmıyor). `multer`/`minimatch`/`astro`
    kalemleri ROADMAP'te zaten kayıtlı. — Önerilen düzeltme: iki kayıtsız kalemi borç
    tablosuna ekle; `pnpm.overrides` bakım penceresinde. — Sorumlu ajan: devops ·
    **Vade:** v0.0.22 / sonraki bakım penceresi
```

### `low` bulgular için borç satırı metni (docs kopyalayabilir)

| SEV | Dosya:satır                                      | Açıklama                                                                                   | Sorumlu       | Vade             |
| --- | ------------------------------------------------ | ------------------------------------------------------------------------------------------ | ------------- | ---------------- |
| low | `apps/api/.../password-policy.guard.ts:50-68`    | Half-open probe `try/finally`'siz; `check()` reddederse `probing` kalıcı → süresiz fail-open | backend       | v0.0.16          |
| low | `packages/integrations/.../types.ts:1-6`         | KARAR 9'un exhaustive switch + `assertNever`'ı yok; 4. `outcome` sessizce fail-open olur     | backend/solid | v0.0.16          |
| low | `apps/api/src/__tests__/password-breach-telemetry.test.ts:18` | AC-4 telemetri pini üretim fabrikasına bağlı değil; undici enstrümantasyonu regresyonu testi kırmaz | qa | v0.0.16 |
| low | `apps/api/.../password-policy.guard.ts:84`       | KARAR 5'in `hibp`/`pwnedpasswords` jeton taraması hiç uygulanmamış; jeton çekirdekte var     | backend+devops | v0.0.16         |
| low | `apps/api/.../password-policy.guard.ts:20,56-62` | Süreç-içi devre kesici tüm kiracılar için 30 sn kontrolü kapatır (kabul edilmiş sınır)      | devops        | v0.0.18          |
| low | `pnpm-lock.yaml` (değişmemiş)                    | `cross-spawn` (critical) + `effect` (high) ROADMAP borç tablosunda kayıtsız; bu Task getirmedi | devops      | v0.0.22 / bakım  |

---

## 5. Diğer eksenlerin sonucu (bulgu üretmeyenler — ölçüm kaydı)

- **Yetki atlatma / girdi doğrulama:** guard'ın gövde okuması başarısız olursa `return true`
  (fail-open) — **güvenli**, çünkü `AuthController` Better Auth'a guard'ın gördüğü AYNI
  ayrıştırılmış gövdeyi yeniden serileştirerek verir (`auth.controller.ts:65-68`), ve Better
  Auth `password`/`newPassword` için `z.string()` şartı koşar
  (`sign-up.mjs:18,152`, `password.mjs:134`). Yani guard'ın okuyamadığı bir gövdede parola
  Better Auth tarafından da REDDEDİLİR; ayrıştırıcı farkı (parser differential) yok.
- **Yol eşleşmesi:** guard ile delegasyon allowlist'i AYNI normalizasyonu kullanıyor
  (`http/normalize-request-path.ts` — yüzde-çözme + sondaki `/` soyma + büyük/küçük harf
  duyarlı). `%2F`, sondaki `/`, `Sign-Up` varyantları iki katmanda AYNI kararı üretir ⇒
  guard'ı atlatıp Better Auth'a ulaşan bir yol varyantı **yok**.
- **Uzunluk/DoS:** `maxLength 128` guard'da hash maliyeti doğmadan kesiliyor
  (`password-policy.ts:10`), Better Auth da aynı sabitten besleniyor
  (`auth-instance.ts:702-703`, drift pini `auth-flow.test.ts:103-105`). UTF-16 şartı (KARAR 3)
  karşılandı: `password.length` kullanılıyor, kod noktası sayan `Array.from` YOK.
- **Enjeksiyon:** ham SQL yok, komut yürütme yok, dosya yolu yok. HIBP yanıtı yalnızca Zod
  regex'leriyle süzülüp yerelde karşılaştırılıyor (`mappers.ts:6-13`); hiçbir yere
  yazılmıyor/render edilmiyor ⇒ XSS/log-injection yüzeyi yok. İstemci tarafı
  (`_auth.kayit.tsx`) parolayı `type="password"` + `autoComplete="new-password"` ile tutuyor.
- **SSRF:** hedef sabit (`constants.ts:1`), yol bileşeni `^[0-9A-F]{5}$`'e kilitli,
  `redirect: 'error'`, zaman aşımı 2 sn. Kullanıcı verisi URL'e/host'a giremez.
- **Sır yönetimi:** repoda yeni sır/anahtar/kimlik bilgisi yok (HIBP `range` kimlik bilgisi
  istemez). `git show fddac44 | grep -niE "(password|secret|api[_-]?key|token|BEGIN .*PRIVATE KEY)"`
  eşleşmeleri tamamı kod/yorum/test sabiti; gerçek sır **0**. Testlerde kullanılan parolalar
  fikstür (`Example-policy-49`).
- **`scripts/guards.sh`:** değişiklik bir kapıyı **sıkılaştırdı** (`test:contract` sahte-yeşil
  dedektörünün beklenen paket kümesi `@arkesoft/trpc` → `{@arkesoft/integrations, @arkesoft/trpc}`);
  gevşetme yok.
- **CLAUDE.md §8 muafiyetleri:** altısı da savunulabilir. "Sözleşme testi sandbox'a karşı
  DEĞİL" sapmasının **dürüst sınırı yazılı**: `packages/integrations/src/breach-check/hibp/README.md`
  ("sabit yanıtlar ve sahte taşıyıcı") + `docs/integrations/breach-check-hibp.md`
  ("Canlı sağlayıcı bu testin kapsamı dışındadır"). Webhook/imza/idempotency bu sağlayıcıda
  **konusuz** (HIBP webhook göndermez, çağrı GET ve yan etkisiz) — ödeme/PCI ekseni bu
  değişiklikte yok.
- **SHA-1 gerekçesi yeterli ve ADR'de yazılı:** `docs/adr/0030-…md` — "SHA-1 yalnızca HIBP sorgu
  sözleşmesi için kullanılır. Better Auth parola saklama ayarları korunur." Değerlendirme:
  SHA-1 burada bir **kova seçici**; parola saklama Better Auth scrypt'i; karşılaştırma tam
  süffiks eşitliğiyle YERELDE yapılıyor ⇒ çarpışma zayıflığı bu kullanımda sömürülemez.
  Önek 1/1.048.576 daraltma sağlar; `Add-Padding: true` yanıt boyutu kanalını da kapatır.
- **KVKK:** yeni kişisel veri toplanmıyor/saklanmıyor; silme talebi akışına dokunulmuyor.
  Üçüncü tarafa giden tek veri, kullanıcı kimliğiyle ilişkilendirilemeyen 5-hex önek
  (k-anonim, istek sunucudan çıkıyor ⇒ kullanıcı IP'si HIBP'ye gitmiyor) ve bu akış
  ADR-0030'da belgeli. Bulgu üretmiyorum.
- **Tenant izolasyon kontrol listesi (CLAUDE.md §7):** karşılanmayan madde **YOK**.
  Konusuz (N/A) maddeler ve gerekçeleri: 1-3 (tablo yok), 5 (prisma çağrısı yok),
  6 (girdiden `id` okunmuyor), 7 (kuyruk işi yok), 10-11 (dosya yolu/izolasyon süiti
  gerektiren yeni kaynak yok), 14 (süper admin yolu yok), 15-18 (DB nesnesi/`SECURITY DEFINER`/
  şema/sır tablosu eklenmedi). Madde 4'ün karşılığı bu HTTP yüzeyinde delegasyon
  allowlist'inin fail-closed tam eşleşmesidir (`auth-delegated-paths.ts:109-125`);
  8-9 platform kapsamlı sayaç (önceki ADR kararı, HMAC'li değer); 12 hata mesajları jenerik
  ve varlık sızdırmıyor; 13 `tenantId` istek bağlamı logger'ından geliyor.

---

## 6. ÖLÇÜMLER

```
ÖLÇÜMLER:
  pnpm audit (gerçekten koşturuldu, 2026-12-08 11:20):
    critical 1 · high 4 · moderate 4 · low 2  (toplam 11)
    critical/high dağılımı: cross-spawn (1 critical + 2 high, eslint zinciri) ·
    multer (1 high, @nestjs/platform-express) · effect (1 high, prisma zinciri)
    → hiçbiri bu değişiklik tarafından getirilmedi (lock diff: yalnızca workspace link +
      catalog zod/vitest)
  İncelenen dosya sayısı: 31
    (yeni çekirdek 11 · değişen 9 · test 6 · doküman 3 · bağlam/karşılaştırma için okunan
     mevcut dosya 2: auth.controller.ts, normalize-request-path.ts;
     ayrıca node_modules'te 3 ölçüm: better-auth sign-up.mjs/password.mjs,
     @nestjs/core scanner.js + application-config.js)
  Tenant izolasyon listesinden karşılanmayan madde numaraları: YOK
    (N/A: 1,2,3,5,6,7,10,11,14,15,16,17,18 — gerekçeleri §5'te)
  Kendi koştuğum testler:
    packages/integrations → `npx vitest run` → 1 dosya / 7 test PASS (235 ms)
      [paket dizininden koşturuldu; `pnpm --filter … --` filtre tuzağı KULLANILMADI]
  Çalıştırılmadı (gerekçe: kısıt/handoff'ta zaten ölçülmüş):
    pnpm test · pnpm test:isolation · pnpm test:contract · pnpm lint · pnpm typecheck ·
    pnpm build · pnpm test:e2e · pnpm test:visual · apps/api vitest süiti
    (apps/api test yardımcısı `platform:auth:*` Redis anahtarlarını FLUSH ediyor —
     kullanıcının yerel Redis'i dokunulmaz; bu yüzden bilinçli olarak koşturulmadı)
  Koşum koşulları: load avg 8.37 / 8.18 / 5.80 · 26 Docker konteyneri çalışıyor ·
    turbo önbelleği KULLANILMADI (vitest doğrudan `npx` ile, turbo üzerinden değil) ·
    yüksek yük tek başına bu ölçümün (saf birim test, I/O yok) kanıt değerini düşürmez
  Mutasyon: YOK — bu ajan yalnızca bu rapor dosyasını yazdı.
    `git status` bu ajanın işinden önce de sonra da: ` M .claude/workflow/tasks/T-029.md`
    (başka bir ajanın/Orkestratörün dosyası, DOKUNULMADI).
```
