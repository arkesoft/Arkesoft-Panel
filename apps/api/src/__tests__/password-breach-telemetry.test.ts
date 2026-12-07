import { createServer } from 'node:http'
import type * as NodeHttp from 'node:http'
import { createRequire, syncBuiltinESMExports } from 'node:module'

import { createHibpPasswordBreachChecker } from '@arkesoft/integrations'
import { SpanKind } from '@opentelemetry/api'
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http'
import {
  BasicTracerProvider,
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace-base'
import { expect, it } from 'vitest'

it('exports no HTTP client span for a password range lookup', async () => {
  const exporter = new InMemorySpanExporter()
  const provider = new BasicTracerProvider({ spanProcessors: [new SimpleSpanProcessor(exporter)] })
  const instrumentation = new HttpInstrumentation({ disableIncomingRequestInstrumentation: true })
  instrumentation.setTracerProvider(provider)

  const http = createRequire(import.meta.url)('node:http') as typeof NodeHttp
  syncBuiltinESMExports()
  const server = createServer((_request, response) => {
    response.end(`${'A'.repeat(35)}:0\r\n`)
  })

  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolve)
    })
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Expected a TCP address')
    const origin = `http://127.0.0.1:${String(address.port)}`

    await new Promise<void>((resolve, reject) => {
      http
        .get(origin, (response) => {
          response.resume()
          response.once('end', resolve)
          response.once('error', reject)
        })
        .once('error', reject)
    })
    await provider.forceFlush()
    expect(
      exporter.getFinishedSpans().filter((span) => span.kind === SpanKind.CLIENT),
    ).toHaveLength(1)
    exporter.reset()

    const checker = createHibpPasswordBreachChecker((url, options) => {
      if (typeof url !== 'string') throw new Error('Expected a range URL')
      return fetch(new URL(new URL(url).pathname, origin), options)
    })
    await expect(checker.check('Example-policy-49')).resolves.toEqual({ outcome: 'clean' })
    await provider.forceFlush()
    expect(
      exporter.getFinishedSpans().filter((span) => span.kind === SpanKind.CLIENT),
    ).toHaveLength(0)
  } finally {
    instrumentation.disable()
    syncBuiltinESMExports()
    if (server.listening) {
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve()
        })
      })
    }
    await provider.shutdown()
  }
})
