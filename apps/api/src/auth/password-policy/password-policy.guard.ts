import { Inject, Injectable } from '@nestjs/common'
import type { CanActivate, ExecutionContext } from '@nestjs/common'
import type { PasswordBreachChecker, PasswordBreachResult } from '@arkesoft/integrations'
import { z } from 'zod'

import { assertNever } from '../../errors/assert-never.js'
import { PasswordBreachedError } from '../../errors/domain/password-breached.error.js'
import { PasswordPolicyViolationError } from '../../errors/domain/password-policy-violation.error.js'
import { normalizeRequestPath } from '../../http/normalize-request-path.js'
import type { HttpRequestLike } from '../../http/http-request.types.js'
import { getRequestContext } from '../../request-context/request-context.accessors.js'
import { PASSWORD_BREACH_CHECKER } from './breach-check.provider.js'
import { evaluatePasswordPolicy, PASSWORD_FIELD_BY_ROUTE } from './password-policy.js'
import type { PasswordPolicyField } from './password-policy.js'

const FAILURE_THRESHOLD = 3
const COOLDOWN_MS = 30_000
const signUpBody = z.object({ password: z.string() })
const resetBody = z.object({ newPassword: z.string() })

/**
 * `logUnavailable`'ın `cause` alanının KAPALI kümesi — sağlayıcının
 * (`PasswordBreachResult`'ın `'unavailable'` üyesi) raporladığı dört neden +
 * guard'ın KENDİ ürettiği `'circuitOpen'` (devre açıkken sağlayıcıya HİÇ
 * gidilmediğinin işareti). T-029 FIX turu 1 (solid tur1 devredilmiş `low`) —
 * ÖNCEDEN `string` (gereğinden geniş) idi; `Extract` ile `PasswordBreachResult`'TAN
 * TÜRETİLİR (totoloji karşıtı — dört neden burada YENİDEN YAZILMAZ).
 */
type BreachCheckLogCause =
  Extract<PasswordBreachResult, { outcome: 'unavailable' }>['cause'] | 'circuitOpen'

/**
 * `PASSWORD_FIELD_BY_ROUTE`'un seçtiği alandan parolayı OKUR — exhaustive
 * `switch` + `assertNever` (T-029 FIX turu 1, F1 — solid tur1 `high`). İki
 * yol literali artık BURADA DEĞİL, `password-policy.ts`'in TEK haritasında
 * (modül yüklenirken `AUTH_DELEGATED_PATHS`'e karşı doğrulanır).
 */
function extractPasswordFromBody(field: PasswordPolicyField, body: unknown): string | undefined {
  switch (field) {
    case 'password': {
      const parsed = signUpBody.safeParse(body)
      return parsed.success ? parsed.data.password : undefined
    }
    case 'newPassword': {
      const parsed = resetBody.safeParse(body)
      return parsed.success ? parsed.data.newPassword : undefined
    }
    default:
      return assertNever(field, 'password-policy.guard.ts: PasswordPolicyField')
  }
}

@Injectable()
export class PasswordPolicyGuard implements CanActivate {
  private circuit = { failures: 0, reopenAt: 0, probing: false }

  constructor(@Inject(PASSWORD_BREACH_CHECKER) private readonly checker: PasswordBreachChecker) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<HttpRequestLike & { readonly body: unknown }>()
    // T-029 FIX turu 2, M2 (solid tur2 `medium`) — yöntem artık İKİ kardeş
    // tüketiciyle (`auth-delegated-paths.ts:160`, `rate-limit.policy.ts:412`)
    // AYNI şekilde kanonikleştirilir (`toUpperCase()`); ÜÇÜNCÜ bir yardımcı
    // fonksiyon ÜRETİLMEDİ — ikisi de yardımcı fonksiyon YERİNE doğrudan
    // `String.prototype.toUpperCase()` çağırıyor, BURASI da AYNI deseni
    // izler. ÖNCEDEN `!==` HAM `request.method`'u karşılaştırıyordu —
    // asimetrinin sonucu (ÖLÇÜLDÜ, aşağıdaki KARARLAR'a bkz): bugünkü üretim
    // sunucusu (Node'un KENDİ HTTP/1.1 ayrıştırıcısı, `llhttp`) küçük/karışık
    // harfli bilinen metot token'larını (`post`, `Post`, `pOST`) `canActivate`'e
    // HİÇ ULAŞTIRMADAN 400 ile REDDEDER — dal BUGÜN erişilebilir DEĞİL, ama
    // düzeltme tutarlılık + savunma derinliği için YİNE uygulanır (maliyeti
    // bir satır).
    const method = request.method.toUpperCase()

