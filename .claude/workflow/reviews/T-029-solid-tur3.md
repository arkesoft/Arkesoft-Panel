# T-029 — Kod Kalitesi (solid) gate, TUR 3 (SON TUR)

- **Tarih:** 2026-12-08
- **Sürüm:** v0.0.15.2 (taban `fddac44` + FIX 1 + FIX 2, çalışma ağacında)
- **Kapsam:** TAM yeniden denetim — FIX 2'nin yüzeyi (`apps/api`), M1/M2/M3 kararı,
  partition invariant'ının beş ekseni, yeni bulgu araması

```
GATE: solid
SONUÇ: PASS
BULGULAR:
  - [SEV: medium] apps/api/src/auth/password-policy/password-policy.guard.ts:76 — M1'in
    YÖNTEM EKSENİ kapanmadı: yeni PARTITION invariant'ı `PASSWORD_FIELD_BY_ROUTE`'un
    anahtar KÜMESİNİ zorlar ama anahtarın METHOD kısmını HİÇ doğrulamaz; guard ise
    haritaya BAKMADAN ÖNCE `if (method !== 'POST') return true` ile daralıyor. Harita
    `password-policy.ts:30-34`'te "tek doğruluk kaynağı … `"METHOD /path"` anahtarıyla
    sorgulanır" diye ilan edilmiş, yani anahtar biçimi bilinçli olarak yöntem
    parametreli — `'PATCH /auth/change-password' → 'newPassword'` eklenirse partition
    (`:84-113`) GEÇER, `password-policy-field-route-guard-positive.test.ts:28`'in dizi
    eşitliği kırmızı olur ve geliştirici beklentiyi günceller, ama guard o rotada
    parola politikasını VE sızıntı kontrolünü hâlâ sessizce atlar (fail-OPEN). M1'in
    sınıfının (ekleme fail-open) yol kümesi ekseninde kapanıp yöntem ekseninde açık
    kalan kalıntısı. Bugün erişilemez (haritanın iki anahtarı da `POST`) ⇒ `high`
    değil. — Düzeltme (iki seçenekten biri, ikisi de tek satır): (a) `:76`'daki hızlı
    dönüşü KALDIR — `:79`'un harita araması zaten yöntemi filtreliyor; veya (b)
    `password-policy.ts`'in modül-yükleme bloğuna BEŞİNCİ kontrol ekle: her
    `PASSWORD_FIELD_BY_ROUTE` anahtarı `'POST '` ile başlamalı, aksi halde
    `throw` (guard'ın desteklediği yöntem kümesi kodda tek yerde kalır). — backend
  - [SEV: low] apps/api/src/http/normalize-request-path.ts:205-213 — ÖKSÜZ JSDoc:
    `resolveCanonicalUrlOrUnparsable` eklenirken onun önüne İKİNCİ bir JSDoc bloğu
    (`:214-223`) kondu; ardışık iki blok comment'ten yalnızca SONRAKİ bildirime
    bağlanır, dolayısıyla `:205-213` artık hiçbir şeyi belgelemiyor ve metni
    (`pathname`'i çözer, iki çağıranı `normalizeRequestPath`/
    `matchesPrefixOrUnparsablePercentEncoding`) YANLIŞ fonksiyonun üstünde duruyor —
    gerçek sahibi `resolveCanonicalPathnameOrUnparsable` (`:234`) artık DOKÜMANSIZ. —
    Düzeltme: `:205-213` bloğunu `:234`'ün hemen üstüne taşı. — backend — vade: v0.0.16
  - [SEV: low] apps/api/src/http/normalize-request-path.ts:248-249 — YANLIŞ yorum:
    "parametre YOKSA/boşsa `undefined` döner" iddiası boş değer için DOĞRU DEĞİL.
    `:257` `url?.searchParams.get(paramName) ?? undefined` yazıyor; `?token=` girdisi
    `''` (boş dize) döner, `undefined` DEĞİL (`??` yalnızca `null`/`undefined` yakalar).
    Bugün zararsız — tek tüketici `rate-limit.guard.ts:179`'da `z.string().trim().min(1)`
    uyguluyor — ama dışa açık bir fonksiyonun sözleşmesi yanlış belgelenmiş; iddiaya
    güvenen İKİNCİ bir tüketici `''`'yi "mevcut değer" sayar. — Düzeltme: yorumu
    gerçeğe çek ("boş değer `''` olarak döner, daraltma çağıranın işi") veya
    implementasyonu yorumla hizala. — backend — vade: v0.0.16
  - [SEV: low] apps/api/src/http/normalize-request-path.ts:1-11 — dosya başı yorumu
    dosyanın sorumluluğunu "istek YOLU normalizasyonu" diye tanımlıyor ve ALTI yol
    tüketicisini sayıyor; FIX 2 dosyaya sorgu-dizesi okuma yüzeyi (`extractOpaqueQueryParam`,
    `:255`) ve yedinci tüketiciyi (`rate-limit.guard.ts`) ekledi ama başlık
    GÜNCELLENMEDİ. Dosya adı da artık içeriğinden dar. "Tek ev" devri doğru karar
    (M3 KAPANDI) — eksik olan yalnızca sorumluluk beyanının güncellenmesi. —
    Düzeltme: başlığa sorgu-parametresi yüzeyini ve yeni tüketiciyi ekle (ad
    değişikliği ÖNERİLMİYOR: yeniden adlandırma yedi import'u ve onlarca yorum
    referansını kırar, kazanç küçük). — backend — vade: v0.0.16
  - [SEV: low] apps/api/src/auth/password-policy/password-policy.ts:100-106 —
    AYRIKLIK kontrolünün (partition'ın 3. adımı) NEGATİF pini yok. Üretim kodundaki
    kontrol doğru ve matematiksel olarak GEREKLİ (aşağıda §2(b)'de kanıtı var), ama
    `password-policy-field-route-partition.test.ts` yalnızca (A) ekleme ve (B) eksik
    senaryolarını sahteliyor; çift-sınıflandırma mutasyonu hiç yazılmamış ⇒ bu
    for-döngüsü SİLİNSE süit YEŞİL kalır (pinlenmemiş kontrol imzası). `medium`
    DEĞİL, çünkü korunan DAVRANIŞ bağımsız olarak ÖRTÜLÜ: aynı dosyanın pozitif
    kontrolü (`:79-83`) iki kümenin kesişimini VERİ olarak `false` pinliyor, yani
    gerçek bir çift-sınıflandırma mutasyonu kontrol silinmiş olsa bile kırmızı
    üretir. — Düzeltme: `vi.doMock` yerine `PASSWORD_FIELD_BY_ROUTE`'a
    `'POST /auth/sign-out'` ekleyen (ve `PASSWORD_FREE_DELEGATED_PATHS`'ten BİRİNİ
    çıkararak boyutu telafi eden) tek mutasyon testi — bu mutasyon YALNIZCA ayrıklık
    kontrolüyle yakalanır. — backend — vade: v0.0.16
  - [SEV: low] apps/api/src/__tests__/password-policy-guard-method-case.test.ts:93 ·
    apps/api/src/__tests__/rate-limit-guard-reset-token-query-fragment.test.ts:111 —
    `server.address() as AddressInfo`: runtime doğrulaması olmayan `as` zorlaması
    (CLAUDE.md §2); `address()` dönüşü `string | AddressInfo | null`. Yeni DEĞİL —
    üç mevcut emsal var (`same-origin-guard-measurements.qa.test.ts:94`,
    `sentry-invariants.test.ts:620`,
    `sentry-request-data-pipeline-positive-control.test.ts:130`) ⇒ sınıf borcu olarak
    kaydediliyor, FIX 2'ye özel bulgu olarak değil. — Düzeltme: test yardımcılarına
    tek bir `assertAddressInfo(address): AddressInfo` daraltıcısı (`typeof === 'object'
    && !== null` kontrolü + aksi halde `throw`) ekleyip beş çağrının tamamını ona
    devret. — qa — vade: v0.0.16
  - [SEV: low] apps/api/src/auth/password-policy/password-policy.guard.ts:88-133 —
    tek sorumluluk: `canActivate` beş sebepten değişir (rota/alan çözümü, gövde
    ayrıştırma, politika değerlendirme, DEVRE KESİCİ DURUM MAKİNESİ, sağlayıcı
    çağrısı + loglama). Durum makinesi (`:88-133`, üç yerde `this.circuit` yeniden
    atama + `probing` bayrağı) ayrı bir kavram ve ayrı bir sebeple değişiyor —
    `perf`'in AÇIK `low`'u (yarı-açık durumda `reopenAt` ilerletilmiyor) tam bu
    gövdenin içinde. ⚠ Düzeltme F4(a)'nın MİMARİ kararına BAĞLI (devre kesici
    çekirdekte mi adaptörde mi — `:160-174`'ün kendi notu) ⇒ bu borç satırı F4(a) ile
    BİRLİKTE kapanmalı, ayrıca açılmamalı. — architect (karar) + backend (uygulama) —
    vade: F4(a) kararıyla aynı sürüm
ÖLÇÜMLER:
  İncelenen dosya: 12 tam + 1 kısmi (`sensitive-operations.ts:60-99`) + 4 repo-geneli
    Grep taraması. Tam okunanlar: 5 üretim FIX-2 dosyası, 4 yeni test dosyası,
    `auth-delegated-paths.ts`, `http-request.types.ts`,
    `password-policy-field-route-guard-positive.test.ts`.
  `any`: 0 · `@ts-ignore`/`@ts-expect-error`: 0 · `.skip(`: 0 · `passWithNoTests`: 0
    (FIX-2 yüzeyinde, Grep ile ölçüldü).
  Gerekçesiz `as`: 2 yeni örnek (`as AddressInfo`, L5) + 3 mevcut emsal.
  En büyük fonksiyon: `PasswordPolicyGuard.canActivate` —
    `password-policy.guard.ts:59-158`, 100 satır (≈65'i yorum), ≈33 ifade.
    İkinci: `RateLimitGuard.canActivate` `:279-355` (77 satır, DEĞİŞMEMİŞ bölge).
  KENDİ sayımım (partition): |AUTH_DELEGATED_PATHS| = 13
    (`auth-delegated-paths.ts:110-124`) · |PASSWORD_FIELD_BY_ROUTE| = 2 (`:36-37`) ·
    |PASSWORD_FREE_DELEGATED_PATHS| = 11 (`:54-64`) · 2 + 11 = 13 ✓ · kesişim = ∅ ✓ ·
    11 üyenin TAMAMI ADP'de birebir mevcut (elle karşılaştırıldı) ✓.
  Yeni test sayısı: 16 (3 + 7 + 5 + 1) — handoff'un sayısıyla birebir.
  ÜÇÜNCÜ URL ayrıştırıcısı taraması (`apps/api/src` geneli, `path` AÇIK verildi):
    üretim kodunda ham sorgu ayrıştırması (`URLSearchParams`, `indexOf('?')`,
    `split('?')`) SIFIR — yalnızca yorum/test referansları.
  ⚠ ÖLÇÜLMEDİ: `git diff` (bu ajanın `Bash` aracı YOK). Yerine surrogate jeton
    taraması: `"T-029 FIX turu 2"` TAM 8 dosyada (5 üretim + 3 test;
    `password-policy-field-route-partition.test.ts` "backend FIX turu 2" yazdığı için
    bu desene düşmüyor) — `packages/integrations`, `packages/trpc`, `packages/i18n`,
    `apps/admin`, `packages/ui` içinde HİÇ eşleşme yok. Bu bir diff DEĞİL, surrogate.
  ⚠ ÖLÇÜLMEDİ: `pnpm test`/`typecheck`/`lint` koşturulamadı (`Bash` yok) — 16 yeni
    testin GEÇTİĞİ bu gate tarafından doğrulanmadı; kalite değerlendirmesi KAYNAK
    OKUMASINA dayanıyor.
```

---

## 1. M1 / M2 / M3 kararı

### M1 — modül-yükleme doğrulamasının tek yönlülüğü → **KAPANDI**

Kanıt: `password-policy.ts:53-65` (explicit 11 üyeli `PASSWORD_FREE_DELEGATED_PATHS`),
`:84-113` (dört adımlı, top-level, fırlatan partition doğrulaması),
`password-policy-field-route-partition.test.ts:29-48` (ekleme mutasyonu, gerçekten
`rejects.toThrow`), `:50-70` (silme mutasyonu).

M1'in metni şuydu: "`AUTH_DELEGATED_PATHS`'e parola taşıyan 14. bir uç eklenirse guard
sessizce kapsam dışı kalır". Bu senaryo artık fail-CLOSED: 14. uç hiçbir tarafa
sınıflandırılmadan eklenirse `:109-113` modülü yükletmez (test (A) bunu gerçek
mutasyonla ölçüyor, yorumdaki iddiaya güvenmiyor). Türetme yerine EXPLICIT sayım
tercihi de doğru — türetilmiş küme sınıflandırmayı MECBUR kılmazdı.

⚠ Yan kalıntı (M1'in metninin DIŞINDA, yeni bulgu olarak yazıldı): invariant anahtarın
METHOD kısmını doğrulamıyor ⇒ yukarıdaki `medium`.

### M2 — guard'ın yöntemi kanonikleştirmemesi → **KAPANDI**

Kanıt: `password-policy.guard.ts:75` (`request.method.toUpperCase()`), `:76` ve `:79`
artık kanonik `method` kullanıyor. Pin: `password-policy-guard-method-case.test.ts:61-70`
(üç harf varyantı → `PASSWORD_POLICY_NOT_MET` fırlar) + `:72-77` (negatif kontrol:
`'get'` hâlâ `true`, kanonikleştirme yeni fail-open açmıyor).

**DÖRDÜNCÜ inline kopya üretildi mi? HAYIR — kardeşlerin yolu izlendi.** Ölçüm
(`apps/api/src` geneli Grep): üretim kodunda yöntem kanonikleştirmesi ALTI yerde ve
HEPSİ doğrudan `String.prototype.toUpperCase()` çağırıyor, paylaşılan yardımcı
fonksiyon ZATEN YOK: `auth-delegated-paths.ts:160`, `rate-limit.policy.ts:412`,
`auth.controller.ts:58`, `trpc.controller.ts:115`, `same-origin.guard.ts:198`,
yenisi `password-policy.guard.ts:75`. Tur 2 bulgusu "paylaşılan yardımcı yok"
değil "ÜÇ tüketiciden biri kanonikleştirmiyor" asimetrisiydi; düzeltme asimetriyi
kaldırdı ve yeni bir soyutlama İCAT ETMEDİ. Bulgunun ruhuna uygun.

**`backend`'in erişilebilirlik ölçümünün değerlendirmesi: DOĞRU ve iyi tasarlanmış.**
`password-policy-guard-method-case.test.ts:80-124` çıplak `http.createServer` + `node:net`
ile LİTERAL istek satırı yazıyor ve İKİ şeyi birlikte ölçüyor: durum satırı `400` VE
`serverSawRequest === false`. İkinci assertion kritik — "400 geldi" tek başına
uygulamanın 400 döndürmüş olabileceğini dışlamaz; callback'in HİÇ çağrılmadığı,
reddin Node'un ayrıştırıcısında (llhttp, RFC 7230 yöntem token'ı büyük/küçük harf
DUYARLI) olduğunu kanıtlıyor. Çıkarım da sağlam: Express/Nest, Node'un ayrıştırıcısının
ÜSTÜNDE durduğu için parser'ın reddettiği bir isteği göremez; bu yüzden çıplak sunucuyla
ölçüm, Nest uygulamasıyla ölçüme eşdeğer (ve daha az gürültülü). Test yorumu kapsamı
da dürüstçe sınırlıyor ("apps/api, NestJS + Express adaptörü, HTTP/1.1"). ⇒ Dalın
bugün erişilemez olduğu iddiası KABUL EDİLDİ; düzeltmenin KALİTE gerekçesi (kardeş
tüketicilerle simetri + üçüncü/dördüncü kopya üretmeme + savunma derinliği) KARŞILANDI.

### M3 — ikinci bağımsız URL ayrıştırıcısı → **KAPANDI**

Kanıt: `rate-limit.guard.ts:99` (ortak modülden import), `:173-181`
(`extractOpaqueQueryParam(rawUrl, 'token')` + opak `z.string().trim().min(1)`),
`normalize-request-path.ts:224-232` (paylaşılan `resolveCanonicalUrlOrUnparsable`),
`:255-258` (yeni export). Ham `indexOf('?')`/`URLSearchParams` kalıntısı: **SIFIR**
(yalnızca `:218`, `:160`, `:156` gibi "ÖNCEDEN böyleydi" yorumlarında ve test
gerekçelerinde geçiyor).

"Tek ev" devri gerçekten DRY: ortak gövde `resolveCanonicalUrlOrUnparsable`,
`resolveCanonicalPathnameOrUnparsable` (`:234-236`) artık onun üzerine iki satır.
Varsayılan BURAYA kodlanmamış (`null` döner, her çağıran kendi fail-closed yorumunu
uygular) — dosyanın kendi ilkesiyle tutarlı. Dönüş tipleri açık (`URL | null`,
`string | undefined`). İsimlendirme camelCase ✓, `Opaque` sıfatı değerin
doğrulanmadığını isimde taşıyor ✓.

**ÜÇÜNCÜ ayrıştırıcı taraması (DoD maddesi):** `apps/api/src` üretim kodunda
`new URL(` on bir yerde; EŞLEŞTİRME (matching) amaçlı ÜÇÜNCÜ bir ayrıştırıcı YOK.
Kalanların sınıflandırması: (a) İLETİCİ/KURUCU — `auth.controller.ts:57` ve
`trpc.controller.ts:114` isteğin TAM URL'ini Fetch `Request`'e çevirir (eşleştirme
yapmaz, ham URL'i aynen taşımaları GEREKİR), `auth-instance.ts:189-190` giden
e-posta bağlantısı kurar; (b) ORIGIN ayrıştırması — `trusted-origins.ts:117,120,124`
(dosyanın kendi "TEK yer" beyanı), `same-origin.guard.ts:151,226`; (c) AÇILIŞ
doğrulaması — `api-env.ts:108`, `platform-version.ts:32`. Üçü de M3'ün sınıfı
değil; hiçbiri FIX 2'de dokunulmadı.

⭐ `backend`'in ham-soket tercihinin kalite değerlendirmesi: **DOĞRU**.
`rate-limit-guard-reset-token-query-fragment.test.ts:13-22`'nin gerekçesi geçerli —
standart HTTP istemcileri (superagent dahil) fragmanı URL ayrıştırma aşamasında
İSTEMCİDE siler, dolayısıyla `supertest` ile yazılmış bir test `#B`'yi tele hiç
çıkarmaz ve DÜZELTME OLMADAN DA yeşil gelir (sahte-yeşil). Node'un HTTP sunucusu ise
istek hedefini `req.url`'e aynen taşır (`#` ayrıştırıcıda yasak karakter değil), yani
vektör gerçek. Testin kendisi de davranışsal: aynı token'ı dört FARKLI fragmanla
gönderip 4. istekte `429` pinliyor (`:115-136`) — implementasyonu yansılamıyor, kova
kimliğini ölçüyor.

---

## 2. M1 partition invariant'ının beş ekseni (bu turun en önemli maddesi)

### (a) Sayı tutarlılığı — **KENDİ sayımımla doğrulandı, TUTARLI**

`AUTH_DELEGATED_PATHS` (`auth-delegated-paths.ts:110-124`) = **13**:
sign-up/email, sign-in/email, sign-out, `GET` verify-email, send-verification-email,
request-password-reset, reset-password, two-factor/{enable, disable, get-totp-uri,
generate-backup-codes, verify-totp, verify-backup-code}.
`PASSWORD_FIELD_BY_ROUTE` anahtarları (`:36-37`) = **2**.
`PASSWORD_FREE_DELEGATED_PATHS` (`:54-64`) = **11**; on bir üyenin her biri ADP
listesinde birebir mevcut (elle karşılaştırıldı, sapma yok).
2 + 11 = 13 = |ADP| ✓. Kesişim boş ✓.
Boyut-eşitliği kontrolü (`:108-109`) doğru sayıları karşılaştırıyor: sol taraf
`PASSWORD_FIELD_ROUTES.size + PASSWORD_FREE_DELEGATED_PATHS.size`, sağ taraf
`AUTH_DELEGATED_PATHS.size` — ikisi de ÇALIŞMA ANINDA kümelerden okunuyor, hiçbir
sabit sayı koda gömülmemiş (`13`/`11` literal'i üretim kodunda YOK) ✓. Testteki `11`
(`partition.test.ts:78`) bilinçli bir veri pini.

### (b) Üç/dört kontrol birlikte PARTITION zorluyor mu — **EVET; hiçbiri gereksiz, biri eksik DEĞİL (küme ekseninde)**

Kontroller: (1) `PF ⊆ ADP` (`:84-90`), (2) `PFree ⊆ ADP` (`:92-98`), (3) ayrıklık
(`:100-106`), (4) `|PF| + |PFree| = |ADP|` (`:108-113`).
Türetme: (1)+(2) ⇒ `PF ∪ PFree ⊆ ADP`. (3) ⇒ `|PF ∪ PFree| = |PF| + |PFree|`.
(4) ile birlikte ⇒ `|PF ∪ PFree| = |ADP|`; sonlu kümede alt küme + eşit kardinalite
⇒ **eşitlik**. Yani `PF ⊎ PFree = ADP` — gerçek partition, totoloji değil.
Gereksizlik denetimi: (3) olmadan, çift-sınıflandırma + bir ucun hiç
sınıflandırılmaması birbirini telafi edebilir ve (4) GEÇER (ör. PF'ye sign-out eklenip
PFree'den sign-in/email çıkarılırsa 3+10 = 13) ⇒ (3) GEREKLİ. (4) olmadan, eksik
sınıflandırma hiçbir kontrolü tetiklemez ⇒ (4) GEREKLİ. (1)/(2) olmadan boyut eşitliği
küme eşitliğine YÜKSELTİLEMEZ ⇒ ikisi de GEREKLİ. Dördü de taşıyıcı.
⚠ Tek eksik eksen KÜME değil ANAHTAR BİÇİMİNİN METHOD parçası — yukarıdaki `medium`.
⚠ (3)'ün negatif pini yok — yukarıdaki `low` (L4).

### (c) Top-level ve fırlatıyor mu — **EVET**

`:84-113` dört blok da modül gövdesinde, fonksiyon/lazy sarmalayıcı içinde DEĞİL;
dördü de `throw new Error(...)`. Import eden her modül (guard dahil) bu doğrulamayı
yüklenme anında ödüyor; `partition.test.ts` bunu dinamik `import()` + `rejects`
ile ölçerek top-level'liği de dolaylı olarak pinliyor.

### (d) Anahtar biçimi sapması / SESSİZ TOTOLOJİ riski — **KAPALI**

Bu eksen gerçekten tehlikeliydi: `PASSWORD_FREE_DELEGATED_PATHS` üyeleri `/auth`
önekini DÜŞÜRSEYDİ (`'POST /sign-out'`) iki küme "ayrık" görünür ve boyut eşitliği de
tutardı ⇒ partition sessiz totolojiye dönerdi. Kontrol (2) (`PFree ⊆ ADP`,
`:92-98`) tam bu sapmayı fail-CLOSED yapıyor: biçim sapan her üye ADP'de bulunamaz ve
modül yüklenemez. Elle doğrulama: 11 üyenin tamamı `"METHOD /auth/..."` biçiminde ve
ADP literalleriyle birebir aynı; `GET` taşıyan tek üye (`GET /auth/verify-email`) de
yöntem dahil birebir. `partition.test.ts:50-70` bu kontrolün fırlamasını gerçek
mutasyonla ölçüyor. ⇒ Sessiz totoloji riski mekanik olarak kapalı.

### (e) `throw new Error` vs `AppError` — **SAVUNULABİLİR, bulgu DEĞİL**

`backend`'in gerekçesi ("geliştirici hatası, kullanıcıya hiç ulaşmaz, F1'in emsaliyle
aynı") denetlendi ve DOĞRULANDI. CLAUDE.md §4'ün `AppError` sözleşmesi dört şey
istiyor: `code`, `httpStatus`, `userMessageKey`, `context` — modül yüklenemeyen bir
süreçte bu dördünün üçü anlamsız (HTTP eşlemesi yok, kullanıcıya dönük i18n anahtarı
yok, istek bağlamı yok); hata bir isteğe DEĞİL, sürecin açılışına ait. Repo emsali de
tutarlı ve eski: `auth/step-up/sensitive-operations.ts:86` ve `:99` aynı sınıf
modül-yükleme kapılarında aynen `throw new Error(...)` kullanıyor. Mesaj metinleri
hangi literalin nereye ait olmadığını adıyla söylüyor (`:87`, `:95`, `:103`, `:111`) —
teşhis değeri yüksek. Yeni bir desen icat edilmemiş.

---

## 3. AC kararları

- **AC-2 (tek kaynak pini) — KARŞILANDI** (tur 2'de "KISMEN" idi; gerekçesi M1+M2'ydi,
  ikisi de kapandı). İki yol literali ve iki alan adı tek evde (`password-policy.ts:35-38`);
  guard başka hiçbir yerden okumuyor (`guard.ts:79`); küme ilişkisi her İKİ yönde de
  modül-yükleme kapısıyla ve iki yönlü mutasyon testiyle pinli. Yöntem ekseni kalıntısı
  AC-2'nin metnini (tek kaynak + pin) ihlal etmiyor ⇒ borç olarak kaydedildi, AC
  düşürülmedi.
- **AC-7 (aynı sayılar + kodda sabit metin sıfır) — KARŞILANDI** (tur 2 kararı TAŞINDI).
  İstemci yüzeyi FIX 2'de değişmedi; surrogate jeton taraması `apps/admin`, `packages/ui`,
  `packages/trpc`, `packages/i18n` içinde T-029 FIX-2 işareti bulamadı. ⚠ `git diff` ile
  ÖLÇÜLMEDİ (`Bash` yok) — kanıt değeri surrogate seviyesinde.

## 4. Tur 2'nin üç `low`'u ve diğer gate'lerin açık borçları (TEYİT, tekrar bulgu DEĞİL)

- `guard.ts:59-62` satır içi istek tipi → **KAPANDI** (`HttpRequestLike & { readonly body: unknown }`,
  tip `http/http-request.types.ts:21-25`).
- İsimlendirme dağarcığı → **KISMEN** (teyit): `password-breached.error.ts:5-8` artık
  `PasswordBreachResult.outcome` referansı veriyor (bayat `BreachCheckResult.kind` gitti);
  tip adları KARAR-ORK4 gereği korundu.
- Çekirdek yorumlarının `hibp/client.ts` davranışı hakkında iddia taşıması → **AÇIK**
  (teyit edildi, TEKRAR YAZILMADI): `guard.ts:102-116` ("bugünkü TEK taşıyıcı,
  `hibp/client.ts`, her hatayı YUTAR") ve `:160-174` (`TIMEOUT_MS`, `hibp/constants.ts`)
  hâlâ sağlayıcı dosya adı ve iç davranış iddiası taşıyor. FIX 2 bu satırlara dokunmadı
  ⇒ "yolu üstündeyse kapat" koşulu gerçekten oluşmamış.
- `perf` `low` (yarı-açık durumda `reopenAt` ilerletilmiyor) → **AÇIK**; kodda
  `guard.ts:118-133` değişmedi (F4(a)'ya bağlı). Yukarıdaki L6 bu kalemle BİRLİKTE
  kapanmalı.
- `security` üç `low`'u (süreç-içi devre kesicinin kiracı genişliği · AC-4 telemetri
  pininin undici varsayımı · KARAR 5'in mekanik jeton taramasının yokluğu) → **AÇIK**
  (kod yüzeyinde karşılık yok, teyit edildi).
- `wcag` `low` (`auth.signUp.passwordRequirementsIntro`) → **AÇIK** (istemci yüzeyi
  değişmedi).
- Tur 1'in kapatılmayan `low`'ları (sihirli 35 · kendi ürettiğini parse · `passwordError`
  boolean öneki · İngilizce test adları · `auth.module.ts:269` inline provider ·
  istemci/sunucu yüklem kopyası · `_auth.kayit.tsx:45` · geçiş re-export ·
  `auth-flow.test.ts:681`) → **AÇIK**, hiçbiri FIX 2 yüzeyinde değil, tekrar yazılmadı.

## 5. Yeni 16 testin kalite değerlendirmesi

Totolojik test YOK; dördünün de iddiası davranışsal. `.skip`/`passWithNoTests` SIFIR.
Test adları ne test ettiğini söylüyor ve Türkçe (CLAUDE.md §4).
- `partition.test.ts` — iki yönde GERÇEK mutasyon (`vi.doMock` ile `AUTH_DELEGATED_PATHS`
  sahtelenip modül dinamik import ediliyor), hata mesajı regex'i sayıları da içeriyor
  (`14 elemanından 13'i`) ⇒ yanlış kontrolün tetiklenmesi testi geçiremez. `vi.resetModules()`
  + `doUnmock` hijyeni var. Pozitif kontrolün `:75` satırı
  `password-policy-field-route-guard-positive.test.ts:25` ile örtüşüyor (iki satır),
  ama `:78-83`'ün boyut + ayrıklık veri pinleri yeni değer katıyor ⇒ gerçek tekrar
  saymadım.
- `method-case.test.ts` — birim pini `ExecutionContextHost` ile guard'ın KENDİ
  kanonikleştirmesini izole ediyor; negatif kontrol (`'get'`) yeni fail-open açılmadığını
  ölçüyor; `expect(check).not.toHaveBeenCalled()` politika ihlalinin sızıntı
  kontrolünden ÖNCE kestiğini de pinliyor (fazladan, doğru iddia). Erişilebilirlik
  bloğu §1'de değerlendirildi.
- `opaque-query-param.test.ts` — 5 test; en değerlisi `:31-37`'nin ÇAPRAZ KONTROLÜ
  (yardımcının çıktısı Node'un KENDİ `URL`'inin çıktısıyla karşılaştırılıyor, yorumla
  değil ölçümle). `unparsable` dalı gerçek fırlatan girdiyle (`http://[::1`) ölçülüyor.
  ⚠ Eksik: `?token=` (boş değer) senaryosu hiç test edilmemiş — L2'nin yanlış yorumu
  tam bu boşlukta yaşıyor.
- `reset-token-query-fragment.test.ts` — tek test ama yüksek değerli entegrasyon pini;
  ham soket tercihinin gerekçesi §1'de DOĞRU bulundu. `:125`'in `not.toBe(429)`
  assertion'ı Better Auth'un token'ı reddetmesinden bağımsız ⇒ kırılgan değil.

## 6. Diğer eksenler (FIX 2 yüzeyinde TAM)

- **Katman ihlali:** yok. `http/normalize-request-path.ts` saf kaldı (tek import
  `errors/assert-never.js`), `express`/`fastify` bağımlılığı yok. `password-policy.ts`
  `@arkesoft/trpc`'den yalnızca sözleşme sabiti okuyor (`apps/* → packages/*` ✓).
  Guard `@arkesoft/integrations`'tan yalnızca ARAYÜZ tiplerini alıyor
  (`guard.ts:3`) — sağlayıcı adı/tipi sızmıyor.
- **Bağımlılık yönü / döngü:** `password-policy.ts → auth-delegated-paths.ts →
  http/normalize-request-path.ts → errors/assert-never.ts`;
  `rate-limit.guard.ts → http/normalize-request-path.ts`. `http/` hiçbir `auth/`
  modülünü import etmiyor ⇒ yeni export döngü YARATMADI.
- **Sağlayıcı dallanması:** çekirdekte `if (provider === ...)` SIFIR (CLAUDE.md §8/§10
  madde 12). `switch (result.outcome)` sağlayıcıdan BAĞIMSIZ union üzerinde.
- **Hata deseni:** `catch {}` yok; iki `catch` da (`normalize-request-path.ts:229`,
  `:308`) dosyanın kendi yorumlarında gerekçelenmiş BİLİNÇLİ fail-closed varsayılan
  (hata yutma değil, üç durumlu union'a çevirme). Domain hataları `AppError`
  türevi (`PasswordPolicyViolationError`, `PasswordBreachedError`). Beklenen durum
  için `null` dönme yok (`extractOpaqueQueryParam`'ın `undefined`'ı "kapsam
  atlanır" anlamında ve `:249-253`'te gerekçeli).
- **Ölü kod:** `PASSWORD_FREE_DELEGATED_PATHS`'in export'u yalnızca aynı dosyadaki
  kapı + test tarafından tüketiliyor; bu ölü kod DEĞİL — `AUTH_DELEGATED_IDENTITY_REQUIRED_PATHS`
  (`auth-delegated-paths.ts:133-135`, "TEK üretim tüketicisi partition testidir")
  ile aynı, ilan edilmiş gözlemlenebilirlik deseni.
- **Tip disiplini:** `any`/`@ts-ignore` sıfır; `PasswordPolicyField`,
  `RequestPathCanonicalization`, `PasswordBreachResult` discriminated union +
  `assertNever` ile exhaustive; boolean bayrak yığını yok. Tek sapma L5'in
  `as AddressInfo`'su (testlerde, emsalli).
