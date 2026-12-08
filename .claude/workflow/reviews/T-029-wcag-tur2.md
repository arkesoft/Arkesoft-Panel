# T-029 — wcag gate — tur 2

**Tarih:** 2026-12-08
**Sürüm:** v0.0.15.2 — "Zayıf veya sızmış parolalarla hesap açılmasın/parola değiştirilmesin."
**Denetlenen yüzey:** FIX 1'in dokunduğu WCAG yüzeyi — `apps/admin/src/routes/_auth.kayit.tsx`,
`packages/ui/src/components/Input.tsx`, YENİ `apps/admin/src/features/registration/sign-up-focus.ts`,
YENİ `packages/ui/src/components/input-described-by.ts`, `sign-up-controller.ts` (okuma amaçlı,
üretim kodu değişmedi) — TAM yeniden denetim (tur 1 FAIL verdi, kural gereği).

GATE: wcag
SONUÇ: PASS

## BULGULAR

BULGULAR: yok

(Tur 1'in `high` ve `medium` bulguları aşağıdaki DAVRANIŞSAL ölçümle KAPANDI kabul edildi —
bkz. "TUR 1 BULGULARININ KAPANIŞ DURUMU". Tur 1'in `low`'u hâlâ AÇIK ama talimat gereği
bulgu olarak tekrar yazılmadı, borç kaydı olarak aşağıda not edildi. Bu turda yeni
`critical`/`high`/`medium`/`low` bulgu üretmedi.)

## TUR 1 BULGULARININ KAPANIŞ DURUMU (kendi ölçümüm, FIX 1'in iddiasına değil)

### W1 [tur1: high] → **KAPANDI**

Yöntem: tur 1'de kullanılan AYNI prob tekniği (geçici Playwright + `@axe-core/playwright`,
`page.route` ile `/auth/sign-up/email` mocklanarak — SIFIR gerçek ağ çağrısı, AC18 bütçesine
katkı **0**), aynı eksenlerde ÖNCE/SONRA karşılaştırması:

| Eksen | TUR 1 (önce) | TUR 2 (şimdi, ÖLÇÜLDÜ) |
| --- | --- | --- |
| `document.activeElement` (PASSWORD_BREACHED sonrası) | `<body>` | `<input name="password">` |
| `document.activeElement` (PASSWORD_POLICY_NOT_MET sonrası) | ölçülmedi (tur1 kapsamına girmemişti — aynı bayrak) | `<input name="password">` |
| canlı bölge (`role="alert"`) sayısı | 0 | 0 (YOK — ama artık GEREKMİYOR, bkz. aşağı) |
| `aria-invalid` | — (odak hiç gelmiyordu) | `"true"` |
| `aria-describedby` çözülmüş metin (PASSWORD_BREACHED) | — | `"Bu şifre daha önce bir veri sızıntısında ortaya çıkmış. Lütfen başka bir şifre seçin." + "12–128 karakter arasında olmalı...En az 3 farklı karakter türü içermeli..."` (HATA ÖNCE, kural SONRA) |
| `aria-describedby` çözülmüş metin (PASSWORD_POLICY_NOT_MET) | — | `"Şifren bu kuralları karşılamıyor. Kuralları gözden geçirip şifreni güncelle." + "12–128 karakter..."` (HATA ÖNCE) |

4.1.3 Status Messages artık `role="alert"` İLE DEĞİL, **odak hareketi + erişilebilir açıklama**
yoluyla karşılanıyor (WCAG'ın kendi tekniği G84/odak-tabanlı duyuru — ayrı bir canlı bölge ZORUNLU
DEĞİL, odağın kendisi + `aria-describedby` zinciri yeterli, `_auth.kayit.tsx` dosya başı yorumunun
gerekçesiyle TUTARLI). 3.3.1 Error Identification artık ekran okuyucu kullanıcısı için de
karşılanıyor: odak alana gelir gelmez erişilebilir ad ("Şifre") + `aria-invalid` + hatanın KENDİSİ
(ÖNCE) okunuyor.

