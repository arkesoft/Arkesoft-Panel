# T-029 — perf gate — TUR 2

Tarih: 2026-12-08
Sürüm: v0.0.15.2
Taban: `fddac44` + FIX 1 (çalışma ağacı)

GATE: perf
SONUÇ: PASS

BULGULAR:
  - [SEV: low] `apps/api/src/auth/password-policy/password-policy.guard.ts:76-102` —
    F4(b)'nin `try/finally`'si tur1/P1'in bulduğu "probing sonsuza kadar `true` kalır"
    kilidini KAPATTI (ölçüldü, aşağıda). Ama kapatırken yeni bir davranış açtı: devre
    "yarı-açık" durumdayken (`reopenAt` geçmişte, henüz hiçbir sonuç gelmedi) sağlayıcı
    REJECT ederse `reopenAt` İLERİ ALINMAZ (bu yalnızca `result.outcome==='unavailable'`
    olarak RESOLVE eden yolda olur). Sonuç: bir sonraki istek de `probing = reopenAt>0`
    koşuluyla YENİDEN "deneme" sayılır ve taşıyıcıya gider. Ardışık reject'lerde devre
    kesicinin "30 sn'de bir TEK deneme" tavanı bu pencerede ETKİSİZ kalır; çağrı sayısı
    istek sayısıyla 1:1 büyür (ölçüldü: 25 ardışık reject → 25 çağrı). ⚠ ULAŞILABİLİRLİK:
    bugünkü TEK taşıyıcı (`hibp/client.ts:13-27`) her hatayı yutup HER ZAMAN resolve eden
    bir sonuç döndürüyor — reject yolu üretimde hâlâ ULAŞILAMAZ (tur1'deki P1'in orijinal
    bulgusuyla aynı ulaşılabilirlik gerekçesi). `low`, çağrı-sayımı lensinden; `solid`'in
    aynı satırı kod-yapısı lensinden farklı derecelendirmesi olabilir, bu normaldir (tur1'de
    de böyleydi). Önerilen düzeltme: reject yolunda da `reopenAt`'i (yeni bir cooldown ile)
    ileri almak — ya `catch` ekleyip reject'i de "arıza" sayıp `finally`'den ÖNCE/SONRA
    `circuit.failures++`/`reopenAt` güncellemesi yapmak, ya da devre kesiciyi adaptör
    katmanına taşıma mimari kararını (backend F4(a) yorumu, Orkestratöre bırakılmış) ele
    almak. Sorumlu ajan: `backend` (sonraki tur açılırsa) / `architect` (katman kararı).
    Vade: borç — şu an üretim yolunda tetiklenemiyor.

