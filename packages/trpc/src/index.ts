// @arkesoft/trpc — tRPC router tipleri, Zod şemaları ve istemci factory’si
// (`.` export alt yolu — ROADMAP v0.0.6, T-007/ST-2, architect "tRPC
// sözleşmesi", ADR-0009 madde 6)
//
// TARAYICI tüketicisi (admin/süper admin paneli) BU dosyadan import eder.
// `AppRouter` TYPE-ONLY re-export edilir (`verbatimModuleSyntax` çalışma
// zamanı import'unu SİLER) — `dist/index.js` bu yüzden `dist/server.js`'i
// (sunucu tarafı resolver/port/handler kodu) ÇEKMEZ (`rg` kanıtı: AC gereği).
//
// ⚠⚠ O `rg` KANITININ DOĞRU BİÇİMİ (ROADMAP v0.0.14, T-014/S2'nin ölçtüğü
// tuzak, AGENT_BASELINE.md §5'in markdown kardeşi): yukarıdaki satırlar
// yasaklanan dosya adını METİN olarak içeriyor ve derleyici yorumları
// `dist/index.js`'e AYNEN kopyalıyor → çıplak bir ad araması KALICI YANLIŞ
// POZİTİF verir. Kapı bu yüzden yalnızca IMPORT/EXPORT İFADELERİNİ taramak
// zorundadır (`^(import|export) ... from` deseni) — "dosyada bu ad geçiyor
// mu" DEĞİL, "bu dosya oradan bir şey ÇEKİYOR mu" sorusu sorulur.
//
// ⚠ BU DOSYADAN EXPORT EDİLMEYENLER ve GEREKÇELERİ (ROADMAP v0.0.14, po
// R-PO7): `permissionProcedure` (zinciri sunucu tarafı builder modülünü
// çeker) · izin KULLANIM KAYDI (modül değerlendirme yan etkisi taşır, iç
// denetim aracıdır) · prosedür yüzeyinin KAPALI DÜNYA BEYAN TABLOSU (`authz/`
// içindeki sabit — bir iç denetim aracıdır, public API yüzeyi değil; adının
// bu dosyadan export edilmediğini denetleyen grep yanlış pozitif vermesin
// diye jeton burada BİLEREK yazılmadı, AGENT_BASELINE.md §5). İzin KATALOĞU
// ise burada YERİNDEDİR: saf veridir, I/O taşımaz ve public API yüzeyinin
// parçasıdır.

export { tenantStatusSchema, tenantSummarySchema } from './schemas/tenant-summary.schema.js'
export type { TenantStatusWire, TenantSummary } from './schemas/tenant-summary.schema.js'

export {
  tenantSecurityPolicySchema,
  tenantSecurityPolicyUpdateInputSchema,
} from './schemas/tenant-security.schema.js'
export type {
  TenantSecurityPolicy,
  TenantSecurityPolicyUpdateInput,
} from './schemas/tenant-security.schema.js'

export { storefrontTenantSchema } from './schemas/storefront-tenant.schema.js'
export type { StorefrontTenant } from './schemas/storefront-tenant.schema.js'

export {
  JOB_LIST_DEFAULT_LIMIT,
  JOB_LIST_MAX_LIMIT,
  jobErrorSummarySchema,
  jobGetInputSchema,
  jobListInputSchema,
  jobListPageSchema,
  jobStatusSchema,
  jobSummarySchema,
} from './schemas/job-summary.schema.js'
export type {
  JobErrorSummary,
  JobGetInput,
  JobListPage,
  JobListQuery,
  JobStatusWire,
  JobSummary,
} from './schemas/job-summary.schema.js'

export { sessionIdentitySchema } from './schemas/session-identity.schema.js'
export type { SessionIdentity } from './schemas/session-identity.schema.js'

// ROADMAP v0.0.15.1, T-017/S4 — `apps/admin`'in (S11) sözlüklerini `satisfies`
// ile BUNLARDAN türetmesi için enum'lar export edilir (`PERMISSIONS`/
// `ROLE_PERMISSIONS`'ın AYNI gerekçesi, aşağıda).
export {
  activeSessionWireSchema,
  deviceBrowserSchema,
  deviceOsSchema,
} from './schemas/session-summary.schema.js'
export type {
  ActiveSessionWire,
  DeviceBrowserWire,
  DeviceOsWire,
} from './schemas/session-summary.schema.js'

