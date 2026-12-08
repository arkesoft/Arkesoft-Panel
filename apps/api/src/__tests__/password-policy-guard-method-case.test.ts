// @arkesoft/api — PasswordPolicyGuard yöntem KANONİKLEŞTİRME + erişilebilirlik
// ÖLÇÜMÜ (ROADMAP v0.0.15.2, T-029, backend FIX turu 2, M2 — solid tur2
// `medium`)
//
// GEREKÇE — M2'nin ÖLÇÜMÜ: guard `request.method`'u HAM (`!==` ile) karşılaştırıyordu;
// aynı "METHOD /path" anahtarını tüketen İKİ kardeş yer
// (`auth-delegated-paths.ts:160`, `rate-limit.policy.ts:412`) yöntemi
// `toUpperCase()` ile kanonikleştiriyordu — guard asimetrik TEK yerdi.
// Asimetrinin SONUCU: küçük/karışık harfli bir yöntemde (`post`) delegasyon
// VE oran sınırı ÇALIŞIR ama parola politikası + sızıntı kontrolü TAMAMEN
// ATLANIRDI.
//
// --- BİRİM SEVİYESİ PİN (düzeltmenin KENDİSİ) -------------------------------
// `ExecutionContextHost`'a DOĞRUDAN küçük/karışık harfli bir `method` verilir
// (Nest/Express/Node katmanı ARAYA GİRMEDEN) — guard'ın KENDİ kanonikleştirmesi
// test edilir, HTTP taşıma katmanının davranışı AYRI, aşağıdaki ikinci
// `describe` bloğunda ÖLÇÜLÜR.
//
// --- ERİŞİLEBİLİRLİK ÖLÇÜMÜ (ham soket, security tur2'nin AYNI tekniği) ----
// `same-origin-guard-measurements.qa.test.ts`'in ham-soket deseni izlenir:
// Node'un KENDİ HTTP/1.1 ayrıştırıcısına (`llhttp`) LİTERAL bir istek satırı
// yazılır (hiçbir istemci kütüphanesi yöntemi normalize ETMEDEN). ÖLÇÜLEN
// SONUÇ (bu dosyanın KENDİ koşumunda): küçük/karışık harfli BİLİNEN yöntem
// token'ları (`post`, `Post`, `pOST`) Node'un ayrıştırıcısı TARAFINDAN
// `400 Bad Request` İLE REDDEDİLİR — istek `canActivate`'e (hatta Express/Nest
// katmanına) HİÇ ULAŞMAZ. ⇒ Bu guard'ın asimetrisi BUGÜN üretimde (apps/api,
// NestJS + Express adaptörü, HTTP/1.1) erişilebilir DEĞİL; düzeltme YİNE
// uygulanır (tutarlılık + savunma derinliği, CLAUDE.md §10 "yolu üstündeyse"
// değil — ÖNERİLEN düzeltme, maliyeti bir satır).

import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host.js'
import type { AddressInfo } from 'node:net'
import { connect } from 'node:net'
import http from 'node:http'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PasswordBreachChecker } from '@arkesoft/integrations'

import { PasswordPolicyGuard } from '../auth/password-policy/password-policy.guard.js'
import type * as PasswordPolicyModule from '../auth/password-policy/password-policy.js'

const { warn } = vi.hoisted(() => ({ warn: vi.fn() }))
vi.mock('../request-context/request-context.accessors.js', () => ({
  getRequestContext: () => ({ logger: { warn } }),
}))

const WEAK_PASSWORD = 'short1' // minLength=12 İHLAL EDER.

function context(method: string, url: string, body: object): ExecutionContextHost {
  return new ExecutionContextHost([{ method, url, body }])
}

describe('PasswordPolicyGuard — yöntem kanonikleştirme (T-029 FIX turu 2, M2)', () => {
  const check = vi.fn<PasswordBreachChecker['check']>()
  let guard: PasswordPolicyGuard

  beforeEach(() => {
    check.mockReset()
    warn.mockClear()
    guard = new PasswordPolicyGuard({ check })
  })

  it.each(['post', 'Post', 'pOST'])(
    "method='%s' (küçük/karışık harf) → guard ARTIK POLİTİKAYI UYGULAR " +
      "(ÖNCEDEN `!== 'POST'` HAM karşılaştırması bu dalı SESSİZCE ATLARDI, `true` dönerdi)",
    async (method) => {
      await expect(
        guard.canActivate(context(method, '/auth/sign-up/email', { password: WEAK_PASSWORD })),
      ).rejects.toMatchObject({ code: 'PASSWORD_POLICY_NOT_MET' })
      expect(check).not.toHaveBeenCalled()
    },
  )

  it("method='get' (ilgisiz yöntem) hâlâ true döner — kanonikleştirme yeni bir fail-open YOL AÇMAZ", async () => {
    await expect(
      guard.canActivate(context('get', '/auth/sign-up/email', { password: WEAK_PASSWORD })),
    ).resolves.toBe(true)
    expect(check).not.toHaveBeenCalled()
  })
})

