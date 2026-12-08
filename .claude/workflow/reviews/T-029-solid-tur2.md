# T-029 — solid gate, tur 2 (TAM yeniden denetim)

- **Tarih:** 2026-12-08
- **Sürüm:** v0.0.15.2 (taban `fddac44` + FIX turu 1, commit'lenmemiş çalışma ağacı)
- **Kapsam:** FIX 1'in sekiz değişen dosyası + iki yeni üretim modülü + yeni/değişen
  testler; tur 1'in T1…T6 bulgularının kapanış kararı; yeni yüzeyde yeni bulgu araması.
- **Araç kısıtı:** `Bash` yok. `pnpm typecheck` / `pnpm test` / `pnpm lint`
  **çalıştırılmadı** — derleme ve koşum iddiaları bu raporda **ölçülmedi** olarak
  işaretlidir. Tüm kanıtlar `Read`/`Grep`/`Glob` ile kaynak okumasıdır.

```
GATE: solid
SONUÇ: FAIL
```

---

## 1. Tur 1 bulgularının kapanış kararı

### T1 — `PASSWORD_FIELD_BY_ROUTE` tek kaynak pini → **KISMEN**

Handoff'un istediği üç eksen ayrı ayrı karara bağlandı:

- **(a) Doğrulama gerçekten top-level mı → EVET (KAPANDI).**
  `apps/api/src/auth/password-policy/password-policy.ts:45-51` modül gövdesinde,
  fonksiyon içinde değil. Tembel/`import()`-arkası değil. Tree-shaking ile etkisiz
  kalmıyor: `password-policy.guard.ts:12` aynı modülden `PASSWORD_FIELD_BY_ROUTE`'u
  **değer olarak** ithal edip `:65`'te `Map.get` ile **çalışma zamanında** tüketiyor ⇒
  modül değerlendirilmek zorunda, yan etkisi de onunla birlikte koşar.
- **(b) Gerçekten fırlatıyor mu → EVET (KAPANDI).**
  `password-policy.ts:47-50` `throw new Error(...)`; loglama/sessiz geçiş yok. Dahası
  **mekanik olarak kanıtlanmış**: `apps/api/src/__tests__/password-policy-field-route-guard.test.ts:23-39`
  `auth-delegated-paths.js`'i sahteleyip `POST /auth/reset-password`'ü **çıkarıyor** ve
  dinamik `import()`'un **gerçekten reject ettiğini** pinliyor. Yorumdaki iddiaya
  güvenmiyor — bu, tur 1'in "yorumla DEĞİL mekanik olarak" şartının doğru karşılığı.
- **(c) Anahtar biçimi sessiz totoloji mi → DEĞİL (KAPANDI).**
  `PASSWORD_FIELD_BY_ROUTE` anahtarları (`password-policy.ts:36-37`):
  `'POST /auth/sign-up/email'`, `'POST /auth/reset-password'`.
  `AUTH_DELEGATED_PATHS` üyeleri (`auth-delegated-paths.ts:110`, `:116`) **birebir aynı
  dizeler**. Kesişim boş değil, biçim sapması yok ⇒ doğrulama vacuous değil. (b)'deki
  mutasyon testi bunu bağımsız olarak da kanıtlıyor: sapma üretildiğinde **fırlıyor**,
  yani kural gerçekten bağlayıcı.

**Kapanmayan iki eksen** (aşağıda M-1 ve M-2 olarak bulgu): doğrulama **tek yönlü**
(`PASSWORD_FIELD_BY_ROUTE ⊆ AUTH_DELEGATED_PATHS`) ve guard'ın **yöntem (method)
ekseni** kanonikleştirilmiyor. İkisi birlikte, T1'in hedeflediği "guard sessizce devre
dışı kalır" arıza modunu **yarı açık** bırakıyor.

### T2 — çekirdek log `msg`'inde sağlayıcı adı → **KAPANDI**

Jeton taraması (`Grep`, `path` = repo kökü) `'hibp' + 'Unavailable'` birleşimi için
üretim kodunda **sıfır yürütülen eşleşme** döndürdü. Tek kalan eşleşme
`password-policy.guard.ts:170`, **açıklama yorumunun içinde** (ne `msg` ne alan adı).
Yeni `msg` `password-policy.guard.ts:175` `'parola sızıntı kontrolü kullanılamıyor'` —
sağlayıcıdan bağımsız. Üç pin güncellenmiş: `password-policy-guard.test.ts:71`, `:75`,
`auth-flow.test.ts:726`. Makine-okunur gerekçe KARAR-ORK3'ün dediği gibi
yapılandırılmış alanda: `password-policy.guard.ts:167` `{ outcome: 'unavailable', cause, … }`,
`password-policy-guard.test.ts:66` ve `:74` ile pinli. Artık kalan sağlayıcı-adı izleri
**yalnızca yorumda** — bkz. L-1.

### T3 — KARAR 9 discriminated union + exhaustive switch → **KAPANDI**

`packages/integrations/src/breach-check/types.ts:12-18` üç **ayrı** üye, her biri tek
`outcome` literaliyle; `'unavailable'` üyesi `cause`'u **yalnızca kendi içinde** taşıyor
(diğer iki üyede alan yok — doğru daraltma). Tüketici
`password-policy.guard.ts:129-143` `switch (result.outcome)` + `default: return
assertNever(result, …)`. `assertNever` imzası `(value: never, context: string): never`
(`apps/api/src/errors/assert-never.ts:36`) ⇒ dördüncü üye eklenince `result` artık
`never` olmaz ve derleme kırılır. `mappers.ts:21` dalları ayırarak uyarlanmış ve
`:14-20`'de **neden** ayrıldığı (TS birleşim atanabilirliği) açıklanmış — doğru yorum
sınıfı (kodu tekrarlamıyor, nedeni anlatıyor). Dördüncü-üye mutasyonunu kendim
**çalıştıramadım** (Bash yok) ⇒ `backend`'in `TS2345` ölçümü **doğrulanmadı**, ama desen
kaynak okumasıyla yapısal olarak doğru.

### T4 — devre kesici / timeout bölünmesi + `probing` sızıntısı → **KISMEN**

- **(b) `try/finally` → yapısal olarak KAPANDI, ama MEKANİK PİNİ YOK.**
  `password-policy.guard.ts:85-102` `try { result = await … } finally { if (probing &&
  this.circuit === circuit) circuit.probing = false }`. Reject yolunda `probing` serbest
  kalıyor; `finally` `:104`'ten önce koşuyor, sıra doğru. **Ama** bu düzeltmeyi kıran
  hiçbir test yok (bulgu M-4).
- **(a) iki katmanlı dayanıklılık → AÇIK, bilinçli devredildi.**
  `password-policy.guard.ts:146-160` gerekçe yorumu yazılmış, mimari değişiklik
  yapılmamış, karar architect/Orkestratöre bırakılmış. Gerekçe (devre kesici arayüz
  sözleşmesine ait, timeout sağlayıcıya özgü HTTP ayarı) **savunulabilir** ve kapsam
  dışına çıkmamak doğru tercih. Bunu **yeniden bulgu yazmıyorum** — tur 1'de yazıldı,
  ROADMAP borcu olarak architect'e ait.

### T5 — karakter sınıfı dedektörü / sınır testleri → **KAPANDI**

`apps/api/src/__tests__/password-policy-evaluation.test.ts` 16 test. Mutasyon
direnci kaynak okumasıyla doğrulandı: dört dedektörden **herhangi birini** silmek
`:22-40`'taki dört tek-sınıf testinden en az birini kırar (ör. "diğer" dedektörü
silinirse `:35` `'!@#$ %^&'` → 0 ≠ 1). Tur 1'in birebir istediği sınır var:
`:46-49` tam 3 sınıf geçer, `:53-56` ve `:59-62` tam 2 sınıf reddedilir. KARAR 3
UTF-16 şartı `:95-122`'de **negatif ikizle** pinli (kod noktası 67 vs UTF-16 130).
`:64-66` sabiti `PASSWORD_POLICY`'den türetmeden literal olarak doğruluyor — totoloji
karşıtı, doğru teknik.

