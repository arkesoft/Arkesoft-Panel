// @arkesoft/api — oran sınırı guard SIRASI + `reset-password` sorgu dizesi
// vektörü (ROADMAP v0.0.15.2, T-029, qa tur1 — security tur1'in devredilmiş
// İKİ `medium` bulgusunun DAVRANIŞSAL doğrulaması)
//
// Gerçek Postgres + Redis (`createTestApp()`, `rate-limit.test.ts`'in AYNI
// HTTP seviyesi deseni — `AC7` blokları).
//
// --- BULGU 1 (security tur1, `auth.module.ts:267-269`) --------------------
// `APP_GUARD` sırası (`authGuardProvider` → `rateLimitGuardProvider` →
// `PasswordPolicyGuard`, `providers` dizisindeki KAYIT SIRASI) hiçbir testle
// PİNLİ DEĞİLDİ. Mevcut 429 testleri (`rate-limit.test.ts`'in AC7 blokları)
// politikaya UYGUN parola gönderiyor — bu yüzden sıra GÖRÜNMEZ: politika
// guard'ı HER İKİ sırada da `true` dönerdi, ayrım YOKTUR. Bu dosya POLİTİKAYI
// İHLAL EDEN bir parolayla aynı senaryoyu tekrarlar: sıra DOĞRU
// (RateLimitGuard ÖNCE) İSE sayaç parolanın GEÇERLİLİĞİNDEN BAĞIMSIZ
// artar ve eşik AŞILDIĞINDA 429 döner; sıra TERS OLSAYDI PasswordPolicyGuard
// HER istekte `RateLimitGuard`'a ULAŞMADAN 400 ile dururdu — sayaç HİÇBİR
// ZAMAN eşiğe ULAŞMAZ, 429 ASLA görülmezdi.
//
// --- BULGU 2 (security tur1, `rate-limit.guard.ts:140-146`) ---------------
// `resetTokenBody` kaynağı ÖNCEDEN YALNIZCA `req.body.token`'ı okuyordu
// (`extractResetTokenScopeValue`). Better Auth'un KENDİ `resetPassword` uç
// NOKTASI (`better-auth@1.7.14`, `api/routes/password.mjs:149`, ÖLÇÜLDÜ:
// `const token = ctx.body.token || ctx.query?.token`) token'ı SORGU
// DİZESİNDEN de kabul eder; `AuthController.buildBetterAuthRequest`
// (`auth.controller.ts:56-68`) isteğin TAM `url`'ini (sorgu dizesi dahil)
// `new URL(req.url, baseUrl)` ile Better Auth'a OLDUĞU GİBİ forward eder
// (ÖLÇÜLDÜ, kaynak okuması — mekanik ispat, HTTP round-trip GEREKMEZ). Bu
// yüzden `POST /auth/reset-password?token=XYZ` (gövdede token YOK) Better
// Auth'un KENDİSİ için GEÇERLİ bir sıfırlama isteğidir — ÖNCEDEN
// `RateLimitGuard`'ın HESAP kapsamı bunu GÖRMÜYORDU (yalnızca IP kapsamı,
// 10/saat, kalıyordu; hesap kapsamı, 3/saat, ATLANIYORDU).
//
// ⭐ DÜZELTME (T-029 FIX turu 1, F5, backend) —
// `rate-limit.guard.ts`'in `extractResetTokenScopeValue`'u artık gövdede
// `token` YOKSA (veya boş/yalnızca boşluksa) SORGU DİZESİNDEKİ `token`'a
// DÜŞER (`extractResetTokenQueryValue`, `URLSearchParams` ile, token OPAK
// kalır — decode/doğrulama YOK, HİÇ LOGLANMAZ). Bu dosya bu davranışı REAL
// HTTP üzerinden, AYNI `EMAIL_ACCOUNT_LIMIT=3` eşiğiyle, gövde-token
// testinin (`rate-limit.test.ts` "AC7 — şifre sıfırlama ONAYI eşiği") İLE
// ARTIK AYNI SONUCU ÖLÇER: aynı sayıda istek (4), aynı opak token, TEK fark
// konum (sorgu dizesi vs gövde) — İKİSİ DE 4. istekte 429 verir (iddia
// TERSİNE ÇEVRİLDİ, test SİLİNMEDİ — AGENT_BASELINE §5).

