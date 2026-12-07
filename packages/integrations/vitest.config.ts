// @arkesoft/integrations — Vitest yapılandırması (ROADMAP v0.0.15.2, T-029/S4)
//
// Emsal: packages/errors/vitest.config.ts. Bu paket dış sağlayıcı adaptörleri
// barındırır (ödeme, kargo, e-fatura, SMS, pazaryeri); sözleşme testleri
// sandbox'a karşı çalışır, ağır birim testleri saf fonksiyon/mapper testidir.
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    globals: false,
    // packages/errors/vitest.config.ts:13-27'de ölçülen ENOTEMPTY yarışının
    // tekrarını önlemek için paket-yerel önbellek dizini zorunlu: bu ayarın
    // varsayılan değeri otomatik algılanan çalışma alanı KÖKÜNE göre
    // çözülüyor, paketin kendi dizinine göre değil. Birden fazla paket bu
    // paylaşılan dizini eşzamanlı silip yeniden oluşturduğunda ENOTEMPTY
    // hatası doğuyordu. Çözüm: ayarı paketin kendi cwd'sine sabitlemek —
    // paylaşılan tek dizin kalkar.
    fsModuleCachePath: 'node_modules/.vitest-cache',
  },
})