    // T-029 FIX turu 3, F8 (solid tur3 `medium`) — BURADA ÖNCEDEN `if (method
    // !== 'POST') return true` vardı: METHOD'u haritaya (`PASSWORD_FIELD_BY_
    // ROUTE`) BAKMADAN ÖNCE 'POST'a daraltıyordu. Harita KENDİSİ
    // (`password-policy.ts:30-34`) "tek doğruluk kaynağı … `"METHOD /path"`
    // anahtarıyla sorgulanır" diye TANIMLANMIŞ — anahtar BİLİNÇLİ OLARAK
    // yöntem parametreli; erken dönüş bu tasarımla ÇELİŞEN İKİNCİ bir
    // doğruluk kaynağı yaratıyordu. Haritaya YARIN POST-dışı bir anahtar
    // (ör. `'PATCH /auth/change-password'`) eklenirse (partition invariant'ı,
    // `password-policy.ts:84-113`, anahtar KÜMESİNİ zorlar ama METHOD
    // parçasını DOĞRULAMAZ) erken dönüş o anahtara HİÇ ULAŞILMADAN fail-OPEN
    // üretirdi (politika VE sızıntı kontrolü SESSİZCE atlanırdı — F8'in tam
    // senaryosu, `__tests__/password-policy-guard-method-case.test.ts`'in
    // pinlediği). ⭐ GEREKÇE (iki seçenekten (a) seçildi, `architect`/`solid`
    // tur3'ün sunduğu seçenekler): aşağıdaki `.get(...)` çağrısı ZATEN
    // `${method} ${path}` anahtarıyla sorgular, yani METHOD daraltması artık
    // haritanın KENDİSİ ÜZERİNDEN yapılır (bugünkü tek anahtar kümesinde
    // davranış DEĞİŞMEDİ — ikisi de `POST`). (b) (modül-yükleme bloğuna
    // "her anahtar 'POST ' ile başlamalı" kontrolü EKLEMEK) BİLEREK
    // UYGULANMADI: harita BUGÜN bir LİTERAL `Map` — bu invariant'ı kendi
    // modülünden dışarıda, mock'lamadan birim testiyle PİNLEMENİN yolu yok
    // (partition invariant'ının `vi.doMock`'LA test edilebilmesinin nedeni
    // `AUTH_DELEGATED_PATHS`'in AYRI bir modülden gelmesi — `PASSWORD_FIELD_
    // BY_ROUTE` İSE bu dosyanın KENDİ literalı); (a) tek başına kök nedeni
    // (iki doğruluk kaynağı) ORTADAN KALDIRIR ve doğrudan test edilebilir.
    // Harita yarın gerçekten büyürse (b) ayrı bir turda, haritanın inşa
    // şekli test edilebilir hale getirilerek yeniden değerlendirilebilir.
    const path = normalizeRequestPath(request.url)
    const field = PASSWORD_FIELD_BY_ROUTE.get(`${method} ${path}`)
    if (field === undefined) return true

    const password = extractPasswordFromBody(field, request.body)
    if (password === undefined) return true

    const reasons = evaluatePasswordPolicy(password)
    if (reasons.length > 0) throw new PasswordPolicyViolationError(reasons)

    const start = performance.now()
    const circuit = this.circuit
    if (circuit.probing || start < circuit.reopenAt) {
      this.logUnavailable('circuitOpen', 0, 'open')
      return true
    }

    const probing = circuit.reopenAt > 0
    if (probing) circuit.probing = true

    let result: PasswordBreachResult
    try {
      result = await this.checker.check(password)
    } finally {
      // T-029 FIX turu 1, F4(b) (solid tur1 `medium`, perf tur1'in ÇAĞRI
      // SAYIMIYLA davranışsal doğruladığı) — `this.checker.check(...)` REJECT
      // EDERSE (bugünkü TEK taşıyıcı, `hibp/client.ts`, her hatayı YUTAR ve
      // HİÇBİR ZAMAN reject ETMEZ — ama `PasswordBreachChecker` ARAYÜZÜ bunu
      // GARANTİ ETMEZ, gelecekteki/alternatif bir taşıyıcı için defansif),
      // `circuit.probing` `try/finally` OLMADAN SONSUZA KADAR `true` kalırdı
      // (bir SONRAKİ istek her zaman `circuit.probing || ...` dalına düşer,
      // sızıntı kontrolü SÜREÇ ÖMRÜ BOYUNCA kalıcı KAPANIR). `finally` hem
      // başarı hem hata yolunda ÇALIŞIR — aşağıdaki normal akış `this.circuit`'i
      // ZATEN YENİDEN ATAYARAK `probing`'i `false` yapar, bu satır SADECE
      // reject yolunu KAPATIR (normal yolda REDUNDANT ama ZARARSIZ).
      if (probing && this.circuit === circuit) {
        circuit.probing = false
      }
    }