export {
  invitableRoleSchema,
  memberAcceptInvitationInputSchema,
  memberInvitationAcceptedSchema,
  memberInvitationSchema,
  memberInviteInputSchema,
  memberRemoveInputSchema,
  memberRemovedSchema,
  memberRoleSchema,
  memberUpdateRoleInputSchema,
  tenantRoleSchema,
} from './schemas/member.schema.js'
export type {
  InvitableRoleWire,
  MemberAcceptInvitationInput,
  MemberInvitation,
  MemberInvitationAccepted,
  MemberInviteInput,
  MemberRemoveInput,
  MemberRemoved,
  MemberRole,
  MemberUpdateRoleInput,
  TenantRoleWire,
} from './schemas/member.schema.js'

export {
  checkSlugAvailabilityInputSchema,
  checkSlugAvailabilityOutputSchema,
  createTenantInputSchema,
  createTenantOutputSchema,
  onboardingChecklistInputSchema,
  onboardingChecklistOutputSchema,
  onboardingStepKeySchema,
  onboardingStepSchema,
  onboardingStepStatusSchema,
  registrationFieldErrorKeySchema,
  siteTypeSchema,
  slugAvailabilityOutcomeSchema,
} from './schemas/registration.schema.js'
export type {
  CheckSlugAvailabilityInput,
  CreateTenantInput,
  CreateTenantResult,
  OnboardingChecklist,
  OnboardingChecklistInput,
  OnboardingStep,
  OnboardingStepKey,
  OnboardingStepStatus,
  RegistrationFieldErrorKey,
  SiteType,
  SlugAvailability,
  SlugAvailabilityOutcome,
} from './schemas/registration.schema.js'

// ROADMAP v0.0.20, T-021/S5 — `apps/superadmin`'in (S8) tüketeceği tel
// sözleşmesi, `member.schema.ts`/`registration.schema.ts` ile AYNI yoldan
// (ADR-0023 Karar 1/2/3).
export {
  PLATFORM_AUDIT_LOG_DEFAULT_LIMIT,
  PLATFORM_AUDIT_LOG_MAX_LIMIT,
  PLATFORM_TENANT_LIST_DEFAULT_LIMIT,
  PLATFORM_TENANT_LIST_MAX_LIMIT,
  platformAuditActionSchema,
  platformAuditEntrySchema,
  platformAuditLogInputSchema,
  platformAuditLogOutputSchema,
  platformSessionSchema,
  platformTenantListInputSchema,
  platformTenantListOutputSchema,
  platformTenantSummarySchema,
} from './schemas/platform.schema.js'
export type {
  PlatformAuditActionWire,
  PlatformAuditEntry,
  PlatformAuditLogInput,
  PlatformAuditLogOutput,
  PlatformSession,
  PlatformTenantListInput,
  PlatformTenantListOutput,
  PlatformTenantSummary,
} from './schemas/platform.schema.js'

export { PERMISSIONS, ROLE_PERMISSIONS } from './authz/permissions.js'
export type { Permission } from './authz/permissions.js'

// ROADMAP v0.0.15.2, T-029/S1 — `apps/api` (zorlama) VE `apps/admin`
// (istemci tarafı ön doğrulama + WCAG 3.3.2 her-zaman-görünür kural metni)
// bu sabitleri AYNI noktadan ithal eder (architect KARAR 8) — `apps/*` →
// `apps/*` bağımlılığı YASAK olduğu için tek doğruluk kaynağı buradadır.
export { PASSWORD_POLICY, countPasswordCharacterClasses } from './schemas/password-policy.schema.js'
export type { PasswordPolicy } from './schemas/password-policy.schema.js'

export { trpcErrorDataSchema } from './schemas/trpc-error-data.schema.js'
export type { TrpcErrorData } from './schemas/trpc-error-data.schema.js'

// `AppRouter` TYPE-ONLY — bu satır hiçbir çalışma zamanı import'u ÜRETMEZ.
export type { AppRouter } from './routers/app.router.js'

export { createTrpcClient } from './client/create-trpc-client.js'
export type { TrpcClient, TrpcClientOptions } from './client/create-trpc-client.js'

import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server'

import type { AppRouter } from './routers/app.router.js'

/** `AppRouter`'ın TÜM prosedürlerinin girdi tipleri (tip-düzeyi, çalışma zamanı karşılığı yok). */
export type RouterInputs = inferRouterInputs<AppRouter>

/** `AppRouter`'ın TÜM prosedürlerinin çıktı tipleri (tip-düzeyi, çalışma zamanı karşılığı yok). */
export type RouterOutputs = inferRouterOutputs<AppRouter>

/** Paketin workspace içindeki adı. Sürüm bilgisi package.json'dan okunur. */
export const PACKAGE_NAME = '@arkesoft/trpc'

/** {@link PACKAGE_NAME} değerinin literal tipi. */
export type PackageName = typeof PACKAGE_NAME