import { randomUUID } from 'node:crypto'
import type { Server } from 'node:http'

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createTestApp } from './helpers/create-test-app.js'

const TEST_PASSWORD = 'arkesoft-s8-rate-limit-password-123'
const WEAK_PASSWORD = 'short1' // minLength=12 İHLAL EDER — PASSWORD_POLICY_NOT_MET üretir.

function uniqueEmail(label: string): string {
  return `t029-qa-${label}-${randomUUID().slice(0, 12)}@arkesoft.test`
}

describe('BULGU 1 (security tur1, auth.module.ts:267-269) — RateLimitGuard SIRASI, POLİTİKAYI İHLAL EDEN parolayla', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>['app'] | undefined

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
    'ilk 3 istek 400 PASSWORD_POLICY_NOT_MET döner (politika guard ÇALIŞIYOR) AMA 4. istek 429 döner ' +
      "(RateLimitGuard, PasswordPolicyGuard'DAN ÖNCE sayıyor — sıra ters olsaydı 4. istek DE 400 kalırdı, 429 GÖRÜLMEZDİ)",
    async () => {
      const email = uniqueEmail('guard-order')

      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const response = await request(httpServer())
          .post('/auth/sign-up/email')
          .send({ name: 'T-029-qa', email, password: WEAK_PASSWORD })
        expect(response.status).toBe(400)
        expect(response.body).toMatchObject({ code: 'PASSWORD_POLICY_NOT_MET' })
      }

      const fourth = await request(httpServer())
        .post('/auth/sign-up/email')
        .send({ name: 'T-029-qa', email, password: WEAK_PASSWORD })

      // ⭐ PİN: 429, 400 DEĞİL. Guard sırası (`auth.module.ts` providers
      // dizisi) tersine çevrilirse bu satır KIRILIR — PasswordPolicyGuard
      // her istekte RateLimitGuard'a ULAŞMADAN durur, sayaç hiç ARTMAZ.
      expect(fourth.status).toBe(429)
      expect(fourth.headers['retry-after']).toBeDefined()
      expect(fourth.body).not.toMatchObject({ code: 'PASSWORD_POLICY_NOT_MET' })
    },
  )
})

describe('BULGU 2 (security tur1, rate-limit.guard.ts:140-146) — reset-password token SORGU DİZESİNDE: hesap kapsamı ATLANIR', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>['app'] | undefined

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
    'token YALNIZCA sorgu dizesinde taşınırsa (gövdede YOK) 4. istek 429 ÜRETİR ' +
      '(aynı eşik, body-token varyantıyla ARTIK AYNI — rate-limit.test.ts AC7 bloğunun EŞİTİ, DÜZELTME SONRASI)',
    async () => {
      const token = `t029-qa-query-token-${randomUUID()}`

      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const response = await request(httpServer())
          .post(`/auth/reset-password?token=${token}`)
          .send({ newPassword: TEST_PASSWORD })

        // Better Auth'un KENDİSİ bu token'ı (geçersiz/expired OLDUĞU için)
        // `INVALID_TOKEN` (400) ile reddedebilir — BU TEST İÇİN İLGİSİZ,
        // yalnızca oran-sınırı KATMANININ 429 ÜRETİP ÜRETMEDİĞİ ölçülür.
        expect(response.status).not.toBe(429)
      }

      const fourth = await request(httpServer())
        .post(`/auth/reset-password?token=${token}`)
        .send({ newPassword: TEST_PASSWORD })

      // ⭐ PİN (DÜZELTME SONRASI): 4. istek 429 — hesap kapsamı (3/saat) artık
      // SORGU DİZESİNDEKİ token'ı da OKUYOR (`extractResetTokenQueryValue`).
      expect(fourth.status).toBe(429)
      expect(fourth.headers['retry-after']).toBeDefined()
    },
  )
})