describe('PasswordPolicyGuard — ERİŞİLEBİLİRLİK ÖLÇÜMÜ (ham soket, Node http/1.1 ayrıştırıcısı)', () => {
  it.each(['post', 'Post', 'pOST'])(
    "ham HTTP/1.1 istek satırında yöntem '%s' → Node'un KENDİ ayrıştırıcısı " +
      "400 İLE REDDEDER, uygulama katmanına (dolayısıyla guard'a) HİÇ ULAŞMAZ",
    async (methodToken) => {
      let serverSawRequest = false
      const server = http.createServer((_req, res) => {
        serverSawRequest = true
        res.writeHead(200)
        res.end('ok')
      })

      await new Promise<void>((resolve) => server.listen(0, resolve))
      const address = server.address() as AddressInfo

      const statusLine = await new Promise<string>((resolve, reject) => {
        const socket = connect(address.port, '127.0.0.1', () => {
          const requestLines = [
            `${methodToken} /auth/sign-up/email HTTP/1.1`,
            `Host: 127.0.0.1:${String(address.port)}`,
            'Content-Length: 0',
            'Connection: close',
            '',
            '',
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

      server.close()

      // ÖLÇÜM: 400, istek SERVER CALLBACK'İNE hiç ulaşmadı.
      expect(statusLine).toContain('400')
      expect(serverSawRequest).toBe(false)
    },
  )
})

// --- F8 PİNİ (T-029 FIX turu 3, solid tur3 `medium`) ------------------------
// `PASSWORD_FIELD_BY_ROUTE` ÖNCEDEN guard'ın `if (method !== 'POST') return
// true` erken dönüşü YÜZÜNDEN METHOD parçası HİÇ doğrulanmadan sorgulanıyordu
// — harita YARIN POST-dışı bir anahtar (ör. `'PATCH /auth/change-password'`)
// KAZANIRSA erken dönüş o anahtara HİÇ ULAŞILMADAN fail-OPEN üretirdi
// (politika + sızıntı kontrolü SESSİZCE atlanırdı). Düzeltme (F8, seçenek
// (a)) erken dönüşü KALDIRDI — METHOD daraltması artık `${method} ${path}`
// anahtarının KENDİSİ üzerinden, haritanın `.get(...)`'i aracılığıyla yapılır.
// BU TEST o anahtarı `vi.doMock` ile GEÇICI olarak haritaya EKLEYEREK
// (üretim haritası `password-policy.ts`'te bir Map LİTERALİ olduğu için
// gerçek haritayı mutasyonla büyütmenin tek test-güvenli yolu budur) guard'ın
// PATCH isteğinde artık haritayı GERÇEKTEN sorguladığını VE eşleşen alanın
// politikasını UYGULADIĞINI (fail-open ÜRETMEDİĞİNİ) ölçer.
describe('PasswordPolicyGuard — METHOD + harita lookup birleşik dal (T-029 FIX turu 3, F8)', () => {
  it(
    "harita YARIN POST-dışı bir anahtar (ör. 'PATCH /auth/change-password') KAZANIRSA " +
      "guard METHOD'u haritaya BAKMADAN ÖNCE daraltmadığı için politikayı GERÇEKTEN UYGULAR " +
      "(ÖNCEKİ `if (method !== 'POST') return true` erken dönüşü bu anahtara HİÇ ULAŞMADAN " +
      'fail-OPEN üretirdi)',
    async () => {
      vi.resetModules()
      vi.doMock('../auth/password-policy/password-policy.js', async (importOriginal) => {
        const actual = await importOriginal<typeof PasswordPolicyModule>()
        const augmentedMap = new Map(actual.PASSWORD_FIELD_BY_ROUTE)
        augmentedMap.set('PATCH /auth/change-password', 'newPassword')
        return { ...actual, PASSWORD_FIELD_BY_ROUTE: augmentedMap }
      })

      const { PasswordPolicyGuard: MockedGuard } =
        await import('../auth/password-policy/password-policy.guard.js')
      const mockedCheck = vi.fn<PasswordBreachChecker['check']>()
      const mockedGuard = new MockedGuard({ check: mockedCheck })

      await expect(
        mockedGuard.canActivate(
          context('PATCH', '/auth/change-password', { newPassword: WEAK_PASSWORD }),
        ),
      ).rejects.toMatchObject({ code: 'PASSWORD_POLICY_NOT_MET' })
      expect(mockedCheck).not.toHaveBeenCalled()

      vi.doUnmock('../auth/password-policy/password-policy.js')
      vi.resetModules()
    },
  )
})
