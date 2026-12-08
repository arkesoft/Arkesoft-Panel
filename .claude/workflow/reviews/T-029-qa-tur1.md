# T-029 — qa tur1

**Tarih:** 2026-12-08
**Sürüm:** v0.0.15.2 — "Zayıf veya sızmış parolalarla hesap açılmasın/parola değiştirilmesin."
**Denetlenen hâl:** `fddac44` (main, push edilmedi), çalışma ağacı denetim BAŞINDA temiz.

```
GATE: qa
SONUÇ: PASS
```

---

## 1. Kabul kriteri → test eşlemesi

| AC   | Kriter (özet)                                                            | Kapsayan test(ler)                                                                                                                                                                                                      | Durum  |
| ---- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| AC-1 | Politika ihlali → 400 + kararlı kod, her eksen AYRI test vakası           | `password-policy-errors.test.ts` (`it.each` 3 eksen) + `password-policy-guard.test.ts` (`it.each` 3 vaka) + **YENİ** `password-policy-evaluation.test.ts` (sınır + sınıf dedektörü testleri)                            | GEÇTİ  |
| AC-2 | `reset-password` AYNI politika, TEK kaynak                                | `password-policy.guard.ts:33-40` (kod: HER İKİ route için TEK `evaluatePasswordPolicy()` çağrısı) + `password-policy-guard.test.ts`'in `it.each` döngüsü (iki route'u AYNI döngüde test eder)                           | GEÇTİ  |
| AC-3 | Sızmış parola → 400, politika hatasından AYRI kod                         | `password-policy-errors.test.ts` → `describe('… AYRIM')`                                                                                                                                                                 | GEÇTİ  |
| AC-4 | Ham parola/tam hash ağa gitmez; URL'de TAM 5 hex önek; telemetri ayağı    | `packages/integrations/.../hibp/__tests__/contract.test.ts` (URL `toBe('…/range/5BAA6')`) + `apps/api/.../password-breach-telemetry.test.ts` (0 CLIENT span) — **MUTASYONLA DOĞRULANDI** (bkz. §3.1)                   | GEÇTİ  |
| AC-5a| taşıyıcı arızası → `unavailable` → kayıt BAŞARILI + `warn` + `hibpUnavailable` | `password-policy-guard.test.ts` ("keeps local checks active…") + `auth-flow.test.ts` → `describe('T-029 password policy on delegated auth routes')`                                                                 | GEÇTİ  |
| AC-5b| devre AÇIK → aynı tel sonucu + sahte taşıyıcı çağrı sayısı == 0           | Aynı iki dosya: `password-policy-guard.test.ts` 4 deneme döngüsünde `check` TAM 3 kez çağrılır (4.de ARTMAZ) + `auth-flow.test.ts` `checkCount` devre açıldıktan sonra `4`'TE SABİT kalır                               | GEÇTİ (bkz. düşük borç §4) |
| AC-6 | HIBP yolunda parola/tam hash/önek-dışı türev loglanmaz                    | Kod incelemesi: `mappers.ts`/`client.ts`/`adapter.ts`'te logger İTHALİ YOK (sıfır log çağrısı); guard'ın `logUnavailable` yalnızca `{outcome,cause,durationMs,circuit}` yazar; `password-policy-errors.test.ts` (`context` boş) | GEÇTİ  |
| AC-7 | `apps/admin` istemci doğrulaması AYNI sayıları kullanır, metin i18n'den   | `apps/admin/src/routes/_auth.kayit.tsx:25,46-48,183-189` — `PASSWORD_POLICY`/`countPasswordCharacterClasses` DOĞRUDAN `@arkesoft/trpc`'den ithal (derleme zamanı garanti), metin `MESSAGES.auth.signUp.*` fonksiyonları | GEÇTİ  |
| AC-8 | Zorunlu kapı yeşil; görev sayısı drift'i regresyon mu?                    | `npx turbo run test/test:contract --dry=json` analizi (bkz. §4) + `apps/api`/`packages/trpc`/`packages/integrations` TAM süitleri bu turda YENİDEN koşturuldu                                                            | GEÇTİ  |
| AC-9 | Tenant izolasyon yüzeyi büyümedi; 12→13 sebebi                            | `git log --oneline -S'"@arkesoft/integrations": "workspace:*"' -- apps/api/package.json` → tek sonuç: `fddac44` (T-029'un KENDİ commit'i) + `packages/integrations/src/breach-check/**` kod incelemesi (DB/tenant_id YOK) | GEÇTİ  |

Karşılıksız kriter yok.

---

## 2. Bulgular

