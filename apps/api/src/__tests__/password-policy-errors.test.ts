// @arkesoft/api — PasswordPolicyViolationError / PasswordBreachedError birim
// testleri (ROADMAP v0.0.15.2, T-029/S2, architect A-A29-6)
//
// `AccountTemporarilyLockedError — birim` testinin (`account-temporarily-
// locked-error.test.ts`) AYNI deseni: bu iki sınıfın `code`/`httpStatus`/
// `userMessageKey`/`isRetryable`/`logLevel` alanlarının architect'in
// sözleşmesini (400 + isRetryable: false + İKİ AYRI kod) TAM karşıladığını ve
// `context`'in PII/sır TAŞIMADIĞINI doğrular. Guard'ın (S6/S7) kendisi bu
// dosyanın DIŞINDA — burada yalnızca hata SINIFLARI test edilir.

import { AppError, ERROR_MESSAGE_KEYS } from '@arkesoft/errors'
import { describe, expect, it } from 'vitest'

import { PasswordBreachedError } from '../errors/domain/password-breached.error.js'
import { PasswordPolicyViolationError } from '../errors/domain/password-policy-violation.error.js'
import type { PasswordPolicyViolationReason } from '../errors/domain/password-policy-violation.error.js'

describe('PasswordPolicyViolationError — birim', () => {
  it('code/httpStatus/userMessageKey/isRetryable TAM beklenen değerleri taşır', () => {
    const error = new PasswordPolicyViolationError(['minLength'])

    expect(error.code).toBe('PASSWORD_POLICY_NOT_MET')
    expect(error.httpStatus).toBe(400)
    expect(error.userMessageKey).toBe(ERROR_MESSAGE_KEYS.PASSWORD_POLICY_NOT_MET)
    expect(error.userMessageKey).toBe('errors.auth.passwordPolicyNotMet')
    expect(error.isRetryable).toBe(false)
  })

  it('logLevel varsayılanı warn KALIR (400 = beklenen kullanıcı girdisi hatası, 5xx DEĞİL)', () => {
    const error = new PasswordPolicyViolationError(['minLength'])

    expect(error.logLevel).toBe('warn')
  })

  // AC-1: "her eksen için ayrı vaka" — mimari bunu ayrı TEST VAKASI olarak
  // zorunlu kılar (A-A29-6), ayrı tel kodu DEĞİL. Üç eksenin üçü de AYNI
  // kodu üretir.
  it.each<PasswordPolicyViolationReason>(['minLength', 'maxLength', 'complexity'])(
    "'%s' ekseni de AYNI kodu (PASSWORD_POLICY_NOT_MET) üretir — ayrı vaka, ayrı kod DEĞİL",
    (reason) => {
      const error = new PasswordPolicyViolationError([reason])

      expect(error.code).toBe('PASSWORD_POLICY_NOT_MET')
      expect(error.reasons).toEqual([reason])
    },
  )

  it('birden çok eksen BİRLİKTE ihlal edilince reasons hepsini taşır (context, yalnızca LOGLANIR)', () => {
    const error = new PasswordPolicyViolationError(['minLength', 'complexity'])

    expect(error.reasons).toEqual(['minLength', 'complexity'])
    expect(error.context).toEqual({ reasons: ['minLength', 'complexity'] })
  })

  it('context/publicDetails DENENEN PAROLAYI ASLA TAŞIMAZ (mekanik kanıt — JSON yalnızca eksen etiketi içerir)', () => {
    const error = new PasswordPolicyViolationError(['minLength'])

    expect(JSON.stringify(error.context)).toBe('{"reasons":["minLength"]}')
    expect(error.publicDetails).toEqual({})
  })

  it('AppError hiyerarşisinden türer (instanceof zinciri)', () => {
    const error = new PasswordPolicyViolationError(['minLength'])

    expect(error).toBeInstanceOf(AppError)
  })
})

describe('PasswordBreachedError — birim', () => {
  it('code/httpStatus/userMessageKey/isRetryable TAM beklenen değerleri taşır', () => {
    const error = new PasswordBreachedError()

    expect(error.code).toBe('PASSWORD_BREACHED')
    expect(error.httpStatus).toBe(400)
    expect(error.userMessageKey).toBe(ERROR_MESSAGE_KEYS.PASSWORD_BREACHED)
    expect(error.userMessageKey).toBe('errors.auth.passwordBreached')
    expect(error.isRetryable).toBe(false)
  })

  it('logLevel varsayılanı warn KALIR', () => {
    const error = new PasswordBreachedError()

    expect(error.logLevel).toBe('warn')
  })

  // AC-6/architect'in AC-6'nın ÖTESİNDE bağlayıcı kararı (KARAR 6): ne
  // denenen parola ne 5-hex HIBP öneki ne ihlal sayısı bu sınıfın context'inde
  // TUTULUR — context BİLEREK boş.
  it('context BOŞTUR — parola/önek/ihlal sayısı ASLA taşımaz (InvalidPasswordError ile AYNI disiplin)', () => {
    const error = new PasswordBreachedError()

    expect(error.context).toEqual({})
    expect(JSON.stringify(error.context)).toBe('{}')
  })

  it('AppError hiyerarşisinden türer (instanceof zinciri)', () => {
    const error = new PasswordBreachedError()

    expect(error).toBeInstanceOf(AppError)
  })
})

describe('PasswordPolicyViolationError ve PasswordBreachedError — AYRIM', () => {
  // AC-3: "politika hatasından AYRI kod" — BAĞLAYICI, A-A29-6.
  it('İKİ AYRI kod taşır (AC-3)', () => {
    const policyError = new PasswordPolicyViolationError(['minLength'])
    const breachedError = new PasswordBreachedError()

    expect(policyError.code).not.toBe(breachedError.code)
    expect(policyError.userMessageKey).not.toBe(breachedError.userMessageKey)
  })

  it('ikisi de 400 + isRetryable:false pinini PAYLAŞIR (DoD pini)', () => {
    const policyError = new PasswordPolicyViolationError(['minLength'])
    const breachedError = new PasswordBreachedError()

    for (const error of [policyError, breachedError]) {
      expect(error.httpStatus).toBe(400)
      expect(error.isRetryable).toBe(false)
    }
  })
})
