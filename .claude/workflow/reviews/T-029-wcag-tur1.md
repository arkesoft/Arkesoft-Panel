# T-029 — wcag gate — tur 1

**Tarih:** 2026-12-08
**Sürüm:** v0.0.15.2 — "Zayıf veya sızmış parolalarla hesap açılmasın/parola değiştirilmesin."
**Denetlenen yüzey:** `apps/admin` kayıt ekranı (`/kayit`, `_auth.kayit.tsx`) + `SignUpController` +
`packages/ui/src/components/Input.tsx` (paylaşılan bileşen) + `messages.ts` / `tr-tr-errors.ts`.

GATE: wcag
SONUÇ: FAIL

## BULGULAR

- [SEV: high] `apps/admin/src/routes/_auth.kayit.tsx:150` (`state.errorMessage !== null && !state.passwordError` — `role="alert"` banner'ı parola hatalarını BİLEREK dışlıyor) + `apps/admin/src/features/registration/sign-up-controller.ts:91-102` (sunucunun `PASSWORD_BREACHED`/`PASSWORD_POLICY_NOT_MET` kodları `passwordError: true` set ediyor, bu da hatayı SADECE `Input.error`'a yönlendiriyor) + `packages/ui/src/components/Input.tsx:54-58` (hata `<p>`'si hiçbir `role`/`aria-live` taşımıyor) — **sunucunun döndürdüğü sızıntı/politika hatası ekran okuyucuya HİÇ duyurulmuyor.** ÖLÇÜLDÜ (bu turda yazılıp silinen geçici bir Playwright+axe probu ile, bkz. ÖLÇÜMLER): `/auth/sign-up/email` yanıtı `PASSWORD_BREACHED` olarak mocklanıp kurallara tam uyan bir şifreyle gönderim yapıldığında — `document.activeElement` istek bitince `<body>`'ye düşüyor (odak input'a veya herhangi bir yere TAŞINMIYOR) ve `page.getByRole('alert').count() === 0` (sayfada HİÇBİR canlı bölge yok). Gören kullanıcı kırmızı metni görür; ekran okuyucu kullanıcısı "Hesap oluşturuluyor…" durumunun sessizce normale döndüğünü fark eder ama NEDENİNİ asla öğrenemez — bu akışın tek gerçekçi tetikleyicisi `PASSWORD_BREACHED`'dır (istemci `PASSWORD_POLICY_NOT_MET`'i zaten `.refine` ile yakalayıp sunucuya hiç göndermiyor, breach kontrolü ise YALNIZCA sunucuda yapılabiliyor — docs/ux/T-029 "Alternatif yol — sızmış şifre"). WCAG **4.1.3 Status Messages (AA)** ihlali; ekran okuyucu kullanıcısı için fiilen **3.3.1 Error Identification (A)** de karşılanmıyor. — Önerilen düzeltme: (a) bu iki sunucu hata kodunu da üstteki `role="alert"` banner'ına yönlendir (`_auth.sign-in.tsx`'in ZATEN kullandığı, tüm async sunucu hataları için geçerli desen) VEYA (b) `state.passwordError` `true` olduğunda bir `useEffect` ile parola alanına programatik `focus()` taşı (TR formunda `aria-describedby` zaten doğru bağlı olduğu için odak taşınınca içerik otomatik duyurulur) — ikisi birlikte de uygulanabilir. — Sorumlu ajan: **frontend** (gerekirse `ui` ile birlikte, `Input.tsx`/`_auth.kayit.tsx`/`sign-up-controller.ts` revizyonu).

- [SEV: medium] `packages/ui/src/components/Input.tsx:31` — `const descriptionIds = [describedBy, hasError ? errorId : undefined].filter(Boolean).join(' ')` sırası, `docs/ux/T-029-sifre-politikasi-ve-sizinti-kontrolu.md` "Erişilebilirlik niyeti" madde 2'nin BAĞLAYICI kararını ("ekran okuyucu kullanıcısı önce hatanın kendisini, sonra kural bloğunu duymalı") TERSİNE çeviriyor. ÖLÇÜLDÜ: hem istemci-tarafı politika hatasında hem sunucu `PASSWORD_BREACHED` hatasında gerçek `aria-describedby` değeri `"<passwordRequirementsId> <errorId>"` (kural bloğu ÖNCE, hata metni SONRA) — belgenin istediğinin tam tersi sıra. Ekran okuyucu kullanıcısı parola alanına odaklandığında önce iki satırlık kural listesini (uzunluk + çeşitlilik), ancak SONRA "Bu şifre daha önce bir veri sızıntısında…" / "Şifren bu kuralları karşılamıyor…" cümlesini dinlemek zorunda kalıyor — bu, **3.3.1 Error Identification (A)**'ın etkinliğini düşürüyor (hata teknik olarak METİNLE tanımlanıyor ama duyuru sırası kullanıcıyı "önce ne yanlış gitti" bilgisinden uzaklaştırıyor). — Önerilen düzeltme: dizi sırası `[hasError ? errorId : undefined, describedBy]` olarak değiştirilmeli (tek satır). — Sorumlu ajan: **ui** (bileşen sahibi) veya **frontend**.

- [SEV: low — borç, düzeltme turu açılmaz] `apps/admin/src/routes/_auth.kayit.tsx` (kural bloğu `<ul>`) + `apps/admin/src/messages/messages.ts` — `docs/ux/T-029-sifre-politikasi-ve-sizinti-kontrolu.md`'nin microcopy tablosundaki `auth.signUp.passwordRequirementsIntro` ("Şifren şu kuralları karşılamalı:") anahtarı hiç eklenmedi/render edilmedi (ÖLÇÜLDÜ: `grep -n "passwordRequirementsIntro" apps/admin/src/messages/messages.ts` sıfır eşleşme); kural bloğu girişsiz, doğrudan iki `<li>` ile başlıyor. Sert bir WCAG ihlali değil (iki madde kendi başına anlaşılır, 3.3.2 hâlâ karşılanıyor — bkz. ÖLÇÜMLER) ama belgelenen içerik niyetinden bir sapma. Vade önerisi: bir sonraki `apps/admin` dokunuşunda eklenebilir. — Sorumlu ajan: **frontend**.

## MANUEL KONTROL LİSTESİ SONUÇLARI (axe'tan AYRI)

- [x] WCAG 3.3.2 (A) — kural bloğu her zaman görünür mü: **KARŞILANDI.** Odaksız/dokunulmamış durumda da, hatalı durumda da aynı `<ul>` koşulsuz render ediliyor (kod okuması + tarayıcıda `boundingBox()` ile ÖLÇÜLDÜ, aşağıya bkz.).
- [x] 1.3.1/4.1.2 `aria-describedby` kablolaması — alan hem kalıcı yardım metnine hem hata mesajına bağlı mı: **KARŞILANDI** (id çakışması/ölü referans YOK, ÖLÇÜLDÜ). Yardım metni hata varken DÜŞMÜYOR (her ikisi de her zaman birlikte referanslanıyor) — **KARŞILANDI**. Sıra: **KARŞILANMADI** (yukarıdaki medium bulgu).
- [ ] 3.3.1 (A)/3.3.3 (AA) Error Identification/Suggestion — istemci-tetiklemeli hatalar (RHF auto-focus ile) **KARŞILANIYOR**; sunucu-tetiklemeli `PASSWORD_BREACHED` hatası **KARŞILANMIYOR** (yukarıdaki high bulgu).
- [x] Klavye + odak sırası — kural bloğu klavye durağı EKLEMİYOR (buton/bağlantı taşımıyor); istemci hatasında RHF otomatik odağı parola alanına taşıyor (ÖLÇÜLDÜ: `ACTIVE_ELEMENT_AFTER_CLIENT_ERROR` → `{tag:"INPUT", type:"password"}`). Sunucu hatasında odak YÖNETİLMİYOR (yukarıdaki high bulgu, ayrı bir klavye tuzağı DEĞİL — kullanıcı hâlâ Tab ile gezinebilir, ama odak kendiliğinden gitmiyor).
- [x] 2.4.7 odak göstergesi — `FOCUS_RING_CLASS_NAMES` (`focus-visible:ring-2`) tüm etkileşimli öğelerde mevcut, `outline:none` eşdeğersiz kaldırılmamış.
- [x] 2.4.11 Focus Not Obscured — sabit/sticky bir üst bilgi yok, odaklanan öğeyi hiçbir şey örtmüyor.
- [x] Kontrast (1.4.3/1.4.11) — hesaplandı (bkz. ÖLÇÜMLER); tüm yeni metin/sınır renkleri eşiği KARŞILIYOR.
- [x] 1.4.1 Renk tek başına anlam taşımıyor — politika/sızıntı/yardım metinleri farklı CÜMLELERLE ayrılıyor, hepsi aynı kırmızı/gri tonlarını paylaşsa bile metin ayrımı yeterli.
- [x] ARIA doğru ve gerekli — `role="alert"` (banner), `aria-invalid`, `aria-describedby` dışında yeni ARIA YOK; semantik HTML (`label`/`ul`/`li`/`p`) tercih edilmiş.
- [x] Anlamlı metin — buton/bağlantı metinleri bağlamsız anlaşılıyor ("Hesap oluştur", "Giriş yap"); bu alt görev yeni bir görsel/link EKLEMEDİ.
- [x] 1.4.10 Reflow (320px) — ÖLÇÜLDÜ: `document.documentElement.scrollWidth === clientWidth === 320`, yatay kaydırma YOK, kural bloğu görünür kaldı.
- [ ] 1.4.4 Resize Text (%200 zoom) — DOĞRUDAN ÖLÇÜLMEDİ (bkz. ÖLÇÜMLER, çalıştırılmadı/inference).
- [ ] 1.4.12 Text Spacing — DOĞRUDAN ÖLÇÜLMEDİ (kod okumasıyla düşük risk değerlendirildi, bkz. ÖLÇÜMLER).
- [x] WCAG 2.2 yeni kriterler — 2.5.7 (sürükle-bırak YOK, N/A), 2.5.8 (hedefler 44px, ≥24px eşiğinin üstünde), 3.3.7 (şifre tekrarı WCAG'ın kendi istisnası — kimlik doğrulama amaçlı yeniden girdi, "essential"); 2.4.11 yukarıda.
- [x] Input.tsx (paylaşılan bileşen) regresyon — ÖLÇÜLDÜ: `grep -rn "aria-describedby" apps/admin/src apps/superadmin/src apps/storefront/src` yalnızca `_auth.kayit.tsx`'in yeni satırını buluyor; diğer tüketiciler (`_auth.sign-in.tsx`, `TwoFactorSetupWizard`, `SiteTypeFieldset` kendi `aria-describedby`'sini TAŞIYOR ama `Input` ÜZERİNDEN değil) bu prop'u hiç geçmiyor ⇒ onlar için `descriptionIds` davranışı DEĞİŞMEDİ.

## ÖLÇÜMLER

- **axe-core otomatik tarama** (bu turda yazılıp iş bitince SİLİNEN geçici bir Playwright dosyasıyla, `apps/admin/e2e/_tmp-wcag-probe.spec.ts`, `@axe-core/playwright` doğrudan — kalıcı `scripts/playwright/a11y.ts`'in `A11yScanName` kapalı birleşimi GENİŞLETİLMEDİ, üretim dosyası mutasyonu YOK):
  - Boş hâl (`/kayit`, dokunulmamış): **0 ihlal** (`wcag2a`/`wcag2aa`/`wcag22aa` etiketleri).
  - İstemci politika-hatası hâli (`shortA1`): **0 ihlal**.
  - Sunucu `PASSWORD_BREACHED` hâli (mocklanmış 400 yanıt): **0 ihlal**.
  - ⚠ **axe'ın kapsam sınırı açıkça not edilir:** axe statik bir DOM anlık görüntüsü analiz eder; yukarıdaki **high** bulgu (odak hiçbir yere taşınmıyor, `role="alert"` sayısı sıfır) axe tarafından YAKALANAMADI — axe bu DOM'u "geçerli bir form + geçerli bir hata paragrafı" olarak görüyor, hatanın ZAMANLAMA/duyuru boyutunu göremiyor. **Temiz axe raporu "erişilebilir" anlamına GELMEZ** — bu turun asıl bulguları axe DIŞI manuel kontrolden geldi.
  - Kalıcı axe süiti not: `apps/admin/e2e/accessibility.spec.ts` (v0.0.20.3, ADR-0025) bugün yalnızca `/sign-in` ve `/hesap/guvenlik`'i tarıyor — `/kayit` bu kalıcı süitin KAPSAMI DIŞINDA (ayrı bir borç maddesi, bu alt görevin DOM değişikliği hiçbir CI axe koşumunda taranmıyor).
- **320px reflow:** ÖLÇÜLDÜ, `REFLOW_320 320 320` (scrollWidth === clientWidth), kural bloğu görünür kaldı.
- **200% zoom (1.4.4):** ÇALIŞTIRILMADI — 320px testi (tipik 1280px masaüstü tasarımda ~%400 zoom'a karşılık gelen, 200%'den (≈640px efektif genişlik) daha katı bir koşul) aynı responsive düzeni (`flex flex-col`, `max-w-sm`, `p-4`) kullandığı için PASS beklenir ama bu bir ÇIKARSAMA, doğrudan ölçüm DEĞİL.
- **1.4.12 Text Spacing:** ÇALIŞTIRILMADI — kod okumasıyla (sabit yükseklik veya `overflow:hidden` taşıyan bir konteyner YOK) düşük risk değerlendirildi.
- **Kontrast hesaplaması** (gerçek token kaynağı **`packages/ui/src/theme.css`** — handoff'ta atıf verilen `packages/config/tailwind/theme.css` dosyası kendi başlığının dediği gibi "ŞU AN YER TUTUCU: Tailwind henüz kurulu değil, bu dosya hiçbir yerden içe alınmıyor" — v0.0.1'den kalma işlevsiz bir iskelet, gerçek kaynak BU DEĞİL, ÖLÇÜLDÜ):
  - `--color-danger-600` (`#b91c1c`) / beyaz: **6.47:1** (hata metni, eşik 4.5:1 — PASS)
  - `--color-text-secondary` (`#475569`) / beyaz: **7.58:1** (kural bloğu/yardım metni — PASS)
  - `--color-danger-500` (`#dc2626`) / beyaz: **4.83:1** (hatalı alan sınırı, eşik 3:1 — PASS)
  - `--color-brand-500` (`#2563eb`) / beyaz: **5.17:1** (bağlantı — PASS)
  - `--color-text-disabled` (`#94a3b8`) / beyaz: **2.56:1** (eşiğin ALTINDA) — ama bu görevin DOM'unda HİÇ TÜKETİLMİYOR (ÖLÇÜLDÜ: `grep -rln "color-text-disabled" packages/ui/src apps/admin/src` yalnızca tanım dosyalarını buluyor, hiçbir component class'ı kullanmıyor) — bu görev kapsamında bir ihlal ÜRETMİYOR.
- **Koşum koşulları:** `uptime` → load average 2.20/3.25/4.47 (sakin); `docker ps` → 26 konteyner (dokunulmadı); Turbo KULLANILMADI (doğrudan `npx playwright test e2e/_tmp-wcag-probe.spec.ts --project=admin-desktop`, önbellek durumu N/A).
- **Oran sınırı bütçesi:** geçici probun 3 testi SIFIR gerçek `/auth/sign-up/email` ağ çağrısı yaptı (üçüncü test `page.route` ile MOCKLANDI) — AC18 bütçesine katkı **0**.
- **`pnpm test:e2e --grep a11y`:** ÇALIŞTIRILMADI — gerekçe: mevcut `apps/admin/e2e/accessibility.spec.ts` zaten `/kayit`'i taramıyor (yukarıdaki not), bu komutu koşturmak bu alt görevin DOM değişikliğini TARAMAZDI; onun yerine hedefli, geçici bir axe probu koşturuldu ve iş bitince silindi.
- **Mevcut üretim-fazı ölçümü (tekrar koşturulmadı, handoff'tan alındı):** `apps/admin/e2e/registration-flow.spec.ts` 4/4 geçti; `pnpm test` 25/25; lint+typecheck+build 45/45.
- **Süreç/ortam temizliği:** başlatılan tek süreç Playwright'ın kendi `webServer`'ıydı (`reuseExistingServer:false`) — koşum bitince Playwright TARAFINDAN kapatıldı, `ps aux | grep "vite --port"` → boş çıktı (lingering süreç YOK). Port 3000'e DOKUNULMADI, hiçbir Docker konteyneri durdurulmadı/silinmedi.
- **`git status --short` (bu gate'in SONUNDA):**
  ```
   M .claude/workflow/tasks/T-029.md
  ?? .claude/workflow/reviews/T-029-qa-tur1.md
  ?? .claude/workflow/reviews/T-029-security-tur1.md
  ?? .claude/workflow/reviews/T-029-solid-tur1.md
  ?? apps/api/src/__tests__/password-policy-evaluation.test.ts
  ?? apps/api/src/__tests__/password-policy-guard-fail-open-safety.test.ts
  ?? apps/api/src/__tests__/rate-limit-guard-order-and-reset-token-query-bypass.test.ts
  ```
  Bu liste turun BAŞINDAKİYLE BİREBİR AYNI (yalnızca bu rapor dosyası eklenecek) — **ÜRETİM dosyası mutasyonu YOK**, geçici prob dosyası (`apps/admin/e2e/_tmp-wcag-probe.spec.ts`) iş bitince `rm` ile silindi (git'e hiç eklenmedi).
