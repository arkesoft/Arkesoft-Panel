// @arkesoft/api — PASSWORD_POLICY_NOT_MET (ROADMAP v0.0.15.2, T-029/S2,
// architect A-A29-6)
//
// `password-policy.guard.ts`'in (S6/S7, bu dosyanın DIŞINDA) fırlattığı hata.
// architect'in A-A29-6 kararı BAĞLAYICI: AC-1'in "her eksen için ayrı vaka"
// şartı ayrı bir TEST VAKASI anlamına gelir, ayrı bir TEL KODU değil — bu
// yüzden `minLength`/`maxLength`/`complexity` üç eksen için ÜÇ sınıf AÇILMAZ,
// TEK sınıf + ihlal edilen eksenlerin listesi.
//
// `reasons` BİLEREK `context`'e yazılır, `publicDetails`'e DEĞİL — kural
// kimlikleri (`'minLength' | 'maxLength' | 'complexity'`) PII/sır TAŞIMAZ
// (`ValidationError.fields`'in AYNI disiplini: yalnızca kural adı, denenen
// parola DEĞİL) ama bu hatanın kullanıcıya dönük mesajı jeneriktir (ADR-0030
// taslağı, KARAR 8 — sayılar `packages/trpc`'nin şema katmanından istemci
// tarafında enterpolasyonla gösterilir, sunucu metni ikinci bir doğruluk
// kaynağı AÇMAZ) ⇒ `publicDetails` override EDİLMEDİ, taban sınıfın boş
// nesnesi kalır.

import { AppError, ERROR_MESSAGE_KEYS } from '@arkesoft/errors'

/**
 * Politikanın denetlediği üç eksen (architect KARAR 4). Discriminated
 * union DEĞİL — basit bir literal birleşim, çünkü bu değerler yalnızca
 * LOGLAMA için bir ETİKET taşır, bir durum makinesi dallanması YOK.
 */
export type PasswordPolicyViolationReason = 'minLength' | 'maxLength' | 'complexity'

export class PasswordPolicyViolationError extends AppError {
  readonly reasons: readonly PasswordPolicyViolationReason[]

  constructor(reasons: readonly PasswordPolicyViolationReason[]) {
    super({
      code: 'PASSWORD_POLICY_NOT_MET',
      httpStatus: 400,
      userMessageKey: ERROR_MESSAGE_KEYS.PASSWORD_POLICY_NOT_MET,
      context: { reasons },
      isRetryable: false,
    })
    this.reasons = reasons
  }
}
