// @arkesoft/integrations — Ödeme, kargo, e-fatura, SMS ve pazaryeri adaptörleri
//
// ROADMAP v0.0.1 iskeleti. İlk adaptörler v0.8.0 (ödeme) ve v0.10.0 (kargo) ile gelecek.

/** Paketin workspace içindeki adı. Sürüm bilgisi package.json'dan okunur. */
export const PACKAGE_NAME = '@arkesoft/integrations'

/** {@link PACKAGE_NAME} değerinin literal tipi. */
export type PackageName = typeof PACKAGE_NAME

export { createHibpPasswordBreachChecker } from './breach-check/hibp/adapter.js'
export type { PasswordBreachChecker, PasswordBreachResult } from './breach-check/types.js'
