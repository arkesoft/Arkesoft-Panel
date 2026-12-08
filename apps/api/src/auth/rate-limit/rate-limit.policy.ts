// @arkesoft/api — oran sınırlama POLİTİKASI: SAF modül (ROADMAP v0.0.5,
// T-006/S8, architect "ENV ŞEMASI" → "EŞİKLER ENV'DE DEĞİL", AC7 "eşik
// gevşetilemez")
//
// ⚠ BU DOSYA `process.env`/`ApiEnv` OKUMAZ — mekanik kanıt (DoD §3):
// `grep -nE 'process\.env|ApiEnv' rate-limit.policy.ts` → 0 satır. `5/20/3/10`
// eşikleri burada MODÜL SABİTİ. Pencere SÜRELERİ (saniye) BURADA YOK —
// `rate-limit.guard.ts` `ApiEnv`'den okur ve `RateLimitWindowKind`'e göre
// hangi env değişkenini kullanacağını SEÇER; bu dosya o seçimi YAPMAZ,
// SEÇENEĞİ (etiketi) adlandırır.
//
// S5'in A-G6 düzeltmesi (bağlayıcı, S8 handoff §1): gerçek Better Auth uç
// adı `POST /auth/request-password-reset`'tir, architect'in "HATA
// SINIFLARI"/"K3" metninde yazdığı `forget-password` DEĞİL. Bu yazım
// hatasının bir daha SESSİZCE tekrarlanmaması için dört rotanın anahtarı
// `AUTH_DELEGATED_PATHS`'E KARŞI MODÜL YÜKLENİRKEN doğrulanır (`buildPolicy`)
// — sapma varsa FIRLATILIR; literal kopyalanıp doğrulanmadan BIRAKILMAZ.
//
// GÜNCELLEME (T-016 FIX turu 1, madde 1/F1, `high`) — ALTI `/auth/two-factor/*`
// ucu EKLENDİ (dört → on). Güvenlik tur 1'in ÖLÇTÜĞÜ boşluk: bu altı uç
// `auth-instance.ts`'in `rateLimit: { enabled: false }` KARARINDAN (Better
// Auth'un KENDİ sınırlayıcısı kapalı, S8'in Redis tabanlısıyla ÇATIŞMASIN
// diye) MUAF TUTULMUŞ gibi davranıyordu — AMA bu dosya onları HİÇ TANIMIYORDU,
// yani ikisi ARASINDA da sınırsız kalıyorlardı (fail-open, `rate-limit.guard.ts`
// politika bulunamazsa `true` döner). Üçü (`enable`/`disable`/`get-totp-uri`/
// `generate-backup-codes`) birer PAROLA ORACLE'I — sömürü senaryosu çalıntı
// oturum çerezi + parola tahmin döngüsü (`rate-limit.guard.ts` dosya başı
// yorumu). İKİSİ (`verify-totp`/`verify-backup-code`) ise Better Auth'un
// KENDİ hesap kilidinin (`totp/index.mjs:137-166`, `isSignIn` ile KOŞULLU)
// OTURUM YOLUNDA (2FA kurulum onayı, `isSignIn===false`) HİÇ ÇALIŞMADIĞI
// bir ikinci boşluğu KAPATIR — bkz. `rate-limit.guard.ts`'in
// `extractTwoFactorVerifyAccountScope` yorumu.
//
// EŞİK KOORDİNASYONU (bağlayıcı, `auth-instance.ts` dosya başı yorumu — "iki
// ayrı, koordinesiz eşik AYNI anda çalışmasın"): bu altı rota İÇİN YENİ bir
// eşik/pencere AİLESİ İCAT EDİLMEDİ — risk şekli (parola/kod TAHMİNİ) `login`
// penceresiyle (K3, 15dk) VE `LOGIN_ACCOUNT_LIMIT`/`LOGIN_IP_LIMIT` (5/20) İLE
// AYNI olduğu için AYNI sabitler YENİDEN KULLANILIR — üçüncü, koordinesiz bir
// eşik ailesi (ör. yeni bir `AUTH_TWO_FACTOR_RATE_WINDOW_SECONDS` env'i)
// BİLEREK EKLENMEDİ.
//
// GÜNCELLEME (ROADMAP v0.0.15.1, T-017/S1, K1 — ZİNCİRİN BLOKE EDİCİ ilk
// adımı): İKİ yeni rota (`POST /auth/sessions/revoke`,
// `POST /auth/sessions/revoke-all`) eklendi (on → on iki). Bu ikisi
// `AUTH_DELEGATED_PATHS`'TE YOK — Better Auth'a delege EDİLMİYORLAR, kendi
// `sessions.controller.ts`'imizin uçları (`AUTH_OWN_PATHS`, bkz.
// `auth-own-paths.ts`). `buildPolicy`'nin yazım-hatası guard'ı BU YÜZDEN
// genişletildi: `AUTH_DELEGATED_PATHS.has(routeKey) ||
// AUTH_OWN_PATHS.has(pathOf(routeKey))` — GEVŞETME DEĞİL, guard hâlâ
// TANIMSIZ her routeKey'de (ikisinin de dışında) FIRLATIR (aşağıdaki
// `pathOf` yardımcısına bkz).
//
// Risk şekli (parola TAHMİNİ — oturum iptali de kimlik doğrulama sonrası bir
// hassas işlemdir, 2FA'nın dört "kimlik gerekli" ucuyla BİREBİR aynı tehdit
// modeli) `login` penceresiyle AYNI olduğu için YİNE `LOGIN_ACCOUNT_LIMIT`/
// `LOGIN_IP_LIMIT` (5/20) YENİDEN KULLANILIR — üçüncü bir eşik ailesi/env
// YİNE EKLENMEDİ. Hesap kapsamı `sessionUserId` — kaynağı
// `RequestContext.auth` (`rate-limit.guard.ts`'in ZATEN var olan
// `resolveSessionUserIdScopeValue`'u, BU dosyada DEĞİŞİKLİK YOK): DOĞRULANMIŞ
// oturumdan gelir, ham çerezden/gövdeden DEĞİL — saldırgan `userId`'yi SEÇEMEZ.
//
// GÜNCELLEME (ROADMAP v0.0.15.2, T-029/S3, architect KARAR 7 / R-A29-2 —
// ⭐ Orkestratör'ün ÖLÇTÜĞÜ boşluk): `POST /auth/reset-password` ONBEŞ →
// ONALTI rotaya eklendi. ÖLÇÜM: bu rota `AUTH_DELEGATED_PATHS`'TE
// (`auth-delegated-paths.ts:116`) zaten VARDI ama `rate-limit.policy.ts`
// HİÇ TANIMIYORDU — guard fail-open olduğu için (politika YOKSA `true`
// döner, `rate-limit.guard.ts`) bu rota SINIRSIZDI. Risk: Better Auth
// token'ı DOĞRULAMADAN ÖNCE bu guard koşar (`dispatch.mjs:212`) — kimliksiz
// bir saldırgan ÇÖP token + rastgele parola ile bu ucu vurup HIBP'ye
// (`password-policy` modülü, ayrı alt görev) SINIRSIZ dış ağ çağrısı
// yaptırabilirdi; bu TAM OLARAK fail-open seçiminin gerekçesi olan "egress
// kota tüketimi" vektörü, fail-open onu HAFİFLETİR ama ORTADAN KALDIRMAZ.
//
// EŞİK: risk şekli `request-password-reset` ile AYNI sınıf (e-posta/hesap
// başına sınırlı dış kaynak tüketimi) olduğu için YENİ bir eşik ailesi İCAT
// EDİLMEDİ — `EMAIL_ACCOUNT_LIMIT`/`EMAIL_IP_LIMIT` (3/10) + `'reset'`
// penceresi YENİDEN KULLANILIR (bu dosyanın yukarıdaki BAĞLAYICI kuralıyla
// AYNI ilke).
//
// HESAP KAPSAMI: YENİ `'resetTokenBody'` kaynağı — gövdenin `token` alanını
// OPAK bir dize olarak okur (decode/doğrulama YOK, `RateLimitService.
// buildScopeKey` ZATEN HMAC'ler). Emsal BİREBİR `twoFactorChallengeOrSession`
// kaynağının ham çerezi opak okuyup HMAC'lemesiyle AYNI (yukarıdaki tip
// yorumu). Gövdede `token` YOKSA hesap kapsamı ATLANIR, yalnızca IP kapsamı
// uygulanır (`extractAccountScopeValue`'nun AYNI "yoksa atla" deseni).

