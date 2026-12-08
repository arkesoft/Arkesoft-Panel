// @arkesoft/api — `PasswordPolicyGuard` fail-open dallarının GÜVENLİ olduğunun
// DAVRANIŞSAL kanıtı (ROADMAP v0.0.15.2, T-029, qa tur1 — solid tur1'in
// devredilmiş `medium` bulgusu)
//
// GEREKÇE — solid tur1 (devredilmiş bulgu): `password-policy.guard.ts:28,31,37`
// üç fail-open dalının testi YOKTU; özellikle `:37`
// (`if (!body.success) return true`) parola string DEĞİLSE politikayı
// TAMAMEN ATLIYOR. Bu davranışın güvenliği "Better Auth'un KENDİ girdi
// doğrulaması, aynı koşulda AYNI isteği REDDEDER" VARSAYIMINA dayanıyordu —
// bu varsayım ÖLÇÜLMEMİŞTİ.
//
// BU DOSYANIN ÖLÇTÜĞÜ: `password` alanı string DEĞİLSE (sayı/eksik)
// `signUpBody`/`resetBody` şemasının `safeParse`'ı BAŞARISIZ olur →
// `PasswordPolicyGuard.canActivate` `true` döner (politika/HIBP kontrolü
// ATLANIR) — AMA Better Auth'un KENDİ uç noktası AYNI isteği KENDİ şema
// doğrulamasıyla (`body.password: z.string()`) 400 `VALIDATION_ERROR` ile
// REDDEDER. Sonuç: iki bağımsız katman AYNI minimum şartı (parola bir string
// OLMALI) zorunlu kılıyor — guard'ın fail-open'ı bu iki durumda SÖMÜRÜLEBİLİR
// DEĞİL (zayıf/sızmış bir parola HİÇBİR ZAMAN bu yoldan kabul EDİLEMEZ,
// çünkü istek Better Auth'un kendi katmanında ZATEN durur).
//
// ⚠ KAPSAM: bu test `password`'ün SAYI veya EKSİK olduğu iki somut durumu
// ÖLÇER (gerçek HTTP, gerçek Better Auth). Dizi/nesne gibi diğer string-dışı
// tipler AYNI mekanizmadan (Better Auth'un KENDİ `z.string()` şema
// doğrulaması, `password.mjs`'in uç nokta tanımı) geçer — bu testin
// GÖSTERDİĞİ ilke (iki katmanın AYNI minimum şartı paylaşması) o tipler için
// de GEÇERLİDİR, ama her biri AYRI AYRI ölçülmedi (düşük risk — hepsi AYNI
// `z.string()` dalından geçiyor).

import { randomUUID } from 'node:crypto'
import type { Server } from 'node:http'

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createTestApp } from './helpers/create-test-app.js'

function uniqueEmail(label: string): string {
  return `t029-qa-failopen-${label}-${randomUUID().slice(0, 12)}@arkesoft.test`
}

describe('PasswordPolicyGuard fail-open güvenliği (solid tur1 devri) — Better Auth AYNI koşulda REDDEDER', () => {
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
    'password SAYI ise (guard fail-open OLUR) Better Auth KENDİSİ 400 VALIDATION_ERROR ile reddeder ' +
      '(hesap OLUŞTURULMAZ — guard atlasa da zayıf/sızmış parola bu yoldan kabul EDİLEMEZ)',
    async () => {
      const response = await request(httpServer())
        .post('/auth/sign-up/email')
        .send({ name: 'T-029-qa', email: uniqueEmail('number'), password: 123456789012345 })

      expect(response.status).toBe(400)
      expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' })
      // ⭐ PİN: `PASSWORD_POLICY_NOT_MET`/`PASSWORD_BREACHED` DEĞİL — guard
      // bu isteği atladığının (politika/HIBP hiç çalışmadığının) kanıtı.
      expect(response.body).not.toMatchObject({ code: 'PASSWORD_POLICY_NOT_MET' })
      expect(response.body).not.toMatchObject({ code: 'PASSWORD_BREACHED' })
    },
  )

  it('password EKSİK ise (guard fail-open OLUR) Better Auth KENDİSİ 400 VALIDATION_ERROR ile reddeder', async () => {
    const response = await request(httpServer())
      .post('/auth/sign-up/email')
      .send({ name: 'T-029-qa', email: uniqueEmail('missing') })

    expect(response.status).toBe(400)
    expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(response.body).not.toMatchObject({ code: 'PASSWORD_POLICY_NOT_MET' })
    expect(response.body).not.toMatchObject({ code: 'PASSWORD_BREACHED' })
  })

  // ⚠ T-029 qa tur2 (DoD madde 8) — YUKARIDAKİ İKİ testin `newPassword` (reset
  // rotası) İÇİN SİMETRİĞİ EKSİKTİ: `extractPasswordFromBody`'nin
  // `'newPassword'` dalı (`resetBody.safeParse` BAŞARISIZ → `undefined`,
  // guard fail-open OLUR) hiçbir testte GERÇEK HTTP ile ÖLÇÜLMEMİŞTİ. Better
  // Auth'un KENDİ `resetPassword` şeması da `newPassword: z.string()` İSTER
  // (`better-auth@1.7.14`, `api/routes/password.mjs:134`, body şeması token
  // doğrulamasından ÖNCE değerlendirilir) — AYNI iki-katmanlı güvenlik
  // ilkesi burada da geçerli.
  it(
    'newPassword SAYI ise (guard fail-open OLUR, reset rotası) Better Auth KENDİSİ 400 ' +
      'VALIDATION_ERROR ile reddeder (token GEÇERSİZ/eksik olsa bile asıl sebep tip hatası)',
    async () => {
      const response = await request(httpServer())
        .post('/auth/reset-password')
        .send({ newPassword: 123456789012345 })

      expect(response.status).toBe(400)
      expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' })
      expect(response.body).not.toMatchObject({ code: 'PASSWORD_POLICY_NOT_MET' })
      expect(response.body).not.toMatchObject({ code: 'PASSWORD_BREACHED' })
    },
  )

  it(
    'newPassword EKSİK ise (guard fail-open OLUR, reset rotası) Better Auth KENDİSİ 400 ' +
      'VALIDATION_ERROR ile reddeder',
    async () => {
      const response = await request(httpServer()).post('/auth/reset-password').send({})

      expect(response.status).toBe(400)
      expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' })
      expect(response.body).not.toMatchObject({ code: 'PASSWORD_POLICY_NOT_MET' })
      expect(response.body).not.toMatchObject({ code: 'PASSWORD_BREACHED' })
    },
  )
})
