// @arkesoft/admin — kayıt şifre odak kararı (ROADMAP v0.0.15.2, T-029,
// `wcag` gate tur1/F6, docs/ux/T-029-sifre-politikasi-ve-sizinti-kontrolu.md
// "Erişilebilirlik niyeti" madde 6: odak yönetimi mevcut `Input.error` odak
// davranışına biner, yeni bir odak hedefi İCAT ETMEZ).
//
// SAF fonksiyon — `TwoFactorSetupWizard.tsx`'in AYNI deseni (`wcag` FIX turu
// 4/M-W1'in bağlayıcı kararı, bkz. o dosyanın başı yorumu): sunucu
// `PASSWORD_POLICY_NOT_MET`/`PASSWORD_BREACHED` döndürdüğünde (`SignUp
// Controller`'ın `passwordError` bayrağı) odak şifre alanına GERİ DÖNER —
// ayrı, alandan KOPUK bir `role="alert"` kutusu İCAT EDİLMEZ (mevcut
// `Input.error` + `aria-describedby` zinciri duyuruyu taşır; WCAG 4.1.3
// Status Messages, odak hedefinin ERİŞİLEBİLİR AÇIKLAMASI aracılığıyla
// karşılanır).
//
// `_auth.kayit.tsx`'in `onSubmit`'i `controller.getState()`'i (SENKRON,
// `await`'ten HEMEN SONRA — controller'ın kendi `this.state`'i React'in
// render döngüsünden ÖNCE güncel) bu fonksiyona geçirir; `true` dönerse
// `form.setFocus('password')` çağrılır.
import type { SignUpState } from './sign-up-controller.js'

export function shouldFocusPasswordAfterSignUp(state: SignUpState): boolean {
  return state.step === 'form' && state.passwordError === true
}