**(d) ekseni — programatik odağın KENDİSİ yeni bir WCAG sorunu üretmiyor mu:**

- **3.2.2 On Input / beklenmeyen bağlam değişikliği:** YOK — `page.url()` submit sonrası
  `http://panel.arkesoft.localhost:5173/kayit` (DEĞİŞMEDİ), yeni pencere/sekme/navigasyon yok,
  yalnızca aynı formun içinde odak taşındı.
- **Klavye tuzağı:** YOK — odak taşındıktan sonra `Tab` basıldığında odak beklenen sıradaki alana
  (`passwordConfirm`) geçti (ÖLÇÜLDÜ: `{"tag":"INPUT","name":"passwordConfirm"}`).
- **2.4.11 Focus Not Obscured:** odaklanan alanın `getBoundingClientRect()`'i
  (`top:294.5, bottom:338.5, left:473, right:807`) 1280×800 görünüm alanının TAMAMEN içinde;
  sayfada sabit/sticky bir üst/alt bilgi YOK (kod okuması, `_auth.kayit.tsx` — `fixed`/`sticky`
  sınıfı sıfır eşleşme) ⇒ hiçbir şey odağı örtmüyor.
- **2.4.7 odak göstergesi görünürlüğü:** odaklanan input'un `getComputedStyle().boxShadow`'u
  `"...rgb(255,255,255) 0 0 0 2px, rgb(37,99,235) 0 0 0 4px..."` — bu `focus-visible:ring-2`
  Tailwind sınıfının ÜRETTİĞİ görünür halka (`outlineStyle:"none"` ama EŞDEĞERİ var — `outline`
  silinmiş, YERİNE `box-shadow` halkası konmuş, CLAUDE.md §4 ihlali DEĞİL). ÖNEMLİ ÖLÇÜM:
  bu halka **programatik `setFocus()` çağrısında da** (klavye değil, react-hook-form'un `ref.focus()`'u)
  görünür çıktı — Chromium'un metin girişleri için `:focus-visible` sezgisi klavye/script ayrımı
  yapmıyor, halka her koşulda render ediliyor.
