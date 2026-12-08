// @arkesoft/ui — Input'un `aria-describedby` birleştirme sırası (ROADMAP
// v0.0.15.2, T-029, `wcag` gate tur1/F7, docs/ux/T-029-sifre-politikasi-ve-
// sizinti-kontrolu.md:188-193 "duyuru sırası": ekran okuyucu kullanıcısı
// ÖNCE hatanın kendisini, SONRA kural/talimat bloğunu duymalı — WCAG 3.3.1
// Error Identification'ın etkinliği buna bağlı).
//
// SAF fonksiyon — bu paketin `vitest.config.ts`'i `environment: 'node'`
// (DOM YOK, `apps/admin/vitest.config.ts`'in AYNI bağlayıcı kararı); `Input`
// bileşeninin KENDİSİ DOM render gerektirdiği için burada unit test
// edilemez, bu yüzden sıra mantığı küçük bir saf fonksiyona ÇIKARILDI —
// render davranışı DEĞİŞMEDİ, yalnızca birleştirme sırası buraya taşındı.
//
// ÖNCEKİ (hatalı) sıra: `[describedBy, hasError ? errorId : undefined]` —
// kural bloğu HER ZAMAN önce geliyordu, hata VARSA bile. Bu fonksiyon hata
// id'sini HER ZAMAN önce yerleştirir.
export function buildInputDescribedBy(
  describedBy: string | undefined,
  errorId: string,
  hasError: boolean,
): string | undefined {
  const ids = [hasError ? errorId : undefined, describedBy].filter(
    (id): id is string => typeof id === 'string' && id.length > 0,
  )
  return ids.length > 0 ? ids.join(' ') : undefined
}
