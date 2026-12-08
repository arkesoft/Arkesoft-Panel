// @arkesoft/api — `evaluatePasswordPolicy()` / `countPasswordCharacterClasses()`
// birim testleri (ROADMAP v0.0.15.2, T-029, qa tur1 EKSİK VAKA kapatması)
//
// GEREKÇE — solid tur1'in devredilmiş bulgusu (`password-policy.schema.ts:81` +
// `password-policy-guard.test.ts:28-31`): dört karakter sınıfı
// dedektöründen HERHANGİ BİRİNİ silmek mevcut guard testlerinin HİÇBİRİNİ
// kırmıyordu (üç örnek parola — `shortA1`/`Ab1`×43/`lowercaseonly` — yalnızca
// TEK eksen ihlal ediyor, "tam 3 sınıf geçer / tam 2 sınıf reddedilir" SINIRI
// hiç ÖLÇÜLMÜYORDU). KARAR 3'ün UTF-16/astral şartı için de TEK test yoktu —
// bu dosya ikisini de kapatır.
//
// `evaluatePasswordPolicy`/`countPasswordCharacterClasses` doğrudan İTHAL
// EDİLİR (guard'ın İÇİNDEN DEĞİL) — dedektör mantığı `apps/api`'nin
// zorlama noktasından BAĞIMSIZ, saf fonksiyon olarak test edilir.

import { describe, expect, it } from 'vitest'
import { countPasswordCharacterClasses, PASSWORD_POLICY } from '@arkesoft/trpc'

import { evaluatePasswordPolicy } from '../auth/password-policy/password-policy.js'

describe('countPasswordCharacterClasses — dört sınıf dedektörü', () => {
  it('yalnızca küçük harf → 1 sınıf', () => {
    expect(countPasswordCharacterClasses('abcdefgh')).toBe(1)
  })

  it('yalnızca büyük harf → 1 sınıf', () => {
    expect(countPasswordCharacterClasses('ABCDEFGH')).toBe(1)
  })

  it('yalnızca rakam → 1 sınıf', () => {
    expect(countPasswordCharacterClasses('12345678')).toBe(1)
  })

  it("yalnızca 'diğer' (sembol/boşluk) → 1 sınıf", () => {
    expect(countPasswordCharacterClasses('!@#$ %^&')).toBe(1)
  })

  it('küçük+büyük+rakam+diğer BİRLİKTE → 4 sınıf (tavan)', () => {
    expect(countPasswordCharacterClasses('aA1!')).toBe(4)
  })
})

describe('evaluatePasswordPolicy — complexity SINIRI (3 geçer / 2 reddedilir)', () => {
  // ⭐ SINIR TESTİ — solid tur1'in BİREBİR istediği vaka: "tam 3 sınıf geçer /
  // tam 2 sınıf reddedilir". Üç sınıf: küçük+büyük+rakam (diğer YOK).
  it('TAM 3 sınıf (küçük+büyük+rakam) complexity ihlali ÜRETMEZ', () => {
    const reasons = evaluatePasswordPolicy('Abcdefgh123')
    expect(reasons).not.toContain('complexity')
  })

  // İki sınıf: küçük+büyük (rakam/diğer YOK) → requiredClassCount=3'ün
  // ALTINDA, reddedilmek ZORUNDA.
  it('TAM 2 sınıf (küçük+büyük) complexity ihlali ÜRETİR', () => {
    const reasons = evaluatePasswordPolicy('Abcdefghijkl')
    expect(reasons).toContain('complexity')
  })

  // İki sınıf: küçük+rakam (büyük/diğer YOK).
  it('TAM 2 sınıf (küçük+rakam) complexity ihlali ÜRETİR', () => {
    const reasons = evaluatePasswordPolicy('abcdefgh123')
    expect(reasons).toContain('complexity')
  })

  it(`requiredClassCount sabiti BEKLENEN 3 KALIR (literal, PASSWORD_POLICY'den TÜRETİLMEZ — totoloji karşıtı)`, () => {
    expect(PASSWORD_POLICY.requiredClassCount).toBe(3)
  })
})

describe('evaluatePasswordPolicy — minLength/maxLength SINIRLARI', () => {
  it('TAM 12 UTF-16 kod birimi (minLength) minLength ihlali ÜRETMEZ', () => {
    const password = 'Abcdefgh12!!'.slice(0, 12)
    expect(password).toHaveLength(12)
    expect(evaluatePasswordPolicy(password)).not.toContain('minLength')
  })

  it('11 UTF-16 kod birimi minLength ihlali ÜRETİR', () => {
    const password = 'Abcdefgh12!'.slice(0, 11)
    expect(password).toHaveLength(11)
    expect(evaluatePasswordPolicy(password)).toContain('minLength')
  })

  it('TAM 128 UTF-16 kod birimi maxLength ihlali ÜRETMEZ', () => {
    const password = `Aa1!${'b'.repeat(124)}`
    expect(password).toHaveLength(128)
    expect(evaluatePasswordPolicy(password)).not.toContain('maxLength')
  })

  it('129 UTF-16 kod birimi maxLength ihlali ÜRETİR', () => {
    const password = `Aa1!${'b'.repeat(125)}`
    expect(password).toHaveLength(129)
    expect(evaluatePasswordPolicy(password)).toContain('maxLength')
  })
})

describe('evaluatePasswordPolicy — KARAR 3: UTF-16 kod birimi ZORUNLU (kod NOKTASI DEĞİL)', () => {
  // ⚠⚠⚠ architect KARAR 3, BAĞLAYICI (dosya başı yorumu,
  // `packages/trpc/src/schemas/password-policy.schema.ts:27-39`): bir astral
  // düzlem karakteri ("\u{1F600}") JavaScript'te TEK kod NOKTASI ama İKİ UTF-16
  // kod BİRİMİdir. Bu test, maxLength kontrolünün `password.length` (UTF-16)
  // kullandığını — `Array.from(str).length`/`[...str].length` (kod NOKTASI)
  // KULLANMADIĞINI — pinler.
  //
  // Kurgu: temel parola `'Aa1!'` (4 UTF-16 birimi, 3 sınıf — complexity SORUNU
  // YOK) + 63 astral emoji. Kod NOKTASI uzunluğu = 4 + 63 = 67 (≤128, kod
  // noktası sayımıyla YANLIŞLIKLA GEÇERDİ). UTF-16 uzunluğu = 4 + 63*2 = 130
  // (>128, DOĞRU sayımla REDDEDİLMELİ).
  const EMOJI = '\u{1F600}'
  const password = `Aa1!${EMOJI.repeat(63)}`

  it('kod NOKTASI sayımı (Array.from) 67 döner — bu sayım YANLIŞLIKLA "geçer" derdi', () => {
    expect(Array.from(password)).toHaveLength(67)
  })

  it('UTF-16 kod birimi sayımı (str.length) 130 döner — gerçek Better Auth sayımı', () => {
    expect(password).toHaveLength(130)
  })

  it('evaluatePasswordPolicy UTF-16 sayımını kullanır ⇒ maxLength İHLALİ ÜRETİR (kod noktası sayımıyla ÜRETMEZDİ)', () => {
    const reasons = evaluatePasswordPolicy(password)
    expect(reasons).toContain('maxLength')
  })
})
