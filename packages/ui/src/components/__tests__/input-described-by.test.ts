// @arkesoft/ui — `buildInputDescribedBy` testleri (ROADMAP v0.0.15.2, T-029,
// `wcag` gate tur1/F7). Saf fonksiyon — DOM/React GEREKMEZ (bu paketin
// `vitest.config.ts`'i `environment: 'node'` ile TUTARLI).
import { describe, expect, it } from 'vitest'

import { buildInputDescribedBy } from '../input-described-by.js'

describe('buildInputDescribedBy — wcag gate tur1/F7 (T-029)', () => {
  it('hata VE çağıranın describedBy girdisi (örn. kural bloğu) birlikteyse, hata ÖNCE gelir (duyuru sırası)', () => {
    expect(buildInputDescribedBy('kural-blogu-id', 'alan-hata-id', true)).toBe(
      'alan-hata-id kural-blogu-id',
    )
  })

  it('yalnızca describedBy varsa (hata yok) tek id döner', () => {
    expect(buildInputDescribedBy('kural-blogu-id', 'alan-hata-id', false)).toBe('kural-blogu-id')
  })

  it('yalnızca hata varsa (describedBy yok) tek id döner', () => {
    expect(buildInputDescribedBy(undefined, 'alan-hata-id', true)).toBe('alan-hata-id')
  })

  it('ikisi de yoksa undefined döner — `aria-describedby` HİÇ render edilmez (boş string değil)', () => {
    expect(buildInputDescribedBy(undefined, 'alan-hata-id', false)).toBeUndefined()
  })

  it('eski (hatalı) sırayı ÜRETMEZ — regresyon kilidi: hata + describedBy birlikteyken ilk id her zaman `errorId` olmalı', () => {
    const result = buildInputDescribedBy('kural-blogu-id', 'alan-hata-id', true)
    expect(result?.split(' ')[0]).toBe('alan-hata-id')
  })
})
