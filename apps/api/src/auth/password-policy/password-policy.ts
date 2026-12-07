import { countPasswordCharacterClasses, PASSWORD_POLICY } from '@arkesoft/trpc'

import type { PasswordPolicyViolationReason } from '../../errors/domain/password-policy-violation.error.js'

export { PASSWORD_POLICY }

export function evaluatePasswordPolicy(password: string): PasswordPolicyViolationReason[] {
  const reasons: PasswordPolicyViolationReason[] = []
  if (password.length < PASSWORD_POLICY.minLength) reasons.push('minLength')
  if (password.length > PASSWORD_POLICY.maxLength) reasons.push('maxLength')
  if (countPasswordCharacterClasses(password) < PASSWORD_POLICY.requiredClassCount) {
    reasons.push('complexity')
  }
  return reasons
}
