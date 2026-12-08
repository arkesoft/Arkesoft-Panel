// @arkesoft/api — PASSWORD_BREACHED (ROADMAP v0.0.15.2, T-029/S2, architect
// A-A29-6 + KARAR 9)
//
// `password-policy.guard.ts`'in (S6/S7, bu dosyanın DIŞINDA) HIBP sonucu
// `PasswordBreachResult.outcome === 'breached'` iken fırlattığı TEK hata
// (T-029 FIX turu 2, solid tur2 `low` — bu satır ÖNCEDEN BAYAT bir tip/alan
// adı taşıyordu, `BreachCheckResult.kind`; o tip/alan hiçbir zaman mevcut
// değildi, yalnızca BU YORUM düzeltildi, tip adları RENAME EDİLMEDİ).
// `PasswordPolicyViolationError`'dan (yerel politika ihlali) BİLİNÇLİ OLARAK
// AYRI bir koddur — AC-3: "politika hatasından AYRI kod".
//
// `context` BİLEREK `{}` — `InvalidPasswordError`'ın AYNI disiplini: ne
// denenen parola ne onun 5-hex HIBP öneki ne de ihlal sayısı burada veya
// herhangi bir log kaydında TUTULUR (architect'in AC-6'nın ÖTESİNDE bağlayıcı
// kararı: "5-hex önek DE loglanmaz" — bu hatanın context'i o kararı yeniden
// AÇMAZ, sıfır bırakır). HIBP taşıyıcı sonucunun kendi `{outcome, cause,
// durationMs, circuit}` log satırı `packages/integrations`/guard katmanının
// işidir, bu dosyanın DEĞİL.

import { AppError, ERROR_MESSAGE_KEYS } from '@arkesoft/errors'

export class PasswordBreachedError extends AppError {
  constructor() {
    super({
      code: 'PASSWORD_BREACHED',
      httpStatus: 400,
      userMessageKey: ERROR_MESSAGE_KEYS.PASSWORD_BREACHED,
      isRetryable: false,
    })
  }
}
