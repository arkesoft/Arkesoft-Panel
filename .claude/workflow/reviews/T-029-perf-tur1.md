# T-029 — perf gate — tur 1

- Tarih: 2026-12-08
- Sürüm: v0.0.15.2 (fddac44 — parola politikası + HIBP sızıntı kontrolü)
- Kapsam: `architect`'in daralttığı üç deterministik eksen (çağrı sayımı) + `probing`
  bayrağının kalıcı-açık riski + `apps/admin` bundle etkisi + önbellek/oran sınırı maliyeti.
  N+1 ve Core Web Vitals yüzeyi bu Task'ta YOK (gerekçe aşağıda).

GATE: perf
SONUÇ: PASS

## Koşum koşulları (ölçüm disiplini, AGENT_BASELINE §4)

- `uptime`: load averages 4.86 4.03 4.18 (11 gün up, 3 kullanıcı).
- `docker ps` konteyner sayısı: 26.
- Bu koşullar altında **zamanlama/süre iddiası yazılmadı** — yalnızca sahte taşıyıcı
  (`vi.fn`) ile **çağrı sayımı** ölçüldü (deterministik, yüke bağımsız).
- `pnpm --filter @arkesoft/admin build`: doğrudan paketin kendi `vite build` script'i
  çalıştırıldı (pnpm `--filter`, turbo'yu çağırmaz) ⇒ **cache bypass**, gerçek derleme.
  Çıktı ölçümleri bu çalıştırmadan.
- Geçici ölçüm dosyası: `apps/api/src/__tests__/_tmp-perf-t029-probe.test.ts` yazıldı,
  `npx vitest run` ile koşturuldu, **koşumdan sonra silindi**. `git status --short`
  raporun sonunda — üretim/test ağacında kalıcı mutasyon YOK.

## BULGULAR

- [SEV: low] `apps/api/src/auth/password-policy/password-policy.guard.ts:51-52` —
  `probing = true` ataması ile `await this.checker.check(password)` arasında
  `try/finally` yok. Çağrı sayımıyla DOĞRULANDI: half-open denemesi reject ederse
  `probing` kalıcı `true` kalır ve devre **süreç ömrü boyunca** açık kalır (sonraki HER
  çağrı `check`'i hiç tetiklemeden `true` döner — kalıcı 0 çağrı, bkz. ÖLÇÜMLER).
  **Ama production kompozisyonunda ULAŞILAMAZ bugün**: tek kullanılan taşıyıcı
  (`packages/integrations/src/breach-check/hibp/{client.ts,adapter.ts}`) `fetchPasswordRange`
  içindeki `try/catch` SAYESİNDE asla reject etmez — her çıkış yolu çözümlenmiş bir
  `{outcome: ...}` nesnesidir (`client.ts:13-27`). Risk yalnızca gelecekte `checker`
  kompozisyonu değişip (ör. farklı bir taşıyıcı/adaptör) senkron olmayan bir reject yolu
  açarsa gerçekleşir — bu yüzden `low` (solid tur1'in `medium`'u kod-yapısı/dayanıklılık
  açısındandı; perf açısından bugün bütçeyi etkilemiyor, yalnızca bir savunma boşluğu).
  Önerilen düzeltme: `try { ... } finally { circuit.probing = false (gerekirse) }` ile
  bayrağı HER koşulda geri al. Sorumlu ajan: `backend`/`solid` (zaten devredilmiş).
- [SEV: low] `apps/api/src/auth/rate-limit/rate-limit.guard.ts:140-146` (`resetTokenBody`
  kaynağı) — yalnızca `req.body.token` okunuyor; Better Auth `ctx.query?.token`'ı da kabul
  ediyor. `qa` tur1'in yeni testi
  (`apps/api/src/__tests__/rate-limit-guard-order-and-reset-token-query-bypass.test.ts`)
  bunu gerçek HTTP ile ölçtü: `?token=` ile gönderilen 4 istek de 429 ÜRETMEDİ (hesap
  kapsamı — 3/saat — hiç çalışmadı). **Perf açısından anlamı:** KARAR 6'nın "önbellek YOK"
  gerekçesinin dayanağı "egress'i oran sınırı zaten tavanlıyor (hesap 3/saat, IP 10/saat)"
  idi; bu delik hesap tavanını ATLATIYOR, geriye kalan tek çatı **IP başına 10/saat**
  (hesap tavanının ~3.3 katı) — yine de SINIRLI (sınırsız değil), tek IP'den `?token=`
  varyasyonuyla saatte en fazla 10 HIBP çağrısı tetiklenebilir. Bütçe aşımı DEĞİL (henüz
  critical/high eşiği yok, KARAR 6 zaten mutlak bir p95 hedefi koymuyor) ama "önbellek
  gerekmiyor çünkü oran sınırı zaten tavanlı" gerekçesinin güvenlik marjini ölçülenden
  daha dar. Düzeltme `security`/`backend`'e devredilmiş bir bulgunun (qa tur1) perf
  açısından teyidi — burada yeni bir düzeltme turu AÇILMIYOR, zaten açık.
- [SEV: low] `packages/trpc/package.json` — barrel (`src/index.ts`) `"sideEffects"` alanı
  taşımıyor. Ölçülen davranış BUGÜN doğru (aşağıda ÖLÇÜMLER): `apps/admin` derlemesinde
  `PASSWORD_POLICY`/`countPasswordCharacterClasses` yalnızca `_auth.kayit` rota chunk'ında
  bulunuyor, hiçbir sunucu-taraf imi (`@trpc/server`, NestJS, Prisma, superjson) sızmıyor
  ve `packages/trpc/src/__tests__/browser-entry-closure.qa.test.ts` (T-014/qa mekanik
  kapısı) yeşil. Öneri: `"sideEffects": false` eklemek bugünkü doğru davranışı
  bildirim (declaration) seviyesinde de sabitler — bir micro-optimizasyon/berraklaştırma
  önerisi, davranış değişikliği GEREKMİYOR.

Yukarıdaki üçü de `low` — AGENT_BASELINE §4 kuralına göre **düzeltme turu açılmaz**,
ROADMAP teknik borç tablosuna taşınır.

## ÖLÇÜMLER

### 1. Üç deterministik eksen — çağrı sayımı (gerçek Vitest çalıştırması, sahte taşıyıcı)

Geçici dosya `apps/api/src/__tests__/_tmp-perf-t029-probe.test.ts` ile ölçüldü
(`npx vitest run`, 4/4 geçti), sonra silindi:

| Eksen | Senaryo | Beklenen | Ölçülen | Sonuç |
|---|---|---|---|---|
| 1 | Politikayı GEÇMEYEN parola (`'short'`) | `check` 0 kez | `check` 0 kez çağrıldı (`guard.ts:40-41` — yerel politika ağdan ÖNCE `throw` eder, `checker.check`'e hiç ulaşılmaz) | PASS |
| 2 | Başarılı yol (geçerli parola, `outcome: 'clean'`) | `check` tam 1 kez | `check` 1 kez çağrıldı (gizli N+1/retry yok — `guard.ts:52`'de tek `await`) | PASS |
| 3 | 3 arıza sonrası devre AÇIK, 4. istek | `check` 0 kez (4. çağrıda) | 3 arızadan sonra `check.mock.calls.length` 3'te sabit kaldı; 4. istek `check`'i HİÇ tetiklemedi (`circuit.probing \|\| start < circuit.reopenAt` erken dönüşü, `guard.ts:45-48`) | PASS |

Timeout sabiti — kod kanıtı: `packages/integrations/src/breach-check/hibp/constants.ts:3`
→ `export const TIMEOUT_MS = 2000` (env'den OKUNMAZ, modül sabiti) ⇒ **≤ 2000 ms şartı
karşılanıyor** (eşitlik sınırında).

### 2. `probing` bayrağının kalıcı-açık riski — çağrı sayımıyla DOĞRULANDI (reachability sınırlı)

Aynı geçici dosyada dördüncü senaryo: devre 3 arızayla açıldı, `reopenAt` geçmişe
çekilerek cooldown atlatıldı, half-open denemesinde `check` **reject** ettirildi
(`mockRejectedValueOnce`). Sonuç:

- Reject eden çağrı dahil `check.mock.calls.length === 4`.
- `check` normale (`resolves 'clean'`) döndürülüp guard TEKRAR çağrıldığında
  `check.mock.calls.length` **4'te sabit kaldı** (5 OLMADI) ⇒ devre bir daha HİÇ
  `check`'i tetiklemedi — **kalıcı 0 çağrı DOĞRULANDI**.
- AMA bu senaryo bugünkü production kompozisyonunda tetiklenemez: tek gerçek taşıyıcı
  (`client.ts:13-27`) her hata yolunu `try/catch` ile yutup çözümlenmiş bir sonuç
  döndürüyor, asla reject etmiyor (adapter.ts'de de reject'e yol açacak I/O yok).
  ⇒ Yapısal risk gerçek, erişilebilirlik bugün yok (bu yüzden `low`, bkz. BULGULAR).

### 3. `apps/admin` bundle etkisi

`pnpm --filter @arkesoft/admin build` (cache bypass, doğrudan `vite build`) çıktısı:

```
[bundle-budget] paylaşılan çekirdek — JS (gzip): 138.95 KiB, CSS (gzip): 4.15 KiB
[bundle-budget] kimlikli ilk ekran (/) — JS (gzip): 184.19 KiB / bütçe 250.00 KiB (%73.7)
[bundle-budget] kimliksiz ilk ekran (/sign-in) — JS (gzip): 165.77 KiB / bütçe 250.00 KiB (%66.3)
[bundle-budget] kimliksiz ikinci ilk ekran (/kayit) — JS (gzip): 164.42 KiB / bütçe 250.00 KiB (%65.8)
[bundle-budget] MAKSİMUM — JS (gzip): 184.19 KiB / bütçe 250.00 KiB, CSS 4.15 KiB / 50.00 KiB
```

CLAUDE.md görev tablosundaki "Admin ilk yük < 300 KB gzip" bütçesi projenin kendi
`bundle-budget.config.ts`'inde 250 KiB JS + 50 KiB CSS = 300 KiB olarak zaten
kodlanmış (`MAX_FIRST_ROUTE_JS_GZIP_BYTES` + `MAX_FIRST_ROUTE_CSS_GZIP_BYTES`) ve
`scripts/check-bundle-budget.ts` build'i **mekanik olarak** kırıyor aşım varsa — build
BAŞARILI bitti ⇒ **bütçe aşımı YOK** (`/kayit` dahil üç giriş noktasının hepsi rezervli,
en dar rezerv 65.81 KiB, `/kayit` için 85.58 KiB).

Eklenen özelliğe özgü kod yalnızca `_auth.kayit-CCKQtL2z.js` chunk'ında: **6.06 kB ham /
2.02 kB gzip** (bu rakam TÜM `/kayit` rota chunk'ı, yalnızca bu Task'ın eklediği kısım
değil — T-019'dan beri var olan bir rota). Tam önce/sonra izolasyonu (görevin izin verdiği
ikinci seçenek kullanıldı — "yalnızca SONRAKİ hâli ölç + eklenen modülleri analiz et"):

- `grep -l "PASSWORD_POLICY\|countPasswordCharacterClasses" dist/assets/*.js` ⇒ yalnızca
  `_auth.kayit-CCKQtL2z.js` (ve `messages-jOqJR5Ll.js`'teki eşleşme YANLIŞ POZİTİF —
  orada geçen tek jeton `PASSWORD_POLICY_NOT_MET` hata kodu string'i, sabitin kendisi
  DEĞİL). ⇒ Yeni sabitler/fonksiyon sızmadan, tam olarak kullanıldığı rotada kaldı.
- `grep -li "superjson\|@trpc/server\|nestjs\|PrismaClient\|@prisma/client" dist/assets/*.js`
  ⇒ **YOK**, hiçbir dosyada bulunamadı. Router/sunucu yüzeyi bundle'a SIZMADI.
- `zod` zaten bundle'daydı: `git show fddac44^:apps/admin/src/routes/_auth.sign-in.tsx`
  dosyasında `import { z } from 'zod'` zaten vardı (T-019'dan beri) ⇒ bu commit zod'u
  bundle'a GETİRMEDİ, mevcut bağımlılığı yeniden kullandı. `apps/admin/package.json` bu
  commit'te DEĞİŞMEDİ (git show --stat'ta yok) ⇒ yeni bağımlılık eklenmedi.
- Tree-shaking mekanik olarak doğrulandı: `packages/trpc/src/__tests__/browser-entry-closure.qa.test.ts`
  (T-014/qa'nın transitif kapanış kapısı — `src/index.ts`'in çalışma zamanı import
  grafiğinde sunucu tarafı modül ARAR) `npx vitest run` ile koşturuldu: **3/3 PASS**.
  `password-policy.schema.ts` kapanışta YENİ bir yaprak düğüm ama hiçbir yasaklı modülü
  (`server.js`, `trpc.js`, `routers/`, `handler/`, `ports/`, `authz/permission-*`) İTHAL
  ETMİYOR (dosyanın kendisi import'suz, sadece sabit + saf fonksiyon).
  `packages/trpc/package.json`'da `"sideEffects"` alanı YOK ama ÖLÇÜLEN davranış zaten
  doğru (bkz. BULGULAR'daki `low` öneri).
- `packages/ui/src/components/Input.tsx` diff'i (`aria-describedby` birleştirme, 6 satır)
  — yeni bağımlılık/boyut etkisi yok, saf mantık eklemesi.

### 4. Gereksiz client JS

Kayıt ekranına eklenen kural listesi (`<ul>` iki `<li>`) ve zod `refine` doğrulaması
istemci tarafında TEKRAR uygulanıyor — bu BİLİNÇLİ bir kopya (CLAUDE.md §4: "gerçek
doğrulama HER ZAMAN sunucuda", istemci ön-doğrulama + WCAG 3.3.2 her-zaman-görünür kural
metni için var, architect KARAR 8 dosya başı yorumunda gerekçeli). Maliyeti yukarıdaki
chunk ölçümünde zaten yansıyor (2.02 KiB gzip toplam rota, ayrıştırılmış ek maliyet
izole edilmedi ama chunk'ın tamamı bütçenin %0.8'i mertebesinde — ihmal edilebilir).
`client:load`/`client:visible` ekseni bu Task'ta KONUSUZ (Astro adası değil, TanStack
Router rota chunk'ı — React admin paneli zaten SPA, Astro ada direktifi yok).

### 5. Önbellek stratejisi

Kod düzeyinde doğrulandı: `packages/integrations/src/breach-check/hibp/{client.ts,adapter.ts}`
içinde Redis/önbellek çağrısı YOK (grep: `Redis`/`cache` jetonu geçmiyor) ⇒ "ÖNBELLEK YOK"
kararı (KARAR 6) koda birebir yansımış. Maliyeti: kayıt/sıfırlama yolunda kullanıcı
başına bir dış ağ çağrısı (eksen 2'nin doğruladığı TEK çağrı). Bu çağrının üst sınırı
oran sınırı tarafından çiziliyor — ama BULGULAR'daki `?token=` deliği yüzünden
`reset-password` rotasında hesap tavanı (3/saat) atlanıp yalnızca IP tavanına (10/saat)
düşülebiliyor (yukarıda ölçüldü). Hâlâ SINIRLI, sınırsız değil.

### 6. N+1 ve Core Web Vitals — "yüzeyi YOK" (koşturulmadı, gerekçeli)

- **N+1 / indeks:** `git show fddac44 --stat` ile DOĞRULANDI — `packages/db` altında
  HİÇBİR dosya değişmiyor (52 dosyalık diff'te yok); `apps/api`'de de yeni bir Prisma
  sorgusu/migration YOK (değişen dosyalar guard/adapter/error/i18n/test). ⇒ Bu Task'ta
  sorgu yüzeyi yok, N+1 ekseni **N/A**.
- **Core Web Vitals / Lighthouse:** `apps/storefront` bu commit'te HİÇ değişmedi (aynı
  `--stat` çıktısında yok). Lighthouse CI **koşturulmadı** (görev kısıtı + gerekçe:
  pinli Docker imajı gereksiz maliyet, ölçülecek yüzey yok). ⇒ **ölçülemedi: storefront
  yüzeyi bu commit'te değişmedi, ölçülecek bir şey yok.**
- **Arama p95 / API p95 (mutlak):** depoda bu değişiklik için bir p95 hedefi/altyapısı
  yok (architect'in gate seçimi gerekçesi birebir bunu söylüyor) — **ölçülemedi: mutlak
  p95 hedefi depoda tanımlı değil; yalnızca üç deterministik eksenin çağrı SAYIMI
  ölçülebilir ve ölçüldü (yukarıda).**
- **Vitrin ada client JS < 100 KB:** storefront değişmediği için **N/A**.

## Sonuç gerekçesi

Üç `low` bulgu, sıfır `medium`/`high`/`critical` ⇒ AGENT_BASELINE §4 tablosuna göre
**PASS** (bulgular teknik borca kaydedilir, düzeltme turu açılmaz).
