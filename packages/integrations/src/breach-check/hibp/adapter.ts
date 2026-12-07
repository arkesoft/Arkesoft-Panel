import { createHash } from 'node:crypto'

import type { PasswordBreachChecker } from '../types.js'
import { fetchPasswordRange } from './client.js'
import { PREFIX_LENGTH } from './constants.js'
import { mapPasswordRange } from './mappers.js'

export function createHibpPasswordBreachChecker(
  fetchRange: typeof fetch = fetch,
): PasswordBreachChecker {
  return {
    async check(password) {
      // SHA-1 is required by the range protocol. Only the prefix leaves the process.
      const digest = createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase()
      const range = await fetchPasswordRange(fetchRange, digest.slice(0, PREFIX_LENGTH))
      return 'body' in range ? mapPasswordRange(range.body, digest.slice(PREFIX_LENGTH)) : range
    },
  }
}
