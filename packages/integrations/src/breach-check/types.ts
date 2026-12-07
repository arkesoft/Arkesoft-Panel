export type PasswordBreachResult =
  | { readonly outcome: 'clean' | 'breached' }
  | {
      readonly outcome: 'unavailable'
      readonly cause: 'timeout' | 'network' | 'http' | 'invalidResponse'
    }

export interface PasswordBreachChecker {
  check(password: string): Promise<PasswordBreachResult>
}