    if (this.circuit === circuit) {
      if (result.outcome === 'unavailable') {
        circuit.failures++
        if (circuit.failures >= FAILURE_THRESHOLD) {
          this.circuit = {
            failures: FAILURE_THRESHOLD,
            reopenAt: performance.now() + COOLDOWN_MS,
            probing: false,
          }
        }
      } else if (probing) {
        this.circuit = { failures: 0, reopenAt: 0, probing: false }
      } else {
        circuit.failures = 0
      }
    }

    // T-029 FIX turu 1, F3 (solid tur1 `medium`, security tur1'in AYNI eksiği
    // `low` yazdığı) — architect KARAR 9: discriminated union + exhaustive
    // `switch` + `assertNever`. ÖNCEDEN bu KARAR ardışık `if` zinciriydi —
    // DÖRDÜNCÜ bir `outcome` üyesi eklenseydi (`types.ts`) hiçbir derleme
    // hatası ÜRETMEZ, sessizce `return true` (fail-open) dalına DÜŞERDİ. Bu
    // `switch` + `default: assertNever(...)` o unutmayı YAPISAL OLARAK
    // imkânsız kılar — `pnpm typecheck` KIRILIR (emsal: `rate-limit.guard.ts:
    // 183,194`).
    switch (result.outcome) {
      case 'unavailable':
        this.logUnavailable(
          result.cause,
          performance.now() - start,
          probing ? 'halfOpen' : 'closed',
        )
        return true
      case 'breached':
        throw new PasswordBreachedError()
      case 'clean':
        return true
      default:
        return assertNever(result, 'password-policy.guard.ts: PasswordBreachResult')
    }
  }

  // T-029 FIX turu 1, F4(a) (solid tur1 `medium`) — el yazması devre kesici
  // (yukarıdaki `circuit` alanı) BURADA, zaman aşımı (`TIMEOUT_MS`) İSE
  // adaptörde (`packages/integrations/src/breach-check/hibp/client.ts`).
  // Bu BİLEREK TEK katmana TAŞINMADI: devre kesici "üç ardışık BAŞARISIZ
  // DENEME" sayar — bu kavram `PasswordBreachChecker` ARAYÜZÜNÜN KENDİSİNE
  // (çekirdeğin TEK bildiği sözleşme, CLAUDE.md §8) ait, HANGİ sağlayıcının
  // ZAMAN AŞIMI politikası kullanıldığından BAĞIMSIZ olmalı. Zaman aşımı İSE
  // sağlayıcıya özgü bir HTTP istemci ayarı (`TIMEOUT_MS`, `hibp/constants.ts`)
  // — çekirdeğe TAŞINMASI sağlayıcı detayını (adaptör dışına sağlayıcıya özgü
  // tip sızdırma YASAĞI, CLAUDE.md §8 madde 2) İHLAL EDER. İkisini TEK katmana
  // toplamak (ör. devre kesiciyi adaptöre taşımak) MİMARİ bir karardır — BU
  // alt görev KAPSAMINDA yapılmadı; `perf`'in bu iki katmanlı dayanıklılığı
  // "bölünmüş" bulgusu doğru ÖLÇÜM ama önerilen birleştirme Orkestratöre/
  // architect'e BIRAKILIR (NEEDS_INPUT yerine kapsam dışına ÇIKMAMAK tercih
  // edildi — F4(b)'nin `try/finally`'si BUGÜNKÜ sızıntıyı ZATEN kapatıyor).
  private logUnavailable(
    cause: BreachCheckLogCause,
    durationMs: number,
    circuit: 'closed' | 'open' | 'halfOpen',
  ): void {
    getRequestContext().logger.warn(
      { outcome: 'unavailable', cause, durationMs, circuit },
      // T-029 FIX turu 1, F2 (solid tur1 `medium`, security tur1'in AYNI yeri
      // `low` yazdığı — KARAR 5'in jeton taramasının hiç uygulanmaması
      // bağlamında) — ÖNCEDEN bu `msg` `'hibpUnavailable'` idi: çekirdek
      // (`apps/api`) sağlayıcı adını log'da taşıyordu, KARAR 5'in "çekirdek
      // sağlayıcı adını HİÇ BİLMEZ" şartını İHLAL EDİYORDU. `msg` artık
      // sağlayıcıdan BAĞIMSIZ — hangi sağlayıcının kullanıldığı yalnızca DI
      // dosyasında (`breach-check.provider.ts`) bilinir.
      'parola sızıntı kontrolü kullanılamıyor',
    )
  }
}
