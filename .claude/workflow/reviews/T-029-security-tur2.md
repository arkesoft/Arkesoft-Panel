# T-029 — `security` gate, tur 2 (TAM yeniden denetim)

- **Tarih:** 2026-12-08
- **Sürüm:** v0.0.15.2 (taban `fddac44` + FIX turu 1, çalışma ağacında, commit'lenmemiş)
- **Kapsam:** FIX 1 turunun denetimi + tur 1 bulgularının (S1/S2/S3 + altı `low`) karara
  bağlanması + yeni yüzeyde (+471 satır) yeni bulgu araması

```
GATE: security
SONUÇ: PASS
BULGULAR:
  - [SEV: low] apps/api/src/auth/password-policy/password-policy.ts:45-51 — S1 RESİDÜELİ: modül-yükleme doğrulaması YALNIZCA map→küme yönünde koşuyor (`PASSWORD_FIELD_BY_ROUTE` anahtarı `AUTH_DELEGATED_PATHS`'te mi). TERS yön (yeni delege edilen bir PAROLA BELİRLEYEN rotanın haritada olması) pinli DEĞİL; `POST /auth/change-password` yarın `auth-delegated-paths.ts:109`'a eklenirse politika+sızıntı kontrolü o rotada sessizce ÇALIŞMAZ ve hiçbir kapı kırmızıya düşmez — tek engel `auth-delegation-allowlist.test.ts:44`'ün `size === 13` pininin elle düzeltilmesi sırasındaki insan incelemesi. — Öneri: aynı dosyaya ikinci bir yükleme-anı/test invariantı: "`AUTH_DELEGATED_PATHS`'in parola GÖVDESİ taşıyan alt kümesi ≡ `PASSWORD_FIELD_BY_ROUTE` anahtar kümesi" (alt küme elle, allowlist testinin yanında bakımlı tutulur). — sorumlu: backend (vade: v0.0.16)
  - [SEV: low] apps/api/src/auth/rate-limit/rate-limit.guard.ts:161-174 — YENİ (S3 düzeltmesinin yüzeyi): `extractResetTokenQueryValue` sorgu dizesini `rawUrl`'in İLK `?`'sinden sonrasını `URLSearchParams`'a vererek okuyor; Better Auth ise `new URL(req.url, baseUrl)` ile okuyor ve WHATWG FRAGMANI SOYUYOR. ÖLÇÜLDÜ (bu rapor §4): `POST /auth/reset-password?token=TOK#junk` → guard kovası `"TOK#junk"`, Better Auth'un doğruladığı token `"TOK"`. Saldırgan `#` sonrasını değiştirerek hesap kovasını (3/saat) süresiz tazeleyebilir. Somut yetenek KAZANCI ÖLÇÜLEMEDİ (bkz. sonraki bulgu: kova anahtarı zaten saldırgan kontrolünde), bu yüzden `low`. — Öneri: guard da `new URL(...)`/`req.query` üzerinden okusun ya da `#` öncesini kesip ayrıştırsın (iki katman AYNI dizgeyi görsün). — sorumlu: backend (vade: v0.0.16)
  - [SEV: low] apps/api/src/auth/rate-limit/rate-limit.policy.ts:365-374 — YENİ (yapısal, KARAR 7'nin tasarım sonucu): `POST /auth/reset-password`'un hesap kovası anahtarı SALDIRGANIN VERDİĞİ opak token'dır; saldırgan her istekte farklı bir çöp token göndererek her zaman TAZE bir kovaya düşer. Dolayısıyla hesap kovası (3/saat) saldırgan için HİÇBİR tavan ÜRETMEZ — bu ucun gerçek kötüye-kullanım tavanı YALNIZCA IP kovasıdır (10/saat). Aynı yapısal durum `sign-up/email`'in `emailBody` kovası için de geçerli (ön-mevcut). S3'ün düzeltmesi "artık çift tavanlı" diye OKUNMAMALI. — Öneri: ROADMAP'e kayıt; `reset-password` için IP kovasının tek gerçek tavan olduğu architect tarafından teyit edilsin. — sorumlu: architect/docs (vade: v0.0.16)
  - [SEV: low] apps/api/src/auth/rate-limit/rate-limit.guard.ts:284-302 — YENİ (meşru kullanıcı erişilebilirliği): guard, `PasswordPolicyGuard`'DAN ÖNCE sayar (güvenlik için ZORUNLU sıra, S2); bu yüzden YEREL politikada reddedilen istekler (400 `PASSWORD_POLICY_NOT_MET`, hiçbir dış etki üretmeyen istek) hesap bütçesini TÜKETİR. `qa` tur1'in testi bunu ÖLÇTÜ (`rate-limit-guard-order-and-reset-token-query-bypass.test.ts:87-104`: 3×400, 4.'de 429). Sonuç: üç kez zayıf/sızmış parola deneyen meşru bir kullanıcı KENDİ kaydını/sıfırlamasını 1 saat kilitler (sıfırlama token'ı bu arada süresi dolabilir). — Öneri: politika tarafından reddedilen (dış etkisi sıfır) istekte hesap sayacının geri alınması veya ayrı/daha geniş bir "yerel doğrulama" bütçesi — eşik GEVŞETİLMEDEN; karar architect+po'ya ait. — sorumlu: architect (vade: v0.0.16)
  - [SEV: low] apps/api/src/auth/password-policy/password-policy.guard.ts:166-176 — TAŞINAN (tur 1): KARAR 5'in MEKANİK jeton taraması hâlâ YOK — `scripts/guards.sh` ve `.github/workflows/` içinde sağlayıcı jetonu arayan tek satır bile yok (ölçüldü, 0 eşleşme). Jetonun KENDİSİ artık üretim kod satırlarında yalnızca DI dosyasında (`breach-check.provider.ts:1,9`) — yani KARAR 5'in ÖZÜ bugün korunuyor (log `msg` değişikliği bunu kapattı) — ama invariant mekanik olarak PİNLİ DEĞİL, sessizce gerileyebilir. Not: `__tests__/password-breach-telemetry.test.ts:5,51` de jetonu taşıyor (test), yani ileride yazılacak taramanın iki dosyalık bir allowlist'i olması gerekir. — Öneri: `guards.sh`'e jeton taraması (literal-jeton kuralına uyarak iki parçadan birleştirilmiş needle). — sorumlu: devops (vade: v0.0.16)
  - [SEV: low] apps/api/src/auth/password-policy/password-policy.guard.ts:54,76-79 — TAŞINAN (tur 1, FIX 1'de dokunulmadı): devre kesici SÜREÇ-İÇİ ve TÜM kiracılar için ortak; üç `unavailable` sonucu 30 sn boyunca sızıntı kontrolünü KAPATIR (fail-open, KARAR 6/FAIL MODU gereği). Yukarıdaki bulgularla birleşince bir flood saldırganı (IP başına 10/saat × N IP) kontrolü tekrar tekrar kapalı tutmayı hedefleyebilir. Mimari karar BAĞLAYICI olduğu için `low`. — Öneri: ROADMAP borcu; devre durumu metriği + alarm (gözlemlenebilirlik dikişi v0.0.17 üzerine). — sorumlu: architect/devops (vade: v0.1.0)
  - [SEV: low] apps/api/src/__tests__/password-breach-telemetry.test.ts:18,51-59 — TAŞINAN (tur 1, dosya DEĞİŞMEDİ): AC-4'ün telemetri ayağı, elle kurulmuş `HttpInstrumentation`'ın undici (global `fetch`) çağrısını GÖRMEMESİ olgusuna dayanıyor (`instrumentation.ts:185` — `disableIncomingRequestInstrumentation: true`, gelen istek span'i YOK ⇒ `?token=` sorgu dizesi de span'e yazılmıyor, bu AYRICA iyi haber). `UndiciInstrumentation`/`@opentelemetry/instrumentation-undici` eklenirse 5-hex önek `http.url` olarak span'e düşer ve KARAR 6'nın "önek LOGLANMAZ" şartı sessizce kırılır. — Öneri: ROADMAP borç satırı + instrumentation listesine dokunan PR'da bu testin gerekçesine atıf. — sorumlu: devops (vade: v0.1.0)
  - [SEV: low] pnpm-lock.yaml (değişmedi) — TAŞINAN (tur 1): `pnpm audit` 11 açık — 1 critical / 4 high / 4 moderate / 2 low. TEYİT EDİLDİ: FIX 1 `pnpm-lock.yaml`'a DOKUNMADI (`git diff --stat -- pnpm-lock.yaml` boş), sayılar tur 1 ile BİREBİR aynı, HİÇBİRİ bu değişiklikten gelmiyor (yeni bağımlılık yok). Bu sürümün kapısı DEĞİL ama kayıtsız duruyor. — Öneri: ayrı bir bakım Task'ı (`@sentry/*` geçişli `glob`/`minimatch` zinciri dahil). — sorumlu: devops (vade: ayrı Task)
ÖLÇÜMLER:
  - pnpm audit: 11 açık — critical 1 / high 4 / moderate 4 / low 2 (tur 1 ile BİREBİR aynı; lockfile değişmedi ⇒ bu değişikliğe ATFEDİLEMEZ)
  - İncelenen dosya: 32 (10 değişen/yeni üretim dosyası · 14 değişmeyen ama yeniden denetlenen üretim dosyası · 6 test dosyası · 2 node_modules kaynağı: better-call `router.mjs`, better-auth `password.mjs`)
  - Koşturulan test: 4 dosya / 21 test — hepsi yeşil (`npx vitest run`, paket dizininden; turbo HİÇ devrede değil ⇒ önbellek yeşili riski YOK)
  - Tenant izolasyon listesi: karşılanmayan madde YOK. Yeni tablo/sorgu/kuyruk işi/dış kaynak/tRPC prosedürü yok ⇒ 1,2,3,4,5,6,7,8,9,10,11,14 N/A; 12 (varlık sızdırmazlığı) ve 13 (log) DOĞRULANDI (§6)
  - Koşum koşulları: load avg 10.70 / 8.13 / 5.82 · 26 Docker konteyneri · 2026-12-08 12:51–12:53
  - ÜRETİM MUTASYONU YAPILMADI (`git status --short` §8'de)
```

---

## 1. S1 — KISMEN KAPANDI

**Tur 1 bulgusu:** guard iki yol literalini gömülü taşıyor; KARAR 2'nin
`PASSWORD_FIELD_BY_ROUTE` + "modül yüklenirken `AUTH_DELEGATED_PATHS`'e karşı doğrulanır"
mekanizması hiç uygulanmamış.

**Ölçüm — ne yapıldı:**

| Alt şart                              | Durum       | Kanıt                                                                                                                  |
| ------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| Literal çoğaltması kaldırıldı         | ✔ KAPANDI   | `password-policy.guard.ts:65` tek `Map.get()`; eski üç kopyalı dal (`git diff`, `-471/+...` satırı) SİLİNDİ             |
| Tek doğruluk kaynağı                  | ✔ KAPANDI   | `password-policy.ts:35-38` `PASSWORD_FIELD_BY_ROUTE` (ReadonlyMap)                                                     |
| Yükleme anında doğrulama (top-level)  | ✔ KAPANDI   | `password-policy.ts:45-51` — sınıf/fonksiyon İÇİNDE değil, modül gövdesinde `for` + `throw`                             |
| Doğrulama GERÇEKTEN fırlıyor          | ✔ ÖLÇÜLDÜ   | `npx vitest run password-policy-field-route-guard` → 1/1 yeşil (240 ms); mock `AUTH_DELEGATED_PATHS`'ten rota çıkarıldı |
| Anahtar biçimi sapması (sessiz totoloji) | ✔ YOK    | §2                                                                                                                      |
| Exhaustive `switch` + `assertNever`   | ✔ KAPANDI   | `password-policy.guard.ts:37-50` (alan) ve `:129-143` (sonuç)                                                           |
| **Ters yön kapsamı (set→map)**        | ✘ **AÇIK**  | Bulgu listesindeki ilk `low`                                                                                            |

**Bağımsız ölçüm (iddiaya güvenilmedi):** `password-policy-evaluation` +
`password-policy-guard-fail-open-safety` koşumu (18/18 yeşil) gerçek
`AUTH_DELEGATED_PATHS` ile modülün FIRLAMADIĞINI de kanıtlar — yani döngü bugün
erişiliyor ve geçiyor, iki anahtar gerçekten kümede.

**Residüel:** doğrulama tek yönlü. `AUTH_DELEGATED_PATHS`'e parola belirleyen yeni bir
rota eklenirse (`POST /auth/change-password`) döngü YİNE geçer (her iki mevcut anahtar
kümede), guard yeni rotayı kapsamaz, hiçbir kapı kırmızıya düşmez. Tur 1'in yazdığı
senaryo TAM OLARAK budur ⇒ kök neden kapandı ama senaryo kapanmadı. `medium` değil `low`,
çünkü (a) gelecekte bir değişiklik gerektiriyor, (b) `auth-delegation-allowlist.test.ts:44`
`AUTH_DELEGATED_PATHS.size === 13` + tam küme eşitliği pinliyor ⇒ 14. rotayı eklemek o
testi ELLE düzeltmeyi zorunlu kılar (mekanik inceleme tetiği var, ama parola kapsamı
hakkında SİNYAL vermiyor).

## 2. Anahtar biçimi — sessiz totoloji ekseni (ayrı denetlendi)

- `PASSWORD_FIELD_BY_ROUTE` anahtarları: `'POST /auth/sign-up/email'`,
  `'POST /auth/reset-password'` (`password-policy.ts:36-37`).
- `AUTH_DELEGATED_PATHS` üyeleri: `'POST /auth/sign-up/email'`
  (`auth-delegated-paths.ts:110`), `'POST /auth/reset-password'` (`:116`).
- Biçim BİREBİR (`"METHOD /tam-yol"`, `/auth` öneki DAHİL).

**Kritik gözlem — bu kontrol yapısal olarak totolojiye DÖNEMEZ:** döngü, anahtar kümede
YOKSA `throw` eder. Bir biçim sapması (ör. yöntemsiz anahtar) her iki anahtarı da kümenin
dışına düşürür ⇒ modül YÜKLENEMEZ, API açılmaz. Yani sapmanın sonucu "sessizce uyumlu
görünmek" değil, "fail-closed çökme". Sessiz totoloji riski yalnızca TERS yönde olurdu
(§1 residüeli) — o yön zaten hiç yazılmamış.

**Ek:** guard `${request.method} ${path}` anahtarını `toUpperCase()` UYGULAMADAN kuruyor
(`:65`), `isAuthDelegatedPath` ise uyguluyor (`auth-delegated-paths.ts:160`). Bu bir
boşluk DEĞİL: guard `:62`'de `request.method !== 'POST'` ile zaten erken çıkıyor ve
llhttp HTTP/1.1 metot jetonunu büyük harf dışında kabul etmiyor. Bulgu yazılmadı.

## 3. S2 — KAPANDI

- `auth.module.ts` FIX 1'de DEĞİŞMEDİ (`git diff --stat -- apps/api/src/auth/auth.module.ts`
  boş çıktı). Sağlayıcı sırası ölçüldü: `authGuardProvider` → `rateLimitGuardProvider` →
  `breachCheckProvider` → `{ provide: APP_GUARD, useClass: PasswordPolicyGuard }`
  (`auth.module.ts:264-269`).
- `qa` tur1'in testi sırayı DAVRANIŞSAL olarak pinliyor
  (`rate-limit-guard-order-and-reset-token-query-bypass.test.ts:81-106`): politikayı ihlal
  eden parolayla 3×400, 4.'de **429** — sıra ters olsa 4. istek de 400 kalırdı.
- Kendi koşumum: 2/2 yeşil (2.00 s).
- **Yan fayda (doğrulandı):** bu sıra, `RateLimitStoreUnavailableError`'ın 503 fail-CLOSED
  yolunu da KORUYOR — Redis arızasında `RateLimitGuard` 503 fırlatır ve
  `PasswordPolicyGuard` HİÇ koşmaz ⇒ Redis arızası HIBP'ye istek üretmez.
  `rate-limit.service.ts` DEĞİŞMEDİ.

## 4. S3 — KAPANDI (+ bir `low` yeni yüzey)

**Düzeltme doğrulandı:** `rate-limit.guard.ts:182-188` gövdede token yoksa/boşsa sorgu
dizesine düşüyor; `qa`'nın baypas testi TERSİNE çevrilmiş iddiayla yeşil (4. istekte 429).
Kendi koşumumda üretilen log satırı: `{"scope":"account","retryAfterSeconds":3600,
"counterKeyPrefix":"9734953d","msg":"oran sınırı aşıldı"}` — **hesap** kapsamı, yani sorgu
token'ı GERÇEKTEN okundu.

**Yeni yüzey denetimi (handoff maddesi 2):**

| Eksen                                      | Sonuç                                                                                                                                                                                         |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Token OPAK mı                              | ✔ decode/imza/süre doğrulaması YOK; `z.string().trim().min(1)` dışında işlem yok                                                                                                               |
| Loglanıyor mu                              | ✔ **HAYIR** — ölçüldü: 429 log satırında yalnızca `counterKeyPrefix` (HMAC-SHA256/`BETTER_AUTH_SECRET`'in ilk 8 hex'i, `rate-limit.service.ts:101-105,123-131`). Ham token hiçbir log alanında yok |
| Hata mesajı / istisna yığını               | ✔ `URLSearchParams` ayrıştırması FIRLATMAZ (ölçüldü: `%ZZ` → `"%ZZ"`, `token` → `""`) ⇒ token bir istisna mesajına düşemez                                                                     |
| Redis anahtar enjeksiyonu / CRLF           | ✔ değer HMAC'lenip hex'e indirgeniyor; `routeKey` segmenti `sanitizeRouteKeySegment` ile temizleniyor                                                                                          |
| Çok değerli `?token=a&token=b`             | ✔ BAYPAS DEĞİL — guard `.get()` ile İLK değeri alır; better-call `router.mjs:52-57` yinelenen anahtarı DİZİYE çevirir, Better Auth'un `query: z.object({token: z.string().optional()})` şeması (`password.mjs:130`) diziyi REDDEDER ⇒ istek handler'a hiç girmez |
| Çok uzun / bozuk sorgu dizesi (DoS)        | ✔ `req.url` Node'un `maxHeaderSize` (16 KB) tavanıyla sınırlı; tek geçişli `URLSearchParams` ayrıştırması — ek yüzey yok                                                                       |
| Gövde-boş (`'   '`) ↔ sorgu düşüşü atlatması | ⚠ fark VAR ama yetenek kazancı YOK: `{"token":"   "}` guard'da reddedilip sorguya düşer, Better Auth ise `"   "` ile devam eder (`ctx.body.token \|\| ctx.query?.token`). Bu dal token'ı HİÇ göndermekle AYNI sonucu verir (hesap kapsamı atlanır, IP kapsamı kalır) — saldırgan zaten token'ı değiştirerek taze kovaya düşebiliyor (§bulgu 3). Bulgu yazılmadı |
| **Fragman (`#`) sapması**                  | ✘ **YENİ `low`** — iki ölçüm: (1) Node HTTP sunucusu `req.url`'i `"/auth/reset-password?token=TOK#junk"` olarak TESLİM EDİYOR (ham socket ile ölçüldü, 200 OK), (2) guard `"TOK#junk"`, `new URL(...)` `"TOK"` döndürüyor. Kova anahtarı ≠ Better Auth'un doğruladığı token |

## 5. KARAR-ORK3 — AC-5'in güvenlik özü KORUNUYOR (dört alt madde)

| Alt madde                                   | Karar                                                                                                                                                                                     |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (a) fail-open `warn` seviyesinde loglanıyor | ✔ `password-policy.guard.ts:166` `logger.warn(...)`; `auth-flow.test.ts:726` canlı HTTP'de `"msg":"parola sızıntı kontrolü kullanılamıyor"` + `"cause":"circuitOpen"` pinli                |
| (b) log alan kümesi KAPALI                  | ✔ `{outcome, cause, durationMs, circuit}` — tam dört alan (`:167`); `password-policy-guard.test.ts:62-75` `toHaveBeenLastCalledWith` ile TAM NESNE eşitliği pinliyor ⇒ beşinci alan testi kırar |
| (c) 5a/5b ayrımı TELE sızmıyor              | ✔ her iki dal `return true` ile aynı akışa devam ediyor; yanıt gövdesine/başlığına devre durumu YAZILMIYOR — istemci "unavailable" ile "clean"i AYIRT EDEMEZ                               |
| (d) `BreachCheckLogCause` kapalı mı         | ✔ `password-policy.guard.ts:28-29` `Extract<PasswordBreachResult, {outcome:'unavailable'}>['cause'] \| 'circuitOpen'` — `string` DEĞİL, sağlayıcı tipinden TÜRETİLMİŞ (tekrar yazılmamış); kaynak küme `types.ts:18` dört literal |

Jeton (`hibpUnavailable`) üretim kodundan GERÇEKTEN kalktı; `apps/api/src/**` kod
satırlarında (yorumlar HARİÇ) sağlayıcı jetonu yalnızca DI dosyasında
(`breach-check.provider.ts:1,9`) + bir test dosyasında
(`password-breach-telemetry.test.ts:5,51`). Yorum satırlarındaki dört eşleşme
(`password-policy.guard.ts:90,148,153,170`) ihlal DEĞİL.

## 6. AC-3 / AC-4 / AC-5a-5b / AC-6 / AC-9 — yeniden karar

| AC                                        | Karar                 | Kanıt                                                                                                                                                                                                                                                   |
| ----------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-3 (sızmış → 400, ayrı kod)             | ✔ KARŞILANDI          | `password-policy.guard.ts:138` `PasswordBreachedError` → `password-breached.error.ts:21-29` (`PASSWORD_BREACHED`, 400, `context` BOŞ)                                                                                                                    |
| AC-4 (ham parola/tam hash ağa GİTMEZ, tam 5 hex) | ✔ TAŞINDI (zincir DEĞİŞMEDİ) | `git diff --stat -- packages/integrations/src/breach-check/` yalnızca `types.ts` + `mappers.ts` gösteriyor; `adapter.ts`/`client.ts`/`constants.ts`/`schemas.ts` DEĞİŞMEDİ. SHA-1 → `slice(0,5)` (`adapter.ts:16-18`), `rangePrefixSchema` `.length(5).regex(/^[0-9A-F]+$/)`, sabit HTTPS URL + `redirect:'error'` ⇒ SSRF yüzeyi yok. Telemetri ayağı: `instrumentation.ts:185` gelen istek span'i kapalı, undici span üretmiyor (`password-breach-telemetry.test.ts`, DEĞİŞMEDİ) |
| AC-5a / AC-5b (fail-open pinli)           | ✔ KARŞILANDI          | §5; ek olarak `password-policy-guard-fail-open-safety.test.ts` gövde-parse fail-open dalının SÖMÜRÜLEBİLİR OLMADIĞINI gerçek Better Auth ile ölçüyor (string-dışı/eksik parola → BA'nın KENDİ 400'ü)                                                      |
| AC-6 (parola/hash/önek-dışı türev loglanmaz) | ✔ KARŞILANDI       | `auth-flow.test.ts:728` `not.toContain(SIGN_UP_PASSWORD)` pini KORUNDU (diff yalnızca `msg` metnini güncelledi); kendi koşumlarımda üretilen tüm log satırlarını okudum — parola/token/hash yok, `context:{"reasons":["minLength","complexity"]}` yalnızca kural adı taşıyor (`password-policy-violation.error.ts:34`) |
| AC-9 (tenant izolasyon yüzeyi büyümez)    | ✔ KARŞILANDI          | Yeni tablo/migration/RLS politikası/sorgu YOK (`packages/db` diff BOŞ); yeni tRPC prosedürü YOK; yeni dış kaynak (S3/Meili/kuyruk) YOK. Oran sınırı anahtar uzayı `platform:auth:*` (kiracı-dışı, ön-mevcut ve belgeli — giriş anında kiracı bilinmiyor) |

**Varlık sızdırmazlığı (madde 12) — pozitif ölçüm:** `PasswordPolicyGuard` guard
aşamasında, Better Auth'un kullanıcı/token aramasından ÖNCE koşuyor. Sonuç: 400
`PASSWORD_POLICY_NOT_MET`/`PASSWORD_BREACHED` yanıtı ne e-postanın KAYITLI olduğunu ne de
sıfırlama token'ının GEÇERLİ olduğunu sızdırır — her ikisi de bu noktada hiç
sorgulanmamıştır.

**Log kaydında `tenantId` (madde 13):** warn kaydı paylaşılan istek logger'ından geçiyor;
`/auth/*` rotalarında kiracı henüz çözülmemiş olabilir — ön-mevcut, belgeli (R1).

## 7. KARAR-ORK5 — istemci ekseni (oracle denetimi)

- `sign-up-controller.ts:91-107`: hata dalı `passwordError: true` bayrağını YALNIZCA
  `PASSWORD_BREACHED`/`PASSWORD_POLICY_NOT_MET` kodlarında kuruyor; **başarı dalı TEK**
  (`'emailPending'`) ⇒ "yeni mi var olan mı" ayrımı istemcide de YOK, kullanıcı
  numaralandırması EKLENMEDİ.
- `sign-up-focus.ts:21-23` saf fonksiyon; `_auth.kayit.tsx:137-139` yalnızca
  `setFocus('password')`. Yeni ağ çağrısı, yeni depolama, yeni log YOK (`console.*`
  taraması: 0 eşleşme).
- `input-described-by.ts` yalnızca DOM `id` birleştiriyor; React `aria-describedby`'yi
  öznitelik olarak yazar ⇒ XSS yüzeyi yok.
- **Oracle değerlendirmesi:** `PASSWORD_BREACHED`'in varlığı "bu parola sızmış" bilgisini
  taşır ve bu kullanıcıya SÖYLENMESİ GEREKEN şeydir. Kimlik doğrulaması olmayan uçta
  (`sign-up/email`, `reset-password`) saldırgan rastgele parola denemesiyle bu yanıtı bir
  HIBP sorgu aracına çevirebilir — ama (a) HIBP range API'si halka açık ve ücretsizdir
  (saldırgan AYNI bilgiyi doğrudan alır, bizden bir şey KAZANMAZ), (b) tavan IP kovasıyla
  sınırlıdır. Bu yüzden bulgu yazılmadı; kötüye kullanım ekseni (giden trafik/devre kesici)
  §bulgu 3 ve 6'da kayıtlı.

## 8. Değişmeyen yüzeylerin teyidi + koşum kaydı

`git diff --stat` ile ÖLÇÜLDÜ — aşağıdakiler FIX 1'de **DEĞİŞMEDİ**, tur 1 sonuçları
taşındı: `packages/integrations/src/breach-check/hibp/{client,schemas,constants,adapter}.ts`
· `breach-check.provider.ts` · `auth-instance.ts` · `auth.module.ts` · `auth.controller.ts`
· `auth-delegated-paths.ts` · `normalize-request-path.ts` · `rate-limit.service.ts` ·
`packages/errors` · `packages/i18n` · `packages/trpc` · `apps/api/src/errors/**` ·
`observability/instrumentation.ts` · `pnpm-lock.yaml`.

```
$ git status --short
 M .claude/workflow/tasks/T-029.md
 M apps/admin/src/features/registration/__tests__/sign-up-controller.test.ts
 M apps/admin/src/routes/_auth.kayit.tsx
 M apps/api/src/__tests__/auth-flow.test.ts
 M apps/api/src/__tests__/password-policy-guard.test.ts
 M apps/api/src/auth/password-policy/password-policy.guard.ts
 M apps/api/src/auth/password-policy/password-policy.ts
 M apps/api/src/auth/rate-limit/rate-limit.guard.ts
 M apps/api/src/auth/rate-limit/rate-limit.policy.ts
 M packages/integrations/src/breach-check/hibp/mappers.ts
 M packages/integrations/src/breach-check/types.ts
 M packages/ui/src/components/Input.tsx
?? (5 gate raporu + 7 yeni test/üretim modülü — FIX 1 ve tur 1 çıktıları)
```

(Bu listeye `security` tur 2'nin kendi rapor dosyası eklenir; üretim dosyası
MUTASYONU YAPILMADI.)

**Koşturulanlar** (hepsi `apps/api` dizininden, `npx vitest run` — turbo devrede değil):

| Komut                                                          | Sonuç                 |
| -------------------------------------------------------------- | --------------------- |
| `npx vitest run password-policy-field-route-guard`             | 1 dosya / 1 test ✔    |
| `npx vitest run password-policy-evaluation password-policy-guard-fail-open-safety` | 2 dosya / 18 test ✔ |
| `npx vitest run rate-limit-guard-order-and-reset-token-query-bypass` | 1 dosya / 2 test ✔ |
| `pnpm audit`                                                   | 11 açık (§ÖLÇÜMLER)   |
| Ad-hoc Node ölçümü (fragman + yinelenen parametre + Node `req.url`) | scratchpad'de, §4 |

**Çalıştırılmadı** (kısıt gereği): Playwright · `pnpm test:e2e` · `pnpm test:visual` ·
`pnpm build` · kök `pnpm test` · `apps/admin` süiti · `pnpm test:isolation` (yeni kiracı
kaynağı yok, AC-9 statik olarak karara bağlandı) · `pnpm lint`/`typecheck` (benim eksenim
değil; `solid` paralel ölçüyor).

**Koşum koşulları:** load avg **10.70 / 8.13 / 5.82**, **26** Docker konteyneri
(kullanıcının başka işleri — dokunulmadı), 2026-12-08 12:51–12:53. Yüksek yük altında
testlerin tamamı ilk denemede yeşil geldi; flake gözlenmedi (tek koşum — flake YOKLUĞU
İDDİA EDİLMİYOR).
