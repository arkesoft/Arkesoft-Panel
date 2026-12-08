T-029 — qa gate, tur 3
Tarih: 2026-12-08
Sürüm: v0.0.15.2

GATE: qa
SONUÇ: PASS

BULGULAR:
  - [SEV: low] `apps/api/src/auth/password-policy/password-policy.guard.ts`
    (`backend`'in FIX3 gerekçe yorumu, satır ~94-100) — F8'in (a)-only kararının
    yazılı gerekçesi ("(b) test edilemez") TAM DOĞRU DEĞİL. `PASSWORD_FIELD_BY_ROUTE`
    büyüdüğünde "her anahtar 'POST ' ile başlamalı" invariant'ı (seçenek (b)), eğer
    SAF, DIŞARI AKTARILMIŞ bir fonksiyona (`assertAllKeysUsePost(map)` gibi, map
    parametre olarak alınır) refactor edilseydi, DOĞRUDAN birim testiyle (keyfi map'ler
    geçirerek, hiçbir `vi.doMock` gerekmeden) pinlenebilirdi — bu desen zaten AYNI
    dosyada `PASSWORD_FIELD_ROUTES ⊆ AUTH_DELEGATED_PATHS` kontrolü için KULLANILIYOR
    (dışarıdan `vi.doMock` ile `AUTH_DELEGATED_PATHS` sahtelenerek test ediliyor).
    DOLAYISIYLA "test edilemez" iddiası fazla geniş — doğrusu "BUGÜNKÜ HALİYLE (literal,
    dışa aktarılmamış fonksiyon) test edilemez" olurdu. BUNUNLA BİRLİKTE, asıl KARAR
    (b)'yi uygulamamak) BAŞKA, daha SAĞLAM bir gerekçeyle doğru: (a) devreye girdikten
    SONRA harita artık HANGİ metodun kullanıldığından bağımsız doğru çalışıyor (`.get`
    tam anahtarla sorgulanıyor) — "her anahtar POST'la başlamalı" kısıtı (b) BUGÜNDEN
    SONRA aslında YANLIŞ/GEREKSİZ bir invariant olurdu (gelecekte GERÇEKTEN POST-dışı
    bir rota — ör. PATCH — eklenirse (b) bunu YANLIŞLIKLA REDDEDERDİ, halbuki (a) onu
    DOĞRU işler). Davranışı DEĞİŞTİRMEZ, F8'in pini (mutasyonla BAĞIMSIZ doğrulandı,
    aşağıya bkz) geçerliliğini korur. Önerilen: gerekçe yorumunu "test edilemez" yerine
    "(a) sonrası GEREKSİZ/yanlış invariant olurdu" şeklinde netleştir. Vade: bir sonraki
    bu dosyaya dokunan turda, yolu üstündeyse. Sorumlu ajan: `backend`.
  - [SEV: low] `apps/api/src/auth/password-policy/password-policy.ts:133-139`
    (ayrıklık/disjointness kontrolü, `solid` tur3'ün devrettiği kalem) — bu adımın
    NEGATİF/mutasyon pini yok. BEN BUGÜN MANUEL OLARAK doğruladım (üretim dosyasını
    geçici mutasyonla değiştirip geri aldım, aşağıya bkz): kontrolü kaldırınca
    `password-policy-field-route-partition.test.ts` + 3 kardeş dosya (26 test) YİNE
    YEŞİL kalıyor — `solid`'in iddiası doğru. Kalıcı bir otomatik pin yazmayı
    DENEDİM/değerlendirdim: `PASSWORD_FIELD_BY_ROUTE` VE `PASSWORD_POLICY_EXEMPT_
    DELEGATED_PATHS` HER İKİSİ DE `password-policy.ts`'in kendi literal'leri (F8(b) ile
    AYNI sınıf kısıt — dışarıdan `vi.doMock` ile SADECE `auth-delegated-paths.ts`
    (harici bağımlılık) sahtelenebiliyor, kendi modülünün kendi literal'lerini DEĞİL).
    Bu yüzden kalıcı bir test YAZMADIM (totolojik/yanıltıcı bir test riski var) —
    `solid`'in önerdiği mutasyon testi ancak PASSWORD_FIELD_BY_ROUTE/PASSWORD_POLICY_
    EXEMPT_DELEGATED_PATHS dışa aktarılabilir/enjekte edilebilir hale getirilirse (veya
    doğrulama saf bir fonksiyona çıkarılırsa) ucuz şekilde yazılabilir. Borç olarak
    kalır (zorunlu değildi, `solid` zaten `medium` değil dedi). Vade: F8(b) ile BİRLİKTE
    ele alınabilir (aynı refactor ihtiyacı). Sorumlu ajan: `backend`/`docs` (ROADMAP
    borç kaydı).
  - [SEV: low] Q2a (tur2'den taşınan) — `server.address() as AddressInfo` SAYISI
    BUGÜN **5** (`same-origin-guard-measurements.qa.test.ts:94`,
    `sentry-invariants.test.ts:620`, `sentry-request-data-pipeline-positive-control.test.ts:130`,
    `password-policy-guard-method-case.test.ts:94`, `rate-limit-guard-reset-token-query-fragment.test.ts:111`)
    — `solid` tur3'ün ÖLÇTÜĞÜ sayıyla (2 yeni + 3 mevcut = 5) BİREBİR AYNI, FIX3
    SONRASI ARTMADI. Sınıf borcu DEĞİŞMEDEN taşınır. Önerilen: test yardımcılarına tek
    `assertAddressInfo()` daraltıcısı. Sorumlu ajan: `qa` (kendi borcu, değişmedi).
  - [SEV: low] Q2b (tur2'den taşınan) — `member-invite-negative.qa.test.ts` flake'i
    KARARA BAĞLANAMADI. Bu turda bir ek veri noktası var: `pnpm test` koşumumda (tam
    `apps/api` süiti, cache bypass, 128/128 dosya yeşil) bu dosya 4/4 yeşil geçti —
    ama ÖLÇÜM DİSİPLİNİ (AGENT_BASELINE §4, ders 1) gereği tek bir ek yeşil koşum
    (önceki FIX2/FIX3 koşumlarıyla birlikte toplam az sayıda) flake'in YOKLUĞUNU
    KANITLAMAZ — mekanik izolasyon (ne tetikliyor?) ve nedensel açıklama YOK. Tur
    2'deki "karara bağlanamadı" durumu DEĞİŞMEDEN borca taşınır. Sorumlu ajan: `qa`
    (takip), vade: yeterli koşum sayısı/nedensel izolasyon sağlanana kadar açık.

ÖLÇÜMLER:

  KABUL KRİTERİ EŞLEMESİ (DAR tur — AC1-7/AC9 tur2'den TAŞINDI, git diff ile doğrulanarak;
  AC-8 YENİDEN ÖLÇÜLDÜ):
  | AC | Durum | Kanıt |
  |----|-------|-------|
  | AC1-7, AC9 | TAŞINDI (tur2 PASS) | `git diff` ile FIX3'ün dokunduğu ÜÇ üretim dosyası (`password-policy.guard.ts` F8, `password-policy.ts` F9, `normalize-request-path.ts` F10) incelendi: F8 davranışı BUGÜNKÜ tek-POST-anahtar kümesinde DEĞİŞTİRMİYOR (guard'ın kendi yorumu + mutasyon testiyle doğrulandı), F9 YALNIZCA rename+yorum (invariant yapısı/4 adım AYNI), F10 YALNIZCA JSDoc taşıma + ortak URL-inşa fonksiyonuna refactor (davranışsal olarak eşdeğer — `url?.pathname ?? null` ≡ eski `try{return url.pathname}catch{null}`). Tam regresyon süiti (1014 test, aşağıda) bu üç dosyaya bağlı HİÇBİR testi KIRMADI ⇒ AC1-7/AC9'u etkileyen bir yüzey değişikliği YOK. |
  | AC-8 (test sayıları/komutlar yeşil) | YENİDEN ÖLÇÜLDÜ, REGRESYON YOK | aşağıdaki TEST SAYILARI bloğu |

  F8/F10(2) PİNLERİNİN BAĞIMSIZ MUTASYON DOĞRULAMASI (backend'in iddiasına GÜVENİLMEDİ,
  kendim ölçtüm):
  - F8 pini (`password-policy-guard-method-case.test.ts`, "METHOD + harita lookup
    birleşik dal" bloğu): baseline 8/8 yeşil → `password-policy.guard.ts`'e
    `if (method !== 'POST') return true` erken dönüşü GERİ KOYDUM → test KIRMIZI
    oldu (`AssertionError: promise resolved "true" instead of rejecting`, backend'in
    raporuyla BİREBİR aynı hata) → `Edit`/dosya düzenlemesiyle GERİ ALDIM → 8/8 yeşil
    doğrulandı. TOTOLOJİ DEĞİL: test `vi.doMock` ile SADECE `password-policy.js`
    modülünün `PASSWORD_FIELD_BY_ROUTE` EXPORT'unu büyütüyor (bir `PATCH` anahtarı
    ekliyor); guard'ın KENDİSİ (`canActivate`, `extractPasswordFromBody`,
    `evaluatePasswordPolicy`) MOCKLANMIYOR — gerçek guard kodu gerçek haritanın
    (büyütülmüş hâliyle) `.get(...)` sonucunu gerçekten işliyor. Mock'un kendisini
    değil, guard'ın harita-lookup YOLUNU test ediyor.
  - F10(2) pini (`normalize-request-path-opaque-query-param.test.ts`, "'?token=' BOŞ
    DİZGE" testi): baseline 6/6 yeşil → `normalize-request-path.ts`'te
    `url?.searchParams.get(paramName) ?? undefined` → `|| undefined` yaptım → test
    KIRMIZI oldu (`expected undefined to be ''`, backend'in raporuyla BİREBİR aynı) →
    geri aldım → 6/6 yeşil doğrulandı.
  - Her iki mutasyondan SONRA `git status --short` ve `git diff --stat` ile dosyaların
    mutasyon ÖNCESİYLE BİREBİR AYNI (166/129 satır farkı, HEAD'e göre, FIX1+FIX2+FIX3
    toplamı) olduğu doğrulandı — kalıcı değişiklik YOK.

  F9 RENAME REGRESSION KONTROLÜ: `password-policy-field-route-partition.test.ts`'in
  iki `.rejects.toThrow(/…/)` regex'i `password-policy.ts`'in BUGÜNKÜ GERÇEK hata
  mesajlarıyla (yeni ad `PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS`, yeni sayılar
  "14 elemanından 13'ü") TAM EŞLEŞİYOR — satır satır karşılaştırıldı, GEVŞETME YOK.

  YORUM ↔ KOD TUTARLILIĞI TARAMASI: FIX1/2/3'ün eklediği/değiştirdiği dosyalarda
  "ÖLÇÜLDÜ"/"pinli"/"PİN:" iddiaları tarandı (`grep -rn` ile, path açık verildi).
  Bulunan iddialar TEK TEK doğrulandı:
    - F9'un beş better-auth karşı-örneği (`sign-in.mjs:245-253`, `two-factor/index.mjs:46,50`,
      `totp/index.mjs:41`, `backup-codes/index.mjs:75`) — `node_modules/.pnpm/better-auth@1.7.14…`
      KAYNAĞINDAN satır satır doğrulandı, BEŞİ DE BİREBİR eşleşti (bu çalışma ortamının
      `allowPasswordless` AYARLANMADIĞI — mevcut kod/yorum beyanıyla tutarlı — konfigürasyonunda).
    - `rate-limit-guard-order-and-reset-token-query-bypass.test.ts`'in `password.mjs:149`
      ("`const token = ctx.body.token || ctx.query?.token`") iddiası — kaynaktan DOĞRULANDI.
    - F10'un JSDoc'taki "ÖLÇÜLDÜ: `…opaque-query-param.test.ts`'in `?token=` senaryosu"
      iddiası — dosyada GERÇEKTEN VAR (satır 64-72, 6. test) VE mutasyonla BAĞIMSIZ
      doğrulandı (yukarıda). Orkestratörün tur3 ortasında yakaladığı "hayalet test" riski
      BU turda TEKRARLANMADI.
    - Diğer "PİN:"/"ÖLÇÜLDÜ" iddiaları (`password-policy-guard-circuit-retry-after-reject.test.ts`,
      `password-policy-guard-fail-open-safety.test.ts`) — bunlar qa'nın KENDİ tur1/tur2
      dosyaları (FIX3'ün YENİ eklemesi değil), içerikleri okundu, testlerin GERÇEKTEN
      iddia ettiklerini ölçtüğü (reject sonrası `check` yeniden çağrılabiliyor;
      sayı/eksik parola Better Auth'un KENDİ 400'üyle durduruluyor) doğrulandı — tutarsızlık
      YOK.
  SONUÇ: taranan iddialar arasında karşılanmayan/yanlış "ÖLÇÜLDÜ" bulunmadı.

  SOLİD'İN DEVRETTİĞİ AYRIKLIK MUTASYONU (isteğe bağlı, madde 7): MANUEL olarak
  doğrulandı (kalıcı test YAZILMADI — gerekçe yukarıdaki BULGULAR'da): `password-policy.ts:133-139`
  (disjointness for-loop) geçici olarak kaldırıldı → `password-policy-field-route-partition.test.ts`
  + `password-policy-field-route-guard.test.ts` + `password-policy-field-route-guard-positive.test.ts`
  + `auth-path-sets.test.ts` (toplam 26 test) YİNE YEŞİL kaldı → `solid`'in iddiası
  DOĞRULANDI → kod `Edit` ile GERİ ALINDI (`git diff --stat` mutasyon öncesiyle BİREBİR
  aynı: 132 satır, HEAD'e göre).

  TEST SAYILARI (bu turda GERÇEKTEN koşuldu, turbo cache durumu TEYİT EDİLDİ):
    - `pnpm test`: **25/25 görev başarılı** (tur2'yle AYNI görev sayısı — regresyon yok).
      `@arkesoft/api:test`: "cache bypass, force executing" (GERÇEKTEN koştu) →
      **128 dosya / 1014 test, 0 başarısız**, 184.55s. (tur2'de ölçülen 992'den +22 —
      handoff'un iddiasıyla BİREBİR örtüşüyor, FIX2+FIX3'ün eklediği dosyalarla açıklanıyor,
      regresyon DEĞİL.) `member-invite-negative.qa.test.ts` bu koşumda 4/4 yeşil (Q2b'ye ek veri noktası).
    - `pnpm test:contract`: **13/13 görev başarılı** (tur2'yle AYNI). `@arkesoft/integrations:test:contract`
      ve `@arkesoft/trpc:test:contract` "cache bypass, force executing" → 7+34=**41 test, 0 başarısız**
      (tur2'yle BİREBİR AYNI sayı — regresyon yok).
    - `pnpm test:isolation`: **13/13 görev başarılı** (tur2'yle AYNI). `@arkesoft/api:test:isolation`
      ve `@arkesoft/db:test:isolation` "cache bypass, force executing" → `apps/api` alt kümesi
      **6 dosya / 31 test, 0 başarısız** (tur2'yle AYNI).
    - Bu üç komut SIRAYLA koşuldu (ASLA eşzamanlı), aralarında başka test komutu çalışmadı.

  KOŞTURULAN KOMUTLAR:
    | Komut | Exit kodu | Özet |
    |-------|-----------|------|
    | `pnpm test` | 0 | 25/25 görev; `@arkesoft/api:test` 128/128 dosya, 1014/1014 test yeşil (cache bypass) |
    | `pnpm test:contract` | 0 | 13/13 görev; 41/41 test yeşil (cache bypass, iki paket) |
    | `pnpm test:isolation` | 0 | 13/13 görev; `apps/api` alt kümesi 31/31 test yeşil (cache bypass) |
    | `pnpm lint` | 0 | 26/26 görev — **FULL TURBO (tamamı cache hit)**: içerik FIX3 sonrası değişmediği için önceki (geçerli) bir koşumun sonucu tekrarlandı, YENİDEN koşulmadı — şeffaf raporlanıyor |
    | `pnpm typecheck` | 0 | 26/26 görev — FULL TURBO (tamamı cache hit), aynı not geçerli |
    | `pnpm build` | 0 | 15/15 görev, 14 cache hit + 1 cache bypass (`@arkesoft/storefront:build`, lockfile nedenli — T-029 içeriğiyle ilgisiz); `@arkesoft/api:build` cache hit |
    | `npx vitest run password-policy-guard-method-case.test.ts` | 0→1→0 | F8 pini: baseline 8/8 yeşil → mutasyon KIRMIZI (1/8) → geri alındıktan sonra 8/8 yeşil |
    | `npx vitest run normalize-request-path-opaque-query-param.test.ts` | 0→1→0 | F10(2) pini: baseline 6/6 yeşil → mutasyon KIRMIZI (1/6) → geri alındıktan sonra 6/6 yeşil |
    | `npx vitest run` (4 dosya, ayrıklık mutasyonu) | 0 | disjointness kaldırıldığında 26/26 YİNE yeşil (solid'in iddiası doğrulandı) → geri alındı |

  KOŞUM KOŞULLARI: `uptime` → load average 2.90/3.68/4.52 (orta yük); `docker ps` → 29
  konteyner (kullanıcının YEREL ortam dokunulmazı, dokunulmadı). Turbo cache durumu HER
  komut için yukarıdaki tabloda açıkça belirtildi (bypass/hit ayrımı "FULL TURBO" metni
  VEYA "cache bypass, force executing" log satırlarıyla doğrulandı — grep ile teyit
  edildi, ANSI renk koduna GÜVENİLMEDİ).

  GİT DURUMU (mutasyonsuz, tur sonunda): `git status --short` tur BAŞINDAKİYLE BİREBİR
  AYNI (14 `M` + 19 `??`, hepsi önceki FIX1/2/3/qa-tur1/2'nin ÇALIŞMA AĞACI durumu) —
  bu turun YAPTIĞI tüm geçici üretim mutasyonları (F8 erken dönüş, F10(2) `||`,
  disjointness for-loop) `Edit` ile GERİ ALINDI, `git stash`/`checkout`/`restore`
  KULLANILMADI. Hiçbir rapor dosyası dışında yeni dosya YAZILMADI (bu dosya hariç).
