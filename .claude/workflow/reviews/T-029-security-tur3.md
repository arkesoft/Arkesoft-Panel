# T-029 — security gate, tur 3

- **Tarih:** 2026-12-08
- **Sürüm:** v0.0.15.2 (taban `fddac44` + FIX 1 + FIX 2)
- **Kapsam:** FIX 2 diff'i üzerinde **TAM** denetim (yeni export + yeni URL ayrıştırma
  yolu ⇒ WORKFLOW.md istisnası); diff dışında yalnızca kendi tur 2 bulgularımın kapanışı.
  Yeni alan taraması YAPILMADI.

```
GATE: security
SONUÇ: PASS
BULGULAR:
  - [SEV: low] apps/api/src/auth/password-policy/password-policy.ts:60-75 — `PASSWORD_FREE_DELEGATED_PATHS`'in ADI ve dokümante KRİTERİ ("`AUTH_DELEGATED_PATHS`'in parola GÖVDESİ TAŞIMAYAN alt kümesi") 11 üyenin BEŞİ için ÖLÇÜLEREK YANLIŞ: `sign-in/email`, `two-factor/enable`, `two-factor/disable`, `two-factor/get-totp-uri`, `two-factor/generate-backup-codes` — beşi de gövdesinde ZORUNLU bir `password` alanı taşır (better-auth@1.7.14 şemaları, §3.3 tablosu). Saldırı senaryosu (gelecekteki insan kararı gerektirir, bugün istismar edilemez): `POST /auth/change-password` delege edildiğinde geliştirici M1'in zorladığı sınıflandırma kararını verirken dokümante kriteri okur, "parola gövdesi taşımayan" kümesinde parola gövdesi TAŞIYAN beş ucu görür, "mevcut parolayı DOĞRULAYAN uçlar buraya gidiyor" kuralını çıkarır ve `change-password`'u (gövdesi `currentPassword` + `newPassword`) bu kümeye koyar; partition invariant'ı TUTAR, modül yüklenir, beş yerel kapı da yeşil kalır ve parola politikası + sızıntı kontrolü o uçta SESSİZCE çalışmaz — kullanıcılar `change-password` üzerinden sızmış/zayıf parola belirleyebilir. Bu, M1'in kapatmak için yazıldığı hata sınıfının yeni kılığıdır. — Önerilen düzeltme: kümeyi `PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS` olarak yeniden adlandır (veya adı koru) ve dokümante kriteri "gövdede parola alanı VAR MI" yerine **"gövdede YENİ bir parola BELİRLENİYOR mu"** olarak yaz; beş karşı-örneği satır içi yorumla işaretle (`// parola DOĞRULAMA amaçlı taşır, BELİRLEMEZ`). — backend
  - [SEV: low] apps/api/src/http/normalize-request-path.ts:205-236 — M3, `resolveCanonicalPathnameOrUnparsable`'ın JSDoc'unu (205-213) YERİNDE BIRAKIP yeni bloğu (214-223) ONUN ALTINA ekledi; iki ardışık JSDoc bloğundan TypeScript yalnızca SONUNCUSUNU `resolveCanonicalUrlOrUnparsable`'a bağlar. Sonuç: (1) 205-213 bloğu SAHİPSİZ kaldı ve "iki çağıran (`normalizeRequestPath`/`matchesPrefixOrUnparsablePercentEncoding`) KENDİ fail-closed varsayılanını uygular" diyor — oysa bağlandığı fonksiyonun çağıranları artık `resolveCanonicalPathnameOrUnparsable` + `extractOpaqueQueryParam`; (2) `resolveCanonicalPathnameOrUnparsable` (234) dokümansız kaldı. Güvenlik etkisi dolaylı ama gerçek: bu dosyanın fail-closed/fail-open semantiği TAMAMEN yorumlarla taşınıyor (ALTI guard'ın ortak kalbi, üç `high` bulgunun doğduğu yer) ve yanlış çağıran listesi bir sonraki değişiklikte yanlış varsayıma yol açar. — Önerilen düzeltme: 205-213 bloğunu `resolveCanonicalPathnameOrUnparsable`'ın ÜSTÜNE taşı; yeni bloğun çağıran listesini (`resolveCanonicalPathnameOrUnparsable` + `extractOpaqueQueryParam`) doğru yaz. — backend
