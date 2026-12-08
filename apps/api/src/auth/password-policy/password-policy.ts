import { countPasswordCharacterClasses, PASSWORD_POLICY } from '@arkesoft/trpc'

import { AUTH_DELEGATED_PATHS } from '../auth-delegated-paths.js'
import type { PasswordPolicyViolationReason } from '../../errors/domain/password-policy-violation.error.js'

export { PASSWORD_POLICY }

export function evaluatePasswordPolicy(password: string): PasswordPolicyViolationReason[] {
  const reasons: PasswordPolicyViolationReason[] = []
  if (password.length < PASSWORD_POLICY.minLength) reasons.push('minLength')
  if (password.length > PASSWORD_POLICY.maxLength) reasons.push('maxLength')
  if (countPasswordCharacterClasses(password) < PASSWORD_POLICY.requiredClassCount) {
    reasons.push('complexity')
  }
  return reasons
}

/**
 * `PasswordPolicyGuard`'ın parolayı hangi gövde ALANINDAN okuyacağını
 * ADLANDIRIR (ROADMAP v0.0.15.2, T-029, backend FIX turu 1, F1 — solid tur1
 * `high`, security tur1'in BAĞIMSIZ ölçtüğü AYNI kök). Öncesinde guard bu iki
 * yol literalini (`/auth/sign-up/email`, `/auth/reset-password`) ÜÇ KEZ
 * kodluyordu ve `AUTH_DELEGATED_PATHS`'e KARŞI HİÇ doğrulamıyordu — yol kümesi
 * değişirse (ör. `POST /auth/change-password` delege edilirse) guard SESSİZCE
 * kapsam dışı kalırdı (yükleme anında fail-closed OLMAZDI).
 */
export type PasswordPolicyField = 'password' | 'newPassword'

/**
 * Tek doğruluk kaynağı — `PasswordPolicyGuard` bu haritayı `"METHOD /path"`
 * anahtarıyla sorgular. Büyütmek bu dosyayı DEĞİŞTİRMEYİ gerektirir
 * (inceleme görünürlüğü, emsal: `rate-limit.policy.ts:210-374`'ün
 * `RATE_LIMITED_ROUTES` haritası).
 */
export const PASSWORD_FIELD_BY_ROUTE: ReadonlyMap<string, PasswordPolicyField> = new Map([
  ['POST /auth/sign-up/email', 'password'],
  ['POST /auth/reset-password', 'newPassword'],
])

/**
 * `AUTH_DELEGATED_PATHS`'in gövdede YENİ PAROLA BELİRLENMEYEN alt kümesi —
 * EXPLICIT olarak sayılır, `AUTH_DELEGATED_PATHS`'ten `PASSWORD_FIELD_BY_ROUTE`
 * ÇIKARILARAK TÜRETİLMEZ (T-029 FIX turu 2, M1 — solid tur2 `medium` +
 * security tur2 `low`, AYNI kök). Türetme, yeni bir delege ucun bu listeye
 * sınıflandırılmasını MECBUR KILMAZDI: `AUTH_DELEGATED_PATHS`'E 14. bir yol
 * (ör. dosya başı yorumun verdiği örnek, `POST /auth/change-password`)
 * EKLENİRSE türetilmiş bir küme onu SESSİZCE "parolasız" sayardı — TAM M1'in
 * residüel boşluğu (silme fail-closed oldu, EKLEME fail-OPEN kaldı). Emsal:
 * `__tests__/auth-path-sets.test.ts`'in BEŞİNCİ test bloğu (`AUTH_DELEGATED_
 * IDENTITY_REQUIRED_PATHS`'in AYNI EXPLICIT sayım + partition deseni) —
 * YENİ desen İCAT EDİLMEDİ. Büyütmek bu dosyayı DEĞİŞTİRMEYİ gerektirir.
 *
 * ⚠⚠ YENİDEN ADLANDIRMA + KRİTER DÜZELTMESİ (T-029 FIX turu 3, F9 — security
 * tur3 `low`, SINIF KAPATAN): bu küme ÖNCEDEN `PASSWORD_FREE_DELEGATED_PATHS`
 * idi ve kriteri "parola GÖVDESİ TAŞIMAYAN alt küme" diye YAZIYORDU — bu
 * kriter BEŞ üye için ÖLÇÜLEREK YANLIŞTI (`better-auth@1.7.14` kaynağı satır
 * satır doğrulandı, hepsi ZORUNLU `password` alanı taşıyor):
 * `POST /auth/sign-in/email` (mevcut parolayı doğrular, `sign-in.mjs:245-253`),
 * `POST /auth/two-factor/enable` (`two-factor/index.mjs:46`),
 * `POST /auth/two-factor/disable` (`two-factor/index.mjs:50`),
 * `POST /auth/two-factor/get-totp-uri` (`totp/index.mjs:41`),
 * `POST /auth/two-factor/generate-backup-codes` (`backup-codes/index.mjs:75`).
 * Beşi de gövdesinde `password` taşır ama HİÇBİRİ YENİ bir parola BELİRLEMEZ
 * (mevcut parolayı yalnızca DOĞRULARLAR — kimlik teyidi, parola DEĞİŞTİRME
 * DEĞİL). Yanlış kriter, geleceğe şu riski taşıyordu: `POST /auth/
 * change-password` delege edildiğinde geliştirici "parola gövdesi taşımayan"
 * kümede parola gövdesi TAŞIYAN beş örnek görüp YANLIŞ kuralı çıkarabilirdi
 * ("mevcut parolayı DOĞRULAYAN uçlar buraya gidiyor") ve `change-password`'u
 * (gövdesi `currentPassword` + `newPassword` — YENİ parola BELİRLER) BU
 * kümeye koyabilirdi; partition invariant'ı (aşağıda) TUTAR, modül YÜKLENİR,
 * ama parola politikası + sızıntı kontrolü o uçta SESSİZCE ÇALIŞMAZ. Doğru
 * kriter: "gövdede YENİ parola BELİRLENİYOR mu" — küme adı da buna göre
 * `PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS` olarak değiştirildi.
 */