import { AUTH_DELEGATED_PATHS } from '../auth-delegated-paths.js'
import { AUTH_OWN_PATHS } from '../auth-own-paths.js'
// FIX turu 1, madde 11 (solid M-1) — yol normalizasyonu ARTIK ortak
// `http/normalize-request-path.ts`'ten İTHAL EDİLİR.
import { normalizeRequestPath } from '../../http/normalize-request-path.js'
// ROADMAP v0.1.0, T-019/S9a (architect F15, ADR-0021 §2 koşul E) — ÜÇÜNCÜ
// yol kümesi, dosya başı GÜNCELLEME yorumuna bkz.
import { TRPC_RATE_LIMITED_PATHS } from './trpc-rate-limited-paths.js'

/**
 * Hangi env penceresinin (`rate-limit.guard.ts` → `AUTH_LOGIN_RATE_WINDOW_SECONDS`
 * / `AUTH_RESET_RATE_WINDOW_SECONDS`) kullanılacağını ADLANDIRIR — SEÇİM
 * burada YAPILMAZ, okuyucu (guard) `ApiEnv`'den okur.
 */
export type RateLimitWindowKind = 'login' | 'reset'

/**
 * Hesap kapsamının HANGİ İSTEK YÜZEYİNDEN türetildiğini ADLANDIRIR — SEÇİM
 * burada YAPILMAZ, okuyucu (`rate-limit.guard.ts`) bu etikete göre dört
 * ayrı çıkarım yolundan birini ÇALIŞTIRIR (T-016 FIX turu 1, madde 1/F1):
 *
 *   - `'emailBody'` — gövdenin `email` alanı (K3'ün ORİJİNAL dört rotası).
 *     Oturum/çerez GEREKMEZ, kimlik HENÜZ YOK.
 *   - `'sessionUserId'` — `AuthContextMiddleware`'in ZATEN çözdüğü
 *     `RequestContext.auth` (`kind==='authenticated'` İSE `userId`). Bu DÖRT
 *     uç (`enable`/`disable`/`get-totp-uri`/`generate-backup-codes`)
 *     `AUTH_DELEGATED_IDENTITY_REQUIRED_PATHS`'TE (Better Auth'un KENDİSİ
 *     `sessionMiddleware`/`sensitiveSessionMiddleware` BEKLER) — bu yüzden
 *     `AUTH_EXEMPT_PATHS`'TE DEĞİLDİR ve `AuthContextMiddleware` normal
 *     akışında `context.auth`'u ZATEN DOLDURUR; guard bunu YENİDEN
 *     ÇÖZMEZ, OKUR (ikinci bir oturum sorgusu YOK).
 *   - `'twoFactorChallengeOrSession'` — `verify-totp`/`verify-backup-code`.
 *     Bu İKİSİ `AUTH_EXEMPT_PATHS`'TEDİR (`AuthContextMiddleware`
 *     `context.auth`'u HİÇ doldurmaz, bkz. o dosyanın "exempt" dalı) — guard
 *     HAM çerez başlığını okur: ÖNCE Better Auth'un `two_factor` challenge
 *     çerezi (ön-giriş modu, `isSignIn===true`), YOKSA normal
 *     `session_token` çerezi (2FA KURULUM ONAYI modu, `isSignIn===false` —
 *     Better Auth'un KENDİ hesap kilidinin BU modda HİÇ çalışmadığı boşluk).
 *     İKİSİ DE HAM, OPAK dize olarak `RateLimitService.buildScopeKey`'e
 *     geçer (HMAC'lenir, decode/doğrulama YAPILMAZ) — `rate-limit.guard.ts`'in
 *     `extractTwoFactorVerifyAccountScope` fonksiyonuna bkz.
 *   - `'resetTokenBody'` — ROADMAP v0.0.15.2, T-029/S3 (dosya başı
 *     GÜNCELLEME yorumu). Gövdenin `token` alanı (`POST /auth/reset-password`,
 *     Better Auth'un `requestPasswordResetCallback`'in ürettiği URL'den
 *     TAŞINIR). HAM, OPAK dize olarak `RateLimitService.buildScopeKey`'e
 *     geçer (HMAC'lenir, decode/doğrulama YAPILMAZ) — `twoFactorChallengeOrSession`
 *     İLE AYNI "opak oku, kütüphaneye doğrulatma" ilkesi. GÜNCELLEME (T-029
 *     FIX turu 1, F5 — security tur1 `medium`): Better Auth'un KENDİSİ
 *     token'ı `ctx.body.token || ctx.query?.token` okuduğu için gövdede
 *     `token` YOKSA (veya boş/yalnızca boşluksa) `rate-limit.guard.ts`
 *     SORGU DİZESİNDEKİ `token`'a DÜŞER; İKİSİ DE YOKSA hesap kapsamı
 *     ATLANIR (`'emailBody'`'nin AYNI "yoksa atla" deseni).
 */