ÖLÇÜMLER:
  pnpm audit: 11 açık — 1 critical / 4 high / 4 moderate / 2 low (tur 1 ve tur 2 ile BİREBİR
    aynı; `pnpm-lock.yaml` `git diff --stat` ile DEĞİŞMEMİŞ doğrulandı ⇒ hiçbiri bu
    değişiklikten değil: cross-spawn ×3, multer, effect, minimatch ×3, @astrojs/node ×3)
  İncelenen dosya: 27 (19 depo dosyası + 8 bağımlılık dosyası — better-call router/validator,
    better-auth password/sign-in/sign-out/two-factor×3)
  Koşturulan test: 16 dosya / 191 test yeşil + 6 dosya / 86 test yeşil (`npx vitest run`,
    paket dizininden, TURBO ÖNBELLEĞİ YOK — doğrudan vitest çağrısı)
  Kendi ham-soket/diferansiyel probları: 3 (llhttp metot token'ı, llhttp absolute-form,
    400.017 örnekli eski↔yeni pathname diferansiyel fuzz'ı)
  Tenant izolasyon listesinden KARŞILANMAYAN madde: YOK (14 maddenin 14'ü — ayrıntı §6)
```

---

## 1. Koşum koşulları

- `git status --short` (denetim başı ve sonu BİREBİR AYNI — mutasyon YAPILMADI):

```
 M .claude/workflow/tasks/T-029.md
 M apps/admin/src/features/registration/__tests__/sign-up-controller.test.ts
 M apps/admin/src/routes/_auth.kayit.tsx
 M apps/api/src/__tests__/auth-flow.test.ts
 M apps/api/src/__tests__/password-policy-guard.test.ts
 M apps/api/src/auth/password-policy/password-policy.guard.ts
 M apps/api/src/auth/password-policy/password-policy.ts
 M apps/api/src/auth/rate-limit/rate-limit.guard.ts
 M apps/api/src/auth/rate-limit/rate-limit.policy.ts
 M apps/api/src/errors/domain/password-breached.error.ts
 M apps/api/src/http/normalize-request-path.ts
 M packages/integrations/src/breach-check/hibp/mappers.ts
 M packages/integrations/src/breach-check/types.ts
 M packages/ui/src/components/Input.tsx
?? (10 gate raporu + 12 yeni test dosyası + 3 yeni kaynak dosyası)
```

- Yük: ölçümler sakin makinede alındı; koşulan testler ağ/Redis bağımlı DEĞİL (birim +
  in-memory Nest süiti), bu yüzden yük duyarlılığı bu turda kanıt değerini düşürmüyor.
- Probların tamamı **geçici yüksek port** (`listen(0, '127.0.0.1')`) üzerinde kuruldu ve
  `srv.close()` ile KAPATILDI; **port 3000'e BAĞLANILMADI**, Docker konteynerlerine
  DOKUNULMADI, Redis'e `FLUSH*` çalıştırılmadı, kök `.env` okunmadı/yazılmadı.
- `prettier --write` YALNIZCA bu rapor dosyasında çalıştırıldı.

### 1.1 FIX 1 ↔ FIX 2 ayrımının kanıtı

Ara commit olmadığı için `git diff` FIX 1 + FIX 2'nin TOPLAMINI gösteriyor. Ayrım
`stat -t %Y-%m-%dT%H:%M:%S` (mutlak ISO 8601, stderr görünür) ile ölçüldü ve **iki net
kümeye** ayrıldı:

| Dosya                                        | mtime               | Dalga     |
| -------------------------------------------- | ------------------- | --------- |
| `packages/integrations/.../hibp/constants.ts` | 2026-12-07T11:51:01 | taban/F1' |
| `packages/integrations/.../hibp/client.ts`    | 2026-12-07T11:57:46 | taban/F1' |
| `auth/auth-instance.ts`                      | 2026-12-07T11:37:44 | taban     |
| `auth/auth-delegated-paths.ts`               | 2026-11-06T15:14:26 | **taban** |
| `.../hibp/mappers.ts`                        | 2026-12-08T12:31:20 | FIX 1     |
| `auth/rate-limit/rate-limit.policy.ts`       | 2026-12-08T12:33:13 | FIX 1     |
| `.../breach-check/types.ts`                  | 2026-12-08T12:36:36 | FIX 1     |
| `auth/auth.module.ts`                        | 2026-12-08T13:06:32 | FIX 1     |
| `errors/domain/password-breached.error.ts`   | 2026-12-08T13:50:42 | **FIX 2** |
| `auth/rate-limit/rate-limit.guard.ts`        | 2026-12-08T13:51:28 | **FIX 2** |
| `auth/password-policy/password-policy.ts`    | 2026-12-08T13:57:04 | **FIX 2** |
| `auth/password-policy/password-policy.guard.ts` | 2026-12-08T13:57:26 | **FIX 2** |
| `http/normalize-request-path.ts`             | 2026-12-08T13:57:49 | **FIX 2** |

⇒ Handoff'un beyanı DOĞRULANDI: FIX 2 dalgası (13:50-13:57) **tam olarak beş dosya**.
`packages/integrations/**` (12:31-12:36), `auth.module.ts` (13:06, ⇒ **guard SIRASI
aynı**), `rate-limit.policy.ts` (12:33, ⇒ **eşikler/16 rota aynı**) ve
`auth-delegated-paths.ts` (**2026-11-06, hiç dokunulmadı ⇒ delege küme 13 üye, BÜYÜTÜLMEDİ**)
FIX 2 dışında. mtime kriptografik kanıt değil ama iki kümenin **49 dakikalık boşlukla**
ayrışması + `git diff` içeriğinin anlatılan değişikliklerle birebir örtüşmesi yeterli.

---

## 2. ⭐⭐ `extractOpaqueQueryParam` + `resolveCanonicalUrlOrUnparsable` — altı eksen

### (a) Fragman semantiği Better Auth ile BİREBİR mi — **EVET, ÖLÇÜLDÜ**

Better Auth'un okuma hattı **iki katman**:

1. `better-call@1.4.4/dist/router.mjs:52-56` — `url.searchParams.forEach(...)` ile
   `ctx.query` kurulur (`url` = `new URL(request.url)`, WHATWG ⇒ fragman OTOMATİK soyulur).
2. `better-auth@1.7.14/dist/api/routes/password.mjs:149` — `ctx.body.token || ctx.query?.token`.

Guard'ın yeni hattı `resolveCanonicalUrlOrUnparsable(...).searchParams.get('token')` —
**aynı WHATWG `URL`, aynı `searchParams`**. Ölçüm (`?token=A#B`): guard `'A'`, Better Auth
hattı `'A'`. **Tur 2'de `low` (L2) yazdığım ayrışma KAPANDI.** 17 girdili kenar durum
tablosunda guard ile `new URL(...).searchParams.get('token')` **tamamen örtüştü**
(`%23`→`#`, `+`→boşluk, `%20`→boşluk, `%E2%82%AC`→`€`, `%F0%9F%98%80`→emoji, `%00`→NUL,
`%ZZ`→`'%ZZ'` ham, `?token` (değersiz)→`''`, `?TOKEN=x`→`undefined` (ad büyük/küçük harf
DUYARLI, Better Auth da öyle), `#?token=x`→`undefined`, `?#token=A`→`undefined`).

### (b) Çok değerli parametre (`?token=a&token=b`) — **oran sınırı ATLATILAMAZ**

Yeni ayrıştırma yolunda **yeniden ölçüldü** (tur 2'nin ölçümünü taşımadım):

| Katman                                        | `?token=a&token=b` sonucu          |
| --------------------------------------------- | ---------------------------------- |
| guard (`searchParams.get`)                     | `'a'` — **İLK** değer              |
| better-call `router.mjs:54-55` (`ctx.query`)   | `['a','b']` — **DİZİ**             |
| better-auth `resetPassword.query` şeması       | `z.object({token: z.string().optional()}).optional()` |
| better-call `validator.mjs` `runValidation`    | dizi → `issues` → **400 BAD_REQUEST**, handler HİÇ çalışmaz |

⇒ Guard isteği **SAYAR** (`'a'` kovası + IP kovası, ikisi de artar), Better Auth isteği
**400 ile REDDEDER**. Atlatma yok; "say ama işleme" fail-closed yön. ⚠ Not: `Object.fromEntries`
semantiği (SON değer kazanır) kullanılsaydı ayrışma olurdu — better-call'un `forEach`+dizi
semantiği bunu zod katmanında **kapatıyor**, yani divergence somut yetenek üretmiyor.

### (c) `unparsable` dalı — **fail modu DOĞRU, kapsam DARALMASI ERİŞİLEMEZ**

`extractOpaqueQueryParam` `unparsable`'da `undefined` döner ⇒ hesap kapsamı ATLANIR, IP
kapsamı YİNE uygulanır (dokümante edilen varsayım). "Kapsamsız istek = tavansız istek?"
sorusunun cevabı **HAYIR, ve bu YAPISAL olarak garanti**:

`rate-limit.guard.ts:281-285` → `resolveRateLimitPolicy(req.method, req.url)` **ÖNCE**
koşar ve `normalizeRequestPath`'i kullanır; o da **AYNI** `resolveCanonicalUrlOrUnparsable`
fonksiyonuna dayanır. Dolayısıyla:

- URL `unparsable` ise `normalizeRequestPath` HAM `rawUrl`'ü döner → `RATE_LIMITED_ROUTES`
  (ve `AUTH_OWN_PATHS` fallback'i, `reset-password`'u İÇERMEZ) hiçbir temiz literalle
  eşleşmez → `policy === undefined` → guard **TAMAMEN** atlanır.
- Yani **hesap kapsamının atlanması, politikanın hiç bulunmaması tarafından ZATEN domine
  edilir** — `extractOpaqueQueryParam`'ın `unparsable` dalı **sıfır ek saldırı yüzeyi** açar.
- Tersi de imkânsız: politika eşleştiyse URL parsable'dır (aynı fonksiyon), dolayısıyla
  hesap kapsamı yalnızca "token GERÇEKTEN yok" durumunda atlanır.

**`unparsable`'ın erişilebilirliği ÖLÇÜLDÜ** (ham soket probu): llhttp **absolute-form**
request-target'ı kabul ediyor ve `req.url`'e OLDUĞU GİBİ yazıyor —
`POST http://[::1/auth/reset-password?token=A HTTP/1.1` uygulamaya **200 ile ulaşıyor** ve
`new URL` o dize için **FIRLIYOR**. Fakat bu istek `/auth/*` yüzeyinde
`AuthController.delegate`'in `isAuthDelegatedPath(...)` TAM EŞLEŞME allowlist'inde
**404 ile kesiliyor** (`auth.controller.ts:121-126`) ⇒ `normalize-request-path.ts:50-62`'nin
mevcut `low` gerekçesi ("bu dal BUGÜN erişilebilir değil, istenen uç GERÇEKTE sınırlanması
gereken bir rota DEĞİL") ölçümle **DOĞRULANDI**, çürütülmedi.

### (d) Uzun / kodlanmış / mutlak-URL ekseni — **yeni yüzey YOK**

- **DoS:** `new URL` O(n); istek hedefi Node'un `maxHeaderSize` (varsayılan 16 KB) ile
  sınırlı. Eski hat (`indexOf('?')` + `URLSearchParams(altdizge)`) da O(n)'di — karmaşıklık
  DEĞİŞMEDİ. Tek fark isteğin `URL`'ünün artık **iki kez** inşa edilmesi
  (`resolveRateLimitPolicy` + `extractOpaqueQueryParam`); mikrosaniye sınıfı, `perf`'in alanı.
- **`%23`/`%00`/unicode:** normalizasyon atlatması yok — guard ile Better Auth **aynı
  decode'u** (`searchParams`) yapıyor (§2(a) tablosu). `%00` taşıyan token HMAC girdisine
  gider; Redis anahtarına ham yazılmaz (§2(e)).
- **Taban (base) parametresi:** `CANONICALIZATION_ORIGIN = 'http://normalize-request-path.invalid'`.
  `rawUrl` `/` ile başlıyorsa **string birleştirme** (`new URL(ORIGIN + rawUrl)`) kullanılır
  ⇒ `//evil/...` authority olarak YORUMLANAMAZ (T-022/S2'nin §1.5 koruması
  `extractOpaqueQueryParam` tarafından **devralındı**, ölçüldü:
  `//evil.example/auth/reset-password?token=Z` → pathname `//evil.example/...`, token `'Z'`).
- **Mutlak-URL enjeksiyonu:** `rawUrl` `/` ile BAŞLAMIYORSA relatif çözüme düşülür ve
  mutlak URL kazanır (`http://evil/auth/reset-password?token=Q` → token `'Q'`, pathname
  `/auth/reset-password`). Bu, `buildBetterAuthRequest`'in `new URL(req.url, baseUrl)`
  davranışıyla **aynı yönde** (ikisi de host'u yok sayıp pathname'i alır) — ayrışma YOK.
  Host'un kendisi `reset-password` akışında kullanılmıyor (`originCheck` middleware'i bu uçta
  YOK, `password.mjs:129-137`).

### (e) Token OPAKLIĞI — **korundu**

- `extractOpaqueQueryParam` **loglamıyor** (dosyada hiç `logger` çağrısı yok — grep'le
  doğrulandı).
- `extractResetTokenQueryValue` değeri yalnızca `z.string().trim().min(1)` ile süzüyor;
  decode/doğrulama/anlam çıkarma YOK.
- Değer `RateLimitService.buildScopeKey(..., 'account', token)`'a gidiyor →
  `trim().toLowerCase()` → **HMAC-SHA256(`BETTER_AUTH_SECRET`)** → Redis anahtarına
  yalnızca hex özet yazılıyor (`rate-limit.service.ts:100-131`). Loga yalnızca HMAC'in
  **ilk 8 karakteri** (`counterKeyPrefix`) gidiyor (`rate-limit.guard.ts:349-352`) — ham
  token geri çözülemez. CLAUDE.md §4 "asla loglanmaz" + §10.7 **KARŞILANDI**.
- Yan fayda: `trim().toLowerCase()` boşluk/harf varyantlarını AYNI kovaya indirger —
  fail-closed (daha SIKI) yön.
- Enjeksiyon: token içeriği (NUL, CRLF, boşluk, `/`) HMAC'te soğurulduğu için **Redis
  anahtar enjeksiyonu imkânsız**; `sanitizeRouteKeySegment` yalnızca `routeKey`'e uygulanır
  ve o kullanıcı girdisi değil.
- İstisna yığınına sızma: `extractOpaqueQueryParam` fırlatmıyor (`try/catch` → `null`);
  `PasswordBreachedError()` **argümansız**; partition `throw`'larının mesajları yalnızca
  rota anahtarı taşıyor.

### (f) Tüketiciler + regresyon — **tek üretim tüketicisi, regresyon YOK**

- `extractOpaqueQueryParam`'ın tüm tüketicileri (depo geneli grep, `path` AÇIK verildi):
  **`rate-limit.guard.ts:99,174`** (tek üretim tüketicisi) + bir birim test dosyası.
  Yanlış kullanım yüzeyi bugün yok; `undefined` sözleşmesi JSDoc'ta açıkça
  "tek tüketici bunu kapsam ATLAMA olarak okur" diye sabitlenmiş.
- `resolveCanonicalUrlOrUnparsable` **export EDİLMEDİ** (modül-özel) — yeni yüzey yalnızca bir
  fonksiyon.
- **Mevcut tüketicilerde regresyon ÖLÇÜLDÜ.** `resolveCanonicalPathnameOrUnparsable` artık
  `resolveCanonicalUrlOrUnparsable(rawUrl)?.pathname ?? null`. Eşdeğerlik iki yolla kanıtlandı:
  1. **Yapısal:** `url` null değilse `.pathname` HER ZAMAN `string`'dir ⇒ `??` yalnızca
     `url === null` dalında tetiklenir ⇒ eski `catch { return null }` ile birebir. `pathname`'in
     `''` olabildiği durum (`data:` gibi özel-olmayan şema) `??`'yi tetiklemez (boş dize
     nullish DEĞİL) — eski kod da `''` dönüyordu.
  2. **Diferansiyel fuzz:** 40 atomdan üretilen **400.000 rastgele** + 17 yönlendirilmiş girdi
     (toplam **400.017**), eski ve yeni implementasyon karşılaştırıldı → **0 fark**.
- Yol normalizasyonunun mevcut ALTI tüketicisi (`auth-delegated-paths`, `auth-own-paths`,
  `auth-exempt-paths`, `rate-limit.policy`, `trpc-rate-limited-paths`,
  `tenancy/tenant-exempt-paths` + `platform-admin-ip.guard`) için pinli süitler yeşil:
  `normalize-request-path.test.ts`, `normalize-request-path-trpc-invariant.test.ts`,
  `auth-path-sets.test.ts` dahil **6 dosya / 86 test**; geniş kapsamda **16 dosya / 191 test**.
  ⇒ `critical` sınıfı regresyon **YOK**.

---

## 3. M1 — partition invariant'ı ve 11 üyenin ÜYE ÜYE denetimi

### 3.1 Mekanik taraf — SAĞLAM

Dört adım fail-closed: (1)+(2) iki yönlü alt küme, (3) ayrıklık, (4) boyut eşitliği.
(1)+(2) alt küme olduğunu zaten garanti ettiği için (4) **küme eşitliğine eşdeğer** —
matematik doğru. 14. bir delege uç hiçbir tarafa sınıflandırılmadan eklenirse modül
**yüklenemez** ⇒ **L1'in asıl boşluğu (EKLEME fail-OPEN) KAPANDI**.

### 3.2 Anahtar biçimi sapması (sessiz totoloji) ekseni — **YOK**

Her üç küme de `"METHOD /path"` biçimini, **büyük harfli** metotla kullanıyor
(`AUTH_DELEGATED_PATHS`: `'POST /auth/...'`, `'GET /auth/verify-email'`). Biçimi kaçıran bir
anahtar (küçük harf metot, metot eksik) (1)/(2) alt küme kontrolünde **fırlar** — totoloji
üretmez. Guard'ın sorgusu da aynı biçimde (`${method.toUpperCase()} ${normalizeRequestPath(url)}`).
Boş küme totolojisi de imkânsız: (4) boyut eşitliği 13'ü zorluyor.

### 3.3 ⚠ Üye üye denetim — 11/11 denetlendi, **5 üye gövdesinde parola TAŞIYOR**

better-auth@1.7.14 şemalarından ölçüldü:

| #   | Üye                                           | Gövdede `password`? | Kanıt                              | YENİ parola belirliyor? | Politika uygulanmaması doğru mu? |
| --- | --------------------------------------------- | ------------------- | ---------------------------------- | ----------------------- | -------------------------------- |
| 1   | `POST /auth/sign-in/email`                    | **VAR (zorunlu)**   | `api/routes/sign-in.mjs:245-253`   | HAYIR (doğrular)        | ✅ (eski/legacy parolalı kullanıcı giriş yapamaz hâle gelirdi) |
| 2   | `POST /auth/sign-out`                         | yok                 | `api/routes/sign-out.mjs:15-17`    | —                       | ✅                               |
| 3   | `GET /auth/verify-email`                      | yok (query token)   | delege küme `GET`                  | —                       | ✅ (guard non-POST'ta erken çıkar) |
| 4   | `POST /auth/send-verification-email`          | yok                 | `{email, callbackURL}`             | —                       | ✅                               |
| 5   | `POST /auth/request-password-reset`           | yok                 | `api/routes/password.mjs:33`       | —                       | ✅                               |
| 6   | `POST /auth/two-factor/enable`                | **VAR**             | `plugins/two-factor/index.mjs:46`  | HAYIR (doğrular)        | ✅                               |
| 7   | `POST /auth/two-factor/disable`               | **VAR**             | `plugins/two-factor/index.mjs:50`  | HAYIR (doğrular)        | ✅                               |
| 8   | `POST /auth/two-factor/get-totp-uri`          | **VAR**             | `.../totp/index.mjs:41`            | HAYIR (doğrular)        | ✅                               |
| 9   | `POST /auth/two-factor/generate-backup-codes` | **VAR**             | `.../backup-codes/index.mjs:75`    | HAYIR (doğrular)        | ✅                               |
| 10  | `POST /auth/two-factor/verify-totp`           | yok (`code`)        | `.../totp/index.mjs:115`           | —                       | ✅                               |
| 11  | `POST /auth/two-factor/verify-backup-code`    | yok (`code`)        | `.../backup-codes/index.mjs:95`    | —                       | ✅                               |

**Sonuç:** bugün **yanlış kümeye konmuş, parola BELİRLEYEN hiçbir uç YOK** — `PASSWORD_FIELD_BY_ROUTE`
tam olarak iki "yeni parola belirleyen" ucu (`sign-up/email` → `password`,
`reset-password` → `newPassword`) taşıyor; politikanın beş "mevcut parolayı doğrulayan"
uçta çalışmaması **doğru tasarım karardır** (aksi hâlde politikadan önce kaydolmuş
kullanıcılar giriş yapamaz ve 2FA'yı yönetemez hâle gelirdi).
⚠ **AMA** kümenin adı ve dokümante kriteri bu beş üye için yanlış ⇒ **BULGU 1 (`low`)**.

### 3.4 M1'in diğer güvenlik yüzeyi

- Modül yüklenirken `throw` ⇒ **boot-time fail-closed**; i18n kuralı geçerli değil
  (geliştirici hatası, kullanıcıya dönük değil) — `step-up/sensitive-operations.ts` emsali.
- Yeni bağımlılık `auth/password-policy → auth/auth-delegated-paths`: `auth-delegated-paths`
  yalnızca `http/normalize-request-path`'i import ediyor ⇒ **döngü YOK**.
- Hata mesajları yalnızca rota anahtarı taşıyor — sır/PII yok.

---

## 4. M2 — "Node reddediyor" savunmasının BAĞIMSIZ doğrulaması

**(a) Ölçüm DOĞRU — bağımsız ham soket probuyla teyit edildi.** Geçici yüksek portta
`node:http` sunucusuna `node:net` ile ham istek satırı yazıldı:

| Metot token'ı | Sonuç                  | `canActivate`'e ulaştı mı |
| ------------- | ---------------------- | ------------------------- |
| `POST`        | `HTTP/1.1 200 OK`      | evet                      |
| `post`        | `HTTP/1.1 400 Bad Request` | **hayır**             |
| `Post`        | `HTTP/1.1 400 Bad Request` | **hayır**             |
| `pOST`        | `HTTP/1.1 400 Bad Request` | **hayır**             |
| `POSt`        | `HTTP/1.1 400 Bad Request` | **hayır**             |

llhttp metot token'ını katı tablo eşlemesiyle çözüyor; uygulama katmanı isteği hiç görmüyor.
`backend`'in iddiası **doğrulandı**, çürütülmedi.

**(b) Proxy/ters-proxy ekseni — artık MOOT, ama değerlendirildi.** Depoda nginx/ingress/ALB
yapılandırması YOK (`infra` altında `*nginx*`/`*ingress*`/`*.conf` eşleşmesi sıfır). Fronting
bir proxy metodu normalize edip (`post` → `POST`) iletse bile **düzeltme uygulandığı için**
guard artık kanonikleştiriyor ⇒ her iki senaryoda da güvenli. Savunma artık **tek katmana
dayanmıyor**: (1) llhttp reddi, (2) guard'ın `toUpperCase()`'i.

**(c) `insecureHTTPParser` ekseni — depoda YOK.** `apps`/`packages`/`infra` altında
(`*.ts`/`*.json`/`*.yaml`/`*.yml`/`*.conf`, `-r`) `insecureHTTPParser`/`insecure-http-parser`
eşleşmesi **sıfır**. Ek olarak: HTTP/2 adaptörü yok (`createSecureServer`/`Http2Adapter`
eşleşmesi sıfır — HTTP/2'de metot bir başlık DEĞERİ olduğu için daha gevşek olabilirdi) ve
`methodOverride`/`x-http-method-override` middleware'i yok. ⇒ Bugün `canActivate`'e
`POST` dışı harf varyantı **hiçbir yoldan** ulaşmıyor.

**Yan teyit:** üç kardeş tüketici artık metodu AYNI şekilde kanonikleştiriyor —
`isAuthDelegatedPath` (`auth-delegated-paths.ts:168`), `resolveRateLimitPolicy`
(`rate-limit.policy.ts:412`), `PasswordPolicyGuard` (`password-policy.guard.ts:72`).
Asimetri kapandı.

---

## 5. Kendi tur 2 bulgularımın durumu

| Kod    | Yer                               | Karar                                                                                                                                                                                                                                                              |
| ------ | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **L1** | `password-policy.ts:45-51`        | **KAPANDI** (mekanik öz). Ters yön artık pinli: 14. bir delege uç sınıflandırılmadan eklenirse modül yüklenemez. Tur 2'de önerdiğim "ikinci invariant" birebir uygulandı. ⚠ Residüel **doküman kriteri** olarak kaldı → BULGU 1 (`low`).                              |
| **L2** | `rate-limit.guard.ts:161-174`     | **KAPANDI**. `?token=A#B` için guard ve Better Auth artık ikisi de `'A'`; ikinci bağımsız ayrıştırıcı kaldırıldı (§2(a)).                                                                                                                                            |
| **L3** | `rate-limit.policy.ts:365-374`    | **AÇIK** (borç). `rate-limit.policy.ts` FIX 2'de DEĞİŞMEDİ (mtime 12:33 = FIX 1 dalgası) ⇒ `reset-password` hesap kovası saldırgan için tavan üretmiyor; gerçek tavan **bir IP için ≤20 HIBP çağrısı/saat** (`perf` tur 2) değişmedi. **TEKRAR BULGU YAZILMADI.**     |
| **L4** | `rate-limit.guard.ts:284-302`     | **AÇIK** (borç) — davranış BOZULMADI. `auth.module.ts` FIX 2'de değişmedi (mtime 13:06) ⇒ guard sırası `AuthGuard → RateLimitGuard → PasswordPolicyGuard` aynı; yerel politikada reddedilen istek hesap bütçesini halen tüketiyor. `RateLimitGuard`'ın akışı (281-331) M3'ten etkilenmedi. |
| **L5** | KARAR 5 mekanik jeton taraması    | **AÇIK** (borç, devops). ⭐ Jetonun ÖZÜ **korunuyor**: `apps/api/src` kod satırlarında sağlayıcı jetonu yalnızca DI dosyasında (`breach-check.provider.ts:1,9`) + bir test dosyasında; üretim çekirdeğinde başka yerde YOK (yeniden tarandı).                            |
| **L6** | süreç-içi devre kesici (30 sn)    | **AÇIK** (borç) — devre kesici kodu FIX 2'de değişmedi (`password-policy.guard.ts`'in `circuit` alanı aynı; yalnızca metot kanonikleştirme + harita aramaya dokunuldu).                                                                                               |
| **L7** | AC-4 telemetri pini (undici span) | **AÇIK** (borç) — `packages/integrations/**` FIX 2'de DEĞİŞMEDİ (§1.1).                                                                                                                                                                                             |
| **L8** | `pnpm audit` 11 açık              | **AÇIK** (borç) — teyit edildi: `pnpm-lock.yaml` DEĞİŞMEMİŞ; `pnpm audit` **1c/4h/4m/2l = 11**, tur 1/2 ile birebir aynı, hiçbiri bu değişiklikten değil.                                                                                                             |

---

## 6. Kabul kriterleri ve tenant izolasyon listesi

### 6.1 AC kararları

| AC        | Karar          | Gerekçe                                                                                                                                                                                                      |
| --------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **AC-3**  | KARŞILANDI     | Politika hatası (`PasswordPolicyViolationError`) ile sızıntı hatası (`PasswordBreachedError`) ayrı kodlar; FIX 1'in exhaustive `switch`'i korundu. M2 POST kapısını kanonikleştirerek AC-3'ü **güçlendirdi**. |
| **AC-4**  | KARŞILANDI     | Ağ + telemetri ayağı (`packages/integrations/**`, `hibp/client.ts`, `TIMEOUT_MS`) FIX 2'de DEĞİŞMEDİ (§1.1 mtime kanıtı) ⇒ **tur 2 sonucu TAŞINDI**.                                                            |
| **AC-5a** | KARŞILANDI     | FAIL-OPEN korundu: `case 'unavailable': log + return true`. M2/M3 bu dala dokunmadı; `password-policy-guard-fail-open-safety.test.ts` dahil süit yeşil.                                                        |
| **AC-5b** | KARŞILANDI     | Gerekçe kodu logun yapılandırılmış `outcome: 'unavailable'` + `cause` alanı (KARAR-ORK3). `logUnavailable` FIX 2'de değişmedi; `BreachCheckLogCause` kapalı kümesi korundu.                                     |
| **AC-6**  | KARŞILANDI     | Devre kesici kodu ve sağlayıcı zaman aşımı FIX 2'de DEĞİŞMEDİ ⇒ tur 2 sonucu TAŞINDI. "Önbellek yok" gerekçesinin dayandığı IP tavanı (≤20 çağrı/saat) de değişmedi (`rate-limit.policy.ts` dokunulmadı).      |
| **AC-9**  | KARŞILANDI (+) | "Delege yüzeyini büyütmek dosyayı değiştirmeyi gerektirir" şartı M1 ile **güçlendi**: artık yalnızca inceleme görünürlüğü değil, **boot-time fail-closed** zorlama var.                                          |

### 6.2 Tenant izolasyon kontrol listesi (CLAUDE.md §7) — 14/14

Bu değişiklik **hiçbir** kiracı tablosuna, sorgusuna, önbellek anahtarına, S3 önekine,
arama indeksine veya kuyruk işine dokunmuyor; yeni veritabanı nesnesi yok, `SECURITY DEFINER`
fonksiyon yok, `public` dışı şema yok, sır taşıyan tablo yok (madde 1-3, 7-11, 13-15 **ilgisiz**).

- **Madde 4 (prosedür tipi):** ilgisiz — tRPC prosedürü eklenmedi; yüzey Better Auth delege
  HTTP uçları ve bunlar `AUTH_DELEGATED_PATHS` TAM EŞLEŞME allowlist'i + `AUTH_EXEMPT_PATHS`
  ile zaten yönetiliyor; FIX 2 bu kümelere **dokunmadı** (mtime 2026-11-06).
- **Madde 6 (girdideki id'ye güvenme / sahiplik):** reset token'ı bir **kimlik bilgisi**,
  bir kaynak id'si değil; guard onu yalnızca oran sınırı kovası anahtarı olarak HMAC'liyor
  ve **doğrulama yetkisini Better Auth'a bırakıyor** (ne decode ediyor ne anlam çıkarıyor) ⇒
  IDOR yüzeyi açılmıyor.
- **Madde 12 (varlık sızdırmama):** korundu. Allowlist dışı her yol **404** (var olmayan ile
  yetkisiz ayrımı yok). Oran sınırı sayacı Better Auth'un kullanıcı/token aramasına
  ULAŞMADAN ÖNCE artıyor (`rate-limit.service.ts:134-139`) ⇒ 429 yanıtı token'ın geçerli
  olup olmadığını **sızdırmıyor**. 400 (çok değerli `token`) de ayrım üretmiyor.
- **Madde 13 (logda `tenantId`):** bu uçlar kiracı-öncesi kimlik doğrulama yüzeyi; istek
  logu mevcut alan setini koruyor, FIX 2 log şemasına **alan eklemedi/çıkarmadı**.

⇒ **Karşılanmayan madde numarası: YOK.**

### 6.3 Diğer kontrol listesi maddeleri

- Dış veri Zod ile parse: ✅ (`resetTokenQuerySchema`, `resetTokenBodySchema`, `signUpBody`,
  `resetBody`; `extractOpaqueQueryParam`'ın çıktısı çağırana **opak dize** olarak veriliyor ve
  çağıran şemasını uyguluyor).
- Enjeksiyon (SQL/komut/yol/XSS/açık yönlendirme): ✅ ham SQL yok; token HMAC'te soğuruluyor;
  dosya yolu/komut/HTML'e girdi akışı yok; yönlendirme hedefi üretilmiyor.
- Sır repoya girmemiş: ✅ (diff'te `BEGIN ... PRIVATE KEY`/anahtar literali yok; eşleşmeler
  yalnızca tip/alan/rota adları).
- Ödeme/kart verisi: ilgisiz (bu Task ödeme akışına dokunmuyor).
- Oran sınırlama: ✅ `reset-password` + `sign-up/email` sınırlı; M3 hesap kapsamını **sorgu
  dizesi varyantını da kapsayacak şekilde genişletti** (F5'in asıl amacı).
- SSRF / dosya yükleme: ilgisiz — kullanıcı URL'ine istek atılmıyor (HIBP uç noktası sabit,
  `hibp/constants.ts`, FIX 2'de dokunulmadı); dosya yükleme yok.
- KVKK: ✅ yeni kişisel veri toplanmıyor/saklanmıyor; token kalıcı olarak saklanmıyor, yalnızca
  HMAC'li sayaç anahtarı TTL'li Redis'te.
- Süper admin denetim kaydı: ilgisiz (süper admin işlemi eklenmedi).

---

## 7. RİSK notları (DAR kısıtı — bulgu DEĞİL, diff dışı)

1. **`resolveRateLimitPolicy`'nin `unparsable` fail-open'ı.** llhttp'nin absolute-form
   request-target'ı geçirdiğini **ölçtüm** (`POST http://[::1/... HTTP/1.1` → `req.url` ham
   geliyor, `new URL` fırlıyor) ⇒ `normalize-request-path.ts:50-62`'nin belgelediği "bu dal
   bugün erişilebilir değil" gerekçesinin **ikinci yarısı** (istek gerçekten sınırlanması
   gereken bir uca ULAŞMIYOR) `/auth/*` için doğru: `isAuthDelegatedPath` 404 veriyor.
   ⚠ Ama gerekçenin birinci yarısı ("ham/bozuk yol hiçbir literalle eşleşmiyor") bir
   **önek-tabanlı** veya **joker** rate-limit tüketicisi eklendiği gün çöker. Dosyanın kendi
   yorumu bunu zaten `low` olarak işaretliyor; ölçümüm onu **güçlendiriyor**, yeni bulgu
   açmıyorum (diff dışı + zaten kayıtlı). architect/docs için not.
2. **`req.url`'in absolute-form olabilmesi** iki katmanın (guard `new URL(raw, ORIGIN)` vs
   `buildBetterAuthRequest` `new URL(raw, baseUrl)`) **host**'u farklı görmesine yol açıyor;
   bugün `reset-password`'da host kullanılmadığı için etkisiz, ama `originCheck`/
   `trustedOrigins` kullanan bir delege uç için bir eksen. Diff dışı ⇒ RİSK.
3. **`extractOpaqueQueryParam` ikinci bir tüketici kazanırsa** `undefined` sözleşmesinin
   anlamı ("kapsam atla") o tüketici için fail-OPEN olabilir — JSDoc bunu "bugünkü tek
   tüketici" diye sabitlemiş ama mekanik bir kapı yok. Yeni tüketici eklenirse `security`
   TAM tur koşmalı.

---

## 8. Tamamlanma teyidi

- [x] `extractOpaqueQueryParam`/`resolveCanonicalUrlOrUnparsable`'ın altı ekseni (a)-(f) ayrı
      ayrı karara bağlandı; (c) fail modu ve (f) regresyon-yokluğu **ölçümle** kapatıldı.
- [x] M2'nin "Node reddediyor" savunması bağımsız ham soket probuyla **doğrulandı**; proxy ve
      `insecureHTTPParser` eksenleri ayrıca değerlendirildi (ikisi de depoda yok).
- [x] M1'in 11 üyeli yeni kümesi **üye üye** denetlendi; 5 üyenin gövdesinde parola olduğu
      ölçüldü, sınıflandırmanın davranışsal olarak doğru ama **dokümante kriterin yanlış**
      olduğu tespit edildi (BULGU 1).
- [x] L1 ve L2 **KAPANDI**; L3-L8 teyit edildi, tekrar bulgu yazılmadı.
- [x] AC-3/4/5a/5b/6/9 nihai karar verildi; taşınan sonuçlar mtime + `git diff` kanıtıyla taşındı.
- [x] DAR kısıtına uyuldu; diff dışı üç konu **RİSK** olarak bildirildi.
- [x] Mutasyon yapılmadı; `git status --short` rapora eklendi; koşum koşulları yazıldı.
