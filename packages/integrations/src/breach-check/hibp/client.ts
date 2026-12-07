import type { PasswordBreachResult } from '../types.js'
import { RANGE_URL, TIMEOUT_MS } from './constants.js'
import { rangePrefixSchema } from './schemas.js'

type RangeResponse =
  { readonly body: string } | Extract<PasswordBreachResult, { outcome: 'unavailable' }>

export async function fetchPasswordRange(
  fetchRange: typeof fetch,
  prefix: string,
): Promise<RangeResponse> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  try {
    const response = await fetchRange(RANGE_URL + rangePrefixSchema.parse(prefix), {
      method: 'GET',
      headers: { 'Add-Padding': 'true', 'User-Agent': 'Arkesoft-Panel' },
      redirect: 'error',
      signal,
    })
    if (response.status !== 200) {
      await response.body?.cancel()
      return { outcome: 'unavailable', cause: 'http' }
    }
    return { body: await response.text() }
  } catch {
    return { outcome: 'unavailable', cause: signal.aborted ? 'timeout' : 'network' }
  }
}
