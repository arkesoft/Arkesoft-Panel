// ROADMAP v0.0.15.2, T-029, backend FIX turu 1, F3 (solid tur1 `medium`,
// security tur1'in AYNI eksiği `low` yazdığı) — architect KARAR 9: discriminated
// union + exhaustive `switch` + `assertNever` deseni. ÖNCEDEN `'clean'`/
// `'breached'` AYNI üyenin İÇİNDE tek bir literal birleşimiydi
// (`{ outcome: 'clean' | 'breached' }`) — çağıranlar (`password-policy.guard.ts`)
// bunu `switch` DEĞİL ardışık `if` zinciriyle okuyordu, bu yüzden DÖRDÜNCÜ bir
// `outcome` eklenirse hiçbir derleme hatası ÜRETMİYORDU (sessizce fail-open
// dalına düşerdi). ÜÇ AYRI üyeye BÖLÜNDÜ — her biri KENDİ `outcome` literaliyle
// — ki tüketici tarafında bir `switch (result.outcome) { ... default:
// assertNever(result, ...) }` deseni DÖRDÜNCÜ bir üye eklendiğinde DERLEME
// HATASI üretsin (`password-policy.guard.ts`'in `assertNever` çağrısına bkz).
export type PasswordBreachResult =
  | { readonly outcome: 'breached' }
  | { readonly outcome: 'clean' }
  | {
      readonly outcome: 'unavailable'
      readonly cause: 'timeout' | 'network' | 'http' | 'invalidResponse'
    }

export interface PasswordBreachChecker {
  check(password: string): Promise<PasswordBreachResult>
}