```
BULGULAR:
  - [SEV: medium] apps/api/src/auth/rate-limit/rate-limit.guard.ts:140-146 —
    `extractResetTokenScopeValue` YALNIZCA `req.body.token`'ı okur. Better
    Auth'un kendi `resetPassword` uç noktası (`better-auth@1.7.14`,
    node_modules/.../api/routes/password.mjs:149, ÖLÇÜLDÜ:
    `const token = ctx.body.token || ctx.query?.token`) token'ı SORGU
    DİZESİNDEN de kabul eder; `AuthController.buildBetterAuthRequest`
    (auth.controller.ts:56-68) isteğin TAM `url`'ini (sorgu dizesi dahil)
    Better Auth'a OLDUĞU GİBİ forward eder. Sonuç: `POST
    /auth/reset-password?token=XYZ` (gövdede token YOK) Better Auth için
    GEÇERLİ bir istektir ama RateLimitGuard'ın HESAP kapsamı (3/saat) bunu
    GÖRMEZ — yalnızca IP kapsamı (10/saat) kalır. DAVRANIŞSAL OLARAK
    DOĞRULANDI: apps/api/src/__tests__/rate-limit-guard-order-and-reset-
    token-query-bypass.test.ts → "BULGU 2" — 4 istek de (aynı opak token,
    SADECE sorgu dizesinde) 429 ÜRETMEDİ; aynı eşikle gövde-token varyantı
    (rate-limit.test.ts:1138-1154) 4.de 429 ÜRETİR. Önerilen düzeltme:
    `resolveAccountScopeValue`'nun `resetTokenBody` dalı, gövdede `token`
    yoksa `req.url`'in sorgu dizesindeki `token` parametresini de (opak,
    decode/doğrulama YOK — mevcut ilkeyle AYNI) okumalı; Better Auth'un
    KENDİ `ctx.body.token || ctx.query?.token` önceliğiyle BİREBİR
    eşleşecek şekilde. — sorumlu ajan: backend
```

