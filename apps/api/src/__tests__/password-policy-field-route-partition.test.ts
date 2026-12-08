// @arkesoft/api — `PASSWORD_FIELD_BY_ROUTE` / `PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS`
// PARTITION doğrulamasının MEKANİK kanıtı (ROADMAP v0.0.15.2, T-029, backend
// FIX turu 2, M1 — solid tur2 `medium` + security tur2 `low`, AYNI kök)
//
// GEREKÇE — M1'in ÖLÇÜMÜ: F1'in modül-yükleme doğrulaması TEK YÖNLÜYDÜ
// (yalnızca `PASSWORD_FIELD_BY_ROUTE ⊆ AUTH_DELEGATED_PATHS`). Yazım
// hatası/silme fail-closed oldu (`password-policy-field-route-guard.test.ts`
// BUNU ZATEN pinler, BU DOSYA TEKRARLAMAZ) ama `AUTH_DELEGATED_PATHS`'E
// parola taşıyan 14. bir uç EKLENİRSE (dosya başı yorumun verdiği örnek:
// `POST /auth/change-password`) guard'ın o yolu SESSİZCE kapsam dışı
// bırakması hiçbir testle YAKALANMIYORDU.
//
// GÜNCELLEME (T-029 FIX turu 3, F9 — security tur3 `low`, SINIF KAPATAN):
// `PASSWORD_FREE_DELEGATED_PATHS` `PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS`
// olarak YENİDEN ADLANDIRILDI (kriter "parola gövdesi taşımayan" yerine
// "gövdede YENİ parola BELİRLENİYOR mu" oldu, `password-policy.ts`'in dosya
// başı yorumuna bkz) — bu dosyanın ÖLÇTÜĞÜ invariant'ın KENDİSİ DEĞİŞMEDİ,
// yalnızca isim güncellendi.
//
// BU DOSYA İKİ YÖNÜ de, `AUTH_DELEGATED_PATHS`'i `vi.mock` ile sahteleyerek
// GERÇEKTEN fırlatarak ölçer (yorumdaki İDDİAYA güvenmez):
//   (A) EKLEME — 14. bir yol EKLENİR ama HİÇBİR tarafa (PASSWORD_FIELD_BY_ROUTE
//       NE PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS) sınıflandırılmaz → birleşim
//       boyutu AUTH_DELEGATED_PATHS boyutundan KÜÇÜK kalır → modül FIRLAR
//       (M1'in ASIL düzeltmesi — ÖNCEDEN bu dal SESSİZCE geçerdi).
//   (B) EKSİK — `PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS`'TEKİ bir yol
//       `AUTH_DELEGATED_PATHS`'TEN SİLİNİR → o küme artık ALT KÜME DEĞİL →
//       modül FIRLAR (F1'in YALNIZCA `PASSWORD_FIELD_BY_ROUTE` için sahip
//       olduğu korumanın `PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS` için
//       SİMETRİK eşiti).

import { describe, expect, it, vi } from 'vitest'

import type * as AuthDelegatedPathsModule from '../auth/auth-delegated-paths.js'

describe('password-policy.ts — PASSWORD_FIELD_BY_ROUTE/PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS PARTITION doğrulaması', () => {
  it(
    "(A) EKLEME — AUTH_DELEGATED_PATHS'e sınıflandırılmamış 14. bir yol " +
      '(ör. gerçek gerekçe örneği) EKLENİRSE modül dinamik import() SIRASINDA FIRLAR',
    async () => {
      vi.resetModules()
      vi.doMock('../auth/auth-delegated-paths.js', async (importOriginal) => {
        const actual = await importOriginal<typeof AuthDelegatedPathsModule>()
        const deviatedPaths = new Set(actual.AUTH_DELEGATED_PATHS)
        deviatedPaths.add('POST /auth/change-password')
        return { ...actual, AUTH_DELEGATED_PATHS: deviatedPaths }
      })

      await expect(import('../auth/password-policy/password-policy.js')).rejects.toThrow(
        /password-policy\.ts: AUTH_DELEGATED_PATHS'in 14 elemanından 13'i PASSWORD_FIELD_BY_ROUTE\/PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS'TE sınıflandırıldı/,
      )

      vi.doUnmock('../auth/auth-delegated-paths.js')
      vi.resetModules()
    },
  )

  it(
    "(B) EKSİK — PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS'teki bir yol (ör. 'POST /auth/sign-out') " +
      "AUTH_DELEGATED_PATHS'TEN SİLİNİRSE modül dinamik import() SIRASINDA FIRLAR " +
      "(PASSWORD_FIELD_BY_ROUTE İÇİN F1'de VAR OLAN korumanın simetrik eşiti)",
    async () => {
      vi.resetModules()
      vi.doMock('../auth/auth-delegated-paths.js', async (importOriginal) => {
        const actual = await importOriginal<typeof AuthDelegatedPathsModule>()
        const deviatedPaths = new Set(actual.AUTH_DELEGATED_PATHS)
        deviatedPaths.delete('POST /auth/sign-out')
        return { ...actual, AUTH_DELEGATED_PATHS: deviatedPaths }
      })

      await expect(import('../auth/password-policy/password-policy.js')).rejects.toThrow(
        /password-policy\.ts: PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS içindeki "POST \/auth\/sign-out" AUTH_DELEGATED_PATHS içinde değil/,
      )

      vi.doUnmock('../auth/auth-delegated-paths.js')
      vi.resetModules()
    },
  )

  it('GERÇEK kümeyle (sahtelenmeden) modül normal yüklenir — partition tam örtüşür (pozitif kontrol)', async () => {
    vi.resetModules()
    const moduleImport = import('../auth/password-policy/password-policy.js')
    await expect(moduleImport).resolves.toBeDefined()

    const loaded = await moduleImport
    expect(loaded.PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS.size).toBe(11)
    expect(
      [...loaded.PASSWORD_POLICY_EXEMPT_DELEGATED_PATHS].some((routeKey) =>
        loaded.PASSWORD_FIELD_BY_ROUTE.has(routeKey),
      ),
    ).toBe(false)
  })
})