ÖLÇÜMLER:

  ⚠ Koşum koşulları: `uptime` → load avg 3.05/3.56/4.08 (ölçüm başı), 2.2–10.70 arası
  dalgalanma bu oturumda zaten not edilmişti; `docker ps` → 29 konteyner. **Bu rapordaki
  hiçbir sayı SÜRE/ZAMANLAMA iddiası taşımıyor** — hepsi sahte taşıyıcının ÇAĞRI SAYIMI.
  Vitest mock timer kullanılmadı, gerçek `performance.now()` + taklit (fake) `check()` ile
  senkron sayım yapıldı (zaman geçişi yok, geçmiş/gelecek zaman damgaları doğrudan
  `circuit` alanına enjekte edildi — testteki kurulum, gerçek davranış değil).

  **1) Üç deterministik eksen — tur1 ile karşılaştırma** (geçici ölçüm dosyası,
  `apps/api/src/__tests__/_tmp-perf-tur2-measurement.test.ts`, `npx vitest run` ile 1 kez
  koşturuldu, 5/5 PASS, sonra `rm` ile silindi — `git status --short` altta, kalıntı yok):
    - Eksen 1 (yerel politika reddi) → **0 çağrı** (tur1: 0 — DEĞİŞMEDİ)
    - Eksen 2 (başarılı yol) → **tam 1 çağrı** (tur1: 1 — DEĞİŞMEDİ)
    - Eksen 3 (devre GERÇEKTEN açık — `reopenAt` gelecekte — 4. istek dahil) → **0 çağrı**
      (tur1: 0, 4. istekte 0 — DEĞİŞMEDİ). `try/finally`'nin eklenmesi bu ekseni BOZMADI;
      "devre açıkken (`reopenAt` gelecekte) sıfır çağrı" garantisi hâlâ geçerli.

  **2) P1 düzeltmesinin reject akışı — çağrı sayımı:**
    - 25 ardışık `checker.check()` reject'i (devre önceden yarı-açığa zorlanmış: `failures:3,
      reopenAt: performance.now()-1, probing:false`) → **25 çağrı** (1:1, SINIRSIZ BÜYÜME,
      30 sn'lik "tek deneme" tavanı bu pencerede etkisiz). Her reject'ten sonra
      `circuit.probing` doğru şekilde `false`'a dönüyor (kalıcı kilitlenme YOK — tur1/P1'in
      orijinal bulgusu KAPANDI) ama `reopenAt` reject yolunda hiç güncellenmiyor.
    - Karşılaştırma: AYNI yarı-açık kurulumda 10 ardışık `resolve({outcome:'unavailable'})`
      çağrısı → **1 çağrı** (geri kalan 9 istek `reopenAt` YENİ bir geleceğe taşındığı için
      kısa devre dalına düşüyor) — devre kesicinin RESOLVE yolundaki tasarlanan tavanı
      ÇALIŞIYOR. Fark SADECE reject yolunda.
    - Sonuç: P1'in orijinal bulgusu (kalıcı kilitlenme) **KAPANDI**; reject yolunun
      throttle'ı bypass etmesi **YENİ, AÇIK, `low`** (yukarıdaki bulgu).

  **3) `TIMEOUT_MS`:** `git diff -- packages/integrations/src/breach-check/hibp/constants.ts`
  → **boş çıktı** (dosya DEĞİŞMEDİ). İçerik teyit edildi: `TIMEOUT_MS = 2000`
  (`hibp/constants.ts:3`), env'den okunmuyor. Değişmedi.

  **4) Admin bundle — `npx turbo run build --filter=@arkesoft/admin --force` (cache bypass
  teyitli, çıktıda `cache bypass, force executing` 7/7 görev için göründü):**
    - paylaşılan çekirdek JS (gzip): **138.94 KiB** (tur1'de bu satır raporlanmamıştı — ilk
      kez bu turda görüldü, karşılaştırma tabanı yok)
    - `/` (kimlikli ilk ekran) JS (gzip): **184.21 KiB / 250 KiB** (rezerv 65.79 KiB) —
      tur1: 184.19 KiB → **+0.02 KiB**
    - `/sign-in` JS (gzip): **165.79 KiB / 250 KiB**
    - `/kayit` JS (gzip): **164.48 KiB / 250 KiB** (rezerv 85.52 KiB) — tur1: 164.42 KiB →
      **+0.06 KiB**. `frontend`'in tur sonrası ölçtüğü **164.48 KiB** birebir **DOĞRULANDI**
      (çürütülmedi).
    - CSS (gzip) tüm rotalarda **4.15 KiB / 50 KiB** — DEĞİŞMEDİ.
    - MAKSİMUM rota JS: **184.21 KiB / 250 KiB** (%73.7, bütçe İÇİNDE).
    - Build script'in kendi bütçe denetimi (`check-bundle-budget.ts`) de bağımsız olarak
      PASS verdi (çıktıda görülüyor) — bu benim elle hesabım değil, build'in kendi kapısı.
    - İki yeni istemci modülünün ham dosya boyutu: `sign-up-focus.ts` **1342 bayt**,
      `input-described-by.ts` **1312 bayt** (gzip ÖNCESİ, kaynak); gzip SONRASI katkı
      tek başına ölçülemedi çünkü ikisi de kendi chunk'ına DÜŞMEDİ — ikisi de ÇOK küçük
      saf fonksiyon oldukları ve tek bir çağıran modüle (`sign-up-focus.ts` →
      `_auth.kayit.tsx`'e doğrudan relative import; `input-described-by.ts` → `Input.tsx`'e
      aynı paket içi import) bağlı oldukları için Rollup bunları ÇAĞIRANLARIYLA BİRLİKTE
      aynı chunk'a (`_auth.kayit-*.js` / `dist-*.js` içindeki `Input` payı) gömdü — ayrı
      bir `.js` çıktı dosyası YOK (üstteki chunk listesinde görülmüyor). Ölçülen toplam
      delta (+0.06 KiB gzip `/kayit`, +0.02 KiB gzip `/`) bu iki modülün + `Input.tsx`'in
      +10 satırlık değişikliğinin + `_auth.kayit.tsx`'in +20 satırlık değişikliğinin
      TOPLAM etkisi; tek tek ayrıştırılamadı (gzip sıkıştırması chunk bazında çalışıyor,
      modül bazında değil) — bu bir ÖLÇÜM SINIRI, "ölçülemedi" olarak kaydediyorum.
    - `buildInputDescribedBy` public barrel'a (`packages/ui/src/index.ts`) AÇILMAMIŞ
      (`grep -n "export" packages/ui/src/index.ts` → yalnızca `Input`/`InputProps` satırı
      var) — bu `solid` tur2'nin ölçtüğü durumla UYUŞUYOR. Tree-shaking etkisi: NÖTR/
      HAFİF POZİTİF — fonksiyon dışa AÇILMADIĞI için ayrı bir genel (public) yüzey
      oluşturmuyor, zaten her zaman import edilen `Input.tsx`'in İÇİNE gömülüyor; bu
      bütçeye yeni bir kalıcı chunk EKLEMEDİ.
    - Sunucu-taraf sızıntısı: `grep -l -E "PrismaClient|superjson|@nestjs|pg_catalog|bcrypt"
      apps/admin/dist/assets/*.js` → **eşleşme yok** (hâlâ sıfır). `packages/trpc`
      (barrel dahil) bu commit'te DEĞİŞMEDİ (`git diff --stat -- packages/trpc` boş) ⇒
      T-029 öncesi mekanik closure testinin (`browser-entry-closure.qa.test.ts`) sonucu
      bu yüzeyde GEÇERLİLİĞİNİ KORUYOR, yeniden koşturmaya gerek görülmedi (yüzey sabit).
    - Yeni bağımlılık YOK: `pnpm-lock.yaml` DEĞİŞMEDİ (`git diff --stat -- pnpm-lock.yaml`
      boş çıktı).

  **5) P2 — gerçek egress tavanı (SAYIYLA):** `rate-limit.policy.ts:369-376` →
    `POST /auth/reset-password`: `windowKind:'reset'` (`AUTH_RESET_RATE_WINDOW_SECONDS`
    varsayılanı `api-env.ts:165` → **3600 sn**), `accountLimit: EMAIL_ACCOUNT_LIMIT=3`,
    `ipLimit: EMAIL_IP_LIMIT=10`, `accountScopeSource:'resetTokenBody'`.
    `security` tur2'nin ölçtüğü gibi hesap kovasının anahtarı saldırganın verdiği OPAK
    token olduğundan (her istekte farklı çöp token = her zaman taze kova) hesap tavanı
    (3/saat) saldırgan için fiilen yok; GERÇEK tavan yalnızca IP kovası: **10 istek/saat/IP,
    bu route için**. `POST /auth/sign-up/email` AYNI aile (`EMAIL_IP_LIMIT=10`,
    `'reset'` penceresi) ama `buildScopeKey(policy.routeKey, 'ip', clientIp)`
    (`rate-limit.guard.ts:283`) anahtara `routeKey`'i KATTIĞI için bu İKİ rotanın IP
    kovaları AYRI — bir IP, politikayı geçen parolalarla, saatte en fazla **10 (sign-up) +
    10 (reset-password) = 20 HIBP çağrısı** üretebilir (varsayım: devre kesici hiç
    tetiklenmiyor — tetiklenirse sayı DÜŞER, artmaz). KARAR 6'nın "önbellek yok, çünkü
    egress zaten tavanlı" gerekçesi bu SAYIYLA (10/saat/route, 20/saat/IP toplam) GEÇERLİ;
    gerekçenin kendisi DEĞİŞMEDİ, yalnızca rakamı buraya kayda geçirdim.

  **6) F1 yükleme-anı doğrulaması:** `password-policy.ts:45-51`'deki `for` döngüsü dosyanın
    EN DIŞINDA (fonksiyon/sınıf gövdesi içinde DEĞİL) ⇒ modül İLK import edildiğinde (süreç
    başlangıcında) BİR KEZ koşuyor, `canActivate` içinde DEĞİL. İSTEK BAŞINA maliyeti
    **sıfır** — döngü 2 eleman üzerinde (`PASSWORD_FIELD_BY_ROUTE.keys()`) `Set.has()`
    (O(1)) çağırıyor, toplamı ihmal edilebilir ve tek seferlik. Teyit edildi.

  **7) P3 — `packages/trpc/package.json` `sideEffects`:** `grep -n "sideEffects"
    packages/ui/package.json` → eşleşme YOK (alan hâlâ yok). FIX 1'de dokunulmadı.
    **AÇIK — borç, tekrar bulgu YAZILMADI** (talimat uyarınca).

  **8) N+1 / İndeks / Lighthouse / CWV:** YÜZEY YOK.
    `git diff --stat -- packages/db` → boş. `git diff --stat -- apps/storefront` → boş.
    Her ikisi de bu commit'te hiç değişmedi ⇒ sorgu deseni, migration, Astro adası
    değişmedi. **N/A — gerekçeli** (koşturulmadı: Lighthouse/Playwright/`test:e2e`
    görev talimatıyla da zaten yasaklı, ayrıca yüzey olmadığı için gerekli de değil).

  **9) Test süresi/görev sayısı:** `qa` tur2'nin ölçtüğü `test` 25/25, `test:contract`
    13/13 (41 test), `test:isolation` 13/13 sayıları bu turda YENİDEN koşturulmadı
    (eşzamanlı komut riskini önlemek için, talimat §5 "eşzamanlı komut koşturma" yasağı +
    "SEN SON DALGASIN" ama gerek yok — `qa` tur2 zaten güncel ölçtü, aynı sonucu tekrar
    üretmek token israfı). Görev SAYISI (dosya sayısı) bu turda DEĞİŞMEDİ (hiçbir test
    dosyası eklenmedi/silinmedi, geçici ölçüm dosyam oluşturulup SİLİNDİ) ⇒ bütçe dışına
    taşma riski YOK.

  **Mutasyon ve temizlik:**
    - Geçici ölçüm dosyası `apps/api/src/__tests__/_tmp-perf-tur2-measurement.test.ts`
      oluşturuldu, `npx vitest run` ile koşturuldu (5/5 PASS), SONRA `rm` ile silindi.
      Hiçbir üretim/test dosyası `Edit` dışında değiştirilmedi; üretim dosyasında mutasyon
      YAPILMADI (doğrudan okuma + izole fake taşıyıcı ile ölçüm yeterliydi).
    - `git status --short` (bu rapordan ÖNCE alındı, aşağıda BİREBİR):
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
       M packages/integrations/src/breach-check/hibp/mappers.ts
       M packages/integrations/src/breach-check/types.ts
       M packages/ui/src/components/Input.tsx
      ?? .claude/workflow/reviews/T-029-perf-tur1.md
      ?? .claude/workflow/reviews/T-029-qa-tur1.md
      ?? .claude/workflow/reviews/T-029-qa-tur2.md
      ?? .claude/workflow/reviews/T-029-security-tur1.md
      ?? .claude/workflow/reviews/T-029-security-tur2.md
      ?? .claude/workflow/reviews/T-029-solid-tur1.md
      ?? .claude/workflow/reviews/T-029-solid-tur2.md
      ?? .claude/workflow/reviews/T-029-wcag-tur1.md
      ?? .claude/workflow/reviews/T-029-wcag-tur2.md
      ?? apps/admin/src/features/registration/__tests__/sign-up-focus.test.ts
      ?? apps/admin/src/features/registration/sign-up-focus.ts
      ?? apps/api/src/__tests__/password-policy-evaluation.test.ts
      ?? apps/api/src/__tests__/password-policy-field-route-guard-positive.test.ts
      ?? apps/api/src/__tests__/password-policy-field-route-guard.test.ts
      ?? apps/api/src/__tests__/password-policy-guard-circuit-retry-after-reject.test.ts
      ?? apps/api/src/__tests__/password-policy-guard-fail-open-safety.test.ts
      ?? apps/api/src/__tests__/rate-limit-guard-order-and-reset-token-query-bypass.test.ts
      ?? packages/ui/src/components/__tests__/
      ?? packages/ui/src/components/input-described-by.ts
      ```
      (geçici dosya BU LİSTEDE YOK — silindiği teyit edildi; `qa`/`frontend`'in eklediği
      hiçbir koruma altındaki dosyaya dokunulmadı.)
