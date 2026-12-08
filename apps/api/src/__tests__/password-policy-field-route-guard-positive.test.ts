// @arkesoft/api — `PASSWORD_FIELD_BY_ROUTE`'un modül-yükleme doğrulamasının
// POZİTİF yönü (ROADMAP v0.0.15.2, T-029, qa tur2 — backend FIX turu 1
// F1'in `password-policy-field-route-guard.test.ts`'i yalnızca NEGATİF
// senaryoyu (sapma → fırlama) ölçüyordu; GERÇEK kümeyle modülün HER ZAMAN
// fırlamadığı, yani pin'in fail-closed'ı yanlışlıkla SÜREKLİ tetiklemediği
// AYRI bir testte doğrulanmamıştı — DoD madde 4)
//
// GEREKÇE: `password-policy-field-route-guard.test.ts` `AUTH_DELEGATED_PATHS`'i
// `vi.mock` ile SAHTELEYİP tek bir sapma senaryosunu ölçer. Tüm diğer test
// dosyalarının (guard, rate-limit, auth-flow...) BAŞARIYLA koşması modülün
// GERÇEK kümeyle normal yüklendiğinin DOLAYLI kanıtıdır, ama bunu BİREBİR
// ve İZOLE ölçen bir test YOKTU. Bu dosya `AUTH_DELEGATED_PATHS`'i HİÇ
// sahtelemeden (gerçek modül) `password-policy.ts`'i dinamik `import()` ile
// yükler ve (a) REJECT ETMEDİĞİNİ, (b) `PASSWORD_FIELD_BY_ROUTE`'un beklenen
// İKİ anahtarı taşıdığını ölçer.

import { describe, expect, it } from 'vitest'

describe('password-policy.ts — PASSWORD_FIELD_BY_ROUTE modül-yükleme doğrulaması (pozitif yön)', () => {
  it(
    'GERÇEK AUTH_DELEGATED_PATHS kümesiyle (sahtelenmeden) modül NORMAL yüklenir ' +
      '(fail-closed doğrulaması GEÇERLİ rotalarda yanlışlıkla fırlamaz)',
    async () => {
      const moduleImport = import('../auth/password-policy/password-policy.js')
      await expect(moduleImport).resolves.toBeDefined()

      const loaded = await moduleImport
      expect(Array.from(loaded.PASSWORD_FIELD_BY_ROUTE.entries())).toEqual([
        ['POST /auth/sign-up/email', 'password'],
        ['POST /auth/reset-password', 'newPassword'],
      ])
    },
  )
})
