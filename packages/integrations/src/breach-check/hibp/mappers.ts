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
  // T-029 FIX turu 1, F3 — `PasswordBreachResult`'ın `'breached'`/`'clean'`
  // ÜÇ AYRI üyeye bölünmesinden SONRA (`types.ts`'in dosya başı yorumu) TEK
  // bir `{ outcome: breached ? 'breached' : 'clean' }` ifadesi artık
  // `outcome: 'breached' | 'clean'` İKİ LİTERALLİ bir TİP üretir — bu, iki AYRI
  // birleşim üyesinin HİÇBİRİNE ayrı ayrı atanamaz (TS union atanabilirliği
  // kaynağın TEK bir üyeye uymasını ister). Dalları AYIRMAK her birinin KENDİ,
  // tek-literal üyesine uymasını sağlar.
  return breached ? { outcome: 'breached' } : { outcome: 'clean' }
}