export type RateLimitAccountScopeSource =
  'emailBody' | 'sessionUserId' | 'twoFactorChallengeOrSession' | 'resetTokenBody'

export type RateLimitPolicy = {
  readonly routeKey: string
  readonly windowKind: RateLimitWindowKind
  readonly accountLimit: number
  readonly ipLimit: number
  /** K3 — "başarılı giriş hesap sayacını SIFIRLAR" (yalnızca giriş ucunda `true`). */
  readonly resetAccountOnSuccess: boolean
  /** T-016 FIX turu 1, madde 1/F1 — hesap kapsamının çıkarım yolu (yukarıdaki tip yorumuna bkz). */
  readonly accountScopeSource: RateLimitAccountScopeSource
}

// --- K3 eşikleri — MODÜL SABİTİ, env'den OKUNMAZ, GEVŞETİLEMEZ (AC7) -------

/** Giriş: hesap başına 5 başarısız / 15 dk. */
const LOGIN_ACCOUNT_LIMIT = 5
/**
 * Giriş: IP başına 20 deneme / 15 dk. K3'ün metni "20 BAŞARISIZ" diyor; FIX
 * turu 1 (solid M-6) bunu ÖLÇTÜ — gerçek davranış "20 DENEME"dir (başarılı
 * girişler de sayılır, SIFIRLANMAZ). BİLİNÇLİ: `rate-limit.guard.ts` dosya
 * başı yorumu — hesap sayacının tersine, IP sayacını başarıda sıfırlamak
 * paylaşılan IP'de bir saldırganın KENDİ hesabıyla ara sıra giriş yaparak
 * sınırı sıfırlamasına (kurbana karşı sınırsız deneme) izin verirdi.
 */
