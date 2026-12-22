export type DocumentType =
  | 'Thèse de Doctorat'
  | 'Mémoire de Master'
  | 'Mémoire de Licence'
  | "Rapport d'Ingénieur";

export type GenerationKey = '1990-1999' | '2000-2009' | '2010-2019' | '2020-2026';

export type ThesisStatus = 'pending' | 'approved' | 'rejected';

export type AcademicLevel =
  | 'Licence'
  | 'Master'
  | 'Doctorat'
  | 'Chercheur'
  | 'Professionnel';

export type SubscriptionStatus = 'free' | 'pending' | 'active' | 'expired';

export type PlanId = 'none' | 'student_monthly' | 'researcher_annual' | 'institution';

export type PaidPlanId = 'student_monthly' | 'researcher_annual' | 'institution';

export type PaymentMethod =
  | 'orange_money'
  | 'mtn_momo'
  | 'moov_money'
  | 'wave'
  | 'bank_transfer'
  | 'bank_card';

export type CurrencyCode = 'XOF' | 'EUR' | 'USD';

export type RadiusMode = 'sharp' | 'editorial' | 'soft';
export type DensityMode = 'airy' | 'balanced' | 'compact';

export type AppView =
  | 'catalog'
  | 'summaries'
  | 'generations'
  | 'deposit'
  | 'subscription'
  | 'profile'
  | 'admin';

export type SortOption = 'recent' | 'oldest' | 'popular' | 'title';

export interface Thesis {
  id: string;
  title: string;
  type: DocumentType;
  authorName: string;
  authorId: string;
  supervisor: string;
  university: string;
  country: string;
  discipline: string;
  theme: string;
  generation: GenerationKey;
  promotion: string;
  defenseYear: number;
  abstract: string;
  problemStatement: string;
  methodology: string;
  fullContentPreview: string;
  documentUrl: string;
  keywords: string[];
  pagesCount: number;
  language: string;
  status: ThesisStatus;
  requiredPlan?: PlanId;
  isFeatured: boolean;
  viewsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  country: string;
  university: string;
  academicLevel: AcademicLevel;
  discipline: string;
  subscriptionStatus: SubscriptionStatus;
  subscriptionPlan: PlanId;
  subscriptionExpiresAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  planId: PaidPlanId;
  planLabel: string;
  amountXof: number;
  currency: 'XOF' | 'XAF' | 'EUR' | 'USD';
  method: PaymentMethod;
  phoneOrAccount: string;
  referenceCode: string;
  country: string;
  status: 'pending' | 'verified' | 'rejected';
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlatformSettings {
  siteName: string;
  tagline: string;
  contactEmail: string;
  defaultCountry: string;
  defaultCurrency: CurrencyCode;
  activeThemeId: string;
  customPrimaryHex: string;
  customAccentHex: string;
  radiusMode: RadiusMode;
  densityMode: DensityMode;
  requirePaymentForFullText: boolean;
  autoApproveDeposits: boolean;
  maintenanceMode: boolean;
  studentMonthlyPriceXof: number;
  researcherAnnualPriceXof: number;
  institutionAnnualPriceXof: number;
  enableOrangeMoney: boolean;
  enableMtnMomo: boolean;
  enableMoovMoney: boolean;
  enableWave: boolean;
  enableBankTransfer: boolean;
  enableBankCard: boolean;
  orangeMerchantNumber: string;
  mtnMerchantNumber: string;
  moovMerchantNumber: string;
  waveMerchantNumber: string;
  bankName: string;
  bankIban: string;
  announcementBanner: string;
  categories: string[];
  updatedAt?: unknown;
  updatedBy: string;
}

export interface Bookmark {
  id: string;
  userId: string;
  thesisId: string;
  thesisTitle: string;
  createdAt?: unknown;
}

export type AdminRoleLabel = 'Administrateur' | 'Modérateur';
export type AdminInviteStatus = 'pending' | 'accepted' | 'revoked';

export interface AdminRole {
  uid: string;
  email: string;
  roleLabel: AdminRoleLabel;
  inviteId: string;
  addedBy: string;
  createdAt?: unknown;
}

export interface AdminInvite {
  id: string;
  email: string;
  invitedName: string;
  roleLabel: AdminRoleLabel;
  status: AdminInviteStatus;
  invitedBy: string;
  acceptedUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ColorThemePreset {
  id: string;
  name: string;
  description: string;
  isDark: boolean;
  bgCanvas: string;
  bgSurface: string;
  bgSubtle: string;
  textPrimary: string;
  textMuted: string;
  borderHairline: string;
  brandPrimary: string;
  brandAccent: string;
  brandOnPrimary: string;
}

// Synchronized verbatim with firebase-blueprint.json
export const FIELD_LIMITS = {
  idRegex: /^[a-zA-Z0-9_-]+$/,
  hexRegex: /^#[0-9A-Fa-f]{6}$/,
  thesis: {
    titleMin: 5,
    titleMax: 260,
    authorMax: 140,
    supervisorMax: 140,
    universityMax: 180,
    countryMax: 100,
    disciplineMax: 120,
    themeMax: 140,
    promotionMax: 60,
    abstractMin: 20,
    abstractMax: 5000,
    problemStatementMax: 2000,
    methodologyMax: 2000,
    fullContentPreviewMax: 15000,
    documentUrlMax: 500,
    keywordsMaxCount: 8,
    keywordMaxLen: 60,
    pagesMin: 1,
    pagesMax: 2000,
    yearMin: 1960,
    yearMax: 2030,
  },
  user: {
    displayNameMin: 2,
    displayNameMax: 140,
    phoneMax: 40,
    countryMax: 100,
    universityMax: 180,
    disciplineMax: 120,
  },
  payment: {
    phoneOrAccountMin: 4,
    phoneOrAccountMax: 120,
    referenceCodeMin: 4,
    referenceCodeMax: 100,
    adminNoteMax: 500,
  },
  settings: {
    siteNameMin: 2,
    siteNameMax: 100,
    taglineMax: 220,
    announcementMax: 240,
  },
  invite: {
    invitedNameMax: 140,
    emailMax: 180,
  },
} as const;
