# ADR-0030 — Parola politikası ve sızıntı kontrolü

**Durum:** Kabul edildi · **Sürüm:** v0.0.15.2 (T-029) · **İlgili:** ROADMAP v0.0.15.2,
CLAUDE.md §8, `docs/integrations/breach-check-hibp.md`

## Bağlam

Kayıt (`POST /auth/sign-up/email`) ve parola sıfırlama (`POST /auth/reset-password`)
uçları bugüne kadar yalnızca Better Auth'un örtük (dokümante edilmemiş) uzunluk
varsayılanlarına güveniyordu. Karmaşıklık kuralı ve sızmış-parola kontrolü yoktu.
Better Auth'un `emailAndPassword` yüzeyi yalnızca min/max uzunluk taşır — karmaşıklık
veya doğrulama kancası sunmaz; bu kural çekirdek kütüphane seçeneğiyle **yazılamaz**.

## Kararlar

**KARAR 1 — zorlama noktası: Better Auth hook'u değil, kendi Nest guard'ımız.**
`apps/api/src/auth/password-policy/password-policy.guard.ts` (`APP_GUARD`,
`RateLimitGuard`'ın birebir emsali). `hooks.before` reddedildi: (1) `auth.controller.ts`
`auth.handler()`'dan gelen her fırlatmayı `AuthProviderFailedError`'a sarar ⇒ hook'tan
`AppError` fırlatmak 400 değil, sağlayıcı-çöküşü hatası üretirdi; (2) hook'tan Better Auth
`APIError` fırlatmak işler ama gövde `messageKey` taşımaz ⇒ panelin elle tutulan hata
listesine düşerdi; (3) yazılı emsal (`auth-delegated-paths.ts`): allowlist bizim kodumuzda,
bizim testimizle pinli olmalı, Better Auth'un `disabledPaths`'ine güvenilmez.

**KARAR 2 — tek doğruluk kaynağı.** `password-policy.ts` → `PASSWORD_POLICY` (donmuş,
env'den okunmaz) + saf `evaluatePasswordPolicy()` + `PASSWORD_FIELD_BY_ROUTE`.
`auth-instance.ts`'in `minPasswordLength`/`maxPasswordLength`'i **aynı modülden ithal**
eder — literal yok. Drift testi: `(await auth.$context).password.config.{min,max}
PasswordLength === PASSWORD_POLICY.{minLength,maxLength}`. `PASSWORD_FIELD_BY_ROUTE`
anahtarları modül yüklenirken `AUTH_DELEGATED_PATHS`'e karşı doğrulanır — sapma varsa modül
yüklenemez.

**KARAR 3 — UTF-16 kod birimi sayımı zorunlu.** Better Auth'un kendi kontrolü
`password.length`'i (UTF-16 kod birimi) kullanır; politikamız **aynı sayımı** kullanmak
zorunda, aksi hâlde kod-noktası sayan bir kontrol astral düzlem karakterleriyle Better
Auth'tan farklı sonuç üretir ve kullanıcı jenerik bir hataya düşer.

**KARAR 4 — karmaşıklığın somut tanımı.**

| Eksen | Değer | Gerekçe |
| --- | --- | --- |
| minLength | 12 | Better Auth'un örtük 8'i açıkça yükseltilir; kompozisyon kuralı karakter başına etkin entropiyi düşürdüğü için uzunluk telafi eder. |
| maxLength | 128 | Better Auth'un örtük varsayılanı sayısal olarak korunur, yalnızca açık hâle gelir — bu eksende davranış bayt-birebir değişmez. |
| Karmaşıklık | 4 sınıftan ≥3 (küçük, büyük, rakam, diğer) | ROADMAP açıkça "karmaşıklık" istiyor; "4'ün 3'ü" seçimi NIST'in itirazının özünü (kompozisyonun kullanıcıyı öngörülebilir kalıba itmesi) bir sınıfı serbest bırakarak azaltır. |
| İzin verilenler | tüm yazdırılabilirler + boşluk; kırpma yok | NIST zorunlu kılar; boşluk silmek parola-cümlelerini kırar. |
| Yapılmayanlar | rotasyon yok, ipucu yok, bilgi sorusu yok, parola geçmişi yok | NIST bunları açıkça reddeder. |

**NIST ↔ KVKK gerilimi ve çözümü:** NIST SP 800-63B kompozisyon kurallarına karşı çıkar ve
yerine sızıntı listesi önerir; KVKK'nın *Kişisel Veri Güvenliği Rehberi* karmaşıklığı
önerir. Çözüm: **ikisi birlikte** uygulanır ve kayda şu sıralama geçer — **birincil kontrol
sızıntı kontrolüdür, karmaşıklık ikincil/regülasyon kaynaklıdır.** Bu sıralama, NIST'in asıl
endişesini (kompozisyona *güvenerek* sızıntı kontrolünü *atlamak*) yapısal olarak imkânsız
kılar: sızıntı kontrolü karmaşıklığın bir alternatifi değil, onun **üstüne eklenen** bağımsız
bir kapıdır. Sayılar (minLength 12, "4'ün 3'ü") bir otoritenin birebir dayatması değildir —
`architect`'in ölçülmüş önerisidir; itiraz gelirse sayı değişir, bu sıralama değişmez.

**KARAR 5 — yerleşim: `packages/integrations`.**

```
packages/integrations/src/breach-check/
  types.ts        PasswordBreachChecker portu — SAĞLAYICIDAN BAĞIMSIZ
  hibp/           adapter · client · schemas · mappers · constants
                  __tests__/contract.test.ts · README.md
apps/api/src/auth/password-policy/
  password-policy.ts · password-policy.guard.ts · breach-check.provider.ts (DI)
```

Gerekçe: (1) ROADMAP v0.0.15.2 açıkça `packages/integrations`'ı dokunulan paket sayıyor; (2)
HIBP durumsuz, saf protokol çevirisi — CLAUDE.md §3'ün `packages/integrations` tanımına
("dış sağlayıcı adaptörleri, veritabanına yazma yok") birebir uyar; (3) paket bu Task'tan
önce 9 satır/sıfır emsal taşıyordu, ilk adaptörü buraya koymak paketin var olma sebebini
kurar; (4) bağımlılık yönü (`apps/api` → `packages/integrations`) ihlal edilmiyor. Port
`PasswordBreachChecker.check(password)` imzasında SHA-1/k-anonymity/5-hex önek gibi hiçbir
HIBP detayı yok; `apps/api` yalnızca portu enjekte eder, sağlayıcı adını hiç bilmez. Mekanik
pin: `apps/api/src/**`'da `hibp`/`pwnedpasswords` jetonu → 0 (DI dosyası `breach-check.
provider.ts` açık istisna). ⚠ Bu mekanik pin **elle** doğrulandı; `scripts/guards.sh`'e
kodlanmış bir tarama **yok** — teknik borç (ROADMAP → "v0.0.15.2 kaynaklı borçlar").

**§8'in gerekçeli muafiyetleri** (CLAUDE.md §8'in dokuz adımlı adaptör reçetesi):

| §8 adımı | Durum | Gerekçe |
| --- | --- | --- |
| 3 — kimlik bilgisi | **MUAF** | `TenantIntegrationConfig` altyapısı depoda yok; HIBP `range` ucu kimlik bilgisi istemez (⚠ **A-PM1, ölçülmedi — ağ yok**). |
| 6 — `providerRegistry` | **MUAF** | Altyapı yok; sağlayıcı seçimi kiracı kararı değil, platform kararı. |
| 7 — Admin UI + `healthCheck()` | **MUAF** | Kiracı yapılandırmıyor ⇒ ayar formu yok. |
| 5 — Webhook imzası | **KONUSUZ** | HIBP webhook göndermiyor; tek yön giden `GET`. |
| 2 — sözleşme testi sandbox'a karşı | **SAPMA** | Ağ yok ⇒ kaydedilmiş fikstür + sahte taşıyıcı. ⚠⚠ **Dürüst sınır:** bu test bizim istek şeklimizi ve ayrıştırmamızı doğrular, **sağlayıcının canlı davranışını doğrulamaz.** `pnpm --filter @arkesoft/integrations test:contract` sabit yanıtlarla istek biçimini, eşleştirmeyi ve hata eşlemesini doğrular; HIBP'nin gerçek sunucusu bu testin kapsamı dışındadır. |
| 9 — `docs/integrations/…` | UYGULANIR | `docs/integrations/breach-check-hibp.md`. |

**KARAR 6 — dayanıklılık (§8 adım 4, madde madde).**

| Kalem | Karar | Gerekçe |
| --- | --- | --- |
| Timeout | 2000 ms modül sabiti (`TIMEOUT_MS`, `hibp/constants.ts`), `AbortSignal.timeout` | §8'in "10 sn"i bir varsayılan, arka-ofis/webhook sınıfı içindir; etkileşimli kayıt yolunda 10 sn fail-open'ı arızadan ayırt edilemez kılar ve istek slotunu uzun tutar. Env'den okunmaz. |
| Retry (backoff) | MUAF — bilinçli | Fail-open olduğumuz için retry aynı sonucu geciktirir; egress-IP kota tüketim vektörünü güçlendirir (saldırganın 1 isteği N HIBP isteğine döner); doğru kaldıraç devre kesicidir. |
| Idempotency key | MUAF — konusuz | Çağrı yan etkisiz bir `GET`; idempotency mutasyon tekilleştirmesidir. |
| Devre kesici | VAR — süreç-içi (Redis DEĞİL) | Redis'e bağlamak güvenlik-destekleyici bir kontrolü `RateLimitStoreUnavailableError`'ın fail-CLOSED 503 yoluna dolaylı bağlar ⇒ iki zıt fail modunu karıştırmak olurdu. |
| Ham yanıtın denetim kaydına yazılması | MUAF — ve burada ZARARLI | §8 bunu ödeme/kargo için ister (ihtilaf kanıtı). Burada ham yanıt gerçek sızmış parolaların ~1000 SHA-1 süffiksi, istek ise kullanıcının canlı parolasından türemiş ⇒ AC-6 ve CLAUDE.md §10 madde 7 ile doğrudan çatışır. |

**Loglanan — tek satır, kapalı alan kümesi:**
`{ outcome: 'breached'|'clean'|'unavailable', cause?, durationMs, circuit }`.
5-hex önek **de** loglanmaz (parolayı 1/1.048.576'ya daraltır ve aynı kayıttaki
`userId`/maskeli e-posta ile ilişkilendirilebilir); süffiks sayısı ve ihlal sayısı da
loglanmaz (parola gücü hakkında sinyal taşır).

⚠⚠ **Fail-open iki dalı ayrı pinlenir, tel'de ayrı gerekçe kodu YOK:**

```
5a  taşıyıcı arızası (timeout/ağ) → unavailable → kayıt BAŞARILI + warn + outcome:'unavailable'
5b  devre AÇIK                    → unavailable → kayıt BAŞARILI + warn + outcome:'unavailable'
                                     VE sahte taşıyıcı çağrı sayısı == 0
```

Ayrım yalnızca logun `cause` alanında (`BreachCheckLogCause` — `http`/`timeout`/`network`/
`circuitOpen`, kapalı küme, `Extract<PasswordBreachResult, {outcome:'unavailable'}>['cause']`
`| 'circuitOpen'` olarak türetilmiş). **Sebep:** tel, saldırgana devre durumumuzu
bildirmemeli. ⚠⚠⚠ **DÜZELTME (KARAR-ORK3, Orkestratör + `docs`, T-029 kapanışı):** bu
alanın adı önceden `'hibpUnavailable'` idi ve log `msg` parametresi olarak — yani
çekirdeğin (`apps/api`) sağlayıcı adını taşıyan bir tel/log jetonu olarak — yazılmıştı;
bu, yukarıdaki KARAR 5'in "çekirdek sağlayıcı adını hiç bilmez" ilkesini ihlal ediyordu ve
Task'ın AC-5'i ile bu ADR'nin ilk taslağı birbiriyle çelişiyordu. `security` tur 1 bunu
bulgu olarak yazdı; FIX turu 1'de `msg` sağlayıcıdan bağımsız hâle getirildi
(`'parola sızıntı kontrolü kullanılamıyor'`), `cause` alanı `BreachCheckLogCause` ile
kapalı kümeye daraltıldı. Ayrıntı: ROADMAP v0.0.15.2 bölümünün "DÜZELTME (KARAR-ORK3)" notu.

**Önbellek: YOK.** Önek→süffiks önbelleği parolayı 1/2²⁰'ye daraltan bir anahtarı
paylaşılan Redis'te kalıcılaştırır. Fayda düşük: egress bugünkü oran sınırıyla zaten
tavanlı (aşağıdaki egress tavanı ölçümüne bkz.).

**KARAR 7 — zorunlu kapsam eklemesi (Orkestratör kararı, `A-ORK1`).**
`POST /auth/reset-password` `rate-limit.policy.ts`'in 15 rotasının hiçbirinde yoktu ve
guard Better Auth token'ı doğrulamadan **önce** koşar ⇒ kimliksiz bir saldırgan çöp token +
sınırsız parola ile bu uca vurup sınırsız HIBP çağrısı sürebilirdi (fail-open'ın gerekçesi
olan egress-kota-tüketimi vektörünün ta kendisi — fail-open onu hafifletir ama ortadan
kaldırmaz). `rate-limit.policy.ts`'e eklendi (15 → 16), kapsam kaynağı `'resetTokenBody'`
(gövdenin `token` alanını opak dize olarak okur), yeni eşik ailesi icat edilmedi —
`request-password-reset` ile aynı sınıf (`EMAIL_ACCOUNT_LIMIT`/`EMAIL_IP_LIMIT`, 3/10,
`'reset'` penceresi) yeniden kullanıldı.

**⚠⚠ Egress tavanı ölçümü — KARAR 6'nın "önbellek yok" gerekçesini destekleyen sayı.**
`reset-password`'un **hesap** kovası anahtarı saldırganın verdiği opak token'dır; her
istekte farklı çöp token = her zaman taze kova ⇒ **hesap kovası saldırgan için hiçbir tavan
üretmez.** Gerçek tavan **yalnızca IP kovasından** gelir: `reset-password` 10/saat +
`sign-up/email` 10/saat (ayrı kovalar) ⇒ **bir IP için en fazla 20 HIBP çağrısı/saat**
(devre kesici hiç tetiklenmezse). KARAR 6'nın "önbellek yok, çünkü oran sınırı zaten
tavanlıyor" gerekçesi bu sayıyla geçerlidir. ⚠ **Bu, "F5 (KARAR 7) artık çift tavanlı yaptı"
diye OKUNMAMALI** — hesap kovası bu uçta yapısal olarak tavan üretmez, tek gerçek tavan
IP kovasıdır; KARAR 7 hesap kovasını *eklemiştir* ama onu *etkili* kılmamıştır (token
her zaman taze olduğu için). Bir sonraki karar bu sayıyı öncül alırken bu ayrımı yeniden
okumalı.

**KARAR 8 — istemci tarafı.** `apps/admin`'de parola sıfırlama ekranı yok (0 dosya) ⇒
AC-7 yalnızca `_auth.kayit.tsx`'e uygulanır. `signUpFormSchema`'da `password`'u
`.min(12)` yapmak **yasaklandı** — `resolve-shape-error-message.ts` `'too_small'`'u
`messages.required`'a ("Şifrenizi girin.") eşler, 5 karakterlik bir parola yanlış mesaj
alırdı. İstemci kontrolü `.superRefine`/`.refine` ile `'custom'` üretir. Sayıların tek
kaynağı `packages/trpc`'nin şema katmanına taşındı (`PASSWORD_POLICY`,
`countPasswordCharacterClasses`) — `apps/admin` `apps/api`'ye bağımlı olamayacağı için.
Kural listesi WCAG 3.3.2 gereği her zaman görünür yardım metni olarak eklendi, hatadan
sonra değil.

**KARAR 9 — adaptör `IntegrationError` fırlatmaz, sonuç birliği döner.**
`IntegrationError` bu Task'tan önce depoda yoktu ve v0.6.x'e tarihlenmişti; burada icat
etmek paket-geneli hata hiyerarşisi kararını çalardı ve yanlış şekil olurdu (fail-open,
"erişilemezlik beklenen bir dal" demektir, hata değil). `BreachCheckResult =
{outcome:'breached'} | {outcome:'clean'} | {outcome:'unavailable', cause}` exhaustive
`switch` + `assertNever` ile tüketilir — fail-open dalının unutulması derleme zamanında
imkânsız kılınır.

## SHA-1 gerekçesi

SHA-1 burada **parola saklama için değil, sorgu öneki için** kullanılır: HIBP protokolü
SHA-1'i şart koşar (sunucu veri kümesi SHA-1 ile indekslidir, alternatif yok). Parola
özetimiz etkilenmez — Better Auth **scrypt** kullanır. Çarpışma zayıflığı bu kullanımda
sömürülemez: önek yalnızca bir **kova seçicisi** (ilk 5 hex karakter, sunucuya gönderilir),
karşılaştırma **tam süffiks eşitliğiyle yerelde** yapılır (sunucuya hiç gönderilmeyen kalan
~35 karakter). CLAUDE.md'de SHA-1 yasağı yok.

## Veri modeli, migration, tRPC, kiracı izolasyonu

Yeni tablo yok, migration yok, tRPC sözleşmesi değişmiyor. CLAUDE.md §7'nin tüm maddeleri
konusuz (yeni tabloya bağlı oldukları için). Yeni dış kaynak HIBP kiracıya **kapsamlanmaz
ve kapsamlanmamalı** — platform kuralı; önbellek anahtarı yok, kapsamlandırılacak anahtar
uzayı doğmuyor.

## Versiyon etkisi: minor

Mevcut hesaplar geriye dönük taranmıyor, `sign-in/email`'de zorlama yok ⇒ hiçbir kiracının
hiçbir şey yapması gerekmiyor (ROADMAP'in major tanımı — "tenant'ın müdahalesi gerektiren
değişiklik" — tetiklenmiyor). Etki yalnızca ileriye dönük. Kırılan tüketici sözleşmesi yok:
`/auth/*`'ın tek tüketicisi `apps/admin`, aynı sürümde güncellendi (AC-7). `test:contract`
`appRouter`'ı pinler; `/auth/*` o yüzeyde yok ⇒ public API etkilenmiyor, diff 0.

## Gözden geçirme notu

1. (T-029, FIX turu 1) F1-F7 — modül-yükleme doğrulaması, log `msg` sağlayıcıdan bağımsız
   hâle getirildi, `PasswordBreachResult` discriminated union, `try/finally` devre kesici
   sızıntısı, odak yönetimi (WCAG), `aria-describedby` sırası.
2. (T-029, FIX turu 2) M1-M3 — partition invariant (alt küme × 2 + ayrıklık + boyut
   eşitliği), yöntem kanonikleştirme, URL ayrıştırmanın tek evi.
3. (T-029, FIX turu 3) F8-F10 — erken dönüş kaldırıldı (bkz. ROADMAP "v0.0.15.2 kaynaklı
   borçlar" tablosundaki F8(b) kalemi), küme adı/kriteri düzeltildi, JSDoc sahibine taşındı.
4. (T-029, `docs` kapanışı) ROADMAP v0.0.15.2'nin AC-5 metni KARAR-ORK3 ile düzeltildi
   (yukarıdaki "fail-open iki dalı" bölümüne bkz.); egress tavanı ölçümü ve dürüst sınır
   notları bu ADR'ye eklendi.
