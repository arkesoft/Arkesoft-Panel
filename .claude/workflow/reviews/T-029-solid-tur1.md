# T-029 — `solid` gate raporu, tur 1

- **Tarih:** 2026-12-08
- **Sürüm:** v0.0.15.2 (parola politikası + sızıntı kontrolü)
- **Denetlenen hâl:** `fddac44` (çalışma ağacı temiz)
- **Araç kısıtı:** Bu ajanın `Bash` aracı YOK. Hiçbir komut koşturulmadı; aşağıdaki her
  sonuç **statik okuma/grep** ile elde edildi. Mutasyon koşumu gerektiren iddialar
  (İDDİA 3) `qa`'ya devredildi (VARSAYIM(A-ORK2)). Rapor `prettier` ile
  biçimlendirilemedi — Orkestratör kapatacak.

```
GATE: solid
SONUÇ: FAIL
```

---

## 1. Atanan üç iddianın kararı

### İDDİA 1 — politika sayı literali tek kaynakta mı → **DOĞRULANDI**

| Kanıt                                                                  | Ölçüm                                                                                                                         |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `packages/trpc/src/schemas/password-policy.schema.ts:65-74`             | 12 / 128 / 3 / 4'ün TEK evi; `Object.freeze` + `as const`                                                                     |
| `apps/api/src/auth/auth-instance.ts:158,702-703`                        | `minPasswordLength: PASSWORD_POLICY.minLength` / `maxPasswordLength: PASSWORD_POLICY.maxLength` — **literal YOK, ithal EDİYOR** |
| `apps/admin/src/routes/_auth.kayit.tsx:25,46-48,183-184,189`            | sayılar ithal; metne **enterpolasyonla** giriyor (`passwordRequirementLength(min,max)`), gömülü DEĞİL                          |
| `Grep '\b(12\|128)\b'` · `path=apps/admin/src` · `glob=*.{ts,tsx}`     | **No matches** — panelde politika sayısı literali sıfır                                                                       |
| `packages/i18n/src/tr-tr-errors.ts:59-62`                               | hata metinleri sayı içermiyor; `tr-tr-errors.test.ts:80` bunu pinliyor                                                        |

**Yanlış pozitif uyarısı (bulgu DEĞİL):** `password-policy.guard.ts:13`'te
`FAILURE_THRESHOLD = 3` var. Bu bir **devre kesici** eşiğidir, `requiredClassCount` ile
semantik ilgisi yoktur. İleride İDDİA 1 mekanik bir taramaya dönüştürülürse bu satır
kalıcı bir false positive üretir — tarama `PASSWORD_POLICY` *anlamına* göre değil jetona
göre yazılırsa yanlış kırmızı verir.

### İDDİA 2 — `apps/api/src/**` içinde sağlayıcı jetonu yalnızca DI dosyasında mı → **İHLAL**

İstisnanın kapsamı `breach-check.provider.ts` ile **sınırlı değil**. Sağlayıcı adı
(aşağıda `h` + `ibp` olarak parçalı yazılıyor — literal-jeton kuralı, AGENT_BASELINE §5)
şu **kod satırlarında** da geçiyor:

| Dosya:satır                                                 | Bağlam                                                 | Sınıf                     |
| ----------------------------------------------------------- | ------------------------------------------------------ | ------------------------- |
| `apps/api/src/auth/password-policy/breach-check.provider.ts:1,9` | `createH`+`ibpPasswordBreachChecker` ithali + factory | **İZİNLİ istisna**        |
| `apps/api/src/auth/password-policy/password-policy.guard.ts:84` | log `msg` değeri `'h`+`ibpUnavailable'`              | **İHLAL — çekirdek**      |
| `apps/api/src/__tests__/password-policy-guard.test.ts:71,75`     | aynı msg'in test pini                                | İHLAL'in yayılması        |
| `apps/api/src/__tests__/auth-flow.test.ts:726`                   | `'"msg":"h`+`ibpUnavailable"'` metin araması        | İHLAL'in yayılması        |
| `apps/api/src/__tests__/password-breach-telemetry.test.ts:5,51`  | adaptör factory'sinin adıyla doğrudan ithali         | İHLAL (test, DI değil)    |

