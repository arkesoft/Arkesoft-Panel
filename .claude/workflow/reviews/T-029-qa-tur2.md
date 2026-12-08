T-029 — qa gate, tur 2 (TAM kapsam)
Tarih: 2026-12-08
Sürüm: v0.0.15.2 (parola politikası + HIBP sızıntı kontrolü)

GATE: qa
SONUÇ: PASS

BULGULAR:

- [SEV: low] `apps/api/src/auth/rate-limit/rate-limit.guard.ts:161-174`
  (`extractResetTokenQueryValue`) — sorgu dizesinde `token` parametresi VAR
  ama BOŞ/yalnızca boşluk (`?token=` veya `?token=%20`) olduğu dal hiçbir
  testte ÖLÇÜLMEDİ (ne mutasyonla ne davranışsal). Fonksiyonun KENDİSİ
  `.trim().min(1)` ile bunu zaten reddediyor (`undefined` döner, hesap
  kapsamı atlanır, IP kapsamı yine uygulanır) — davranış muhtemelen DOĞRU,
  ama PİNLİ DEĞİL. `security` tur2'nin aynı fonksiyon ailesine ("`#` sonrası
  değiştirme", "yapısal hesap kovası tavan yokluğu") verdiği `low` kararla
  AYNI risk sınıfında — yeni bir düzeltme turu AÇMIYOR, borç satırına
  yazılıyor. Önerilen: `rate-limit-guard-order-and-reset-token-query-bypass.test.ts`'e
  `?token=` (boş) ve `?other=1` (token parametresi hiç yok) varyantlarını
  ekleyen iki test — IP kovası 10/saat eşiğine kadar hesap kovasının HİÇ
  artmadığını ölçmek gerekir, bu da testi ağırlaştırır (gerekçe: mevcut
  testler bile 4 istekle sınırlı tutulmuş, 10 istek daha yavaş/riskli).
  Sorumlu: qa (gelecek tur) veya backend. Vade: v0.0.16 borç kaydı.