const LOGIN_IP_LIMIT = 20
/** Şifre sıfırlama VE onaylı genişletme (kayıt, doğrulama e-postası): e-posta başına 3/saat. */
const EMAIL_ACCOUNT_LIMIT = 3
/** Şifre sıfırlama VE onaylı genişletme: IP başına 10/saat. */
const EMAIL_IP_LIMIT = 10

/**
 * `routeKey`'in (`"METHOD /path"`) boşluktan SONRAKİ kısmını (yalnızca yol)
 * döner — T-017/S1, K1: `AUTH_OWN_PATHS` yöntemsiz, salt yol taşır
 * (`auth-own-paths.ts:22-26`), bu yüzden `buildPolicy`'nin guard'ının onunla
 * karşılaştırabilmesi için routeKey'den yöntemi SOYMASI gerekir.
 */
function pathOf(routeKey: string): string {
  const spaceIndex = routeKey.indexOf(' ')
  return spaceIndex === -1 ? routeKey : routeKey.slice(spaceIndex + 1)
}

function buildPolicy(
  routeKey: string,
  windowKind: RateLimitWindowKind,
  accountLimit: number,
  ipLimit: number,
  resetAccountOnSuccess: boolean,
  accountScopeSource: RateLimitAccountScopeSource,
): readonly [string, RateLimitPolicy] {
  if (
    !AUTH_DELEGATED_PATHS.has(routeKey) &&
    !AUTH_OWN_PATHS.has(pathOf(routeKey)) &&
    !TRPC_RATE_LIMITED_PATHS.has(pathOf(routeKey))
  ) {
    // Mekanik kanıt: architect'in "forget-password" yazım hatasının bir daha
    // SESSİZCE tekrarlanamayacağının GARANTİSİ — modül bu satırda YÜKLENEMEZ.
    // T-017/S1, K1 — guard GEVŞETİLMEDİ: `AUTH_DELEGATED_PATHS`'E DE
    // `AUTH_OWN_PATHS`'E DE `TRPC_RATE_LIMITED_PATHS`'E DE (T-019/S9a) AİT
    // OLMAYAN herhangi bir routeKey (yazım hatası dahil) YİNE bu satırda
    // FIRLATIR.
    throw new Error(
      `rate-limit.policy.ts: "${routeKey}" ne AUTH_DELEGATED_PATHS ne AUTH_OWN_PATHS ne TRPC_RATE_LIMITED_PATHS içinde (yazım hatası olabilir)`,
    )
  }

  return [
    routeKey,
    { routeKey, windowKind, accountLimit, ipLimit, resetAccountOnSuccess, accountScopeSource },
  ]
}

