// @arkesoft/trpc — parola politikası sayılarının TEK doğruluk kaynağı
// (ROADMAP v0.0.15.2, T-029/S1, architect KARAR 4 + KARAR 8)
//
// ⭐⭐ YERLEŞİM GEREKÇESİ (architect KARAR 8, bağlayıcı): zorlama noktası
// `apps/api/src/auth/password-policy/password-policy.guard.ts`'tir (S6/S7'nin
// işi, BU DOSYADA DEĞİL) — ama `PASSWORD_POLICY` orada yaşasa `apps/admin`
// ona bağımlı OLAMAZ (`apps/*` → `apps/*` bağımlılığı YASAK, CLAUDE.md §3).
// Sabitler bu yüzden panelin ZATEN tükettiği `@arkesoft/trpc`'nin şema
// katmanına konur (`registrationFieldErrorKeySchema`'nın yaşadığı yer ile
// AYNI desen) — AC-7'nin "apps/admin politikayla AYNI sayıları kullanır"
// şartı böylece DERLEME ZAMANINDA garanti olur, elle kopya SIFIR.
//
// ⚠⚠ BU DOSYA BİR İŞ KURALI MOTORU DEĞİLDİR (K5 kuralı 3'ün bu dosyadaki
// karşılığı): `evaluatePasswordPolicy()` / guard / HIBP entegrasyonu
// `apps/api`'nin işidir. Burada SADECE sayılar ve onların BİÇİMİ vardır —
// "parolayı nasıl değerlendiririz" sorusu burada SORULMAZ.
//
// ⚠⚠ ENV'DEN OKUNMAZ (architect KARAR 2, `rate-limit.policy.ts`'in AYNI
// deseni — "eşikler env'de değil, gevşetilemez"): bir güvenlik eşiğinin
// çalışma zamanında sessizce gevşetilebilmesi, sabit kodlanmış olmasından
// daha büyük risktir. `PASSWORD_POLICY` bu yüzden salt literal değerlerden
// kurulur ve `Object.freeze()` ile çalışma zamanında da değiştirilemez hâle
// getirilir (TypeScript'in `readonly`'si yalnızca DERLEME zamanı korur —
// `as const` + `Object.freeze` BİRLİKTE derleme VE çalışma zamanı garantisi
// verir).
//
// ⚠⚠⚠ UTF-16 ŞARTI (R-A29-1, architect KARAR 3, BAĞLAYICI): aşağıdaki
// `minLength`/`maxLength` değerleri UTF-16 KOD BİRİMİ cinsindendir — KOD
// NOKTASI (Unicode code point) DEĞİL. Better Auth'un kendi zorlaması
// (`password.mjs:5,11`) çıplak `password.length` okur ve JavaScript'te
// `String.prototype.length` UTF-16 kod birimi sayar (astral düzlem
// karakterleri — ör. "\u{1F600}" — İKİ kod birimi olarak sayılır). Bu
// sabitleri kod NOKTASI sayan bir kontrolle tüketmek (ör. `Array.from(str).
// length` veya `[...str].length`) ÖLÇÜLEBİLİR BİR GÜVENLİK DELİĞİ açar:
// 100 emoji'lik bir parola kod noktası sayımıyla "100 < 128" diye GEÇER ama
// Better Auth'un UTF-16 sayımıyla "200 > 128" diye REDDEDİLİR — kullanıcı bu
// durumda Better Auth'un jenerik hata gövdesini alır (panelin dördüncü/son
// basamağı). Bu sabitleri tüketen HER kod `str.length` (UTF-16) kullanmak
// ZORUNDADIR.
//
// ⭐ PİNLENECEK SAYILAR (architect KARAR 4 — gerekçeleri T-029.md'de):
//   minLength = 12            Better Auth'un örtük 8'i açıkça yükseltilir.
//   maxLength = 128           Better Auth'un örtük varsayılanı SAYISAL
//                              OLARAK korunur, yalnızca AÇIK hâle gelir —
//                              bu eksende davranış DEĞİŞMEZ.
//   requiredClassCount = 3     dört karakter sınıfından en az üçü zorunlu
//                              ("4'ün 3'ü" — NIST'in kompozisyon itirazının
//                              özüne, öngörülebilir kalıba sürüklemeye karşı
//                              bir sınıfı serbest bırakır).
//   classCount = 4             küçük harf · büyük harf · rakam · diğer
//                              (sembol/boşluk DAHİL — kırpma YOK, parola
//                              CÜMLELERİ bu sınıfla desteklenir).

/**
 * Parola politikasının donmuş (hem derleme hem çalışma zamanı) tekil
 * kaynağı. `apps/api` (zorlama) ve `apps/admin` (istemci tarafı ön
 * doğrulama + her-zaman-görünür kural metni, WCAG 3.3.2) bu nesneyi
 * `@arkesoft/trpc`'den İTHAL EDER — hiçbiri kendi kopyasını TUTMAZ.
 *
 * `requiredClassCount`/`classCount` İLİŞKİSİ bir iş kuralı DEĞİLDİR
 * (`requiredClassCount <= classCount` olgusu burada ZORLANMAZ) — bu dosya
 * yalnızca sayıları taşır, aralarındaki ilişkiyi doğrulamak zorlama
 * noktasının (`apps/api`) işidir.
 */
export const PASSWORD_POLICY = Object.freeze({
  /** UTF-16 kod birimi cinsinden asgari parola uzunluğu — yukarıdaki UTF-16 şartına bkz. */
  minLength: 12,
  /** UTF-16 kod birimi cinsinden azami parola uzunluğu — yukarıdaki UTF-16 şartına bkz. */
  maxLength: 128,
  /** Dört karakter sınıfından (`classCount`) en az kaçının zorunlu olduğu. */
  requiredClassCount: 3,
  /** Politikanın ayırt ettiği toplam karakter sınıfı sayısı (küçük harf, büyük harf, rakam, diğer). */
  classCount: 4,
} as const)

/** {@link PASSWORD_POLICY}'nin çıkarılan tip karşılığı — tamamı literal sayı tipleridir. */
export type PasswordPolicy = typeof PASSWORD_POLICY

/** Counts the character classes recognized by both the API and registration form. */
export function countPasswordCharacterClasses(password: string): number {
  return [/\p{Ll}/u, /\p{Lu}/u, /\p{Nd}/u, /[^\p{Ll}\p{Lu}\p{Nd}]/u].filter((pattern) =>
    pattern.test(password),
  ).length
}