### T6 — üç fail-open dalının testi → **KAPANDI**

`apps/api/src/__tests__/password-policy-guard-fail-open-safety.test.ts:63-89` iki
gerçek HTTP testi. Assertion'lar anlamlı: hem **pozitif** (`400 VALIDATION_ERROR`) hem
**negatif** (`not.toMatchObject({ code: 'PASSWORD_POLICY_NOT_MET' })`, `:75-76`,
`:87-88`) — yani guard'ın gerçekten **atladığını** da, Better Auth'un gerçekten
**reddettiğini** de ölçüyor. Bypass iddiası çürütüldü. `:22-28` kapsam sınırını
(dizi/nesne tipleri ayrı ayrı ölçülmedi) **kendisi beyan ediyor** — dürüst, kabul
edilebilir.

---

## 2. Kabul kriterleri — yeniden karar

- **AC-2 (tek kaynak pini) → KISMEN KARŞILANDI.** Tur 1'de "pin YOK" idi; artık pin
  **var ve mekanik** (`password-policy.ts:45-51` + `password-policy-field-route-guard.test.ts`).
  Ama pin **tek yönlü** ve **yöntem eksenini kapsamıyor** (M-1, M-2) ⇒ AC-2'nin
  "yol kümesi değişirse guard sessizce devre dışı kalamaz" iddiası **eklemeler** için
  ve **yöntem varyantları** için hâlâ geçerli değil.