- **Kural listesi düşüyor mu:** HAYIR — `aria-describedby` her iki id'yi de (hata + kural bloğu)
  taşıyor, kural bloğu `<ul>` koşulsuz render edilmeye devam ediyor (DOM'da hâlâ var, kaybolmadı).

**Senkronizasyon/yarış ekseni (ekstra ölçüm, görev tanımının "race" riskini doğrudan test eder):**
`setFocus('password')`'ün React'in commit'inden ÖNCE DOM'u "yanlış" durumda (eski/hatasız
`aria-describedby`) odaklayıp odaklama SONRASINDA attribute'ların "geç" güncellenmesi riskini
AYRI bir prob ile ölçtüm (3 zaman noktası: ağ yanıtı anı, bir `requestAnimationFrame` sonrası, +50ms):

```
t=0ms  (ağ yanıtı anı):     activeElement = BODY   (henüz taşınmadı — React/controller zinciri sürüyor)
t=1raf (bir çerçeve sonra): activeElement = INPUT, aria-describedby ZATEN "<errorId> <requirementsId>" sırasıyla ÇÖZÜLMÜŞ
t=+50ms:                    aynı (kararlı)
```

Sonuç: odak ile doğru `aria-describedby` DEĞERİ AYNI ANDA/BİRLİKTE DOM'a yazılıyor — focus hiçbir
ara karede "eski/yanlış açıklamalı" bir inputa düşmüyor. Bu, görevin işaret ettiği "DOM kablajı
test dışı kalıyor" riskinin somut karşılığıydı ve TEMİZ çıktı.

⇒ **W1: KAPANDI.** Dört eksenin (a/b/c/d) hepsi ölçüldü, hiçbiri ihlal taşımıyor.

### W2 [tur1: medium] → **KAPANDI**

Gerçek `aria-describedby` DEĞERİ ÖLÇÜLDÜ (tur 1'de tersini ölçmüştüm):

- **Hata YOKKEN** (boş hâl, `/kayit` ilk yüklenme): `aria-describedby="_r_0_"` — TEK id, kural
  bloğuna işaret ediyor, ölü/boş referans YOK (`_r_0_` gerçekten var ve kural metnini taşıyor).
- **Hata VARKEN** (istemci politika hatası VE her iki sunucu hatası — üçü de ÖLÇÜLDÜ):
  `aria-describedby="_r_2_-error _r_0_"` — **ÖNCE hata id'si, SONRA kural bloğu id'si.**
  `docs/ux/T-029`'un "önce hata, sonra kural bloğu" kararıyla artık TUTARLI (tur 1'de tersiydi).

⇒ **W2: KAPANDI.**

### W3 [tur1: low — borç] → **AÇIK** (teyit edildi, bulgu olarak TEKRAR YAZILMADI)

`grep -n "passwordRequirementsIntro" apps/admin/src/messages/messages.ts
apps/admin/src/routes/_auth.kayit.tsx` → **sıfır eşleşme** (ÖLÇÜLDÜ). Kural bloğu hâlâ giriş
cümlesi olmadan doğrudan iki `<li>` ile başlıyor. Sert WCAG ihlali değil (3.3.2 hâlâ
karşılanıyor, kural listesi koşulsuz render ediliyor). Borç tablosunda kalır — sorumlu ajan:
`frontend`, vade: `apps/admin`'e bir sonraki dokunuşta.

## MANUEL KONTROL LİSTESİ SONUÇLARI (axe'tan AYRI)

- [x] W1/W2 davranışsal doğrulama — yukarıda, KAPANDI.
- [x] `PASSWORD_POLICY_NOT_MET` dalı da PASSWORD_BREACHED ile AYNI şekilde ölçüldü (ikisi de
      `passwordError` bayrağını paylaştığı için odak/describedby zinciri birebir aynı sonucu
      verdi — ÖLÇÜLDÜ, iki ayrı mock senaryosu).
- [x] Klavye tuzağı yok, Tab sırası mantıklı (yukarıda).
- [x] 2.4.11 Focus Not Obscured — karşılanıyor (yukarıda).
- [x] 2.4.7 odak göstergesi — programatik odakta DA görünür (yukarıda, boxShadow ölçümü).
- [x] 3.2.2 On Input — beklenmeyen bağlam değişikliği yok (URL sabit).
- [x] `sign-up-focus.ts`/`input-described-by.ts` karar mantığı (kod okuması): `shouldFocusPasswordAfterSignUp`
      yalnızca `state.step === 'form' && state.passwordError === true` iken `true` döner — `emailPending`
      adımında (başarı dalı) HİÇBİR KOŞULDA odak taşımaz, bu DOĞRU (o dalda zaten `headingRef`
      `useEffect`'i `state.step` değiştiğinde başlığa odaklanıyor — iki mekanizma `state.step`
      üzerinden KARŞILIKLI DIŞLAYICI, birbirine ÇARPMIYOR). `buildInputDescribedBy` saf fonksiyonu
      5 birim testiyle pinli; davranışsal ölçümüm testlerin iddia ettiği sırayla TUTARLI çıktı.
- [x] Değişmeyen eksenler — `git diff --stat` ile DOĞRULANDI, sıfır fark: `messages.ts`,
      `_auth.sign-in.tsx`, `accessibility.spec.ts`, `registration-flow.spec.ts`, `theme.css`,
      `tr-tr-errors.ts`, `sign-up-controller.ts`, `resolve-shape-error-message.ts` — hepsi
      **boş diff** (komut çıktısı yok). ⇒ 320px reflow ve kontrast sonuçları tur 1'den
      TAŞINDI (yine de 320px'i bu turda da YENİDEN ÖLÇTÜM, aşağıya bkz. — tur1 ile birebir aynı
      sonuç).
- [x] 320px reflow (1.4.10) — YENİDEN ÖLÇÜLDÜ: `scrollWidth === clientWidth === 320`.
- [x] 200% zoom yaklaşımı (1.4.4) — BU TURDA ÖLÇÜLDÜ (tur1'de çıkarsamayla geçilmişti):
      viewport 640×400 (1280 genişliğin yarısı, "yarı viewport = 200% zoom" standart test
      yaklaşımı — GERÇEK tarayıcı zoom'u DEĞİL, bir yaklaşıklık; limitasyon not edildi)
      → `scrollWidth === clientWidth === 640`, yatay kaydırma yok, axe 0 ihlal.
- [x] 1.4.12 Text Spacing — BU TURDA ÖLÇÜLDÜ (tur1'de çalıştırılmamıştı): WCAG tekniği C36
      CSS enjeksiyonu (`line-height:1.5`, `letter-spacing:0.12em`, `word-spacing:0.16em`,
      paragraf/liste `margin-bottom:2em`) sonrası `scrollWidth === clientWidth === 1280` (yatay
      taşma yok). LİMİTASYON: bu ölçüm yalnızca YATAY taşmayı/kaydırmayı yakalar; dikey
      üst-üste binme (iki `<li>` arasında metin örtüşmesi) GÖRSEL OLARAK doğrulanmadı
      (ekran görüntüsü alınmadı) — düşük risk (tek sütunlu, `flex flex-col gap-4` düzeni,
      sabit yükseklikli konteyner yok) ama bu bir ÇIKARSAMA'dır, tam ölçüm değil.
- [x] Kontrast — TAŞINDI (tur 1 sonucu, `theme.css` değişmedi): danger-600/beyaz 6.47:1,
      text-secondary/beyaz 7.58:1, danger-500 sınır/beyaz 4.83:1, brand-500/beyaz 5.17:1.
- [x] WCAG 2.2 yeni kriterler — 2.5.7 (N/A, sürükle-bırak yok), 2.5.8 (44px hedefler, eşiğin
      üstünde — yüzey değişmedi), 3.3.7 (şifre tekrarı istisna kapsamında — değişmedi), 2.4.11
      (yukarıda, KARŞILANIYOR).
- [x] `Input.tsx` regresyonu — diğer üç tüketici (`_auth.sign-in.tsx`, `TwoFactorSetupWizard`,
      `SiteTypeFieldset`) `aria-describedby`'yi `Input`'a hiç GEÇMİYOR (tur1'de ÖLÇÜLMÜŞTÜ,
      bu turda dosyalar DEĞİŞMEDİĞİ için tekrar grep'lenmedi — `git diff` zaten sıfır fark
      gösterdi).

## YENİ YÜZEY TARAMASI

`git diff --stat` ile ÖLÇÜLEN FIX 1 yüzeyi (`_auth.kayit.tsx` +20 satır, `Input.tsx` +10 satır,
2 yeni saf modül) DOM'a yeni bir ETKİLEŞİMLİ öğe EKLEMEDİ — yalnızca (a) odak hedefi değişimi
(mevcut `password` input'una geri dönüş, YENİ bir odak hedefi İCAT EDİLMEDİ) ve (b)
`aria-describedby` birleştirme sırası değişti. Yeni ARIA rolü/özniteliği YOK, yeni görünür metin
YOK (hata metinleri ZATEN vardı, sadece ne zaman/hangi sırada okunduğu değişti). Bu yüzden
kontrast/320px dışında yeni bir statik yüzey taraması gerekmiyordu — davranışsal ölçüm (yukarıda)
asıl iş oldu.

## ÖLÇÜMLER

- **axe-core otomatik tarama** (geçici `apps/admin/wcag-probe-TEMP.mjs`, `@axe-core/playwright`
  doğrudan tüketildi — kalıcı `scripts/playwright/a11y.ts`'in `A11yScanName` kapalı kümesi
  GENİŞLETİLMEDİ, üretim mutasyonu YOK, iş bitince `rm` ile silindi):
  - Boş hâl: **0 ihlal / 0 incomplete**
  - İstemci hatası (boş form): **0 ihlal / 0 incomplete**
  - İstemci politika hatası (`shortA1`): **0 ihlal / 0 incomplete**
  - Sunucu `PASSWORD_BREACHED` (mock): **0 ihlal / 0 incomplete**
  - Sunucu `PASSWORD_POLICY_NOT_MET` (mock): **0 ihlal / 0 incomplete**
  - 200% zoom yaklaşımı (640px): **0 ihlal / 0 incomplete**
  - 1.4.12 text-spacing enjeksiyonu: **0 ihlal / 0 incomplete**
  - **Toplam: 7 taranan durum, 0 ihlal, 0 incomplete.**
  - ⚠ **"Temiz axe ≠ erişilebilir" sınırı TEKRAR YAZILIR:** axe statik bir DOM anlık görüntüsü
    analiz eder; tur 1'in `high` bulgusu (odak hiçbir yere taşınmıyor) axe'ın YEDİ taramasının
    HİÇBİRİNDE görünmedi — çünkü her tarama DOM'un KENDİSİ geçerliyken (form her zaman doğru
    etiketli/açıklamalı) çalışıyor; axe ZAMANLAMA'yı (odağın NE ZAMAN/NEREYE taşındığını) hiç
    ölçmüyor. Bu turun W1/W2 KARARLARI axe'tan değil, manuel Playwright odak/describedby
    probundan geldi — axe sonucu burada SADECE tamamlayıcı, karar DAYANAĞI değil.
  - Kalıcı axe süiti notu (TEKRAR, borç — yeni bulgu DEĞİL): `apps/admin/e2e/accessibility.spec.ts`
    hâlâ `/kayit`'i kapsamıyor (ÖLÇÜLDÜ: dosya `/sign-in` ve `/hesap/guvenlik` dışında başka
    `page.goto` çağrısı taşımıyor).
- **Davranışsal odak/aria-describedby probu** (yukarıda ayrıntılı) — iki senaryo
  (`PASSWORD_BREACHED`, `PASSWORD_POLICY_NOT_MET`) × her biri için odak/attribute/boxShadow/Tab
  ölçümü + bir ayrı zamanlama (race) probu (3 zaman noktası).
- **320px reflow:** `scrollWidth === clientWidth === 320` (tur1 ile birebir aynı, yeniden
  ölçüldü).
- **200% zoom yaklaşımı:** `scrollWidth === clientWidth === 640` — LİMİTASYON: viewport
  yarıya küçültme GERÇEK tarayıcı zoom'unun bire bir eşdeğeri DEĞİL (piksel yoğunluğu/raster
  farkı), ama CSS medya sorgusu/düzen davranışı için standart bir yaklaşıklık tekniğidir.
- **1.4.12 text-spacing:** `scrollWidth === clientWidth === 1280` yatay taşma yok; dikey
  örtüşme GÖRSEL olarak doğrulanmadı (limitasyon, yukarıda).
- **Kontrast:** TAŞINDI (tur1, `theme.css` diff'i boş — değişmedi): danger-600/beyaz 6.47:1,
  text-secondary/beyaz 7.58:1, danger-500 sınır/beyaz 4.83:1, brand-500/beyaz 5.17:1.
- **Değişmeyen dosya kanıtı:** `git diff --stat -- apps/admin/src/messages/messages.ts
  apps/admin/src/routes/_auth.sign-in.tsx apps/admin/e2e/accessibility.spec.ts
  apps/admin/e2e/registration-flow.spec.ts packages/ui/src/theme.css
  packages/i18n/src/tr-tr-errors.ts apps/admin/src/features/registration/sign-up-controller.ts
  apps/admin/src/errors/resolve-shape-error-message.ts` → **boş çıktı** (sıfır fark).
- **Oran sınırı bütçesi:** probun TÜM senaryoları (`/kayit` sayfa yüklemeleri dahil 2 sunucu
  hata senaryosu) `/auth/sign-up/email`'i `page.route` ile MOCKLADI — gerçek ağ çağrısı SIFIR,
  AC18 bütçesine katkı **0**. 429 GÖRÜLMEDİ (beklendiği gibi, gerçek istek yapılmadığı için).
- **Koşum koşulları:** `uptime` → load average ~3.9-6.0 (ölçüm sırasında dalgalı, 6.02'den
  3.94'e düştü — sakin-orta arası); `docker ps` → 29 konteyner (dokunulmadı, kullanıcının diğer
  işleri). Turbo KULLANILMADI — `apps/admin` dizininden doğrudan `vite` (dev sunucusu, port
  5173, boştu — `lsof` ile önceden ÖLÇÜLDÜ) + doğrudan `node <probe>.mjs` (Playwright test
  runner'ı/konfigürasyonu DEVRE DIŞI, ham `chromium.launch()` — `playwright.config.ts`'in
  `webServer`/budget/rate-limit mantığına dokunulmadı). İlk koşumda `AxeBuilder` için
  `browser.newPage()` kullanımı hata verdi (`Please use browser.newContext()`) — düzeltilip
  `browser.newContext()` + `context.newPage()`'e geçildi, ayrıca ilk hatalı koşum `browser.close()`
  çağırmadığı için process 3+ dakika ASILI KALDI (chromium alt süreçleri event loop'u açık
  tutuyordu) — `kill -9` ile sonlandırıldı, `finally { await browser.close() }` eklenerek
  düzeltme sonrası koşum normal sürede (<20sn) tamamlandı. Bu arıza bir WCAG bulgusu DEĞİL,
  prob tekniğinin kendi hatasıydı.
- **Süreç/ortam temizliği:** başlatılan `vite` dev sunucusu (PID kaydedildi, `kill` ile
  sonlandırıldı) + `chrome-headless-shell` alt süreçleri (`pkill` ile sonlandırıldı) —
  koşum sonunda `ps aux | grep -i -E "vite|chrome-headless|wcag-probe"` → BOŞ ÇIKTI,
  `lsof -nP -iTCP:5173 -sTCP:LISTEN` → BOŞ ÇIKTI (port serbest). Geçici dosyalar
  (`apps/admin/wcag-probe-TEMP.mjs`, `apps/admin/wcag-probe-race-TEMP.mjs`,
  `/tmp/admin-dev.log`, `/tmp/admin-dev.pid`) SİLİNDİ. Port 3000'e DOKUNULMADI, Docker
  konteynerlerinden hiçbiri durdurulmadı/silinmedi, kök `.env` yazılmadı, Redis
  `FLUSHALL`/`FLUSHDB` ÇALIŞTIRILMADI.
- **`git status --short` (bu gate'in SONUNDA, bu rapor dosyası hariç):**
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
  Bu liste turun BAŞINDAKİYLE BİREBİR AYNI (yalnızca bu rapor dosyası eklenecek) — **ÜRETİM
  dosyası mutasyonu YOK.**

## BORÇ TABLOSUNA TAŞINACAK SATIR (W3, `low`, düzeltme turu AÇILMAZ)

- **[SEV: low]** `apps/admin/src/routes/_auth.kayit.tsx` (kural bloğu `<ul>`) +
  `apps/admin/src/messages/messages.ts` — `docs/ux/T-029`'un `auth.signUp.passwordRequirementsIntro`
  giriş cümlesi hâlâ eklenmedi (tur 2'de `grep` ile TEKRAR TEYİT EDİLDİ, sıfır eşleşme). 3.3.2
  sert ihlal değil. Sorumlu ajan: `frontend`. Vade önerisi: `apps/admin`'e bir sonraki dokunuşta.

