import type { PasswordBreachResult } from '../types.js'
import { rangeRowSchema } from './schemas.js'

export function mapPasswordRange(body: string, suffix: string): PasswordBreachResult {
  let breached = false
  for (const row of body.trimEnd().split(/\r?\n/)) {
    const parsed = rangeRowSchema.safeParse(row.split(':'))
    if (!parsed.success) return { outcome: 'unavailable', cause: 'invalidResponse' }
    const [candidate, count] = parsed.data
    if (candidate.toUpperCase() === suffix && /[1-9]/.test(count)) {
      breached = true
    }
  }
  return { outcome: breached ? 'breached' : 'clean' }
}
