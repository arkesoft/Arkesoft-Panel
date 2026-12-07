import { createHibpPasswordBreachChecker } from '@arkesoft/integrations'

import type { PasswordBreachChecker } from '@arkesoft/integrations'

export const PASSWORD_BREACH_CHECKER = Symbol('PASSWORD_BREACH_CHECKER')

export const breachCheckProvider = {
  provide: PASSWORD_BREACH_CHECKER,
  useFactory: (): PasswordBreachChecker => createHibpPasswordBreachChecker(),
}
