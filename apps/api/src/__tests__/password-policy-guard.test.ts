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

describe('PasswordPolicyGuard', () => {
  const check = vi.fn<PasswordBreachChecker['check']>()
  let guard: PasswordPolicyGuard

  beforeEach(() => {
    check.mockReset()
    warn.mockClear()
    guard = new PasswordPolicyGuard({ check })
  })

  it.each([
    ['shortA1', 'minLength'],
    ['Ab1'.repeat(43), 'maxLength'],
    ['lowercaseonly', 'complexity'],
  ])(
    'rejects a policy violation on both routes before calling the provider',
    async (password, reason) => {
      for (const request of [
        context('/auth/sign-up/email', { password, newPassword: false }),
        context('/auth/reset-password?token=opaque', { newPassword: password, password: false }),
      ]) {
        await expect(guard.canActivate(request)).rejects.toMatchObject({
          code: 'PASSWORD_POLICY_NOT_MET',
          reasons: [reason],
        })
      }
      expect(check).not.toHaveBeenCalled()
    },
  )

  it('rejects breached passwords with a distinct code', async () => {
    check.mockResolvedValue({ outcome: 'breached' })
    await expect(
      guard.canActivate(context('/auth/sign-up/email', { password: validPassword })),
    ).rejects.toMatchObject({ code: 'PASSWORD_BREACHED' })
  })

  it('keeps local checks active while the provider circuit is open', async () => {
    check.mockResolvedValue({ outcome: 'unavailable', cause: 'network' })
    const request = context('/auth/sign-up/email', { password: validPassword })

    for (let attempt = 0; attempt < 4; attempt++) {
      await expect(guard.canActivate(request)).resolves.toBe(true)
    }

    expect(check).toHaveBeenCalledTimes(3)
    expect(warn).toHaveBeenCalledWith(
      {
        outcome: 'unavailable',
        cause: 'network',
        durationMs: expect.any(Number) as unknown,
        circuit: 'closed',
      },
      'parola sızıntı kontrolü kullanılamıyor',
    )
    expect(warn).toHaveBeenLastCalledWith(
      { outcome: 'unavailable', cause: 'circuitOpen', durationMs: 0, circuit: 'open' },
      'parola sızıntı kontrolü kullanılamıyor',
    )
    await expect(
      guard.canActivate(context('/auth/reset-password', { newPassword: 'short' })),
    ).rejects.toMatchObject({ code: 'PASSWORD_POLICY_NOT_MET' })
  })
})
