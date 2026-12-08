// @arkesoft/api — `PASSWORD_FIELD_BY_ROUTE`'un modül-yükleme doğrulamasının
// MEKANİK kanıtı (ROADMAP v0.0.15.2, T-029, backend FIX turu 1, F1 — solid
// tur1 `high`)
//
// GEREKÇE — F1'in ÖLÇÜMÜ: `password-policy.guard.ts` ÖNCEDEN
// `/auth/sign-up/email`/`/auth/reset-password` yol literallerini ÜÇ KEZ
// kodluyordu ve `AUTH_DELEGATED_PATHS`'E KARŞI HİÇ doğrulamıyordu — yol kümesi
// değişirse guard SESSİZCE devre dışı kalırdı (yükleme anında fail-closed
// OLMAZDI). Düzeltme `password-policy.ts`'e `PASSWORD_FIELD_BY_ROUTE` +
// modül-yüklenirken-doğrulama EKLEDİ (emsal: `rate-limit.policy.ts`'in
// `buildPolicy`'si, `step-up/sensitive-operations.ts:80-90`).
//
// BU DOSYANIN ÖLÇTÜĞÜ: `auth-delegated-paths.js` SAHTELENİR — GERÇEK
// `AUTH_DELEGATED_PATHS`'TEN `POST /auth/reset-password` ÇIKARILMIŞ bir kopya
// döner. `password-policy.js` bu SAHTE kümeye karşı doğrulama YAPAR, SAPMAYI
// BULUR ve dinamik `import()` SIRASINDA GERÇEKTEN FIRLAR — bu test
// FIRLAMANIN GERÇEKTEN OLDUĞUNU ölçer, modülün yorumundaki İDDİAYA güvenmez.

import { describe, expect, it, vi } from 'vitest'

import type * as AuthDelegatedPathsModule from '../auth/auth-delegated-paths.js'

vi.mock('../auth/auth-delegated-paths.js', async (importOriginal) => {
  const actual = await importOriginal<typeof AuthDelegatedPathsModule>()
  const deviatedPaths = new Set(actual.AUTH_DELEGATED_PATHS)
  deviatedPaths.delete('POST /auth/reset-password')
  return { ...actual, AUTH_DELEGATED_PATHS: deviatedPaths }
})

describe('password-policy.ts — PASSWORD_FIELD_BY_ROUTE modül-yükleme doğrulaması', () => {
  it(
    "PASSWORD_FIELD_BY_ROUTE'taki bir rota AUTH_DELEGATED_PATHS'TE YOKSA " +
      'modül dinamik import() SIRASINDA GERÇEKTEN FIRLAR (yorumla İDDİA EDİLMEZ)',
    async () => {
      await expect(import('../auth/password-policy/password-policy.js')).rejects.toThrow(
        /password-policy\.ts: "POST \/auth\/reset-password" AUTH_DELEGATED_PATHS içinde değil/,
      )
    },
  )
})
