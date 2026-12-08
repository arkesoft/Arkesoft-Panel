// @arkesoft/admin — `shouldFocusPasswordAfterSignUp` testleri (ROADMAP
// v0.0.15.2, T-029, `wcag` gate tur1/F6). Saf fonksiyon — DOM/React GEREKMEZ
// (`vitest.config.ts`'in `environment: 'node'` kararıyla TUTARLI,
// `sign-in-focus.test.ts` deseni).
import { describe, expect, it } from 'vitest'

import { INITIAL_SIGN_UP_STATE } from '../sign-up-controller.js'
import { shouldFocusPasswordAfterSignUp } from '../sign-up-focus.js'

describe('shouldFocusPasswordAfterSignUp — wcag gate tur1/F6 (T-029)', () => {
  it('sunucu `passwordError` bayrağını (PASSWORD_BREACHED/PASSWORD_POLICY_NOT_MET) true işaretlerse odak TAŞINIR', () => {
    expect(
      shouldFocusPasswordAfterSignUp({
        step: 'form',
        isSubmitting: false,
        errorMessage:
          'Bu şifre daha önce bir veri sızıntısında ele geçirilmiş görünüyor. Hesabının güvenliği için farklı bir şifre seç.',
        passwordError: true,
      }),
    ).toBe(true)
  })

  it('başlangıç durumunda (hiç gönderim yapılmamış) odak TAŞINMAZ', () => {
    expect(shouldFocusPasswordAfterSignUp(INITIAL_SIGN_UP_STATE)).toBe(false)
  })

  it('şifreyle İLGİSİZ bir sunucu hatasında (örn. RATE_LIMIT_EXCEEDED, `passwordError` bayrağı YOK) odak şifre alanına TAŞINMAZ', () => {
    expect(
      shouldFocusPasswordAfterSignUp({
        step: 'form',
        isSubmitting: false,
        errorMessage: 'Çok fazla deneme yapıldı.',
      }),
    ).toBe(false)
  })

  it('"emailPending" adımına geçilmişse (başarılı kayıt) odak şifre alanına TAŞINMAZ', () => {
    expect(
      shouldFocusPasswordAfterSignUp({
        step: 'emailPending',
        email: 'kullanici@ornek.com',
        isResending: false,
        resendErrorMessage: null,
      }),
    ).toBe(false)
  })
})
