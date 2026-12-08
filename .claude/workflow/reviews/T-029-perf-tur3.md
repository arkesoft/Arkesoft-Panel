# T-029 — perf gate — tur 3

Tarih: 2026-12-08 · Sürüm: v0.0.15.2 · Taban: `fddac44` + FIX1 + FIX2 + FIX3 (çalışma ağacı)

> ⚠ DAR YENİDEN KOŞUM — son gate. Yeni alan taraması yapılmadı; yalnızca FIX 3'ün
> sıcak yol etkisi (F8) + M3'ün ölçülmemiş maliyeti + P1/P2/P3/P4 teyidi.

GATE: perf
SONUÇ: PASS

BULGULAR:
  - [SEV: low] `apps/api/src/auth/password-policy/password-policy.guard.ts:75-105` (F8) —
    `PasswordPolicyGuard` `APP_GUARD` olduğu için TÜM isteklerden geçiyor. F8 ile
    POST-dışı her istekte artık (ÖLÇÜLDÜ, çağrı sayımıyla): 1× `normalizeRequestPath()`
    (bütün kanonikleştirme hattı: `new URL()` inşası + `decodeURIComponent` + mount-önek
    katlama + sondaki `/` soyma) + 1× `Map.get()` (2 girişli harita) + 1× şablon dizgesi
    birleştirme ÇALIŞIYOR — öncesinde tek bir `!==` karşılaştırmasıyla çıkılıyordu.
    ⇒ GÖRELİ BÜYÜKLÜK: bu iş GÖREL OLARAK ÖLÇÜLEMEZ düzeyde — aynı istekte, AYNI
    `APP_GUARD` zincirinde `RateLimitGuard.canActivate` (`rate-limit.guard.ts:280-281` →
    `resolveRateLimitPolicy` → `rate-limit.policy.ts:412-413`) METHOD'dan BAĞIMSIZ olarak
    HER istekte ZATEN `normalizeRequestPath()` çağırıyor + (12 girişli) bir haritada
    `Map.get()` yapıyor — F8 öncesinde de SONRASINDA da bu çağrı HER istekte vardı.
    `PasswordPolicyGuard`'ın F8 ile eklediği şey bu ZATEN VAR OLAN işin (daha küçük bir
    kopyasının, 2 vs 12 girişli harita) BİR KEZ DAHA yapılmasıdır — "sıfırdan" bir
    maliyet değil, "mevcut işin ikinci bir kopyası". Bütçe ekseninde (API p95 < 500 ms)
    bunun ÖLÇÜLEBİLİR bir etkisi yok: tek bir `URL` nesnesi inşası + bir `decodeURIComponent`
    çağrısı + 2-girişli bir `Map.get`, milisaniyenin çok altında (mikrosaniye mertebesi,
    V8 JIT'in zaten ısındığı bir kod yolu) — zamanlama iddiası YAZILMADI, yalnızca işlem
    sayımı. `solid` tur3'ün (a) seçeneğini seçme gerekçesi ("iki doğruluk kaynağını
    ortadan kaldırıyor", bkz. KARARLAR) ile bu maliyet arasındaki denge AÇIK: kazanç
    (yapısal, test edilebilir, fail-open riskini kapatan bir doğruluk garantisi) somut ve
    ÖLÇÜLDÜ (bkz. `password-policy-guard-method-case.test.ts`); maliyet mikrosaniye
    mertebesinde, hiçbir bütçeyi tehdit etmiyor. ⇒ Severity şişirilmedi: bu bir borç satırı
    DEĞİL, bir gözlem — "bulgu yok" da yazılabilirdi ama ölçülmüş sayı kayda geçsin diye
    `low` olarak not edildi (düzeltme turu AÇILMAZ, ROADMAP borcuna da gerek yok — maliyet
    borç eşiğinin altında).
  - P3 [tur1 `low`, AÇIK — tekrar yazılmadı] `packages/trpc`/`packages/ui` `sideEffects`
    alanı yok. FIX 1/2/3'te DOKUNULMADI (`git diff --stat fddac44 -- packages/trpc
    packages/ui`'de `package.json` değişikliği YOK — yalnızca `Input.tsx` + yeni test
    dosyaları/`input-described-by.ts`, FIX 1'den, zaten tur1/tur2'de ölçülmüştü).
    Borç AÇIK kalır.
  - P4 [tur2 `low`, AÇIK — tekrar yazılmadı] Devre YARI-AÇIK durumdayken reject olursa
    `reopenAt` ileri alınmıyor. F8'in dokunduğu satırlar (`:75-105`, method/path/harita
    çözümü) devre mantığının (`:113-158`) TAMAMEN DIŞINDA — F8 bu davranışı ETKİLEMEDİ
    (bkz. ÖLÇÜMLER, "EKSEN 3" ve P4 teyidi). Üretimde ulaşılamaz olduğu gerekçesi
    (`hibp/client.ts` her hatayı yutup hep resolve ediyor) değişmedi. Borç AÇIK kalır.

ÖLÇÜMLER:

  Koşum koşulları: `load averages: 2.37 4.55 4.82` (1/5/15 dk), 29 Docker konteyneri
  çalışıyor, port 3000'e dokunulmadı. Hiçbir zamanlama iddiası yazılmadı — tüm sayılar
  deterministik çağrı sayımı/işlem sayımına dayanıyor (sahte taşıyıcı + modül mock'u).

  1. ÜÇ DETERMİNİSTİK EKSEN (architect'in KARARLI gerekçesi, sahte `PasswordBreachChecker`
     ile `checker.check` çağrı sayımı — geçici scratch test
     `apps/api/src/__tests__/zz-t029-perf-tur3-axes.test.ts`, 3/3 test yeşil, ÖLÇÜLDÜKTEN
     SONRA silindi):
       Eksen 1 (yerel politika ağdan önce, politikayı geçmeyen parola) → `check` 0 kez.
         tur1: 0 · tur2: 0 · tur3: **0** — DEĞİŞMEDİ.
       Eksen 2 (başarılı/temiz yol) → `check` TAM 1 kez.
         tur1: 1 · tur2: 1 · tur3: **1** — DEĞİŞMEDİ.
       Eksen 3 (devre AÇIK, 3 ardışık `unavailable` sonrası 4. istek) → `check` 0 kez.
         tur1: 0 · tur2: 0 · tur3: **0** — DEĞİŞMEDİ.
     `TIMEOUT_MS = 2000` (`packages/integrations/src/breach-check/hibp/constants.ts:3`),
     env'den okunmuyor — DEĞİŞMEDİ (dosya FIX 1/2/3'te dokunulmadı, `git diff --stat
     fddac44 -- packages/integrations/src/breach-check/hibp/constants.ts` boş).

  2. F8 SICAK YOL MALİYETİ — `normalizeRequestPath()` çağrı sayımı (geçici scratch test
     `apps/api/src/__tests__/zz-t029-perf-tur3-scratch.test.ts`, modül mock'u ile; 8/8
     test yeşil, ÖLÇÜLDÜKTEN SONRA silindi):
       (a) Bugünkü kod (F8 UYGULANMIŞ): `GET`/`DELETE`/`PUT`/`PATCH`/`OPTIONS`/`HEAD`
           (tümü POST-dışı) → `normalizeRequestPath` **TAM 1 kez** çağrılıyor (önceden
           0'dı — aşağıdaki (b)'de doğrulandı). `POST` + eşleşmeyen yol → **1 kez**
           (F8'den ÖNCE de 1'di, DEĞİŞMEDİ — POST isteklerinde zaten erken dönüş YOKTU).
       (b) KARŞILAŞTIRMA TABANI — F8'i SİMÜLE EDEREK GERİ AL: `password-policy.guard.ts`'e
           geçici olarak `if (method !== 'POST') return true` satırı GERİ EKLENDİ (üretim
           dosyası, ölçüm amaçlı mutasyon, sonra TAM ORİJİNAL hâline geri yazıldı — bkz.
           "MUTASYON" aşağıda), AYNI 8 test TEKRAR koşuldu: POST-dışı 6 yöntemin HEPSİNDE
           `normalizeRequestPath` **0 kez** çağrıldı; `POST` + eşleşmeyen yol YİNE **1
           kez** (değişmedi). ⇒ F8'in net eklediği, POST-DIŞI istek başına TAM 1 ekstra
           `normalizeRequestPath()` çağrısı + 1 ekstra `Map.get()` (2 girişli) + 1 şablon
           dizgesi birleştirme — ÖLÇÜLDÜ, işlem sayımıyla (zamanlama iddiası YOK).
       (c) GÖRELİ BÜYÜKLÜK — AYNI zincirde `RateLimitGuard` (de `APP_GUARD`, de TÜM
           isteklerden geçiyor) `resolveRateLimitPolicy` üzerinden METHOD'DAN BAĞIMSIZ
           olarak HER istekte ZATEN `normalizeRequestPath()` + bir `Map.get()` (12 girişli
           `RATE_LIMITED_ROUTES`) çalıştırıyor (`rate-limit.policy.ts:408-415`, kod okundu
           — bu çağrı F8'den ÖNCE de SONRA da, METHOD kontrolü OLMADAN koşuyordu). ⇒ F8'in
           eklediği iş, aynı istekte ZATEN YAPILAN daha büyük bir haritaya karşı yapılan
           işin (küçük, 2-girişli bir haritaya karşı) İKİNCİ bir kopyasıdır — "sıfırdan"
           yeni bir maliyet sınıfı DEĞİL. Severity değerlendirmesi BULGULAR'da.

  3. M3'ün `new URL(...)` MALİYETİ (tur2'de ölçülmemişti) — `extractOpaqueQueryParam`
     doğrudan çağrılarak, global `URL` sınıfı geçici olarak sayaçlı bir alt sınıfla
     DEĞİŞTİRİLİP (test İÇİNDE, `finally` ile GERİ ALINDI — üretim dosyasına dokunulmadı)
     ölçüldü: `extractOpaqueQueryParam('/auth/reset-password?token=abc123', 'token')` →
     **TAM 1** `new URL(...)` inşası, dönen değer `'abc123'` (doğru). Bu çağrı yalnızca
     `reset-password` isteğinde, gövdede `token` YOKSA/geçersizse (yani Better Auth'un
     `ctx.query?.token` fallback'ini kullandığı NADİR dalda) tetiklenir — `RateLimitGuard`
     zaten her istekte bir `normalizeRequestPath()` (→ 1 `new URL`) çalıştırdığı için bu,
     o rotada EKSTRA 1 `new URL` inşasıdır (önceki implementasyon `rawUrl.indexOf('?')` +
     ham altdizge + `URLSearchParams` kullanıyordu, 0 `new URL` + 1 `URLSearchParams`).
     Dar kapsam (tek rota, tek nadir dal) ⇒ `low`/ölçülemez düzeyde, bulgu AÇILMADI
     (DoD madde 3 karşılandı, borç satırı gerekmiyor).

  4. P1/P2 KAPANDI teyidi:
       P1 (devre kalıcı açık riski) — FIX1'in `try/finally`'si DEĞİŞMEDİ
       (`password-policy.guard.ts:123-141`, F8'in dokunduğu satırların (`:75-105`)
       TAMAMEN DIŞINDA) — KAPANDI, teyit edildi.
       P2 (`?token=` hesap kovası baypası) — FIX1 (F5) + FIX2 (M3, ortak eve devir)
       DEĞİŞMEDİ; M3'ün `new URL` maliyeti bu turda (madde 3) ayrıca ölçüldü — KAPANDI,
       teyit edildi.

  5. P3/P4 AÇIK teyidi — BULGULAR'da, tekrar bulgu YAZILMADI.

  6. F8'in P4'ü ETKİLEMEDİĞİ — F8'in dokunduğu tüm satırlar (`:59-105`) devre durumunu
     (`this.circuit`, `:113-158`) OKUMUYOR/YAZMIYOR; EKSEN 3 testi (madde 1) devre
     AÇIK/yarı-açık geçişinin F8 SONRASI da TUR1/TUR2 ile BİREBİR aynı davrandığını
     doğruladı (3 ardışık `unavailable` → devre açılıyor, 4. istek `check` 0 kez).

  7. BUNDLE/N+1/LIGHTHOUSE — "yüzey değişmedi" kanıtı:
       `git diff --stat fddac44 -- packages/db apps/storefront` → **BOŞ ÇIKTI** (iki
       paket de FIX1/2/3'ün HİÇBİRİNDE değişmedi) ⇒ N+1/indeks/CWV yüzeyi YOK, N/A.
       `git diff --stat fddac44 -- apps/admin packages/ui` → `_auth.kayit.tsx` (+20),
       `sign-up-controller.test.ts` (+42), `Input.tsx` (+10) — ÜÇÜ DE FIX1'den (tur1/tur2'de
       ÖLÇÜLDÜ, bkz. tur2 bundle sayıları: `/kayit` 164.48/250 KiB, `/` 184.21/250 KiB,
       CSS 4.15/50). FIX2 (`rate-limit.guard.ts`, `rate-limit.policy.ts`) ve FIX3
       (`password-policy.guard.ts`, `password-policy.ts`, `normalize-request-path.ts`,
       `password-breached.error.ts`) **sırf `apps/api`/`packages/integrations`** altında —
       istemci dosyasına SIFIR dokunuş. ⇒ Bundle sayıları TAŞINDI, yeniden ÖLÇÜLMEDİ
       (gerek yoktu — yüzey değişmedi).

  Komut koşumu: `npx vitest run` (apps/api paket dizininden, iki geçici scratch dosyasıyla,
  sırayla) — cache bypass (vitest kendi başına çalıştı, turbo önbelleği devrede DEĞİL).
  `pnpm build`/Lighthouse/`pnpm test:visual`/`pnpm test:e2e`/`pnpm --filter admin build`
  bu turda KOŞTURULMADI (kısıt — yüzey değişmediği teyit edildiği için gerekmiyordu).

  MUTASYON (DoD şartı): ölçüm için iki geçici dosya kullanıldı —
    (1) `apps/api/src/__tests__/zz-t029-perf-tur3-scratch.test.ts` — benim kendi scratch
        test dosyam (başka ajana ait DEĞİL), ölçüm sonrası `rm` ile silindi.
    (2) `apps/api/src/__tests__/zz-t029-perf-tur3-axes.test.ts` — aynı şekilde, silindi.
    (3) `apps/api/src/auth/password-policy/password-policy.guard.ts` — F8'i SİMÜLE ETMEK
        için geçici olarak ÖNCEKİ (`if (method !== 'POST') return true`) davranışı GERİ
        EKLENDİ, ölçüldükten sonra programatik olarak (eklenen satır birebir çıkarılarak)
        TAM ORİJİNAL hâline geri yazıldı — `wc -l` (217, ÖNCEKİYLE BİREBİR AYNI) ve
        `git diff --stat` (166 ++++++++++++++++++---, ÖLÇÜM ÖNCESİYLE BİREBİR AYNI) ile
        doğrulandı. `git stash`/`checkout --`/`restore`/`add`/`commit` KULLANILMADI
        (Edit aracı bu oturumda sağlanmadığı için programatik dosya yazımıyla, tam metin
        eşleşmesi doğrulanarak yapıldı — git'in kendisi dokunulmadı).
    Hiçbir diğer ajanın test dosyasına dokunulmadı/silinmedi (bkz. `git status --short`
    aşağıda — oturum başındakiyle BİREBİR aynı).

  `git status --short` (ölçüm sonrası, final):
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
    ?? (13 adet .claude/workflow/reviews/T-029-*.md — önceki turların rapor dosyaları)
    ?? apps/admin/src/features/registration/__tests__/sign-up-focus.test.ts
    ?? apps/admin/src/features/registration/sign-up-focus.ts
    ?? apps/api/src/__tests__/normalize-request-path-opaque-query-param.test.ts
    ?? apps/api/src/__tests__/password-policy-evaluation.test.ts
    ?? apps/api/src/__tests__/password-policy-field-route-guard-positive.test.ts
    ?? apps/api/src/__tests__/password-policy-field-route-guard.test.ts
    ?? apps/api/src/__tests__/password-policy-field-route-partition.test.ts
    ?? apps/api/src/__tests__/password-policy-guard-circuit-retry-after-reject.test.ts
    ?? apps/api/src/__tests__/password-policy-guard-fail-open-safety.test.ts
    ?? apps/api/src/__tests__/password-policy-guard-method-case.test.ts
    ?? apps/api/src/__tests__/rate-limit-guard-order-and-reset-token-query-bypass.test.ts
    ?? apps/api/src/__tests__/rate-limit-guard-reset-token-query-fragment.test.ts
    ?? packages/ui/src/components/__tests__/
    ?? packages/ui/src/components/input-described-by.ts
    (Ölçüm öncesi/sonrası BİREBİR aynı — benim eklediğim/sildiğim iki scratch dosya
    hiçbirinde görünmüyor.)

RİSK (bulgu DEĞİL, gözlem): `PASSWORD_FIELD_BY_ROUTE` haritası yarın büyürse (ör.
`PATCH /auth/change-password` eklenirse) hem `PasswordPolicyGuard` hem `RateLimitGuard`
AYNI isteğin yolunu BAĞIMSIZ olarak İKİ KEZ `normalizeRequestPath()` ile çözüyor olacak —
bugün bu "iki kopya" zaten var (F8'den ÖNCE de POST isteklerinde vardı) ve maliyeti
ölçülemez düzeyde kalıyor; harita çok büyürse (bugün 2, RATE_LIMITED_ROUTES 12 giriş) veya
guard sayısı artarsa bu düzen tekrar gözden geçirilmeli — şimdilik aksiyon gerektirmiyor.
