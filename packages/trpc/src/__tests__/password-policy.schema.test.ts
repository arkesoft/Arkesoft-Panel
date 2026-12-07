// @arkesoft/trpc — parola politikası sabitlerinin DEĞİŞMEZLİK testleri
// (ROADMAP v0.0.15.2, T-029/S1, architect KARAR 4 + KARAR 8)
//
// ⚠ TOTOLOJİ KARŞITLIĞI (`permissions-catalog.test.ts`'in AYNI deseni):
// beklenen değerler LİTERAL yazılır, `PASSWORD_POLICY`'nin KENDİSİNDEN
// TÜRETİLMEZ — kataloğun kendisinden türetilmiş bir beklenti, sabit
// değiştiğinde KENDİSİ de değişir ve test hiçbir şey ölçmez.
//
// ⚠⚠ MUTASYON KANITI (handoff raporunda ayrıca belgelenir, T-029 DoD):
// `minLength`'i geçici `8` yapıp bu dosyadaki ilk testin KIRMIZI olduğu,
// ardından `Edit` ile geri alınıp YEŞİLE döndüğü elle doğrulanmıştır.

import { describe, expect, it } from 'vitest'

import { PASSWORD_POLICY } from '../schemas/password-policy.schema.js'

describe('PASSWORD_POLICY — sayıların TEK doğruluk kaynağı (architect KARAR 4)', () => {
  it('minLength TAM OLARAK 12 — Better Auth örtük 8 açıkça yükseltilir (UTF-16 kod birimi)', () => {
    expect(PASSWORD_POLICY.minLength).toBe(12)
  })

  it('maxLength TAM OLARAK 128 — Better Auth örtük varsayılanı SAYISAL olarak korunur (UTF-16 kod birimi)', () => {
    expect(PASSWORD_POLICY.maxLength).toBe(128)
  })

  it("requiredClassCount TAM OLARAK 3 — dört sınıftan en az üçü ('4'ün 3'ü')", () => {
    expect(PASSWORD_POLICY.requiredClassCount).toBe(3)
  })

  it('classCount TAM OLARAK 4 — küçük harf · büyük harf · rakam · diğer', () => {
    expect(PASSWORD_POLICY.classCount).toBe(4)
  })

  it('requiredClassCount, classCount sınırını AŞMAZ (iki sayı arasındaki ilişki en azından TUTARLI)', () => {
    // ⚠ Bu test aralarındaki ilişkiyi ZORLAMAZ (o, apps/api'nin zorlama
    // noktasının işi — dosya başı yorumu) — yalnızca bu paketin taşıdığı
    // İKİ sayının birbiriyle ÇELİŞMEDİĞİNİ ölçer.
    expect(PASSWORD_POLICY.requiredClassCount).toBeLessThanOrEqual(PASSWORD_POLICY.classCount)
  })

  it('nesnenin TAM OLARAK dört anahtarı var — fazladan/eksik alan şişmesi yakalanır', () => {
    expect(Object.keys(PASSWORD_POLICY).sort()).toEqual([
      'classCount',
      'maxLength',
      'minLength',
      'requiredClassCount',
    ])
  })

  it('ÇALIŞMA ZAMANINDA donmuştur (Object.isFrozen) — TypeScript readonly TEK BAŞINA yeterli değildir', () => {
    expect(Object.isFrozen(PASSWORD_POLICY)).toBe(true)
  })

  it('dondurulmuş nesneye YAZMA girişimi FIRLAR (ESM modülleri HER ZAMAN strict-mode) ve değer DEĞİŞMEZ', () => {
    // ⚠ `Object.freeze`, strict-mode DIŞINDA yazmayı sessizce yok sayar;
    // ama bu paket ESM'dir (`package.json` → `"type": "module"`) ve ESM
    // modülleri HER ZAMAN strict-mode'da çalışır — bu yüzden yazma girişimi
    // burada SESSİZCE yok sayılmaz, `TypeError` FIRLATIR. İkisi de (fırlama
    // VE değerin değişmemiş olması) ölçülür.
    const mutablePolicy: Record<string, number> = PASSWORD_POLICY

    expect(() => {
      mutablePolicy['minLength'] = 8
    }).toThrow(TypeError)
    expect(PASSWORD_POLICY.minLength).toBe(12)
  })
})
