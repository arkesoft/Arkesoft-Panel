// @arkesoft/api — `PasswordPolicyGuard` devre kesicisinin `checker.check(...)`
// REJECT ettiği yoldaki `try/finally`'sinin MEKANİK PİNİ (ROADMAP v0.0.15.2,
// T-029, qa tur2 — solid tur2 M4'ün devredilmiş `medium` bulgusu, birebir)
//
// GEREKÇE — solid tur2 (devredilmiş bulgu, qa'ya): F4(b)'nin
// `password-policy.guard.ts:85-102`'deki `try/finally`'si `circuit.probing`
// bayrağının `checker.check(...)` REJECT ettiğinde SONSUZA KADAR `true`
// kalmasını (devrenin SÜREÇ ÖMRÜ BOYUNCA kalıcı KAPANMASINI) önler. Mevcut
// birim test evinde (`password-policy-guard.test.ts`) `mockRejectedValue`
// HİÇ kullanılmıyordu — `finally` kendi yorumunda normal (resolve) yolda
// "REDUNDANT ama ZARARSIZ" diyor; yani PİNLENMESİ gereken TEK non-redundant
// yol (reject yolu) hiçbir testte GEÇMİYORDU. `finally` silinse normal
// yoldaki HİÇBİR test KIRILMAZ — bu dosya bunu MUTASYONLA ölçer (qa tur2
// raporu).
//
// BU DOSYANIN ÖLÇTÜĞÜ: `checker.check(...)` REJECT ettikten SONRA
// `circuit.probing` bayrağının geri alındığı — yani guard'ın SONRAKİ
// isteği `checker.check(...)`'i YENİDEN ÇAĞIRABİLDİĞİ (devre kalıcı
// KAPANMADI). Devreyi gerçek zamanla (30sn cooldown) açmak yerine özel
// (private) `circuit` alanı doğrudan (tip zorlamasıyla) "yarı-açık"
// (`reopenAt` GEÇMİŞTE, `probing: false`) duruma getirilir — bu TEK BAŞINA
// bir davranış DEĞİL, testin KURULUMU; ÖLÇÜLEN davranış ikinci `canActivate`
// çağrısının `checker.check(...)`'i GERÇEKTEN ÇAĞIRIP ÇAĞIRMADIĞIDIR.

import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PasswordBreachChecker } from '@arkesoft/integrations'

import { PasswordPolicyGuard } from '../auth/password-policy/password-policy.guard.js'

const { warn } = vi.hoisted(() => ({ warn: vi.fn() }))
vi.mock('../request-context/request-context.accessors.js', () => ({
  getRequestContext: () => ({ logger: { warn } }),
}))

const validPassword = 'Example-policy-49'

function context(url: string, body: object): ExecutionContextHost {
  return new ExecutionContextHost([{ method: 'POST', url, body }])
}

/**
 * `PasswordPolicyGuard`'ın `private circuit` alanına test amaçlı erişim —
 * TS görünürlüğü yalnızca derleme zamanı, çalışma zamanında sıradan bir
 * özelliktir. `unknown` ÜZERİNDEN daraltılmış tip zorlaması (CLAUDE.md §4,
 * "runtime doğrulamasından hemen sonra" istisnası testin KENDİSİ için
 * geçerli kılınır — burada test KURULUMU, üretim veri yolu değil).
 */
type GuardWithCircuit = {
  circuit: { failures: number; reopenAt: number; probing: boolean }
}

function forceHalfOpenCircuit(guard: PasswordPolicyGuard): void {
  const target = guard as unknown as GuardWithCircuit
  target.circuit = { failures: 3, reopenAt: performance.now() - 1, probing: false }
}

describe('PasswordPolicyGuard — checker.check(...) REJECT yolunda circuit.probing geri alınır (F4(b), M4)', () => {
  const check = vi.fn<PasswordBreachChecker['check']>()
  let guard: PasswordPolicyGuard

  beforeEach(() => {
    check.mockReset()
    warn.mockClear()
    guard = new PasswordPolicyGuard({ check })
    forceHalfOpenCircuit(guard)
  })

  it(
    'checker.check(...) reject ederse canActivate REJECT EDER (yutulmaz) VE ' +
      'bir SONRAKİ istekte checker.check(...) YENİDEN ÇAĞRILIR (devre kalıcı kapanmadı)',
    async () => {
      check.mockRejectedValueOnce(new Error('sağlayıcı taşıyıcısı reject etti (sentetik)'))

      await expect(
        guard.canActivate(context('/auth/sign-up/email', { password: validPassword })),
      ).rejects.toThrow('sağlayıcı taşıyıcısı reject etti (sentetik)')

      // ⭐ PİN: reject'TEN SONRA `checker.check(...)` YENİDEN çağrılabiliyor.
      // `finally` silinirse `circuit.probing` `true`'DA KALIR ve bu ikinci
      // çağrı guard'ın `circuit.probing || ...` kısa-devre dalına düşer —
      // `check` BİR DAHA HİÇ ÇAĞRILMAZ (toplam çağrı sayısı 1'de SABİT
      // KALIR), bu test KIRMIZI olur.
      check.mockResolvedValueOnce({ outcome: 'clean' })
      await expect(
        guard.canActivate(context('/auth/sign-up/email', { password: validPassword })),
      ).resolves.toBe(true)

      expect(check).toHaveBeenCalledTimes(2)
    },
  )

  it(
    'checker.check(...) İKİ KEZ ÜST ÜSTE reject ederse circuit YİNE DE kalıcı kapanmaz ' +
      "(her reject kendi `finally`'sinde probing'i geri alır — birikimli KİLİTLENME yok)",
    async () => {
      check.mockRejectedValueOnce(new Error('ilk reject (sentetik)'))
      await expect(
        guard.canActivate(context('/auth/sign-up/email', { password: validPassword })),
      ).rejects.toThrow('ilk reject (sentetik)')

      check.mockRejectedValueOnce(new Error('ikinci reject (sentetik)'))
      await expect(
        guard.canActivate(context('/auth/sign-up/email', { password: validPassword })),
      ).rejects.toThrow('ikinci reject (sentetik)')

      check.mockResolvedValueOnce({ outcome: 'clean' })
      await expect(
        guard.canActivate(context('/auth/sign-up/email', { password: validPassword })),
      ).resolves.toBe(true)

      expect(check).toHaveBeenCalledTimes(3)
    },
  )
})
