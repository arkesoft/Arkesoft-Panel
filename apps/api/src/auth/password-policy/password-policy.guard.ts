import { Inject, Injectable } from '@nestjs/common'
import type { CanActivate, ExecutionContext } from '@nestjs/common'
import type { PasswordBreachChecker } from '@arkesoft/integrations'
import { z } from 'zod'

import { PasswordBreachedError } from '../../errors/domain/password-breached.error.js'
import { PasswordPolicyViolationError } from '../../errors/domain/password-policy-violation.error.js'
import { normalizeRequestPath } from '../../http/normalize-request-path.js'
import { getRequestContext } from '../../request-context/request-context.accessors.js'
import { PASSWORD_BREACH_CHECKER } from './breach-check.provider.js'
import { evaluatePasswordPolicy } from './password-policy.js'

const FAILURE_THRESHOLD = 3
const COOLDOWN_MS = 30_000
const signUpBody = z.object({ password: z.string() })
const resetBody = z.object({ newPassword: z.string() })

@Injectable()
export class PasswordPolicyGuard implements CanActivate {
  private circuit = { failures: 0, reopenAt: 0, probing: false }

  constructor(@Inject(PASSWORD_BREACH_CHECKER) private readonly checker: PasswordBreachChecker) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<{ method: string; url: string; body: unknown }>()
    if (request.method !== 'POST') return true

    const path = normalizeRequestPath(request.url)
    if (path !== '/auth/sign-up/email' && path !== '/auth/reset-password') return true

    const body =
      path === '/auth/sign-up/email'
        ? signUpBody.safeParse(request.body)
        : resetBody.safeParse(request.body)
    if (!body.success) return true
    const password = 'password' in body.data ? body.data.password : body.data.newPassword

    const reasons = evaluatePasswordPolicy(password)
    if (reasons.length > 0) throw new PasswordPolicyViolationError(reasons)

    const start = performance.now()
    const circuit = this.circuit
    if (circuit.probing || start < circuit.reopenAt) {
      this.logUnavailable('circuitOpen', 0, 'open')
      return true
    }

    const probing = circuit.reopenAt > 0
    if (probing) circuit.probing = true
    const result = await this.checker.check(password)
    if (this.circuit === circuit) {
      if (result.outcome === 'unavailable') {
        circuit.failures++
        if (circuit.failures >= FAILURE_THRESHOLD) {
          this.circuit = {
            failures: FAILURE_THRESHOLD,
            reopenAt: performance.now() + COOLDOWN_MS,
            probing: false,
          }
        }
      } else if (probing) {
        this.circuit = { failures: 0, reopenAt: 0, probing: false }
      } else {
        circuit.failures = 0
      }
    }

    if (result.outcome === 'unavailable') {
      this.logUnavailable(result.cause, performance.now() - start, probing ? 'halfOpen' : 'closed')
    }
    if (result.outcome === 'breached') throw new PasswordBreachedError()
    return true
  }

  private logUnavailable(
    cause: string,
    durationMs: number,
    circuit: 'closed' | 'open' | 'halfOpen',
  ): void {
    getRequestContext().logger.warn(
      { outcome: 'unavailable', cause, durationMs, circuit },
      'hibpUnavailable',
    )
  }
}