export const PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS: ReadonlySet<string> = new Set([
  // ⚠ KARŞI-ÖRNEK (F9) — gövdesinde `password` VAR (`sign-in.mjs:245-253`)
  // ama mevcut parolayı yalnızca DOĞRULAR, YENİ parola BELİRLEMEZ.
  'POST /auth/sign-in/email',
  'POST /auth/sign-out',
  'GET /auth/verify-email',
  'POST /auth/send-verification-email',
  'POST /auth/request-password-reset',
  // ⚠ KARŞI-ÖRNEK (F9) — gövdesinde `password` VAR (`two-factor/index.mjs:46`)
  // ama mevcut parolayı yalnızca DOĞRULAR, YENİ parola BELİRLEMEZ.
  'POST /auth/two-factor/enable',
  // ⚠ KARŞI-ÖRNEK (F9) — gövdesinde `password` VAR (`two-factor/index.mjs:50`)
  // ama mevcut parolayı yalnızca DOĞRULAR, YENİ parola BELİRLEMEZ.
  'POST /auth/two-factor/disable',
  // ⚠ KARŞI-ÖRNEK (F9) — gövdesinde `password` VAR (`totp/index.mjs:41`)
  // ama mevcut parolayı yalnızca DOĞRULAR, YENİ parola BELİRLEMEZ.
  'POST /auth/two-factor/get-totp-uri',
  // ⚠ KARŞI-ÖRNEK (F9) — gövdesinde `password` VAR (`backup-codes/index.mjs:75`)
  // ama mevcut parolayı yalnızca DOĞRULAR, YENİ parola BELİRLEMEZ.
  'POST /auth/two-factor/generate-backup-codes',
  'POST /auth/two-factor/verify-totp',
  'POST /auth/two-factor/verify-backup-code',
])

const PASSWORD_FIELD_ROUTES: ReadonlySet<string> = new Set(PASSWORD_FIELD_BY_ROUTE.keys())

// Modül YÜKLENİRKEN PARTITION doğrulaması (T-029 FIX turu 2, M1; FIX turu 3,
// F9 — küme YENİDEN ADLANDIRILDI, invariant'ın KENDİSİ DEĞİŞMEDİ) — emsal
// `rate-limit.policy.ts`'in `buildPolicy`'si, `step-up/sensitive-
// operations.ts:80-90`'ın AYNI ilkesi VE `__tests__/auth-path-sets.test.ts:
// 142-181`'in BEŞİNCİ test bloğu (alt küme + ayrıklık + tam örtüşme —
// `toContain`/`.some()` DEĞİL, ADR-0014). Dört adım, TÜMÜ fail-closed:
//   (1) PASSWORD_FIELD_ROUTES ⊆ AUTH_DELEGATED_PATHS — F1'DE VARDI, KORUNDU
//       (yazım hatası/silme fail-closed kalır).
//   (2) PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS ⊆ AUTH_DELEGATED_PATHS — AYNI
//       yönde YENİ, simetrik koruma.
//   (3) iki küme AYRIKTIR — bir rota ikisine BİRDEN sınıflandırılamaz.
//   (4) birleşimleri TAM OLARAK AUTH_DELEGATED_PATHS'TİR (boyut eşitliği;
//       (1)+(2) ZATEN alt küme olduğunu garantilediği için boyut eşitliği
//       KÜME EŞİTLİĞİNE eşdeğerdir) — YENİ bir delege uç (14.) HİÇBİR tarafa
//       sınıflandırılmadan eklenirse modül BU SATIRDA YÜKLENEMEZ (M1'in asıl
//       düzeltmesi: EKLEME artık fail-OPEN DEĞİL).
for (const routeKey of PASSWORD_FIELD_ROUTES) {
  if (!AUTH_DELEGATED_PATHS.has(routeKey)) {
    throw new Error(
      `password-policy.ts: "${routeKey}" AUTH_DELEGATED_PATHS içinde değil (yazım hatası olabilir)`,
    )
  }
}

for (const routeKey of PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS) {
  if (!AUTH_DELEGATED_PATHS.has(routeKey)) {
    throw new Error(
      `password-policy.ts: PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS içindeki "${routeKey}" AUTH_DELEGATED_PATHS içinde değil (yazım hatası olabilir)`,
    )
  }
}

for (const routeKey of PASSWORD_FIELD_ROUTES) {
  if (PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS.has(routeKey)) {
    throw new Error(
      `password-policy.ts: "${routeKey}" HEM PASSWORD_FIELD_BY_ROUTE HEM PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS'TE — iki sınıf AYRIK olmalı`,
    )
  }
}

const classifiedRouteCount =
  PASSWORD_FIELD_ROUTES.size + PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS.size
if (classifiedRouteCount !== AUTH_DELEGATED_PATHS.size) {
  throw new Error(
    `password-policy.ts: AUTH_DELEGATED_PATHS'in ${String(AUTH_DELEGATED_PATHS.size)} elemanından ${String(classifiedRouteCount)}'i PASSWORD_FIELD_BY_ROUTE/PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS'TE sınıflandırıldı — en az bir delege uç HİÇBİR tarafa ait değil (partition ihlali; yeni bir delege uç eklendiyse parola alanı kararı verilmeden modül YÜKLENEMEZ)`,
  )
}
