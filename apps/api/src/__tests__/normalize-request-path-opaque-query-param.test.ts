// @arkesoft/api — `extractOpaqueQueryParam` birim testleri (ROADMAP v0.0.15.2,
// T-029, backend FIX turu 2, M3 — solid tur2 `medium`)
//
// GEREKÇE — M3'ün ÖLÇÜMÜ: `rate-limit.guard.ts`'in `extractResetTokenQueryValue`'u
// `apps/api`'de İKİNCİ, BAĞIMSIZ bir URL/sorgu-dizesi ayrıştırıcısı kuruyordu
// (`rawUrl.indexOf('?')` + ham altdizge + `URLSearchParams`) — `http/
// normalize-request-path.ts` TAM BU İŞ İÇİN TEK EV olduğu hâlde. Sapma
// YAPISALDI: Better Auth'un KENDİ `new URL(...)` okuması WHATWG fragman
// (`#...`) semantiğini uygular (fragman sorgu değerine KARIŞMAZ), ham
// `URLSearchParams(altdizge)` İSE uygulamaz — `?token=A#B` için ESKİ guard
// `'A#B'`, Better Auth `'A'` okuyordu.
//
// BU DOSYA saf fonksiyonu (`extractOpaqueQueryParam`) İZOLE ölçer —
// `?token=A#B` için Better Auth'un `new URL(...).searchParams.get('token')`
// İLE BİREBİR AYNI değeri ('A') ürettiğini pinler.
//
// GÜNCELLEME (T-029 FIX turu 3, F10(2) — solid VE security tur3'ün BAĞIMSIZ
// bulduğu AYNI kök): `normalize-request-path.ts`'teki JSDoc "parametre
// YOKSA/boşsa `undefined` döner" diyerek YANLIŞ bir eşitlik kuruyordu —
// parametre VARSA ama değeri BOŞSA (`?token=`) `URLSearchParams.get`
// BOŞ DİZGE (`''`) döner, `null` DEĞİL, dolayısıyla `?? undefined` bunu
// DEĞİŞTİRMEZ. Aşağıdaki "değer BOŞSA" bloğu bu ayrımı DOĞRUDAN (ağ/HTTP
// istemcisi ARAYA GİRMEDEN, ham dizge ile) ölçer — `supertest`/`superagent`
// istemci tarafında boş sorgu değerini DÜŞÜREBİLDİĞİ İÇİN (bu Task'ın FIX
// 2'sinde ÖLÇÜLEN sahte-yeşil tuzağı) bu test BİLEREK ham soket/istemci
// KULLANMAZ, fonksiyonu doğrudan çağırır.

import { describe, expect, it } from 'vitest'

import { extractOpaqueQueryParam } from '../http/normalize-request-path.js'

describe('extractOpaqueQueryParam — WHATWG fragman semantiği (T-029 FIX turu 2, M3)', () => {
  it(
    "'?token=A#B' için 'A' döner (fragman SORGU DEĞERİNE KARIŞMAZ) — " +
      "Better Auth'un KENDİ `new URL(...)` okumasıyla BİREBİR AYNI (dosya başı GEREKÇE)",
    () => {
      expect(extractOpaqueQueryParam('/auth/reset-password?token=A#B', 'token')).toBe('A')

      // Better Auth'un KENDİ okuması İLE ÇAPRAZ KONTROL — bu tek satır,
      // yardımcı fonksiyonun İDDİASINI (WHATWG'İN KENDİSİYLE birebir aynı)
      // yorumla DEĞİL, Node'un KENDİ `URL` implementasyonuyla ÖLÇER.
      const betterAuthStyle = new URL(
        '/auth/reset-password?token=A#B',
        'http://normalize-request-path-test.invalid',
      )
      expect(extractOpaqueQueryParam('/auth/reset-password?token=A#B', 'token')).toBe(
        betterAuthStyle.searchParams.get('token'),
      )
    },
  )

  it("fragman YOKSA davranış DEĞİŞMEZ — '?token=A' için 'A' döner", () => {
    expect(extractOpaqueQueryParam('/auth/reset-password?token=A', 'token')).toBe('A')
  })

  it('sorgu dizesi YOKSA undefined döner', () => {
    expect(extractOpaqueQueryParam('/auth/reset-password', 'token')).toBeUndefined()
  })

  it('parametre YOKSA (başka bir anahtar varsa) undefined döner', () => {
    expect(extractOpaqueQueryParam('/auth/reset-password?other=A', 'token')).toBeUndefined()
  })

  it(
    "parametre VAR ama DEĞERİ BOŞSA ('?token=') BOŞ DİZGE ('') döner, " +
      "undefined DEĞİL (F10(2) — 'YOKSA' ile 'boşsa' AYNI ŞEY DEĞİL, " +
      '`URLSearchParams.get` boş değeri `null` SAYMAZ)',
    () => {
      expect(extractOpaqueQueryParam('/auth/reset-password?token=', 'token')).toBe('')
      expect(extractOpaqueQueryParam('/auth/reset-password?token=', 'token')).not.toBeUndefined()
    },
  )

  it('ayrıştırılamayan (unparsable) rawUrl için undefined döner (güvenli varsayılan)', () => {
    // Yalnızca protokol-nispi/authority tetikleyebilecek BOZUK bir dize —
    // `resolveCanonicalUrlOrUnparsable` ZATEN authority yorumunu engeller,
    // bu test SADECE ayrıştırma TAMAMEN FIRLARSA yardımcı fonksiyonun
    // güvenli varsayılanını (undefined, exempt/rota kümeleri İÇİN DEĞİL —
    // bu fonksiyonun TEK tüketicisi dar hesap-kapsamı) ölçer.
    expect(extractOpaqueQueryParam('http://[::1', 'token')).toBeUndefined()
  })
})