Yorum satırları (`password-breached.error.ts:4,10,13`, `rate-limit.policy.ts:69`) iddianın
kapsamı dışında — sayılmadı. Bulgu: **M1**.

### İDDİA 3 — `PASSWORD_FIELD_BY_ROUTE` ↔ `AUTH_DELEGATED_PATHS` yükleme-zamanı guard'ı → **İHLAL (yapı hiç yok)**

`PASSWORD_FIELD_BY_ROUTE` **üretim kodunda hiç mevcut değil**. Depo genelinde tek
eşleşme `.claude/workflow/tasks/T-029.md:314,326` (tasarım metni).
`Grep 'PASSWORD_FIELD_BY_ROUTE|AUTH_DELEGATED_PATHS'` · `path=<repo kökü>` koşuldu;
`apps/api/src/**` içinde `PASSWORD_FIELD_BY_ROUTE` sıfır eşleşme.

Yerine ne var: `password-policy.guard.ts:31` iki yol literali, `:33-36` aynı iki yolun
ikinci kez şema seçimi için tekrarı, `:38` alan adının üçüncü kez kodlanması. Hiçbiri
`AUTH_DELEGATED_PATHS`'e karşı doğrulanmıyor; `auth-delegated-paths.js` guard tarafından
**ithal bile edilmiyor**.