const RATE_LIMITED_ROUTES: ReadonlyMap<string, RateLimitPolicy> = new Map([
  buildPolicy(
    'POST /auth/sign-in/email',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    true,
    'emailBody',
  ),
  buildPolicy(
    'POST /auth/request-password-reset',
    'reset',
    EMAIL_ACCOUNT_LIMIT,
    EMAIL_IP_LIMIT,
    false,
    'emailBody',
  ),
  // Kullanıcı onaylı KAPSAM GENİŞLETMESİ (2026-10-29, architect riski 7):
  // ikisi de e-posta GÖNDERİYOR → mail bombing + SMTP itibar kaybı riski.
  // Şifre sıfırlamanın AYNI eşikleri (3/saat hesap, 10/saat IP) kullanılır.
  buildPolicy(
    'POST /auth/sign-up/email',
    'reset',
    EMAIL_ACCOUNT_LIMIT,
    EMAIL_IP_LIMIT,
    false,
    'emailBody',
  ),
  buildPolicy(
    'POST /auth/send-verification-email',
    'reset',
    EMAIL_ACCOUNT_LIMIT,
    EMAIL_IP_LIMIT,
    false,
    'emailBody',
  ),
  // T-016 FIX turu 1, madde 1/F1 (`high`) — altı yeni rota, dosya başı
  // GÜNCELLEME yorumu. DÖRDÜ (`enable`/`disable`/`get-totp-uri`/
  // `generate-backup-codes`) parola oracle'ı — `sessionUserId` kapsamı.
  buildPolicy(
    'POST /auth/two-factor/enable',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    false,
    'sessionUserId',
  ),
  buildPolicy(
    'POST /auth/two-factor/disable',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    false,
    'sessionUserId',
  ),
  buildPolicy(
    'POST /auth/two-factor/get-totp-uri',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    false,
    'sessionUserId',
  ),
  buildPolicy(
    'POST /auth/two-factor/generate-backup-codes',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    false,
    'sessionUserId',
  ),
  // İKİSİ — kod/yedek kod TAHMİNİ, `twoFactorChallengeOrSession` kapsamı
  // (oturum yolundaki kilit boşluğunun TELAFİSİ, dosya başı yorumu).
  buildPolicy(
    'POST /auth/two-factor/verify-totp',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    false,
    'twoFactorChallengeOrSession',
  ),
  buildPolicy(
    'POST /auth/two-factor/verify-backup-code',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    false,
    'twoFactorChallengeOrSession',
  ),
  // T-017/S1, K1 (`AUTH_OWN_PATHS`, Better Auth'a DELEGE EDİLMEYEN kendi
  // oturum uçlarımız) — risk şekli 2FA'nın dört "kimlik gerekli" ucuyla
  // BİREBİR aynı (parola/oturum tahmini), dosya başı GÜNCELLEME yorumu.
  buildPolicy(
    'POST /auth/sessions/revoke',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    false,
    'sessionUserId',
  ),
  buildPolicy(
    'POST /auth/sessions/revoke-all',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    false,
    'sessionUserId',
  ),
  // ROADMAP v0.1.0, T-019/S9a (architect F15, ADR-0021 §2 koşul E) — İKİ yeni
  // rota, `trpc-rate-limited-paths.ts`'in dosya başı yorumuna bkz. Risk şekli
  // (doğrulanmış bir hesabın slug ad uzayını TARAMASI/numaralandırması —
  // `checkSlugAvailability`'nin `taken` çıktısı bir kiracının VARLIĞINI
  // bildirir, ADR-0021 §3) `login` ailesiyle AYNI sınıf olduğu için ÜÇÜNCÜ,
  // koordinesiz bir eşik/env ailesi İCAT EDİLMEDİ — `LOGIN_ACCOUNT_LIMIT`/
  // `LOGIN_IP_LIMIT` YENİDEN KULLANILIR (dosyanın `:34-40`'ındaki BAĞLAYICI
  // kural). Hesap kapsamı `sessionUserId` — ikisi de `protectedProcedure`
  // (ADR-0021 §1), yani `AuthContextMiddleware` bu rotalarda `context.auth`'u
  // ZATEN doldurmuştur (2FA-kimlik-gerekli dört ucun BİREBİR emsali).
  buildPolicy(
    'GET /trpc/registration.checkSlugAvailability',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    false,
    'sessionUserId',
  ),
  buildPolicy(
    'POST /trpc/registration.createTenant',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    false,
    'sessionUserId',
  ),
  // T-019 gate tur1 düzeltmesi (security, medium) — ÜÇÜNCÜ rota:
  // `onboardingChecklist`, `trpc-rate-limited-paths.ts`'in GÜNCELLENMİŞ dosya
  // başı yorumuna bkz. Önceki değerlendirme ("girdi zaten üye olduğu bilinen
  // bir kiracıya aittir, numaralandırma yüzeyi DEĞİL") ÖLÇÜLEREK YANLIŞ
  // bulundu — `input.slug` SALDIRGAN kontrolündedir ve prosedür ÜYE
  // OLUNMAYAN slug'ları da AYNI 404'e indirger, bu yüzden TAM OLARAK
  // `checkSlugAvailability` ile AYNI numaralandırma sınıfı. AYNI eşik/kapsam
  // ailesi (`LOGIN_ACCOUNT_LIMIT`/`LOGIN_IP_LIMIT`, `sessionUserId`) burada da
  // YENİDEN KULLANILIR — dördüncü, koordinesiz bir aile İCAT EDİLMEDİ.
  buildPolicy(
    'GET /trpc/registration.onboardingChecklist',
    'login',
    LOGIN_ACCOUNT_LIMIT,
    LOGIN_IP_LIMIT,
    false,
    'sessionUserId',
  ),
  // ROADMAP v0.0.15.2, T-029/S3 (architect KARAR 7 / R-A29-2) — ONALTINCI
  // rota, dosya başı GÜNCELLEME yorumuna bkz. `request-password-reset` İLE
  // AYNI eşik ailesi (`EMAIL_ACCOUNT_LIMIT`/`EMAIL_IP_LIMIT`, `'reset'`
  // penceresi); hesap kapsamı YENİ `'resetTokenBody'` kaynağı (gövdenin
  // `token` alanı, OPAK).
  buildPolicy(
    'POST /auth/reset-password',
    'reset',
    EMAIL_ACCOUNT_LIMIT,
    EMAIL_IP_LIMIT,
    false,
    'resetTokenBody',
  ),
])

