import { describe, expect, it, vi } from 'vitest'

import { createHibpPasswordBreachChecker } from '../adapter.js'

const suffix = '1E4C9B93F3F0682250B6CF8331B7EE68FD8'

describe('Pwned Passwords range contract', () => {
  it('sends only the five-character prefix and matches the suffix locally', async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(new Response(`${suffix}:7\r\n`))
    const checker = createHibpPasswordBreachChecker(transport)

    await expect(checker.check('password')).resolves.toEqual({ outcome: 'breached' })
    expect(transport).toHaveBeenCalledTimes(1)
    const [url, options] = transport.mock.calls[0] ?? []
    expect(url).toBe('https://api.pwnedpasswords.com/range/5BAA6')
    expect(options?.signal).toBeInstanceOf(AbortSignal)
    expect(options).toStrictEqual({
      method: 'GET',
      headers: { 'Add-Padding': 'true', 'User-Agent': 'Arkesoft-Panel' },
      redirect: 'error',
      signal: options?.signal,
    })
  })

  it.each([
    [`${suffix}:0\r\n`, { outcome: 'clean' }],
    [`${'A'.repeat(35)}:7\n`, { outcome: 'clean' }],
    ['invalid', { outcome: 'unavailable', cause: 'invalidResponse' }],
  ])('maps range response %s', async (body, result) => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(new Response(body))
    await expect(createHibpPasswordBreachChecker(transport).check('password')).resolves.toEqual(
      result,
    )
  })

  it('maps non-200 responses to provider unavailability', async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }))
    await expect(createHibpPasswordBreachChecker(transport).check('password')).resolves.toEqual({
      outcome: 'unavailable',
      cause: 'http',
    })
  })

  it('uses a two-second deadline and reports aborted transport as a timeout', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort())
    const transport = vi.fn<typeof fetch>().mockRejectedValue(new Error('aborted'))
    try {
      await expect(createHibpPasswordBreachChecker(transport).check('password')).resolves.toEqual({
        outcome: 'unavailable',
        cause: 'timeout',
      })
      expect(timeout).toHaveBeenCalledExactlyOnceWith(2000)
    } finally {
      timeout.mockRestore()
    }
  })

  it('maps provider errors without leaking transport details', async () => {
    const transport = vi.fn<typeof fetch>().mockRejectedValue(new Error('private transport detail'))
    await expect(createHibpPasswordBreachChecker(transport).check('password')).resolves.toEqual({
      outcome: 'unavailable',
      cause: 'network',
    })
  })
})