Statik denetimin cevapları (mutasyonla doğrulanmadı — `qa`'ya devredildi):

- **TOP-LEVEL mı?** Doğrulama **yok**, dolayısıyla ne top-level ne tembel.
- **Fırlatıyor mu?** Hayır — fırlatan bir kontrol mevcut değil, sessizce geçiyor.
- **Tree-shaking/lazy import ile etkisiz kalır mı?** Soru düşüyor (kontrol yok).
- **`assertNever`/exhaustive switch destekliyor mu?** Hayır; rota eşlemesi `switch`
  değil iki `!==` karşılaştırması ve bir üçlü operatör.

Deponun bu desen için **üç** yerleşik emsali var ve üçü de fırlatıyor:
`rate-limit.policy.ts:189-200`, `auth/step-up/sensitive-operations.ts:82-87`,
`auth/rate-limit/trpc-rate-limited-paths.ts:5`. Bulgu: **H1**.

---

## 2. Kabul kriteri kararları

**AC-2** (`reset-password` AYNI politikayı AYNI kodla uygular ⇒ tek kaynak pini) —
**KISMEN KARŞILANDI**:

- "AYNI kodla" **karşılandı**: tek `evaluatePasswordPolicy()` (`password-policy.ts:7-15`),
  tek guard, tek hata sınıfı; `auth-flow.test.ts:702-710` iki ucu da 400 +
  `PASSWORD_POLICY_NOT_MET` ile pinliyor.
- Better Auth drift pini **karşılandı**: `auth-flow.test.ts:104-105`.
- "tek kaynak **pini**" (rota↔alan ekseni) **karşılanmadı** → H1. Yol kümesi bugün
  doğru (`auth-delegated-paths.ts:110,116`), ama doğruluğu **mekanik olarak
  korunmuyor**; AC-2'nin "iki uçta ikiye ayrılmış kural YASAK" şartı yalnızca davranış
  testiyle (dolaylı) tutuluyor.

**AC-7** (`apps/admin` politikayla AYNI sayıları kullanır; TÜM METİN i18n'den) —
**KARŞILANDI**:

- Sayılar derleme zamanında tek kaynaktan (İDDİA 1 tablosu).
- Kodda sabit kullanıcıya dönük metin **yok**: tüm dizeler
  `apps/admin/src/messages/messages.ts:412-441` kataloğundan ya da
  `TR_TR_ERROR_MESSAGES` üzerinden geliyor (`messages.ts:422`). Tailwind sınıfları ve
  `'password_mismatch'` teknik yer tutucusu (`_auth.kayit.tsx:55`, kendi yorumunda
  "Zod'un KENDİ mesajı HİÇ okunmaz" diye belgeli) kullanıcıya dönük metin değil.
- `messages.ts` panelin kendi kataloğu — bu dosyadaki tüm `auth.signUp.*` kardeşleriyle
  aynı yerleşim; yeni bir desen açılmadı.

---

## 3. Bulgular

### high

- **[SEV: high]** `apps/api/src/auth/password-policy/password-policy.guard.ts:31,33-36,38`
  — architect KARAR 2'nin **bağlayıcı** mekanik pini (`PASSWORD_FIELD_BY_ROUTE` +
  modül-yükleme zamanı `AUTH_DELEGATED_PATHS` doğrulaması) **hiç yazılmamış**; rota→alan
  bilgisi guard gövdesinde üç ayrı yerde literal olarak tekrarlanıyor ve
  `auth-delegated-paths.ts` ithal edilmiyor. Sonuç: delege yol kümesi değişirse
  (yeniden adlandırma, Better Auth yükseltmesi, üçüncü bir parola ucu) guard
  **sessizce devre dışı kalır** — politika ve sızıntı kontrolü yükleme anında
  fail-closed olmaz, çalışma anında fail-open olur. AC-2'nin "tek kaynak pini" şartı
  karşılanmıyor. — **Düzeltme:** `PASSWORD_FIELD_BY_ROUTE: ReadonlyMap<string,
  'password' | 'newPassword'>` (anahtar `"POST /auth/..."`) tanımla; modül
  top-level'ında her anahtarı `AUTH_DELEGATED_PATHS.has(key)` ile doğrula ve
  eşleşmeyen anahtarda **`throw`** et (`rate-limit.policy.ts:189-200` ve
  `sensitive-operations.ts:82-87` birebir emsal); guard yolu bu haritadan okusun,
  literal karşılaştırma kalmasın. — **backend**

### medium

- **[SEV: medium]** `apps/api/src/auth/password-policy/password-policy.guard.ts:84` —
  çekirdek zorlama noktası sağlayıcı adını log `msg` değerinde taşıyor
  (`'h`+`ibpUnavailable'`). CLAUDE.md §8: "Çekirdek asla sağlayıcı adı bilmez"; KARAR 5:
  sağlayıcı adı `apps/api`'de **hiç** bilinmemeli, istisna yalnızca DI dosyası. İkinci
  bir sağlayıcı geldiğinde log sözleşmesi (KARAR 6'nın kapalı alan kümesi) **yanlış**
  olur; jeton üç test dosyasına da pinlendiği için borç yayılmış durumda. — **Düzeltme:**
  msg'i sağlayıcıdan bağımsız yap (ör. `'passwordBreachCheckUnavailable'`) ve üç test
  pinini (`password-policy-guard.test.ts:71,75`, `auth-flow.test.ts:726`) birlikte
  güncelle; `password-breach-telemetry.test.ts:5,51`'in adaptör factory'sine doğrudan
  bağlanmasını port + DI token'ı üzerinden kur. — **backend**

- **[SEV: medium]** `packages/integrations/src/breach-check/types.ts:1-6` ile
  `apps/api/src/auth/password-policy/password-policy.guard.ts:70,73` — KARAR 9'un
  **discriminated union + exhaustive switch + `assertNever`** deseni uygulanmamış. (a)
  `{ outcome: 'clean' | 'breached' }` tek bir üyedir; üç ayrı üyeli gerçek bir ayrışık
  birleşim değil. (b) Guard `switch` değil iki bağımsız `if` kullanıyor; `'clean'`
  örtük `return true` dalına düşüyor. Sonuç: birliğe dördüncü bir `outcome` eklendiğinde
  **derleme hatası üretilmez**, istek sessizce fail-open olur — KARAR 9'un tam olarak
  imkânsız kılmak istediği şey. `assertNever` zaten `apps/api/src/errors/assert-never.ts`'te
  var ve "birebir emsal" guard onu kullanıyor (`rate-limit.guard.ts:183,194`). —
  **Düzeltme:** birliği `{outcome:'clean'} | {outcome:'breached'} | {outcome:'unavailable';
  cause}` olarak üç üyeye ayır; guard'da tek `switch (result.outcome)` + `default:
  assertNever(...)`. — **backend**

- **[SEV: medium]** `apps/api/src/auth/password-policy/password-policy.guard.ts:20,43-72`
  — iki ayrı sorun, aynı düzenlemede kapanır. (a) **Tek sorumluluk / katman:** guard
  rota eşleştirme + gövde parse + politika değerlendirme + **el yazması devre kesici
  durum makinesi** (yarı-açık prob dahil) + telemetri taşıyor; CLAUDE.md §8 madde 4
  dayanıklılığı (timeout, retry, devre kesici) **adaptörün** yüzeyine veriyor ve timeout
  gerçekten orada (`hibp/client.ts:12`) — dayanıklılık iki katmana bölünmüş. (b)
  **Dayanıklılık hatası:** `:51`'de `circuit.probing = true` yapılıyor, `:52`'deki
  `await this.checker.check(password)` **`try/finally` ile sarılmamış**. Port reject
  ederse `probing` kalıcı olarak `true` kalır; `:45` dalı bundan sonra **her istekte**
  `circuitOpen` loglayıp `return true` döner ⇒ sızıntı kontrolü süreç ömrü boyunca
  tamamen kapanır. Port sözleşmesi (`types.ts:9`) "reject etmez" garantisi **vermiyor**;
  guard yazılı olmayan bir adaptör garantisine bağımlı. — **Düzeltme:** `check()`
  çağrısını `try/finally` ile sar ve `probing`'i `finally`'de çöz; devre kesiciyi
  adaptöre (veya port arkasındaki ayrı bir sarmalayıcıya) taşıyıp guard'da yalnızca
  fail-open **kararını** bırak. — **backend**

- **[SEV: medium]** `packages/trpc/src/schemas/password-policy.schema.ts:81` ile
  `apps/api/src/__tests__/password-policy-guard.test.ts:28-31` — karmaşıklık ekseninin
  test körlüğü. `countPasswordCharacterClasses`'ın **doğrudan testi yok**; dört sınıf
  dedektöründen (`\p{Ll}`, `\p{Lu}`, `\p{Nd}`, diğer) **herhangi birini silmek mevcut
  testlerin hiçbirini kırmaz** (statik akıl yürütme, koşturulmadı): `validPassword =
  'Example-policy-49'` dört sınıf taşıyor ⇒ bir dedektör düşse bile 3 ≥ 3 geçer;
  `'lowercaseonly'` bir sınıf taşıyor ⇒ her hâlde reddedilir. "TAM 3 sınıf geçer / TAM 2
  sınıf reddedilir" sınırı hiç ölçülmüyor. Ayrıca KARAR 3'ün **bağlayıcı** UTF-16 şartı
  (astral karakter = iki kod birimi) için depo genelinde **tek** test yok
  (`Grep 'u\{1F|UTF-16|astral'` · `glob=*.test.{ts,tsx}` → yalnızca iki **yorum**
  eşleşmesi, `password-policy.schema.test.ts:18,22`). — **Düzeltme:**
  `countPasswordCharacterClasses` için dört sınıfı tek tek ayıran birim testi (her sınıf
  için "yalnızca o sınıf" vakası) + `requiredClassCount` sınırının iki yanı (2 sınıf
  red, 3 sınıf kabul) + `maxLength` sınırında astral karakterli vaka (ör. 64 emoji = 128
  kod birimi kabul, 65 emoji = 130 red). — **qa** (yardımcı: backend)

- **[SEV: medium]** `apps/api/src/auth/password-policy/password-policy.guard.ts:28,31,37`
  — üç fail-open dalının **hiçbirinin** testi yok (non-POST, eşleşmeyen yol,
  parse edilemeyen gövde). En kritiği `:37` `if (!body.success) return true`: gövdedeki
  `password`/`newPassword` **string değilse** (ör. sayı, dizi, eksik alan) politika ve
  sızıntı kontrolü **tamamen atlanır** ve istek Better Auth'a geçer. Bu dalın güvenli
  olması Better Auth'un kendi girdi doğrulamasının string-dışı parolayı reddetmesine
  bağlı — bu varsayım **ölçülmedi**, ne testle ne yorumla belgelenmiş. Bu ajanın `Bash`
  aracı olmadığı için Better Auth davranışı **ölçülemedi**; bypass olup olmadığı
  kararı `security`/`qa` eksenine devredilir. — **Düzeltme:** üç dal için negatif test
  yaz; `:37` dalına varsayımı ölçümle birlikte belgeleyen yorum ekle; ölçüm bypass
  gösterirse dalı fail-closed'a çevir (string değilse `PasswordPolicyViolationError`). —
  **backend** (ölçüm: qa/security)

### low — borç satırı metinleri (`docs` bunları ROADMAP teknik borç tablosuna kopyalar)

| SEV | dosya:satır                                                                                      | açıklama                                                                                                                                                                          | sorumlu   | vade önerisi |
| --- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------ |
| low | `apps/api/src/auth/password-policy/password-policy.guard.ts:77-78`                                | `cause: string` genişletilmiş tip; KARAR 6'nın kapalı alan kümesi tip düzeyinde zorlanmıyor (yazım hatası derlenir). `PasswordBreachResult['cause'] \| 'circuitOpen'` olmalı.      | backend   | v0.0.16      |
| low | `apps/api/src/errors/domain/password-breached.error.ts:5`                                        | Bayat yorum: `BreachCheckResult.kind === 'breached'`; gerçek tip `PasswordBreachResult` ve alan `outcome`. Yorum kodu yanlış anlatıyor.                                            | backend   | v0.0.16      |
| low | `packages/integrations/src/breach-check/hibp/schemas.ts:10`                                      | `{35}` sihirli sayı; aslında `40 - PREFIX_LENGTH` türevi. `PREFIX_LENGTH` (aynı dosyada `:3`'te ithal) değişirse şema sessizce yanlış olur.                                        | backend   | v0.0.16      |
| low | `packages/integrations/src/breach-check/hibp/client.ts:14,25`                                     | `rangePrefixSchema.parse()` adaptörün **kendi** ürettiği değeri doğruluyor (dış veri değil) ve `try` içinde ⇒ olası `ZodError` `cause:'network'` olarak maskelenir; `catch` özgün hatayı tamamen atar (hiçbir yerde `cause` zinciri kalmıyor). | backend   | v0.0.16      |
| low | `apps/admin/src/features/registration/sign-up-controller.ts:50`                                  | `passwordError?: true` — boolean alan `is`/`has`/`can` öneki taşımıyor (CLAUDE.md §4 isimlendirme tablosu). `hasPasswordError` olmalı; `_auth.kayit.tsx:112,150` çağrı yerleri.    | frontend  | v0.0.16      |
| low | `apps/api/src/__tests__/password-policy-guard.test.ts:33,48,55` · `auth-flow.test.ts:681` · `packages/integrations/src/breach-check/hibp/__tests__/contract.test.ts:8,29,36,44,58` | Test adları İngilizce; aynı Task'taki `password-policy-errors.test.ts:19-121` ve `password-policy.schema.test.ts:18-66` Türkçe, depo geneli de Türkçe (CLAUDE.md §4: dokümantasyon Türkçe). | qa        | v0.0.16      |
| low | `apps/api/src/auth/auth.module.ts:269`                                                           | Inline provider nesnesi; dosyadaki diğer tüm guard/interceptor kayıtları adlandırılmış `const …Provider: Provider` + gerekçe yorumu desenini izliyor (`:205-217`).                 | backend   | v0.0.16      |
| low | `apps/admin/src/routes/_auth.kayit.tsx:44-49` ↔ `apps/api/src/auth/password-policy/password-policy.ts:9-13` | Aynı üç yüklemli kural iki yerde. Sayılar tek kaynaktan ama **karşılaştırmalar** kopya; `countPasswordCharacterClasses` paylaşıldığı için asimetri gerekçesiz. Saf yüklem de `packages/trpc`'ye taşınabilir (KARAR 2'yi gevşetmek architect kararı gerektirir). | architect | v0.0.16      |
| low | `apps/admin/src/routes/_auth.kayit.tsx:45`                                                       | `password.length === 0 \|\|` dalı `.min(1)` zinciri verildiğinde erişilemez olabilir — Zod sürüm davranışı **ölçülmedi** (`Bash` yok). Erişilebilirse amacı (çift hata mesajını önleme) yorumla belgelenmemiş. | frontend  | v0.0.16      |
| low | `apps/api/src/auth/password-policy/password-policy.ts:5`                                          | `export { PASSWORD_POLICY }` geçiş re-export'u aynı sabit için iki ithal yolu açıyor: `auth-instance.ts:158` yerel yolu, `auth-flow.test.ts:21` `@arkesoft/trpc`'yi kullanıyor.    | backend   | v0.0.16      |
| low | `apps/api/src/__tests__/auth-flow.test.ts:681-732`                                               | Tek `it` içinde altı ayrı davranış (zayıf kayıt, zayıf sıfırlama, sızmış, üç fail-open, açık devre, log'da parola yok) + paylaşılan mutable `result`/`checkCount`; kırıldığında hangi davranışın bozulduğu lokalize edilemez. | qa        | v0.0.16      |

---

## 4. Standart eksenlerin kararı (bulgu üretmeyenler dahil)

**Katman ihlali — TEMİZ.**

- `packages/integrations/package.json:26-28`: tek çalışma zamanı bağımlılığı `zod`. Nest,
  Prisma, logger, DB **yok**; adaptör sonucu çağırana dönüyor (`types.ts:9`).
- `packages/trpc/src/schemas/password-policy.schema.ts`: yalnızca sabitler + saf bir
  sayma fonksiyonu; iş kuralı (`evaluatePasswordPolicy`, eşik karşılaştırması) `apps/api`'de
  (`password-policy.ts:7-15`). Dosyanın başı bu sınırı açıkça yazıyor (`:13-16`).
- `packages/ui/src/components/Input.tsx`: veri çekme yok, tRPC bağımlılığı yok; değişiklik
  `aria-describedby` birleştirmesi (`:23,31,45`) — saf sunum.
- `apps/admin` iş kuralı **uygulamıyor**, sunucu kuralının kopyasını ön doğrulama olarak
  koşuyor ve sayıları tek kaynaktan alıyor (CLAUDE.md §3'ün izin verdiği şekil).
- `apps/*` → `apps/*` bağımlılığı **yok** (KARAR 8'in yerleşim gerekçesi tutmuş).
- Döngüsel bağımlılık **yok**: `apps/api` → `@arkesoft/{trpc,integrations,errors}`,
  `apps/admin` → `@arkesoft/{trpc,ui}`; paketlerin hiçbiri uygulamalara dönmüyor.

**Soyutlama / sağlayıcı dallanması — `if (provider === ...)` YOK.** `apps/api` yalnızca
`PASSWORD_BREACH_CHECKER` token'ını enjekte ediyor (`password-policy.guard.ts:22`);
sağlayıcı seçimi tek bir `useFactory`'de (`breach-check.provider.ts:7-10`). Tek sağlayıcı
için `providerRegistry` **açılmamış** — CLAUDE.md §8 madde 6'nın registry'si çok
sağlayıcılı seçim içindir; burada erken soyutlama olurdu, **doğru karar** (KISS).
Port imzası (`types.ts:8-10`) SHA-1 / k-anonymity / 5-hex önek sızdırmıyor. Tek eksik,
adın log msg'ine sızması (M1).

**Tip disiplini — `any` 0, `@ts-ignore` 0.** Ölçüm: `Grep '\bany\b|@ts-ignore|@ts-expect-error|as unknown as|: object\b|\bFunction\b'`
· `path=packages/integrations/src` → **No matches**; aynı desen `path=apps/api/src/auth/password-policy`
→ **No matches**. `as` kullanımı: yalnızca `password-policy-guard.test.ts:68`'de
`expect.any(Number) as unknown` — `any`'yi **daraltan** cast, zayıflatan değil. `unknown`
+ daraltma doğru kullanılmış: `request.body: unknown` → `safeParse`
(`password-policy.guard.ts:27,33-37`), JSONB/dış veri parse disiplini korunuyor.
Discriminated union deseni ise eksik (M3).

**Hata yönetimi — `AppError` hiyerarşisi doğru.** `PasswordPolicyViolationError` ve
`PasswordBreachedError` dört alanı (`code`/`httpStatus`/`userMessageKey`/`context`) +
`isRetryable: false` taşıyor; kodlar SCREAMING_SNAKE_CASE; `context` PII taşımıyor ve bu
mekanik olarak pinli (`password-policy-errors.test.ts:55-60,89-94`). Boş `catch {}` **yok**
(`client.ts:25` değer döndürüyor). Hata `null`'a çevrilmiyor; `PasswordBreachResult`
adlandırılmış sonuç birliğidir — CLAUDE.md §4'ün yasakladığı "`null` döndürüp çağıranı
tahmine zorlama" değil. Sağlayıcıya özgü tip adaptör dışına **sızmıyor** (`Response`,
`fetch`, SHA-1 hepsi `hibp/` altında kalıyor). Tek zayıflık: özgün hata nesnesinin
tamamen atılması (low, `client.ts:25`).

**SOLID/DRY/KISS.** `evaluatePasswordPolicy()` gerçekten **saf**: I/O yok, `Date.now`/
`performance.now` yok, global okuma yok, yalnızca iki ithal sabit (`password-policy.ts:7-15`).
Guard oran sınırını **karıştırmıyor** — `RateLimitGuard` ayrı `APP_GUARD` ve kayıt sırası
doğru (`auth.module.ts:267` → `:269`, oran sınırı önce koşar). CLAUDE.md §8 dosya
sözleşmesi uygulanmış: `adapter.ts`/`client.ts`/`schemas.ts`/`mappers.ts`/`constants.ts`/
`__tests__/contract.test.ts`/`README.md` + `docs/integrations/breach-check-hibp.md` hepsi
yerinde; `errors.ts` **bilinçli yok** (KARAR 9 `IntegrationError`'ı v0.6.x'e erteledi).
Gereksiz katman/tek kullanımlık factory **yok**.

**İsimlendirme.** Dosyalar kebab-case, React bileşen dosyası PascalCase (`Input.tsx`),
tipler/sınıflar PascalCase, fonksiyonlar camelCase, modül sabitleri SCREAMING_SNAKE_CASE
(`PREFIX_LENGTH`, `TIMEOUT_MS`, `RANGE_URL`, `FAILURE_THRESHOLD`, `COOLDOWN_MS`),
hata kodları SCREAMING_SNAKE_CASE. Kod/değişken adları İngilizce, üretim yorumları
Türkçe. İki sapma: `passwordError` boolean öneki (low) ve İngilizce test adları (low).

**Ölü kod.** `test.skip` **yok**; `--passWithNoTests` **yok**
(`packages/integrations/vitest.config.ts:11` açık `include` deseni taşıyor, boş süit
maskelenemez). Kullanılmayan export yok: `PASSWORD_POLICY`/`countPasswordCharacterClasses`
üç tüketicide, `PasswordBreachResult`/`PasswordBreachChecker` ikisinde de kullanılıyor.
Olası tek erişilemez dal `_auth.kayit.tsx:45` (low, ölçülmedi).

**Test kalitesi — olumlu taraf.** Totolojik test **bulunmadı**; tam tersine totoloji
karşıtlığı bilinçli (`password-policy.schema.test.ts:4-7` beklentileri literal yazıyor).
`password-policy-guard.test.ts:36-37`'deki `newPassword: false` / `password: false`
tuzakları alan seçiminin yanlış alanı okumadığını **gerçekten** ölçüyor.
`password-breach-telemetry.test.ts:46-48` pozitif kontrol (span sayısı 1) ile vakum
olmadığını kanıtlıyor. `contract.test.ts:15` k-anonymity'yi tam eşitlikle pinliyor
(yalnızca 5 karakterlik önek gidiyor). Kusurlar M4/M5 ve iki low'da.

---

## 5. FAIL gerekçesi (AGENT_BASELINE §4 kuralı — karar ajanın değil)

1 × `high` **ve** 5 × `medium` ⇒ tabloya göre **FAIL**; `high` ve `medium`'lar düzeltme
turu açar. `low` bulgular için tur **açılmaz** — yukarıdaki borç tablosu `docs` için
hazır. İstisna: aynı dosyada ve aynı düzenlemede kapanacak low'lar ("yolu üstündeyse
kapat"): `password-policy.guard.ts:77-78` (M1/M3 ile), `password-breached.error.ts:5`
(M3 ile), `client.ts:14,25` ve `schemas.ts:10` (M3 dokunulursa).

---

## ÖLÇÜMLER

- **İncelenen dosya:** 35 (22 tam okuma, 13 kısmi okuma/grep) — yeni 11 üretim dosyası +
  README, değişen 13 dosya, 6 test dosyası, 4 yapılandırma/kayıt dosyası ve 3 emsal
  dosya (`auth-delegated-paths.ts`, `rate-limit.policy.ts`, `rate-limit.guard.ts`).
- **`any` sayısı:** **0**. Ölçüm: `Grep '\bany\b|@ts-ignore|@ts-expect-error|as unknown as|: object\b|\bFunction\b'`
  · `path=packages/integrations/src` → No matches; `path=apps/api/src/auth/password-policy`
  → No matches. Yeni şema, iki hata sınıfı, `Input.tsx` ve `_auth.kayit.tsx` tam okundu —
  `any` yok. `@ts-ignore`/`@ts-expect-error`: 0.
- **En büyük fonksiyon:** `PasswordPolicyGuard.canActivate` — **52 satır**
  (`password-policy.guard.ts:24-75`). Diğerleri: `fetchPasswordRange` 21
  (`client.ts:8-28`), `mapPasswordRange` 12 (`mappers.ts:4-15`), `evaluatePasswordPolicy`
  9 (`password-policy.ts:7-15`). Değişen dosyalardaki en büyük bileşen `SignUpPage`
  (`_auth.kayit.tsx:70-...`, bu sürümde yalnızca parola kuralları listesi eklendi).
- **Test sayısı (kod okumasından sayıldı, koşturulmadı):** `password-policy-errors.test.ts`
  11, `password-policy.schema.test.ts` 8, `contract.test.ts` 6 (`it.each` üç vakasıyla),
  `password-policy-guard.test.ts` 5 (`it.each` üç vakasıyla), `auth-flow.test.ts` T-029
  bloğu 1, `password-breach-telemetry.test.ts` 1.
- **Koşturulmayan ölçümler:** `pnpm lint/typecheck/test/test:contract/guards` — bu
  ajanın `Bash` aracı yok, **hiçbiri koşturulmadı**; BAĞLAM ÖZETİ'ndeki yeşil sonuçlar
  Orkestratör ölçümüdür, bu raporun kanıtı değildir. Mutasyon doğrulaması (İDDİA 3 ve M4)
  **yapılmadı** — `qa`'ya devredildi.