/**
 * İsteğin oran sınırlı ON ALTI rotadan birine ait olup olmadığını belirler
 * (T-016 FIX turu 1, madde 1/F1 — dört → on; T-017/S1, K1 — on → on iki;
 * T-019/S9a — on iki → on dört; T-019 gate tur1 düzeltmesi (security,
 * medium) — on dört → on beş; T-029/S3 — on beş → on altı, dosya başı
 * GÜNCELLEME yorumları). Normalizasyon `auth-delegated-paths.ts`'in
 * `isAuthDelegatedPath`'iyle BİREBİR aynı (sondaki `/` soyulur, sorgu
 * dizesi/fragman karışmaz, büyük/küçük harf DUYARLI, metot büyük/küçük harf
 * DUYARSIZ).
 *
 * GÜNCELLEME (T-021 FIX turu 3, security tur2 F2-TUR2, `medium`): doğrudan
 * eşleşme büyük/küçük harf DUYARLI kalır (yukarıdaki satır DOĞRU — `/trpc`
 * MOUNT öneki `normalizeRequestPath`'te ZATEN kanonikleştirildi,
 * `http/normalize-request-path.ts`'in dosya başı GÜNCELLEME yorumuna bkz.).
 * AMA `AUTH_OWN_PATHS`'in (`sessions.controller.ts`'in TAMAMEN STATİK üç
 * yolu — kullanıcı/kiracı girdisi TAŞIMAZ, `/trpc`'nin prosedür adı gibi
 * ANLAMLI bir büyük/küçük harf ekseni YOK) kendi, AYRI bir boşluğu VARDI:
 * Express'in `@Post('auth/sessions/revoke')` gibi TAMAMEN statik rota
 * dekoratörleri `trpc/*path` joker rotasının AKSİNE SADECE mount önekini
 * DEĞİL, TÜM statik segmentleri (`sessions`/`revoke`) büyük/küçük harf
 * DUYARSIZ eşleştirir — `/AUTH/sessions/revoke` VE `/Auth/Sessions/Revoke`
 * İKİSİ DE AYNI handler'a ULAŞIR (CANLI kanıt, security tur2 §2(b)) ama
 * doğrudan `Map.get` İKİSİNİ DE KAÇIRIRDI. Bu üç yol TAMAMEN STATİK
 * OLDUĞU İÇİN (`/trpc`'nin prosedür segmentinin AKSİNE) tam küçük harfe
 * ÇEVİRİP karşılaştırmak YENİ bir eksen AÇMAZ — `AUTH_DELEGATED_PATHS`'E
 * (Better Auth'un delege yüzeyi, security tur2 §2(c)'nin ZATEN SAĞLAM
 * bulduğu) BİLEREK DOKUNULMADI, bu fallback YALNIZCA `AUTH_OWN_PATHS`
 * üyeliğini kontrol eder.
 */
export function resolveRateLimitPolicy(
  method: string,
  rawUrl: string,
): RateLimitPolicy | undefined {
  const methodUpper = method.toUpperCase()
  const normalizedPathname = normalizeRequestPath(rawUrl)

  const direct = RATE_LIMITED_ROUTES.get(`${methodUpper} ${normalizedPathname}`)

  if (direct !== undefined) {
    return direct
  }

  // Dar, KAPALI küme fallback'i — dosya başı GÜNCELLEME yorumuna bkz.
  // `AUTH_OWN_PATHS`'in ÜÇ literalinin TAMAMI zaten küçük harf; bu yüzden
  // `foldedOwnPath === normalizedPathname.toLowerCase()` eşitliği hem
  // `/AUTH/sessions/revoke` (mount öneki büyük) hem `/Auth/Sessions/Revoke`
  // (TÜM segmentler karışık) varyantlarını AYNI kanonik anahtara indirger.
  const foldedOwnPath = normalizedPathname.toLowerCase()

  if (AUTH_OWN_PATHS.has(foldedOwnPath)) {
    return RATE_LIMITED_ROUTES.get(`${methodUpper} ${foldedOwnPath}`)
  }

  return undefined
}
