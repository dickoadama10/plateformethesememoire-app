import { User } from 'firebase/auth';
import { PaidPlanId, PlanId, PlatformSettings, Thesis, UserProfile } from '../types';

export const PLAN_RANK: Record<PlanId, number> = {
  none: 0,
  student_monthly: 1,
  researcher_annual: 2,
  institution: 3,
};

export const PLAN_LABELS: Record<PlanId, string> = {
  none: 'Accès Libre (Gratuit)',
  student_monthly: 'Pass Étudiant Mensuel',
  researcher_annual: 'Pass Chercheur Annuel',
  institution: 'Pass Institution & Laboratoire',
};

export const PLAN_SHORT_LABELS: Record<PlanId, string> = {
  none: 'Accès Libre',
  student_monthly: 'Pass Étudiant',
  researcher_annual: 'Pass Chercheur',
  institution: 'Pass Institution',
};

export const PLAN_DESCRIPTIONS: Record<PlanId, string> = {
  none: 'Consultation complète libre pour tout visiteur ou compte connecté.',
  student_monthly:
    'Fichier accessible dès le Pass Étudiant Mensuel (et formules supérieures).',
  researcher_annual:
    'Fichier accessible avec le Pass Chercheur Annuel ou le Pass Institution.',
  institution:
    'Archive spécialisée réservée au Pass Institution & Laboratoire (UP Archéologie UFHB).',
};

export function resolveThesisRequiredPlan(
  thesis: Pick<Thesis, 'requiredPlan' | 'type' | 'isFeatured'>
): PlanId {
  if (
    thesis.requiredPlan === 'none' ||
    thesis.requiredPlan === 'student_monthly' ||
    thesis.requiredPlan === 'researcher_annual' ||
    thesis.requiredPlan === 'institution'
  ) {
    return thesis.requiredPlan;
  }
  if (thesis.type === 'Thèse de Doctorat' && thesis.isFeatured) return 'institution';
  if (thesis.type === 'Thèse de Doctorat') return 'researcher_annual';
  if (thesis.type === 'Mémoire de Master' || thesis.type === "Rapport d'Ingénieur") {
    return 'student_monthly';
  }
  return 'none';
}

export function getDefaultPlanForDocumentType(docType: Thesis['type']): PlanId {
  if (docType === 'Thèse de Doctorat') return 'researcher_annual';
  if (docType === 'Mémoire de Master' || docType === "Rapport d'Ingénieur") {
    return 'student_monthly';
  }
  return 'none';
}

export function isSubscriptionExpired(userProfile: UserProfile | null): boolean {
  if (!userProfile) return false;
  if (userProfile.subscriptionStatus === 'expired') return true;
  if (userProfile.subscriptionStatus !== 'active') return false;
  if (!userProfile.subscriptionExpiresAt) return false;
  const todayIso = new Date().toISOString().slice(0, 10);
  return userProfile.subscriptionExpiresAt < todayIso;
}

export function getUserEffectivePlan(userProfile: UserProfile | null): PlanId {
  if (!userProfile) return 'none';
  if (userProfile.subscriptionStatus === 'active' && !isSubscriptionExpired(userProfile)) {
    return userProfile.subscriptionPlan || 'none';
  }
  return 'none';
}

export function getRequiredPlanPriceXof(plan: PlanId, settings: PlatformSettings): number {
  if (plan === 'student_monthly') return settings.studentMonthlyPriceXof;
  if (plan === 'researcher_annual') return settings.researcherAnnualPriceXof;
  if (plan === 'institution') return settings.institutionAnnualPriceXof;
  return 0;
}

export function toPaidPlanId(plan: PlanId): PaidPlanId {
  if (plan === 'researcher_annual' || plan === 'institution') return plan;
  return 'student_monthly';
}

export type AccessDecisionReason =
  | 'open_platform'
  | 'admin'
  | 'author'
  | 'free_file'
  | 'plan_active'
  | 'not_logged_in'
  | 'pending_verification'
  | 'expired'
  | 'upgrade_required';

export interface ThesisAccessDecision {
  canAccess: boolean;
  requiredPlan: PlanId;
  userPlan: PlanId;
  requiredRank: number;
  userRank: number;
  reason: AccessDecisionReason;
}

export function checkThesisFileAccess(params: {
  thesis: Thesis;
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  settings: PlatformSettings;
}): ThesisAccessDecision {
  const { thesis, user, userProfile, isAdmin, settings } = params;
  const requiredPlan = resolveThesisRequiredPlan(thesis);
  const requiredRank = PLAN_RANK[requiredPlan];
  const expired = isSubscriptionExpired(userProfile);
  const userPlan = getUserEffectivePlan(userProfile);
  const userRank = PLAN_RANK[userPlan];
  const isAuthor = Boolean(
    (user && user.uid === thesis.authorId) || (userProfile && userProfile.uid === thesis.authorId)
  );

  if (!settings.requirePaymentForFullText) {
    return { canAccess: true, requiredPlan, userPlan, requiredRank, userRank, reason: 'open_platform' };
  }
  if (isAdmin) {
    return { canAccess: true, requiredPlan, userPlan, requiredRank, userRank, reason: 'admin' };
  }
  if (isAuthor) {
    return { canAccess: true, requiredPlan, userPlan, requiredRank, userRank, reason: 'author' };
  }
  if (requiredPlan === 'none') {
    return { canAccess: true, requiredPlan, userPlan, requiredRank, userRank, reason: 'free_file' };
  }
  if (user && userProfile?.subscriptionStatus === 'active' && !expired && userRank >= requiredRank) {
    return { canAccess: true, requiredPlan, userPlan, requiredRank, userRank, reason: 'plan_active' };
  }
  if (!user) {
    return { canAccess: false, requiredPlan, userPlan, requiredRank, userRank, reason: 'not_logged_in' };
  }
  if (expired) {
    return { canAccess: false, requiredPlan, userPlan, requiredRank, userRank, reason: 'expired' };
  }
  if (
    userProfile?.subscriptionStatus === 'pending' &&
    PLAN_RANK[userProfile.subscriptionPlan] >= requiredRank
  ) {
    return {
      canAccess: false,
      requiredPlan,
      userPlan,
      requiredRank,
      userRank,
      reason: 'pending_verification',
    };
  }
  return { canAccess: false, requiredPlan, userPlan, requiredRank, userRank, reason: 'upgrade_required' };
}