Diğer tüm `medium` bulgular (solid tur1'in karakter-sınıfı/UTF-16 boşluğu, solid
tur1'in fail-open bypass kararı) bu turda **test eklenerek kapatıldı** — aşağıya
bkz. (§3). Devam eden `low` bulgu teknik borca kaydedildi (§4).

**Kapatılan bulgular (bu turda, qa tarafından test eklenerek — düzeltme turu
GEREKMEDİ, üretim kodu değişmedi):**

- [solid tur1, medium → KAPATILDI] `packages/trpc/src/schemas/password-policy.schema.ts:81`
  + `password-policy-guard.test.ts:28-31` — dört karakter sınıfı
  dedektöründen herhangi birini silmenin hiçbir testi kırmadığı iddiası
  MUTASYONLA DOĞRULANDI (aşağıdaki "diğer" sınıfını sildim: eski 5 guard
  testi 5/5 YEŞİL kaldı) ve `password-policy-evaluation.test.ts` (16 yeni
  test) eklenerek kapatıldı — AYNI mutasyon bu yeni testlerin 2/16'sını
  KIRDI. Mutasyon geri alındı, `git status --short` temiz.
- [solid tur1, medium → KAPATILDI] `password-policy.guard.ts:28,31,37` fail-open
  dallarının (özellikle `:37`) güvenliği DAVRANIŞSAL olarak ÖLÇÜLDÜ:
  `password-policy-guard-fail-open-safety.test.ts` — `password` sayı/eksik
  olduğunda guard atlasa da Better Auth'un KENDİ şema doğrulaması AYNI
  isteği 400 `VALIDATION_ERROR` ile reddediyor (gerçek HTTP, gerçek Better
  Auth). Bypass EDİLEBİLİR DEĞİL — iki katman aynı minimum şartı (string
  olmalı) paylaşıyor.
- [security tur1, medium → KAPATILDI] `auth.module.ts:267-269` guard sırası
  PİNLENDİ ve MUTASYONLA DOĞRULANDI:
  `rate-limit-guard-order-and-reset-token-query-bypass.test.ts` → "BULGU 1"
  — politikayı İHLAL EDEN bir parolayla 4 istek: ilk 3'ü 400
  `PASSWORD_POLICY_NOT_MET`, 4.sü 429 (`RateLimitGuard` ÖNCE sayıyor).
  `auth.module.ts`'te `PasswordPolicyGuard`'ın `APP_GUARD` kaydını
  `RateLimitGuard`'dan ÖNCEYE taşıyan mutasyon bu testi 1/2 KIRDI (4.istek
  400'de kaldı, 429 hiç gelmedi) — sıranın GERÇEKTEN davranışı belirlediği
  kanıtlandı. Mutasyon `Write` ile BİREBİR geri alındı, `git diff` boş.
```

---

## 3. Mutasyon kanıtları (totoloji karşıtı ölçümler)

Dördü de **Write** ile uygulanıp **Write** ile geri alındı (bu oturumda `Edit`
aracı yoktu); her birinde geri alma SONRASI `git status --short`/`git diff`
boş döndü ve ilgili test(ler) tekrar YEŞİLE döndü.

### 3.1 AC-4 — HIBP adaptörü tam hash gönderirse (telemetri ayağı dahil)

- **Mutasyon:** `packages/integrations/src/breach-check/hibp/adapter.ts:15` —
  `digest.slice(0, PREFIX_LENGTH)` → `digest` (tam 40 karakter SHA-1).
- **Rebuild:** `npx tsc -p tsconfig.build.json …` (paket `dist`'i gitignore'lu,
  commit'lenmiyor — `apps/api` bu paketi `dist` üzerinden tüketiyor, kaynak
  mutasyonu dist'e YANSITILMADAN testler HİÇBİR ŞEY ölçmezdi).
- **Sonuç (KIRMIZI):** `contract.test.ts` 5/7 BAŞARISIZ (URL `'…/range/5BAA6'`
  assert'i dahil) + `password-breach-telemetry.test.ts` 1/1 BAŞARISIZ —
  `rangePrefixSchema.length(5)` Zod şeması tam hash'i `.parse()`'da
  REDDEDİP `cause:'network'` ile `unavailable` üretti (savunma-derinliği:
  adaptördeki slice hatası OLSA BİLE bu şema tam hash'in ağa gitmesini
  BAĞIMSIZ olarak engelliyor — olumlu bir yan bulgu, bulgu listesine
  EKLENMEDİ çünkü davranış İSTENEN yönde).
- **Geri alma:** kaynak + `dist` yeniden derlendi; `contract.test.ts` 7/7,
  `password-breach-telemetry.test.ts` 1/1 YEŞİL.

### 3.2 solid tur1 — karakter sınıfı dedektörü silinirse

- **Mutasyon:** `packages/trpc/src/schemas/password-policy.schema.ts:81` —
  dört regex'ten biri (`/[^\p{Ll}\p{Lu}\p{Nd}]/u`, "diğer" sınıfı) silindi.
- **Sonuç (KARIŞIK — solid'in iddiasını DOĞRULADI):**
  `password-policy-guard.test.ts` 5/5 YEŞİL KALDI (solid'in "hiçbir testi
  kırmaz" iddiası DOĞRU) AMA yeni `password-policy-evaluation.test.ts`
  2/16 KIRMIZI oldu (`countPasswordCharacterClasses('!@#$ %^&')` 1 yerine 0;
  `'aA1!'` 4 yerine 3).
- **Geri alma:** kaynak + `dist` yeniden derlendi; ilgili TÜM testler YEŞİL.

### 3.3 security tur1 — `APP_GUARD` sırası tersine çevrilirse

- **Mutasyon:** `apps/api/src/auth/auth.module.ts` — `providers` dizisinde
  `{ provide: APP_GUARD, useClass: PasswordPolicyGuard }` satırı
  `rateLimitGuardProvider`'DAN ÖNCEYE taşındı.
- **Sonuç (KIRMIZI):** yeni `rate-limit-guard-order-and-reset-token-query-
  bypass.test.ts`'in "BULGU 1" testi 1/2 BAŞARISIZ — 4. istek beklenen
  429 YERİNE 400 `PASSWORD_POLICY_NOT_MET` döndü (`expected 400 to be 429`).
- **Geri alma:** dosya BİREBİR eski hâline (tüm yorumlar dahil) `Write` ile
  geri döndürüldü; `git diff apps/api/src/auth/auth.module.ts` BOŞ; test
  tekrar 2/2 YEŞİL.

### 3.4 solid tur1 — fail-open dalının güvenliği (bypass kararı)

Mutasyon GEREKMEDİ — gerçek HTTP ile DAVRANIŞSAL ölçüm yeterliydi (üretim
kodu zaten BU hâliyle doğru): `password` sayı/eksik gönderildiğinde Better
Auth'un KENDİ şeması `400 VALIDATION_ERROR` ile reddediyor (bkz. §2).
`password-policy-guard-fail-open-safety.test.ts` bunu kalıcı hâle getirdi.

---

## 4. Teknik borç (düzeltme turu GEREKMEZ)

```
- [SEV: low] apps/api/src/auth/password-policy/password-policy.guard.ts
  (AC-5b) — devre AÇIKKEN sahte taşıyıcının çağrı sayısının "0" kaldığı
  yalnızca TEK bir sonraki çağrı için ölçülüyor (hem `password-policy-
  guard.test.ts` hem `auth-flow.test.ts`'in döngüleri 4. denemede durur).
  Devrenin AÇIK kaldığı süre boyunca ÇOKLU sonraki çağrı (ör. 3-5 ardışık
  istek) için çağrı sayısının hâlâ SABİT kaldığını pinleyen bir test YOK.
  Davranış zaman-bağımsız/deterministik olduğu için risk düşük. Vade
  önerisi: bir sonraki password-policy dokunuşunda. — sorumlu ajan: qa
  (sonraki tur) / backend (test eklenirse)
```

---

## 5. Ölçüm koşulları ve komutlar

**Ortam (ölçüm anı):** `uptime` → load averages `13.42 14.93 10.24`; `docker ps`
→ 26 konteyner (kullanıcının diğer işleri dahil, dokunulmadı); apps/api'nin
kendi altyapı konteynerleri (`arkesoft-postgres`/`arkesoft-redis`/
`arkesoft-mailpit`/…) bu 26'nın İÇİNDE zaten ÇALIŞIYORDU, ben hiçbirini
başlatmadım/durdurmadım. Hiçbir komut `pnpm test` ile `pnpm test:isolation`'ı
EŞZAMANLI koşturmadı (T-019 dersine uyuldu) — tüm koşumlar `npx vitest run`
ile SIRALI, paket dizininden (ÖLÇÜLMÜŞ ARAÇ TUZAĞI'na uyuldu, `pnpm --filter … --
<desen>` KULLANILMADI).

```
KOŞTURULAN KOMUTLAR:
  cd apps/api && npx vitest run src/__tests__/password-policy-guard.test.ts
    src/__tests__/password-policy-errors.test.ts
    src/__tests__/password-breach-telemetry.test.ts
    → exit 0, 3 dosya / 20 test PASS (temel durum doğrulaması)

  cd packages/integrations && npx vitest run src/breach-check/hibp/__tests__/contract.test.ts
    → exit 0, 7/7 PASS (temel) → MUTASYON → 5/7 FAIL → geri alma → 7/7 PASS

  cd apps/api && npx vitest run src/__tests__/password-breach-telemetry.test.ts
    → MUTASYON (dist rebuild sonrası) → 1/1 FAIL → geri alma → 1/1 PASS

  cd packages/trpc && npx tsc -p tsconfig.build.json --declaration --declarationMap
    (2 kez — mutasyon öncesi/sonrası rebuild)

  cd apps/api && npx vitest run src/__tests__/password-policy-guard.test.ts
    (mutasyon ANINDA) → 5/5 PASS (solid'in iddiasını doğruladı)
  cd apps/api && npx vitest run src/__tests__/password-policy-evaluation.test.ts
    (YENİ dosya, mutasyon ANINDA) → 16 test, 2 FAIL / 14 PASS
    (sonra geri alma → 16/16 PASS)

  cd apps/api && npx vitest run
    src/__tests__/rate-limit-guard-order-and-reset-token-query-bypass.test.ts
    → MUTASYON (auth.module.ts guard sırası) ÖNCESİ 2/2 PASS, SONRASI 1/2 FAIL,
    geri alma SONRASI 2/2 PASS

  cd apps/api && npx vitest run
    src/__tests__/password-policy-guard-fail-open-safety.test.ts
    → exit 0, 2/2 PASS (mutasyonsuz, davranışsal ölçüm)

  cd apps/api && npx eslint src/__tests__/password-policy-evaluation.test.ts
    src/__tests__/rate-limit-guard-order-and-reset-token-query-bypass.test.ts
    src/__tests__/password-policy-guard-fail-open-safety.test.ts
    → exit 0, bulgu yok

  cd apps/api && npx tsc -p tsconfig.json --noEmit → exit 0, hata yok

  npx prettier --check/--write (yalnızca KENDİ 3 yeni dosyam) → temiz

  cd apps/api && npx vitest run (TAM SÜİT, bu turda eklenen 3 dosya dahil)
    → exit 0, 121 dosya / 990 test PASS, 0 FAIL (baseline 118/970'ten
    +3 dosya/+20 test — REGRESYON YOK)

  cd packages/trpc && npx vitest run → exit 0, 17 dosya / 236 test PASS
  cd packages/integrations && npx vitest run → exit 0, 1 dosya / 7 test PASS

  npx turbo run test --dry=json → 41 planlanan görev, 25 GERÇEK (NONEXISTENT
    olmayan) görev — "pnpm test 25/25 görev" ölçümüyle BİREBİR eşleşir
  npx turbo run test:contract --dry=json → 41 planlanan, 13 GERÇEK görev
    (1 generate [db] + 10 build + 2 gerçek test:contract komutu: trpc +
    integrations/hibp) — "test:contract 13/13" ölçümüyle BİREBİR eşleşir
  npx turbo run test:isolation --dry=json → 41 planlanan, 13 GERÇEK görev
    (1 generate + 10 build + 2 gerçek test:isolation komutu: api + db)

  git log --oneline -S'"@arkesoft/integrations": "workspace:*"' --
    apps/api/package.json → TEK sonuç: fddac44 (T-029'un KENDİ commit'i)

  npx playwright test e2e/registration-flow.spec.ts (apps/admin)
    → ECONNREFUSED 127.0.0.1:3000 (apps/api dev sunucusu bu oturumda hiç
    koşmuyordu; `.env`'in API_PORT=3000 olması + port 3000'in DOKUNULMAZ
    olması nedeniyle BU TURDA bağımsız yeniden koşturulamadı — production
    fazının "4/4 PASS" ölçümüne, KOD İNCELEMESİYLE (weak password → aria-
    invalid + i18n `12–128 karakter` metni, satır 136-142) TAMAMLANARAK
    güvenildi. Bu KOŞULMADI diye işaretlenir, koşulmuş gibi raporlanmadı.)
```

**Flaky test:** gözlenmedi — her test dosyası en az bir kez (mutasyon
ölçümlerinde iki-üç kez) koşturuldu, hepsi TUTARLI sonuç verdi.

---

## 6. `git status --short` (son hâl — ağaç mutasyonsuz)

```
 M .claude/workflow/tasks/T-029.md                                   (benim DEĞİL — Orkestratör)
?? .claude/workflow/reviews/T-029-security-tur1.md                    (benim DEĞİL — security tur1)
?? .claude/workflow/reviews/T-029-solid-tur1.md                       (benim DEĞİL — solid tur1)
?? apps/api/src/__tests__/password-policy-evaluation.test.ts          (YENİ — qa tur1)
?? apps/api/src/__tests__/password-policy-guard-fail-open-safety.test.ts (YENİ — qa tur1)
?? apps/api/src/__tests__/rate-limit-guard-order-and-reset-token-query-bypass.test.ts (YENİ — qa tur1)
```

Hiçbir TAKİP EDİLEN üretim dosyasında kalıcı değişiklik YOK — üç mutasyonun
(§3.1-3.3) tamamı `Write` ile BİREBİR geri alındı ve bu komutla doğrulandı.

---

## ÖLÇÜMLER (özet)

```
ÖLÇÜMLER:
  KABUL KRİTERİ EŞLEMESİ: §1 tablosu — 9/9 KARŞILANDI, karşılıksız kriter yok.
  TEST SAYILARI:
    Yeni eklenen (qa tur1): 3 dosya / 20 test (16 + 2 + 2)
    apps/api toplam: 121 dosya / 990 test / 990 PASS / 0 FAIL
    packages/trpc toplam: 17 dosya / 236 test / 236 PASS / 0 FAIL
    packages/integrations toplam: 1 dosya / 7 test / 7 PASS / 0 FAIL
  KOŞTURULAN KOMUTLAR: §5 listesi (komut → exit kodu → özet) — tamamı
    gerçekten koşturuldu, hiçbiri uydurulmadı.
  AC-8/AC-9 görev sayısı drift'i: REGRESYON DEĞİL — turbo --dry=json
    analiziyle 25/13/13 rakamlarının "GERÇEK (NONEXISTENT olmayan) görev"
    tanımıyla BİREBİR türediği gösterildi; test:contract'ın narrow sayısı
    (1→2, PM'in tahmin ettiği metrik) `@arkesoft/integrations`'ın HIBP
    sözleşme testinin T-029'da EKLENMESİYLE doğru; test:isolation'ın 12→13
    farkı `apps/api→@arkesoft/integrations` bağımlılık kenarının T-029'un
    KENDİ commit'inde (fddac44, git log -S ile doğrulandı) EKLENMESİNDEN
    doğan TEK YENİ "gerçek build görevi" — yeni bir tenant-kapsamlı kaynak
    EKLENMEDİ (breach-check modülünde DB/tenant_id erişimi YOK).
```