- **AC-7 (aynı sayılar, kodda sabit metin sıfır) → KARŞILANDI (değişmedi).**
  `_auth.kayit.tsx:54-56` ve `:202-210` sayıları `@arkesoft/trpc`'nin
  `PASSWORD_POLICY`'sinden okuyor; kullanıcıya dönük metin `MESSAGES` kataloğundan
  parametreli fonksiyonlarla geliyor. FIX 1 bu eksende yeni sabit **eklememiş**.
  `password-policy-evaluation.test.ts`'teki literal 3/12/128/11/129 **test pinidir**
  (bilinçli anti-totoloji), AC-7 ihlali değil.

---

## 3. Yeni üretim modülleri — kalite kararı

**`apps/admin/src/features/registration/sign-up-focus.ts`**

- **Saflık: EVET.** Tek ithal `import type { SignUpState }` (`:19`) — tip-only, çalışma
  zamanı bağımlılığı sıfır. DOM/React/IO yok.
- **Tek sorumluluk: EVET.** Tek karar: "gönderimden sonra odak şifre alanına dönsün mü".
- **Dönüş tipi açık: EVET** (`: boolean`, `:21`).
- **İsimlendirme: UYGUN.** Dosya kebab-case; fonksiyon camelCase. `should` öneki
  CLAUDE.md §4 tablosunda yok ama **depo emsali var ve tutarlı**:
  `apps/admin/src/lib/challenge-countdown.ts:21` ve
  `apps/superadmin/src/lib/challenge-countdown.ts:22` `shouldAnnounceRemainingSeconds`.
  Yeni bir sapma değil ⇒ bulgu yazmıyorum.
- **Katman: UYGUN.** `apps/admin` sunum katmanı; bu bir sunum kararı (odak), iş kuralı
  değil.
- **KISS: GEREKÇELİ.** İki satırlık mantık için ayrı modül normalde erken soyutlama
  sayılırdı; burada **emsal birebir var** (`apps/admin/src/features/two-factor/sign-in-focus.ts:25-30`,
  aynı şekil, aynı gerekçe) ve tek alternatif yeni ana bağımlılık (`jsdom`) olurdu.
  Değil.

**`packages/ui/src/components/input-described-by.ts`**

- **Saflık: EVET.** Sıfır ithal. Dönüş tipi açık (`: string | undefined`, `:20`).
- **Katman: UYGUN — CLAUDE.md §3 ihlali YOK.** Veri çekme yok, `trpc` bağımlılığı yok,
  hiçbir uygulamaya bağımlı değil.
- **Gereksiz public yüzey YOK.** `Grep` (`path` = repo kökü, `glob=!*.md`) ölçtü:
  `buildInputDescribedBy`'ın tek üretim tüketicisi `Input.tsx:18,37`; `packages/ui`'nin
  public index'inden **dışa açılmıyor**. Doğru karar — paket API'si şişmedi.
- **İsimlendirme: UYGUN.** React bileşeni olmayan TS modülü ⇒ kebab-case doğru
  (`Input.tsx` PascalCase kalmış, o da doğru).
- **Gerçek bir hatayı kapatıyor.** `:13-15` eski (yanlış) sırayı belgeliyor; `Input.tsx:37`
  artık tek çağrı. Bu bir sarmalayıcı değil, davranış taşıyan çıkarım.

**KARAR-ORK5 (test tekniği) → SAVUNULABİLİR.** Değerlendirme:

- `input-described-by.test.ts` **tam kapsama** sağlıyor: bileşenden çıkarılan mantık
  birleştirme sırasının **tamamı**; `Input.tsx:37`'de geriye kalan tek satır çağrının
  kendisi. Beş test dört girdi kombinasyonunu + bir regresyon kilidini (`:27-30`,
  ilk id'nin `errorId` olduğunu) kapsıyor. Bu "DOM'u test etmemenin kılıfı" değil.
- `sign-up-focus.test.ts` dört test: pozitif (`:11-21`), başlangıç (`:23-25`) ve **iki
  anlamlı negatif** — şifreyle ilgisiz sunucu hatası (`:27-35`) ve başarılı kayıt
  (`:37-46`). Mutlu yol dışı senaryo var. Mock **yok** (saf fonksiyon, gerek de yok).
- **Dürüst kalan boşluk:** `_auth.kayit.tsx:138-140`'taki `setFocus('password')` kablaj
  satırı test edilmiyor. Tek satır, dallanmasız, ve `jsdom` eklemek AGENT_BASELINE §2
  gereği Orkestratör onayı isteyen yeni ana bağımlılık olurdu. Ajanın bağımlılık
  eklemeyi reddedip emsali izlemesi **doğru** karar. Bulgu yazmıyorum; `qa`'nın E2E
  eksenine ait bir not.

---

## 4. `extractPasswordFromBody` / `extractResetTokenScopeValue` — kalite kararı

- `password-policy.guard.ts:37-50` `extractPasswordFromBody(field, body)` — tek
  sorumluluk (alan→parola okuma), exhaustive `switch` + `assertNever` (`:48`), ölü dal
  yok (iki `case` = `PasswordPolicyField`'ın iki üyesi), isimlendirme camelCase +
  açıklayıcı, dönüş tipi açık. İki yol literali guard'dan **gerçekten kalkmış** —
  `Grep` ile ölçüldü: `password-policy.guard.ts`'te `/auth/sign-up/email` veya
  `/auth/reset-password` literali **yok**. Tur 1'in "ÜÇ KEZ literal" ölçümü kapandı.
- `rate-limit.guard.ts:182-188` `extractResetTokenScopeValue` — gövde→sorgu öncelik
  sırası Better Auth'un `ctx.body.token || ctx.query?.token` sırasıyla eşleşiyor,
  `:176-181` **neden** o sırada olduğunu anlatıyor. Tek sorumluluk tamam.
- `rate-limit.guard.ts:161-174` `extractResetTokenQueryValue` — **bulgu M-3** (ayrı
  URL ayrıştırıcı). Fonksiyonun kendi içi temiz (`undefined` sözleşmesi `:160`'ta
  belgeli, token opak kalıyor, loglanmıyor) ama **yeri ve yöntemi** yanlış.
- `resolveAccountScopeValue` (`:210-227`) dördüncü üyeyle büyümüş; `switch` +
  `assertNever(source, …)` (`:225`) korunmuş, `RateLimitAccountScopeSource`
  (`rate-limit.policy.ts:140-141`) dört üyeli birleşim. Boolean bayrak yığını yok.
  Bu ekseni **temiz** buluyorum.

---

## 5. KARAR-ORK4 (isimlendirme) — kalite kararı

`backend`'in `PasswordBreachResult`/`outcome` adlarını koruma kararı **kabul edilebilir**:
CLAUDE.md §4 belirli bir ayırt edici alan adı dayatmıyor, `outcome` camelCase ve
anlamlı, rename'in blast radius'u (mappers + client + 6 test) ölçülmüş bir maliyet.
Ama FIX 1 bu kararı **tutarsız** uyguladı: aynı kavram için depoda artık **üç** sözcük
dağarcığı dolaşıyor — bkz. L-2. Tek kararla düzeltilebilir, `low`.

---

## 6. Tip disiplini (TAM tarama)

- **`any`: 0.** FIX 1'in tüm değişen/yeni dosyalarında sıfır. Repo genelinde `as any`
  eşleşmeleri **yalnızca** üretilen `apps/admin/src/routeTree.gen.ts` ve
  `apps/superadmin/src/routeTree.gen.ts` (`/* eslint-disable */` başlıklı, üretilen
  çıktı ⇒ CLAUDE.md §2 istisnası).
- **`@ts-ignore`: 0.** `@ts-expect-error` eşleşmeleri yalnızca kasıtlı negatif tip
  pinlerinde (`packages/db/src/__tests__/tenant-context-new-tenant.test.ts`,
  `packages/trpc/src/__tests__/member-procedures.test.ts`) — kapsam dışı, doğru
  kullanım.
- **Gerekçesiz `as`: 0** yeni yüzeyde. `password-policy-guard.test.ts:68`'deki
  `expect.any(Number) as unknown` bir test ergonomisi, tip zorlaması değil.
- **Dışa açılan fonksiyonların dönüş tipi:** dördü de açık
  (`password-policy.ts:8`, `sign-up-focus.ts:21`, `input-described-by.ts:16-20`,
  `rate-limit.guard.ts:161,182`).
- **`unknown` + daraltma:** `extractPasswordFromBody(field, body: unknown)` Zod
  `safeParse` ile daraltıyor (`:40`, `:44`). Doğru desen.
- **Gereğinden geniş tip kapatması doğrulandı:** `BreachCheckLogCause`
  (`password-policy.guard.ts:28-29`) `Extract<PasswordBreachResult, { outcome:
  'unavailable' }>['cause'] | 'circuitOpen'` — dört neden **yeniden yazılmıyor**,
  türetiliyor. Totoloji karşıtı, doğru.
- **`ReadonlyMap` donmuşluğu:** `PASSWORD_FIELD_BY_ROUTE` tipi `ReadonlyMap`
  (`password-policy.ts:35`) ⇒ `set`/`delete` **derleme zamanında** engelli. Çalışma
  zamanında `Object.freeze` eşdeğeri yok (`Map` için zaten anlamsız olurdu) ve
  `AUTH_DELEGATED_PATHS` de aynı `ReadonlySet` desenini kullanıyor
  (`auth-delegated-paths.ts:109`) ⇒ depo standardıyla tutarlı. Bulgu değil.
- **Döngüsel bağımlılık: YOK.** `password-policy.ts → auth-delegated-paths.ts →
  normalize-request-path.ts → assert-never.ts` tek yönlü yaprak zinciri;
  `auth-delegated-paths.ts` `password-policy`'ye dönmüyor.
  `sign-up-focus.ts → sign-up-controller.ts` tek yönlü (tip-only).
  `input-described-by.ts` sıfır ithal.
- **Bağımlılık yönü: KORUNUYOR.** `apps/admin → packages/ui`, `apps/admin →
  packages/trpc`, `apps/api → packages/integrations`. Ters yön yok.
- **Ölü kod: YOK.** Dört yeni export'un tamamının üretim tüketicisi var (yukarıda
  `Grep` ile ölçüldü).

---

## 7. BULGULAR

```
BULGULAR:
  - [SEV: medium] apps/api/src/auth/password-policy/password-policy.ts:45-51 —
    Modül-yükleme doğrulaması TEK YÖNLÜ: yalnızca
    `PASSWORD_FIELD_BY_ROUTE ⊆ AUTH_DELEGATED_PATHS` sınanıyor. Ters yön (küme
    BÜYÜDÜĞÜNDE guard'ın kapsamı dışında kalan parola taşıyan yeni bir uç)
    hiçbir şey fırlatmıyor — ki `:23-25`'in KENDİ gerekçe yorumu motivasyon
    olarak TAM BU senaryoyu ("ör. `POST /auth/change-password` delege
    edilirse") veriyor. Yazım hatası/silme fail-closed oldu, EKLEME fail-OPEN
    kaldı: `AUTH_DELEGATED_PATHS`'e (`auth-delegated-paths.ts:109-125`) parola
    taşıyan 14. bir uç eklenirse guard SESSİZCE kapsam dışı kalır ve tur 1'in
    `high` arıza modu aynen geri döner. Depoda bu eksenin tam örtüşme emsali
    VAR: `apps/api/src/__tests__/auth-path-sets.test.ts:165` iki sınıfın
    BİRLEŞİMİNİN "TAM OLARAK AUTH_DELEGATED_PATHS" olduğunu pinliyor —
    `AUTH_DELEGATED_PATHS`'in parola taşımayan üyeleri için açık bir
    "PASSWORD_FREE" tamlayıcı küme tanımlayıp partition'ı pinlemek bu açığı
    mekanik olarak kapatır. — Düzeltme: `password-policy.ts`'e tamamlayıcı
    allowlist (`PASSWORD_FREE_DELEGATED_PATHS`) ekle ve top-level'da
    `PASSWORD_FIELD_BY_ROUTE.keys() ∪ PASSWORD_FREE_DELEGATED_PATHS ===
    AUTH_DELEGATED_PATHS` eşitliğini doğrula; sapmada fırlat. — backend

  - [SEV: medium] apps/api/src/auth/password-policy/password-policy.guard.ts:62,65 —
    Guard, yöntemi (method) KANONİKLEŞTİRMEYEN tek tüketici. `:62`
    `request.method !== 'POST'` ham karşılaştırma, `:65` anahtarı ham
    `request.method` ile kuruyor. Aynı `"METHOD /path"` anahtar biçimini
    tüketen diğer İKİ yer bunu BİLİNÇLİ olarak kanonikleştiriyor:
    `auth-delegated-paths.ts:160` (`method.toUpperCase()`, gerekçesi `:151`'de
    yazılı) ve `rate-limit.policy.ts:412` (`method.toUpperCase()`, depoda bu
    eksen için ayrı bir test dosyası bile var:
    `__tests__/rate-limit-guard-case-sensitivity.test.ts`). Sonuç asimetrik:
    `POST` dışı bir büyük/küçük harf varyantında `AuthController` isteği YİNE
    delege eder ve `RateLimitGuard` YİNE sayar, ama `PasswordPolicyGuard`
    `:62`'de `true` döner ⇒ parola politikası VE sızıntı kontrolü tamamen
    atlanır. T1'in kapattığı YOL ekseninin YÖNTEM ikizi. ⚠ ERİŞİLEBİLİRLİK
    ÖLÇÜLMEDİ (`Bash` yok): Node'un llhttp ayrıştırıcısı bilinmeyen/küçük
    harfli yöntem jetonunu reddediyor olabilir — bu yüzden `high` değil
    `medium` seçtim; derecelendirme AGENT_BASELINE §4 "emin değilsen bir alt
    seviye" kuralına göre. Depo standardı ihlali ve savunma derinliği boşluğu
    erişilebilirlikten bağımsız olarak geçerli. — Düzeltme: `const method =
    request.method.toUpperCase()` ile tek kez kanonikleştir, hem `:62`
    karşılaştırmasında hem `:65` anahtarında kullan. — backend

  - [SEV: medium] apps/api/src/auth/rate-limit/rate-limit.guard.ts:161-174 —
    DRY/tek-ev ihlali + ÖLÇÜLEBİLİR SAPMA. `extractResetTokenQueryValue`
    `apps/api`'de İKİNCİ, bağımsız bir URL ayrıştırıcısı kuruyor
    (`rawUrl.indexOf('?')` + `new URLSearchParams(...)`), oysa deponun
    `apps/api/src/http/normalize-request-path.ts` dosyası tam bu iş için TEK
    ev olarak kurulmuştu ve KENDİ başlığı (`:225-235`, solid M-1'in çözümü)
    ilkeyi birebir yazıyor: "aynı sebeple birlikte değişmesi gereken kod, tek
    yerde durmalı". Sapma yapısal: Better Auth'un gördüğü token
    `auth.controller.ts:57` `new URL(req.url, baseUrl)` ⇒ WHATWG ayrıştırması
    (fragman `#` AYRILIR, `url.searchParams`), guard'ın gördüğü ise `?`
    SONRASI ham dizge ⇒ `?token=A#B` için guard `'A#B'`, Better Auth `'A'`
    okur. İki katman AYNI istek için FARKLI hesap-kapsamı anahtarı üretir ⇒
    `EMAIL_ACCOUNT_LIMIT=3` kovası istek başına ayrışabilir. Bu, T-021'de ÜÇ
    KEZ `high` olarak ölçülen "guard katmanı ile tüketici katmanı aynı URL'yi
    farklı görüyor" sınıfının AYNISI (F1/F2/F8) ve F5 düzeltmesinin kapattığı
    boşluğun ikinci eksenden geri gelmesi. İkincil sapma: `:158`
    `resetTokenQuerySchema`'nın `.trim()`'i Better Auth'ta YOK. ⚠ `#`'in
    gerçekten `req.url`'e ulaşıp ulaşmadığı ÖLÇÜLMEDİ (`Bash` yok) — bu
    yüzden `high` değil `medium`; erişilebilirlik ölçümü `security` gate'ine
    ait. — Düzeltme: sorgu okumasını `http/` altındaki ortak eve taşı ve
    `normalize-request-path.ts`'in `CANONICALIZATION_ORIGIN` + `new URL(...)`
    hattını PAYLAŞ (`url.searchParams.get('token')`), böylece guard ile
    `buildBetterAuthRequest` aynı ayrıştırıcıyı kullanır; `.trim()`
    farkını da kararlaştır. — backend

  - [SEV: medium] apps/api/src/auth/password-policy/password-policy.guard.ts:85-102 —
    T4(b)'nin `try/finally` düzeltmesinin MEKANİK PİNİ YOK. `Grep` ölçtü:
    guard'ın tek birim test evi `__tests__/password-policy-guard.test.ts` ve
    orada `mockRejectedValue` / reject senaryosu HİÇ YOK (dosyadaki beş
    `reject` eşleşmesinin tamamı `expect(...).rejects` assertion'ı, mock
    kurulumu değil). `finally` bloğunun kendi yorumu (`:96-98`) normal yolda
    "REDUNDANT ama ZARARSIZ" olduğunu söylüyor ⇒ tek NON-redundant yol reject
    yolu, yani tam olarak test edilmemiş olan. `finally`'yi silmek veya
    `:99`'un `probing && this.circuit === circuit` koşulunu bozmak hiçbir
    testi kırmaz. Düzeltme yorumla savunuluyor, mekanik olarak değil — T1'in
    kendi standardı ("yorumla DEĞİL mekanik olarak",
    `password-policy.ts:43-44`) burada uygulanmamış. Arıza kalıcı: sızıntı
    süreç ömrü boyunca fail-open bırakıyordu. — Düzeltme:
    `password-policy-guard.test.ts`'e iki test ekle — (1) yarı-açık probe'da
    `check.mockRejectedValue(...)` sonrası `canActivate` fırlar AMA bir
    SONRAKİ istek sağlayıcıya YİNE gider (`check` çağrı sayısı artar), (2)
    `circuit.probing`'in takılmadığını çağrı sayımıyla pinle (`perf` tur 1'in
    "4'te sabit kaldı" ölçümünün tersi). — qa

  - [SEV: low] apps/api/src/auth/password-policy/password-policy.guard.ts:90,148,153 —
    Çekirdek guard'ın yorumları sağlayıcının İÇ dosyalarını adıyla anıyor
    (`hibp/client.ts`, `hibp/constants.ts`) ve `:90-92` o adaptörün davranışı
    hakkında bir İDDİA taşıyor ("her hatayı YUTAR ve HİÇBİR ZAMAN reject
    ETMEZ"). Yapısal ihlal DEĞİL (CLAUDE.md §8 kodu bağlar, yorumu değil;
    sağlayıcı seçimi doğru şekilde yalnızca `breach-check.provider.ts:9`'da)
    ama iki maliyeti var: (a) adaptör değişince yorum sessizce bayatlar,
    (b) yorum `try/finally`'nin gerekçesini taşıyor, yani okuyucuyu
    çekirdeğin bilmemesi gereken bir detaya bağımlı kılıyor. — Düzeltme:
    gerekçeyi sağlayıcıdan bağımsız yeniden yaz ("`PasswordBreachChecker`
    arayüzü reject ETMEMEYİ garanti etmez"), sağlayıcı dosya adlarını
    yorumdan çıkar. Vade: v0.0.16. — backend

  - [SEV: low] apps/api/src/auth/password-policy/password-policy.guard.ts:28 —
    İsimlendirme dağarcığı üçe bölündü (KARAR-ORK4'ün bıraktığı tutarsızlık):
    gerçek tip `PasswordBreachResult` + ayırt edici alan `outcome`
    (`packages/integrations/src/breach-check/types.ts:12`), FIX 1'in yeni
    tipi `BreachCheckLogCause` (`breach-check` dizin adını alıyor ama
    `PasswordBreachResult`'tan türetiliyor), ve hâlâ duran bayat yorum
    `apps/api/src/errors/domain/password-breached.error.ts:5`
    `BreachCheckResult.kind === 'breached'` (üçüncü dağarcık, artık var
    olmayan tip + artık var olmayan alan adı). `PasswordBreachResult`/`outcome`
    adlarını koruma kararının kendisi savunulabilir; tutarsızlık FIX 1'in yeni
    tipi `Breach*` önekiyle adlandırmasından doğdu. — Düzeltme: tek dağarcık
    seç; `BreachCheckLogCause` → `PasswordBreachLogCause` ve
    `password-breached.error.ts:5`'i gerçek tip/alan adına güncelle (tur 1'in
    "bayat yorum" borcuyla AYNI düzenlemede kapanır). Vade: v0.0.16. — backend

  - [SEV: low] apps/api/src/auth/password-policy/password-policy.guard.ts:59-61 —
    İstek tipi paylaşılan sözleşme yerine satır içi yapısal literal
    (`getRequest<{ method: string; url: string; body: unknown }>()`). Kardeş
    guard `rate-limit.guard.ts:112` aynı ihtiyacı paylaşılan
    `HttpRequestLike`'ı genişleterek karşılıyor
    (`http/http-request.types.ts`); `auth.controller.ts:50` da aynı desende.
    Bu guard hiç kullanmıyor ⇒ istek yüzeyi büyüdüğünde dördüncü bir yerel
    kopya doğar. (Tur 1'de yazılmamıştı, TAM denetimde çıktı; kapsam dışı
    değil çünkü dosya bu turda +123 satır değişti.) — Düzeltme:
    `HttpRequestLike & { readonly body: unknown }` yerel genişletmesine geç.
    Vade: v0.0.16. — backend
```

### Kapatılmayan tur 1 `low`'ları — yalnızca TEYİT (yeniden bulgu YAZILMADI)

Her biri `Read`/`Grep` ile tek tek doğrulandı, hepsi **hâlâ açık**:

- `apps/api/src/errors/domain/password-breached.error.ts:5` — bayat yorum
  (`BreachCheckResult.kind`). AÇIK, ve T3'ten sonra **daha** yanlış (bkz. L-2).
- `packages/integrations/src/breach-check/hibp/schemas.ts:10` — sihirli `35`. AÇIK.
- `packages/integrations/src/breach-check/hibp/client.ts:14` — kendi ürettiği öneki
  `rangePrefixSchema.parse` ile yeniden doğruluyor; `:25` `catch {}` özgün hatayı
  **atıyor** (`cause` korunmuyor). İkisi de AÇIK.
- `apps/admin/src/features/registration/sign-up-controller.ts:50` — `passwordError?: true`
  (`is`/`has`/`can` öneki yok, ayrıca opsiyonel-`true` bayrağı). AÇIK.
- `apps/api/src/__tests__/password-policy-guard.test.ts:33,48,55` — İngilizce test
  adları. AÇIK. (FIX 1 bu dosyada yalnızca `msg` pinlerini güncelledi.)
- `apps/api/src/auth/auth.module.ts:269` — satır içi `{ provide: APP_GUARD, useClass:
  PasswordPolicyGuard }` (komşularının tamamı adlandırılmış provider sabiti). AÇIK.
- `apps/admin/src/routes/_auth.kayit.tsx:48-57` — istemci/sunucu yüklem kopyası
  (satır numarası +20 ile kaydı). AÇIK.
- `apps/admin/src/routes/_auth.kayit.tsx:53` — `password.length === 0 ||` dalı
  `.min(1)`'den sonra (olası erişilemez). AÇIK, satır numarası kaydı.
- `apps/api/src/auth/password-policy/password-policy.ts:6` — `export { PASSWORD_POLICY }`
  geçiş re-export'u. AÇIK.
- `apps/api/src/__tests__/auth-flow.test.ts` — altı davranışın tek `it` içinde olması.
  AÇIK (`:716-726` bloğu yalnızca `msg` pini güncellendi).

---

## 8. ÖLÇÜMLER

```
ÖLÇÜMLER:
  - İncelenen dosya: 27 (8 değişen üretim dosyası + 2 yeni üretim modülü +
    7 yeni/değişen test + 10 bağlam/emsal dosyası: auth-delegated-paths.ts,
    normalize-request-path.ts, rate-limit.policy.ts, auth.controller.ts,
    auth.module.ts, assert-never.ts, sign-in-focus.ts, sign-up-controller.ts,
    password-breached.error.ts, hibp/{client,schemas}.ts)
  - `any` sayısı (değişen/yeni yüzey): 0
  - `any` sayısı (repo geneli, üretilen dosyalar hariç): 0 —
    12 `as any` eşleşmesinin tamamı apps/{admin,superadmin}/src/routeTree.gen.ts
  - `@ts-ignore`: 0 · gerekçesiz `as`: 0 · boş `catch {}` (yeni yüzey): 0
  - En büyük fonksiyon: `PasswordPolicyGuard.canActivate`
    (password-policy.guard.ts:58-144) = 87 satır (yorumlar dahil),
    ~45 satır yürütülebilir ifade. İkinci: `extractPasswordFromBody` 14 satır.
  - Yeni/değişen test: +29 (16 password-policy-evaluation · 2 fail-open-safety ·
    2 rate-limit-guard-order · 1 field-route-guard · 4 sign-up-focus ·
    5 input-described-by; ayrıca 2 yeni sign-up-controller testi)
  - `test.skip` / `passWithNoTests` / `it.only` (yeni yüzey): 0
  - Totolojik assertion (yeni yüzey): 0 tespit edildi; anti-totoloji tekniği
    3 yerde açıkça uygulanmış (password-policy-evaluation.test.ts:64,
    :110-116 negatif ikiz, password-policy-field-route-guard.test.ts:23-28
    mutasyonlu sahteleme)
  - Döngüsel bağımlılık: 0 · katman (CLAUDE.md §3) ihlali: 0 ·
    çekirdekte sağlayıcı dallanması (`if (provider === …)`): 0 · ölü export: 0
  - FAIL gerekçesi (AGENT_BASELINE §4): 4 `medium` ≥ 3 ⇒ FAIL. `high`/`critical` yok.
  - ÖLÇÜLMEDİ (Bash aracı yok): `pnpm typecheck` · `pnpm test` · `pnpm lint` ·
    dördüncü-`outcome` mutasyonunun TS2345 üretmesi · `#` fragmanının req.url'e
    ulaşması · küçük harfli HTTP yönteminin llhttp'yi geçmesi.
    Bu rapor `prettier` ile biçimlendirilemedi (Orkestratör kapatacak).
```