- [SEV: low] `apps/api/src/__tests__/member-invite-negative.qa.test.ts` —
  `backend`'in bildirdiği tek seferlik tam-süit FAIL'i bu turda
  TEKRARLANAMADI (aşağıdaki ÖLÇÜMLER'de ayrıntı). Nedensel açıklama
  ("davet/Mailpit timing") ne doğrulandı ne çürütüldü — KARARA
  BAĞLANAMADI. ROADMAP borç satırı: gözlenen ~1/N oranının flake sınıfında
  mı yoksa tek seferlik ortam gürültüsünde mi olduğu, AGENT_BASELINE §4
  "ölçüm disiplini" standardıyla (mekanik izolasyon + nedensel açıklama +
  yeterli koşum sayısı — tek koşumla DEĞİL) ileride ölçülmeli. Sorumlu: qa
  (gelecek tur) / devops (yük altında tekrar üretim). Vade: v0.0.16.

ÖLÇÜMLER:

KABUL KRİTERİ EŞLEMESİ (tur 2 yeniden karar):

| AC   | Açıklama (özet)                                                  | Test                                                                                                     | Durum                                                                 |
| ---- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| AC-1 | Politika ihlali → sign-up/email 400, kararlı kod, eksen başına vaka | `password-policy-guard.test.ts`, `password-policy-evaluation.test.ts`, `auth-flow.test.ts`               | GEÇTİ — regresyon yok, `password-policy-guard.test.ts` mesaj güncellemesi pin'i gevşetmedi (DENETLE 1) |
| AC-2 | reset-password AYNI politika, AYNI kod, tek kaynak                | `password-policy-guard.test.ts` ("both routes"), `PASSWORD_FIELD_BY_ROUTE` tek harita                     | GEÇTİ — F1 sonrası TEK kaynak (`password-policy.ts`), mekanik fail-closed doğrulandı (madde 4) |
| AC-3 | Sızmış parola → 400, ayrı kod                                      | `password-policy-guard.test.ts` ("rejects breached…"), `password-breach-telemetry.test.ts`               | GEÇTİ — değişmedi                                                     |
| AC-4 | Ham parola/tam hash ağa gitmez, 5 hex önek, totoloji karşıtı, telemetri | `password-breach-telemetry.test.ts`, `contract.test.ts` (hibp)                                           | GEÇTİ — F3 (discriminated union) tip güvenliğini güçlendirdi, davranış değişmedi |
| AC-5a/5b | fail-open pinli (KARAR-ORK3: makine-okunur gerekçe artık `outcome:'unavailable'` log alanı) | `password-policy-guard.test.ts` ("keeps local checks active…"), `password-policy-guard-circuit-retry-after-reject.test.ts` (YENİ, M4) | GEÇTİ — KARAR-ORK3'e göre doğrulandı (eski `'hibpUnavailable'` metnine göre DEĞİL); M4'ün reject-yolu artık mekanik pinli |
| AC-6 | Loglanmaz                                                           | `password-breach-telemetry.test.ts`, `auth-flow.test.ts` (circuit-open log asserts)                       | GEÇTİ — değişmedi                                                     |
| AC-7 | Aynı sayılar + i18n                                                 | `pnpm test` / `pnpm test:contract` / `pnpm test:isolation` (aşağıda)                                       | GEÇTİ                                                                 |
| AC-8 | Zorunlu kapı yeşil                                                  | `pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm test:contract && pnpm test:isolation`      | GEÇTİ — tamamı yeşil, sayılar aşağıda, regresyon YOK                  |
| AC-9 | İzolasyon yüzeyi büyümez                                            | `pnpm test:isolation` görev sayısı                                                                         | GEÇTİ — 13 görev (tur1 ile AYNI), yeni kiracı kaynağı YOK              |

DENETLE 1 — KARAR: MEŞRU PİN GÜNCELLEMESİ (testin gevşetilmesi DEĞİL).
  - `rate-limit-guard-order-and-reset-token-query-bypass.test.ts`'in "BULGU 2"
    bloğu artık 4. istekte 429 ÜRETİLDİĞİNİ doğruluyor (F5 düzeltmesinden
    SONRA doğru davranış). Mutasyonla ölçüldü: `extractResetTokenScopeValue`
    geçici olarak sorgu-dizesi düşüşünü (query fallback) kaldırınca test
    KIRMIZI oldu (`400` bekleniyordu, `429` beklenen → ters), `Edit` ile
    GERİ ALINDI; `git diff fddac44 -- rate-limit.guard.ts` değişmeden kaldı
    (+50 satır, orijinal FIX1 diff'iyle BİREBİR).
  - "BULGU 1" bloğu (guard SIRASI) AYNI dosyada, AYRI test — bu da
    mutasyonla ölçüldü: `auth.module.ts`'te `rateLimitGuardProvider` ile
    `PasswordPolicyGuard` provider'ının KAYIT SIRASI geçici olarak
    DEĞİŞTİRİLDİ (`PasswordPolicyGuard` ÖNCE), test KIRMIZI oldu (`400`
    bekleniyordu, 4. istek `429` üretmedi), `Edit` ile GERİ ALINDI;
    `git diff --stat -- auth.module.ts` BOŞ (hiç değişmedi).
  - `password-policy-guard.test.ts` (2 yer) ve `auth-flow.test.ts` (1 yer)
    pin güncellemeleri SADECE log `msg` metnini (`'hibpUnavailable'` →
    `'parola sızıntı kontrolü kullanılamıyor'`) takip ediyor — aynı obje
    yapısı (`outcome`, `cause`, `durationMs`, `circuit`) AYNEN pinli
    kalıyor, iddia gücü DÜŞMEDİ (KARAR-ORK3 ile tutarlı).

M4 (devredilmiş `medium`, solid tur2) — PİN YAZILDI VE MUTASYONLA DOĞRULANDI.
  - Yeni dosya: `apps/api/src/__tests__/password-policy-guard-circuit-retry-after-reject.test.ts`
    (2 test). `checker.check(...)` REJECT ettikten SONRA `circuit.probing`
    bayrağının geri alındığını (ikinci `canActivate` çağrısının
    `checker.check(...)`'i YENİDEN çağırabildiğini) ölçer; private `circuit`
    alanı tip-zorlamasıyla "yarı-açık" (`reopenAt` geçmişte) duruma
    getirilerek gerçek 30sn cooldown beklenmeden kurulum yapılır.
  - MUTASYON: `password-policy.guard.ts`'teki `try { ... } finally { ... }`
    bloğu geçici olarak düz `result = await this.checker.check(password)`
    satırına indirildi (finally silindi). Yeni testin HER İKİ vakası
    KIRMIZI oldu: ilk vaka `check` çağrı sayısının 1'de sabit kaldığını
    (2 BEKLENİRKEN), ikinci vaka ikinci reject'in artık reject ETMEDİĞİNİ
    gösterdi. `Edit` ile GERİ ALINDI; `git diff fddac44 -- password-policy.guard.ts`
    tekrar +123/-16 (orijinal FIX1 diff'iyle BİREBİR) oldu.

Q1 (qa tur1'in kendi bulgusu, `?token=` hesap kovası baypası) — BAĞIMSIZ KARAR: KAPANDI.
  DENETLE 1'deki "BULGU 2" mutasyon testi Q1'in AYNI kök nedenini (F5)
  BİREBİR ölçüyor — fix geri alındığında test kırmızı oldu, fix yerindeyken
  yeşil. `security` tur2'nin KAPANDI kararıyla BAĞIMSIZ OLARAK örtüşüyorum.
  Not: `security`'nin yapısal gözlemi (hesap kovası anahtarı saldırganın
  verdiği opak token olduğu için gerçek tavanın YALNIZCA IP kovası olması)
  Q1'in KENDİSİ değil, AYRI bir `low` bulgu — tekrar açılmadı, security
  tur2 raporunda zaten kayıtlı.

F1 (`PASSWORD_FIELD_BY_ROUTE` fail-closed doğrulaması) — İKİ YÖN DE
DOĞRULANDI:
  - NEGATİF (mevcut `password-policy-field-route-guard.test.ts`): `vi.mock`
    ile `AUTH_DELEGATED_PATHS`'ten `POST /auth/reset-password` ÇIKARILINCA
    dinamik `import()` GERÇEKTEN fırlıyor — mutasyonla DOĞRULANDI: modül
    başındaki doğrulama döngüsü geçici olarak yorum satırına indirgendi,
    test KIRMIZI oldu (import artık reject ETMEDİ), `Edit` ile GERİ ALINDI;
    `git diff --stat -- password-policy.ts` yeniden +36 (FIX1 ile BİREBİR).
  - POZİTİF (EKSİKTİ, YENİ yazıldı): `password-policy-field-route-guard-positive.test.ts`
    (1 test) — GERÇEK `AUTH_DELEGATED_PATHS` kümesiyle (sahtelenmeden)
    modülün `import()`'unun REJECT ETMEDİĞİNİ ve `PASSWORD_FIELD_BY_ROUTE`'un
    beklenen iki anahtarı taşıdığını ölçer. Daha önce bu yön yalnızca
    DOLAYLI olarak (diğer ~120 test dosyasının başarıyla koşması) kanıtlanıyordu.

F6/F7 mantık pinleri — YETERLİ, EK SENARYO GEREKMEDİ:
  - `shouldFocusPasswordAfterSignUp`: `SignUpState`'in tip tanımı
    (`passwordError?: true`, `step: 'form' | 'emailPending'`) üzerinden
    olası dalların TAMAMI (form+true / form+undefined×2 varyant /
    emailPending) 4 testle KAPLI — tipin KENDİSİ `passwordError: false`
    literalini TEMSİL ETMİYOR, bu yüzden "sunucu hatası ARDINDAN istemci
    hatası" senaryosu tip düzeyinde zaten imkânsız (eksik değil, erişilemez
    dal).
  - `buildInputDescribedBy`: 2x2 doğruluk tablosunun (hasError × describedBy
    var/yok) DÖRT dalı + bir regresyon kilidi = 5 test. `errorId`'nin boş
    string olabileceği teorik dal (`Input.tsx`'te `errorId` HER ZAMAN
    `${inputId}-error`, asla boş) saf fonksiyonun erişilemez bir savunma
    dalı — gerçek çağrı yolundan ULAŞILAMIYOR, test yazılmadı (düşük değer).

YENİ KAPATILAN BOŞLUK (DoD madde 8) — `extractPasswordFromBody`'nin
`'newPassword'` dalının fail-open güvenliği reset-password rotasında HİÇ
ölçülmüyordu (sadece sign-up/email tarafı ölçülüyordu,
`password-policy-guard-fail-open-safety.test.ts`). İKİ test eklendi (aynı
qa-sahipli dosyaya): `newPassword` SAYI / EKSİK → Better Auth'un KENDİ
`z.string()` şeması (body şeması, token doğrulamasından ÖNCE değerlendirilir,
`api/routes/password.mjs:134` ÖLÇÜLDÜ) 400 VALIDATION_ERROR ile reddediyor,
guard'ın fail-open'ı burada da sömürülebilir DEĞİL.

TEST SAYILARI:
  - Bu turda YENİ eklenen dosyalar: 2
    (`password-policy-guard-circuit-retry-after-reject.test.ts` — 2 test,
    `password-policy-field-route-guard-positive.test.ts` — 1 test)
  - Bu turda GENİŞLETİLEN dosya: 1
    (`password-policy-guard-fail-open-safety.test.ts` — 2 → 4 test)
  - `pnpm test` (kök, turbo): **25 görev, 25 başarılı**; `@arkesoft/api` paketi
    tek başına **124 test dosyası / 996 test, hepsi geçti** (0 başarısız).
    Yeni/genişletilmiş dosyalarım bu koşuma dahil (`password-policy-guard-circuit-
    retry-after-reject.test.ts` ve `password-policy-field-route-guard-positive.test.ts`
    listede ✓ görüldü).
  - `pnpm test:contract`: **13 görev, 13 başarılı** — `@arkesoft/integrations`
    7 test (`hibp/contract.test.ts`), `@arkesoft/trpc` 34 test
    (`contract-surface.test.ts`, "Type Errors: no errors"). Tur1 ile
    BİREBİR aynı sayı (41 test) — regresyon YOK.
  - `pnpm test:isolation`: **13 görev, 13 başarılı** (`@arkesoft/api` tek
    başına 6 dosya / 31 test, hepsi geçti). Görev sayısı tur1 ile AYNI (13)
    — AC-9 doğrulandı, yeni tenant izolasyon yüzeyi YOK.
  - Mutasyon turları (bu gate'te, hepsi `Edit` ile geri alındı):
    1. F5 query-fallback kaldırma → BULGU2 testi kırmızı → geri alındı.
    2. Guard sırası (auth.module.ts providers) tersine çevirme → BULGU1
       testi kırmızı → geri alındı.
    3. `try/finally` (F4b) kaldırma → yeni M4 testlerinin HER İKİSİ kırmızı
       → geri alındı.
    4. `PASSWORD_FIELD_BY_ROUTE` modül-yükleme doğrulama döngüsü kaldırma →
       mevcut negatif test kırmızı → geri alındı.
    Dördünde de `git diff fddac44 -- <dosya>` mutasyon ÖNCESİ/SONRASI
    BİREBİR aynı kaldı (satır sayıları: rate-limit.guard.ts +50,
    password-policy.guard.ts +123/-16, password-policy.ts +36,
    auth.module.ts değişmedi/0).

KOŞTURULAN KOMUTLAR:
  - `npx vitest run <hedef dosya>` (apps/api dizininden, TEK dosya/birkaç
    dosya) — DENETLE 1, M4, F1 doğrulamaları için tekrar tekrar (mutasyon
    öncesi/sonrası), hepsi raporda anlatıldığı gibi.
  - `pnpm lint` → exit 0, 26 görev / 26 başarılı (yalnızca `@arkesoft/api`
    cache miss, diğerleri cache hit — yeni test dosyalarım `api` paketinde,
    tutarlı).
  - `pnpm typecheck` → exit 0, 26 görev / 26 başarılı (`@arkesoft/api`
    cache miss, fresh execute).
  - `pnpm build` → exit 0, 15 görev / 15 başarılı, bundle bütçesi aşımı YOK.
  - `pnpm test` → exit 0, 25 görev / 25 başarılı (arka planda koşturuldu,
    ~2dk52sn; `@arkesoft/api` 124 dosya/996 test, 167.87s).
  - `pnpm test:contract` → exit 0, 13 görev / 13 başarılı, 842ms (2 görev
    "cache bypass, force executing" — integrations ve trpc, STALE CACHE
    DEĞİL).
  - `pnpm test:isolation` → exit 0, 13 görev / 13 başarılı, 14.27s.
  - `npx prettier --check` / `--write` → YALNIZCA kendi yazdığım 2 yeni test
    dosyasında (`--write`, format düzeltildi, sonra `--check` ile
    doğrulandı) + kendi rapor dosyamda (aşağıda).

KOŞUM KOŞULLARI (AGENT_BASELINE §4 ders 2 gereği):
  - Konteyner sayısı: 29 (sabit, oturum boyunca).
  - Load average (uptime, 1/5/15dk), oturum boyunca örneklenen değerler:
    5.04/4.85/5.05 (başlangıç) → 2.73/4.16/4.56 → 6.22/4.76/4.75 (en
    yüksek örnek). Tek bir "sakin makine" ölçümü DEĞİL — orta-yüksek yük
    aralığında dalgalanan bir pencerede koşturuldu; `member-invite-negative`
    gözlemi için bu YETERLİ sayıda tekrar DEĞİL (tek koşum), bu yüzden
    yukarıda "karara bağlanamadı" yazıldı.
  - Turbo önbellek durumu her komutta AYRICA doğrulandı (yukarıdaki
    KOŞTURULAN KOMUTLAR); `@arkesoft/api`'nin lint/typecheck/test görevleri
    tutarlı biçimde "cache miss"/taze koşum; `test:contract`'ta integrations
    ve trpc AÇIKÇA "cache bypass, force executing" gösterdi (sahte yeşil
    DEĞİL).
  - `pnpm test` ile `pnpm test:isolation` SIRAYLA (önce test'in arka plan
    görevi TAMAMLANDIĞI bildirimi alındıktan SONRA test:isolation)
    koşturuldu — eşzamanlı koşum YOK.

GİT DURUMU (mutasyonlar sonrası, üretim kodunda kalıcı değişiklik YOK):

```
 M .claude/workflow/tasks/T-029.md                                  (Orkestratör'ün — bana ait değil)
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
?? .claude/workflow/reviews/T-029-perf-tur1.md
?? .claude/workflow/reviews/T-029-qa-tur1.md
?? .claude/workflow/reviews/T-029-qa-tur2.md                        (bu dosya)
?? .claude/workflow/reviews/T-029-security-tur1.md
?? .claude/workflow/reviews/T-029-security-tur2.md
?? .claude/workflow/reviews/T-029-solid-tur1.md
?? .claude/workflow/reviews/T-029-solid-tur2.md
?? .claude/workflow/reviews/T-029-wcag-tur1.md
?? apps/admin/src/features/registration/__tests__/sign-up-focus.test.ts
?? apps/admin/src/features/registration/sign-up-focus.ts
?? apps/api/src/__tests__/password-policy-evaluation.test.ts
?? apps/api/src/__tests__/password-policy-field-route-guard-positive.test.ts  (YENİ, qa tur2)
?? apps/api/src/__tests__/password-policy-field-route-guard.test.ts
?? apps/api/src/__tests__/password-policy-guard-circuit-retry-after-reject.test.ts  (YENİ, qa tur2)
?? apps/api/src/__tests__/password-policy-guard-fail-open-safety.test.ts (qa tur2'de 2 test eklendi)
?? apps/api/src/__tests__/rate-limit-guard-order-and-reset-token-query-bypass.test.ts
?? packages/ui/src/components/__tests__/
?? packages/ui/src/components/input-described-by.ts
```

Üretim dosyalarında (`rate-limit.guard.ts`, `password-policy.guard.ts`,
`password-policy.ts`, `auth.module.ts`) BAŞLANGIÇ (FIX1) diff'inden FARKLI
hiçbir satır YOK — tüm mutasyonlar `Edit` ile geri alındı, `git diff fddac44`
her birinde orijinal FIX1 boyutuna (sırasıyla +50, +123/-16, +36, 0) döndü.
