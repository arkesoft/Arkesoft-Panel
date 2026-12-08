// @arkesoft/api — `reset-password` sorgu token'ında FRAGMAN (`#...`) ekseni
// (ROADMAP v0.0.15.2, T-029, backend FIX turu 2, M3 — solid tur2 `medium`)
//
// GEREKÇE — M3'ün ÖLÇÜMÜ: `extractResetTokenQueryValue` ÖNCEDEN ham
// `URLSearchParams(altdizge)` kullanıyordu — fragman SORGU DEĞERİNE
// KARIŞIYORDU (`?token=A#B` → `'A#B'`). Better Auth'un KENDİ `new URL(...)`
// okuması İSE fragmanı SOYAR (`?token=A#B` → `'A'`). Bu asimetri hesap-kapsamı
// kovasını `#` SONRASI değiştirilerek SÜRESİZ "tazeleyebiliyordu" (kova
// anahtarı zaten saldırgan kontrolünde olduğu için somut bir yetenek kazancı
// YOK — security tur2 `low` — ama ikinci bağımsız ayrıştırıcının KENDİSİ bir
// DRY/katman ihlaliydi — solid tur2 `medium`).
//
// ⚠⚠ ÖLÇÜLMÜŞ TUZAK (bu alt görevin KENDİ ölçümü): `supertest`/`superagent`
// (ve genel olarak HER standart HTTP istemcisi) fragmanı İSTEMCİ TARAFINDA
// SOYAR — `request(server).post('/path?token=A#B')` sunucuya `req.url`
// olarak SADECE `'/path?token=A'` gönderir, `#B` ASLA TELE ÇIKMAZ (doğrulandı:
// bare `http.createServer` + `supertest` probu, sunucu `req.url`'i LOGLADI).
// Bu yüzden supertest İLE yazılan bir test M3'ü TEST ETMEZ — fark zaten
// istemcide SİLİNMİŞ olur, düzeltme OLMADAN DA testin GEÇMESİ GARANTİDİR
// (sahte-yeşil). Ölçüm GEREKLİ KILDI: `same-origin-guard-measurements.
// qa.test.ts`'in AYNI ham-soket deseni — LİTERAL bir HTTP/1.1 istek satırı,
// `node:net` İLE, hiçbir istemci kütüphanesi araya GİRMEDEN.

import type { AddressInfo } from 'node:net'
import { connect } from 'node:net'
import { randomUUID } from 'node:crypto'
import type { Server } from 'node:http'

import type { INestApplication } from '@nestjs/common'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createTestApp } from './helpers/create-test-app.js'

const TEST_PASSWORD = 'arkesoft-t029-m3-fragment-password-123'

/** Ham HTTP/1.1 soketi ile tek bir istek gönderir, durum kodunu döner. */
async function sendRawRequest(
  port: number,
  path: string,
  body: Record<string, unknown>,
): Promise<number> {
  const payload = JSON.stringify(body)

  const statusLine = await new Promise<string>((resolve, reject) => {
    const socket = connect(port, '127.0.0.1', () => {
      const requestLines = [
        `POST ${path} HTTP/1.1`,
        `Host: 127.0.0.1:${String(port)}`,
        'Content-Type: application/json',
        `Content-Length: ${String(Buffer.byteLength(payload))}`,
        'Connection: close',
        '',
        payload,
      ]
      socket.write(requestLines.join('\r\n'))
    })

    let data = ''
    socket.on('data', (chunk: Buffer) => {
      data += chunk.toString('utf-8')
    })
    socket.on('end', () => {
      resolve(data.split('\r\n')[0] ?? '')
    })
    socket.on('error', reject)
  })

  const match = /^HTTP\/1\.1 (\d{3})/.exec(statusLine)
  if (match?.[1] === undefined) {
    throw new Error(`durum kodu ayrıştırılamadı: "${statusLine}"`)
  }
  return Number(match[1])
}

describe('rate-limit.guard.ts — reset-password sorgu token FRAGMAN ekseni (T-029 FIX turu 2, M3, ham soket)', () => {
  let app: INestApplication<Server> | undefined

  beforeAll(async () => {
    const testApp = await createTestApp()
    app = testApp.app
  })

  afterAll(async () => {
    if (app !== undefined) {
      await app.close()
    }
  })

  function httpServer(): Server {
    if (app === undefined) {
      throw new Error('test uygulaması henüz kurulmadı')
    }
    return app.getHttpServer()
  }

  it(
    'AYNI token, HER İSTEKTE FARKLI bir fragman (#a, #b, #c, #d) İLE, HAM SOKETTEN ' +
      'gönderilse de TEK bir hesap kovasına sayılır — 4. istek 429 ÜRETİR (fragman ' +
      "KENDİ bucket'ını AÇMAZ; düzeltme ÖNCESİ her fragman BAĞIMSIZ bir kovaydı, " +
      'bucket SÜRESİZ tazelenebilirdi)',
    async () => {
      const server = httpServer()

      await new Promise<void>((resolve) => {
        if (server.listening) {
          resolve()
          return
        }
        server.listen(0, resolve)
      })
      const address = server.address() as AddressInfo

      const token = `t029-m3-fragment-token-${randomUUID()}`

      for (const fragmentSuffix of ['a', 'b', 'c'] as const) {
        const status = await sendRawRequest(
          address.port,
          `/auth/reset-password?token=${token}#${fragmentSuffix}`,
          { newPassword: TEST_PASSWORD },
        )

        // Better Auth KENDİSİ bu token'ı (geçersiz/expired OLDUĞU için)
        // reddedebilir — BU TESTİN İLGİSİ DEĞİL, yalnızca oran-sınırı
        // katmanının 429 ÜRETİP ÜRETMEDİĞİ ölçülür.
        expect(status).not.toBe(429)
      }

      const fourthStatus = await sendRawRequest(
        address.port,
        `/auth/reset-password?token=${token}#d`,
        { newPassword: TEST_PASSWORD },
      )

      // ⭐ PİN (DÜZELTME SONRASI): 4. istek 429 — dört farklı fragman AYNI
      // hesap kovasına (3/saat) sayıldı, her biri AYRI bir kova AÇMADI.
      expect(fourthStatus).toBe(429)
    },
  )
})
