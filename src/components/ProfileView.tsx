import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  GraduationCap,
  Landmark,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Unlock,
  Upload,
  User as UserIcon,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  COUNTRIES_LIST,
  DISCIPLINES_LIST,
  INSTITUTION_NAME,
  PAYMENT_METHODS_META,
  formatAmount,
} from '../constants/themes';
import { updateUserProfileFields } from '../firebase';
import {
  AcademicLevel,
  CurrencyCode,
  FIELD_LIMITS,
  PaidPlanId,
  PaymentRecord,
  PlanId,
  PlatformSettings,
  Thesis,
  UserProfile,
} from '../types';
import {
  PLAN_DESCRIPTIONS,
  PLAN_LABELS,
  PLAN_RANK,
  PLAN_SHORT_LABELS,
  checkThesisFileAccess,
  getUserEffectivePlan,
  isSubscriptionExpired,
} from '../utils/accessControl';

interface ProfileViewProps {
  user: User | null;
  userProfile: UserProfile | null;
  userPayments: PaymentRecord[];
  userTheses: Thesis[];
  catalogTheses: Thesis[];
  bookmarkedTheses: Thesis[];
  settings: PlatformSettings;
  currency: CurrencyCode;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  adminRoleLabel: string | null;
  authBusy: boolean;
  onGoogleLogin: () => void;
  onLogout: () => void;
  onProfileUpdated: () => void;
  onNavigateSubscription: (plan?: PaidPlanId) => void;
  onNavigateDeposit: () => void;
  onOpenThesis: (thesis: Thesis) => void;
  followedCategories: string[];
  onToggleFollowedCategory: (category: string) => void;
}

function formatFirestoreDate(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
    return value;
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    try {
      const d = (value as { toDate: () => Date }).toDate();
      return d.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '—';
    }
  }
  return '—';
}

function getPaymentTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'string') {
    const t = Date.parse(value);
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    try {
      return (value as { toDate: () => Date }).toDate().getTime();
    } catch {
      return 0;
    }
  }
  return 0;
}

export function ProfileView({
  user,
  userProfile,
  userPayments,
  userTheses,
  catalogTheses,
  bookmarkedTheses,
  settings,
  currency,
  isAdmin,
  isSuperAdmin,
  adminRoleLabel,
  authBusy,
  onGoogleLogin,
  onLogout,
  onProfileUpdated,
  onNavigateSubscription,
  onNavigateDeposit,
  onOpenThesis,
  followedCategories,
  onToggleFollowedCategory,
}: ProfileViewProps) {
  const categoryOptions = useMemo(
    () =>
      settings.categories && settings.categories.length > 0
        ? settings.categories
        : DISCIPLINES_LIST,
    [settings.categories]
  );

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState("Côte d'Ivoire");
  const [university, setUniversity] = useState('');
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>('Master');
  const [discipline, setDiscipline] = useState(categoryOptions[0] || DISCIPLINES_LIST[0]);

  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'verified' | 'pending' | 'rejected'>(
    'all'
  );

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || user?.displayName || '');
      setPhone(userProfile.phone || '');
      setCountry(userProfile.country || settings.defaultCountry || "Côte d'Ivoire");
      setUniversity(userProfile.university || '');
      setAcademicLevel(userProfile.academicLevel || 'Master');
      setDiscipline(userProfile.discipline || categoryOptions[0] || DISCIPLINES_LIST[0]);
    } else if (user) {
      setDisplayName(user.displayName || '');
    }
  }, [userProfile, user, settings.defaultCountry, categoryOptions]);

  const effectivePlan = getUserEffectivePlan(userProfile);
  const expired = isSubscriptionExpired(userProfile);

  const unlockedFilesStats = useMemo(() => {
    let unlocked = 0;
    for (const t of catalogTheses) {
      const dec = checkThesisFileAccess({
        thesis: t,
        user,
        userProfile,
        isAdmin,
        settings,
      });
      if (dec.canAccess) unlocked++;
    }
    const total = catalogTheses.length;
    const pct = total > 0 ? Math.round((unlocked / total) * 100) : 0;
    return { unlocked, total, pct };
  }, [catalogTheses, user, userProfile, isAdmin, settings]);

  const sortedPayments = useMemo(() => {
    return [...userPayments]
      .filter((p) => paymentFilter === 'all' || p.status === paymentFilter)
      .sort((a, b) => getPaymentTimestampMs(b.createdAt) - getPaymentTimestampMs(a.createdAt));
  }, [userPayments, paymentFilter]);

  const totalVerifiedSpentXof = useMemo(() => {
    return userPayments
      .filter((p) => p.status === 'verified')
      .reduce((sum, p) => sum + (Number(p.amountXof) || 0), 0);
  }, [userPayments]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaveFeedback(null);
    setSaving(true);
    try {
      await updateUserProfileFields(user.uid, {
        displayName: displayName.trim() || 'Chercheur',
        phone: phone.trim(),
        country,
        university: university.trim(),
        academicLevel,
        discipline,
      });
      setSaveFeedback({
        kind: 'success',
        text: 'Vos informations personnelles et académiques ont été mises à jour.',
      });
      onProfileUpdated();
    } catch (err) {
      setSaveFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de l’enregistrement du profil.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-[1360px] mx-auto px-5 md:px-8 py-14">
        <div
          className="max-w-2xl mx-auto p-8 sm:p-10 border theme-surface card-radius space-y-5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p
            className="text-xs font-medium tracking-widest uppercase"
            style={{ color: 'var(--brand-accent)' }}
          >
            {INSTITUTION_NAME}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight">
            Connectez-vous pour accéder à votre espace « Mon Profil »
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Retrouvez vos coordonnées académiques, l’état de votre abonnement actif, le nombre de
            fichiers PDF débloqués et l’historique complet de vos paiements Mobile Money, Wave ou
            bancaires.
          </p>
          <button
            type="button"
            disabled={authBusy}
            onClick={onGoogleLogin}
            className="btn-primary px-6 py-3 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" />
            <span>{authBusy ? 'Connexion en cours...' : 'Se connecter avec Google'}</span>
          </button>
        </div>
      </div>
    );
  }

  const initials = (userProfile?.displayName || user.displayName || user.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  const subscriptionStatusBadge = isAdmin
    ? {
        label: isSuperAdmin ? 'Accès Super Administrateur' : adminRoleLabel || 'Accès Administrateur',
        tone: 'var(--brand-primary)',
      }
    : expired
    ? { label: 'Abonnement expiré', tone: '#DC2626' }
    : userProfile?.subscriptionStatus === 'active'
    ? { label: 'Abonnement Actif', tone: 'var(--brand-primary)' }
    : userProfile?.subscriptionStatus === 'pending'
    ? { label: 'Paiement en cours de validation', tone: 'var(--brand-accent)' }
    : { label: 'Compte Gratuit (Accès Libre)', tone: 'var(--text-muted)' };

  return (
    <div className="max-w-[1360px] mx-auto px-5 md:px-8 py-10 space-y-10">
      {/* Header Identity & Account Actions */}
      <section
        className="p-6 sm:p-8 border theme-surface card-radius flex flex-col lg:flex-row lg:items-center justify-between gap-6"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={userProfile?.displayName || user.displayName || 'Profil'}
              referrerPolicy="no-referrer"
              className="w-16 h-16 sm:w-20 sm:h-20 object-cover border btn-radius shrink-0"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          ) : (
            <div
              className="w-16 h-16 sm:w-20 sm:h-20 border btn-radius flex items-center justify-center font-display text-2xl font-bold shrink-0"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--brand-primary)',
              }}
            >
              {initials}
            </div>
          )}

          <div className="space-y-1.5 min-w-0">
            <p
              className="text-xs font-medium tracking-widest uppercase"
              style={{ color: 'var(--brand-accent)' }}
            >
              Espace Membre · {INSTITUTION_NAME}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight truncate">
              {userProfile?.displayName || user.displayName || 'Chercheur'}
            </h1>
            <div
              className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
              style={{ color: 'var(--text-muted)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                {user.email}
              </span>
              {userProfile?.university && (
                <span className="inline-flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5" />
                  {userProfile.university}
                </span>
              )}
              {userProfile?.country && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {userProfile.country}
                </span>
              )}
              {userProfile?.phone && (
                <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                  <Phone className="w-3.5 h-3.5" />
                  {userProfile.phone}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateSubscription()}
            className="btn-primary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Gérer mon abonnement</span>
          </button>
          <button
            type="button"
            onClick={onNavigateDeposit}
            className="px-4 py-2.5 text-xs font-semibold border btn-radius theme-canvas inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Déposer</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-2.5 text-xs font-medium border btn-radius theme-canvas inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Déconnexion</span>
          </button>
        </div>
      </section>

      {/* 4-Column Account & Subscription Metrics Strip */}
      <section
        className="grid grid-cols-2 lg:grid-cols-4 border card-radius theme-surface divide-y lg:divide-y-0 lg:divide-x"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="p-5 space-y-1" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Statut d’abonnement
          </p>
          <p className="text-base font-semibold" style={{ color: subscriptionStatusBadge.tone }}>
            {subscriptionStatusBadge.label}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {isAdmin ? 'Privilèges complets' : PLAN_SHORT_LABELS[effectivePlan]}
          </p>
        </div>

        <div className="p-5 space-y-1" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Échéance / Validité
          </p>
          <p className="font-mono-tabular text-lg font-semibold">
            {isAdmin
              ? 'Permanente'
              : userProfile?.subscriptionExpiresAt && userProfile.subscriptionStatus === 'active'
              ? userProfile.subscriptionExpiresAt
              : 'Sans expiration'}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Compte créé le {formatFirestoreDate(userProfile?.createdAt)}
          </p>
        </div>

        <div className="p-5 space-y-1" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Fichiers accessibles
          </p>
          <p className="font-mono-tabular text-lg font-semibold">
            {unlockedFilesStats.unlocked} / {unlockedFilesStats.total} ({unlockedFilesStats.pct}%)
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Selon votre formule active
          </p>
        </div>

        <div className="p-5 space-y-1" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Activité & Contributions
          </p>
          <p className="font-mono-tabular text-lg font-semibold">
            {userPayments.length} paiement{userPayments.length > 1 ? 's' : ''} · {userTheses.length}{' '}
            dépôt{userTheses.length > 1 ? 's' : ''}
          </p>
          <p className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
            {bookmarkedTheses.length} favori{bookmarkedTheses.length > 1 ? 's' : ''} · Total validé :{' '}
            {formatAmount(totalVerifiedSpentXof, currency)}
          </p>
        </div>
      </section>

      {/* Main Split: Subscription Status & Rights + Editable Personal Info */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Personal & Academic Information Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 p-6 border theme-surface card-radius space-y-5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div
            className="border-b pb-3 flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center gap-2">
              <UserIcon className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
              <h2 className="font-display text-2xl font-semibold">
                Informations personnelles
              </h2>
            </div>
            <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
              UID · {user.uid.slice(0, 8)}
            </span>
          </div>

          {saveFeedback && (
            <div
              className="p-3 border btn-radius text-xs flex items-start gap-2"
              style={{
                borderColor: saveFeedback.kind === 'success' ? 'var(--brand-primary)' : '#DC2626',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              {saveFeedback.kind === 'success' ? (
                <CheckCircle2
                  className="w-4 h-4 shrink-0 mt-0.5"
                  style={{ color: 'var(--brand-primary)' }}
                />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              )}
              <span>{saveFeedback.text}</span>
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-medium">Nom complet *</span>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.user.displayNameMax}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium">Adresse e-mail (Google vérifiée)</span>
            <input
              type="email"
              disabled
              value={user.email || ''}
              className="w-full px-3 py-2 text-sm border btn-radius theme-canvas opacity-70"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium">Téléphone (Mobile Money / Wave)</span>
            <input
              type="tel"
              maxLength={FIELD_LIMITS.user.phoneMax}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+225 07 XX XX XX XX"
              className="w-full px-3 py-2 text-sm border btn-radius theme-canvas font-mono-tabular"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium">Pays de résidence</span>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {COUNTRIES_LIST.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium">Niveau académique</span>
              <select
                value={academicLevel}
                onChange={(e) => setAcademicLevel(e.target.value as AcademicLevel)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <option value="Licence">Licence</option>
                <option value="Master">Master</option>
                <option value="Doctorat">Doctorat</option>
                <option value="Chercheur">Chercheur</option>
                <option value="Professionnel">Professionnel</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium">Université / Laboratoire d’attache</span>
            <input
              type="text"
              maxLength={FIELD_LIMITS.user.universityMax}
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              placeholder="Université Félix Houphouët-Boigny (UFHB) — UP Archéologie"
              className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium">Spécialité principale</span>
            <select
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
              className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-2 pt-1">
            <span className="text-xs font-medium block">
              Centres d’intérêt suivis (alertes en barre supérieure)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {categoryOptions.map((cat) => {
                const active = followedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onToggleFollowedCategory(cat)}
                    className="px-2.5 py-1 text-xs font-medium border btn-radius cursor-pointer whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-canvas)',
                      borderColor: active ? 'var(--brand-primary)' : 'var(--border-hairline)',
                      color: active ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full btn-primary px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Enregistrement...' : 'Mettre à jour mes informations'}</span>
          </button>
        </form>

        {/* Right: Current Subscription Status & Access Tiers */}
        <section
          className="lg:col-span-7 p-6 sm:p-8 border theme-surface card-radius space-y-6"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div
            className="border-b pb-3 flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
              <h2 className="font-display text-2xl font-semibold">
                Statut d’abonnement & Droits d’accès
              </h2>
            </div>
            <span
              className="text-xs font-semibold"
              style={{ color: subscriptionStatusBadge.tone }}
            >
              {subscriptionStatusBadge.label}
            </span>
          </div>

          {/* Active Plan Summary Box */}
          <div
            className="p-5 border btn-radius theme-canvas space-y-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <p
                  className="text-[11px] font-semibold uppercase tracking-widest"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Formule en vigueur
                </p>
                <h3 className="font-display text-2xl font-semibold">
                  {isAdmin ? 'Administration UP Archéologie' : PLAN_LABELS[effectivePlan]}
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {isAdmin
                    ? 'Accès complet à l’ensemble des mémoires, thèses et corpus documentaires sans restriction.'
                    : PLAN_DESCRIPTIONS[effectivePlan]}
                </p>
              </div>
              {userProfile?.subscriptionExpiresAt && userProfile.subscriptionStatus === 'active' && (
                <div className="text-right shrink-0">
                  <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    Valide jusqu’au
                  </p>
                  <p className="font-mono-tabular text-sm font-semibold inline-flex items-center gap-1.5 mt-0.5">
                    <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--brand-primary)' }} />
                    {userProfile.subscriptionExpiresAt}
                  </p>
                </div>
              )}
            </div>

            {userProfile?.subscriptionStatus === 'pending' && (
              <div
                className="p-3 border btn-radius text-xs flex items-start gap-2"
                style={{
                  borderColor: 'var(--brand-accent)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <Clock className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--brand-accent)' }} />
                <span>
                  Un paiement pour <strong>{PLAN_LABELS[userProfile.subscriptionPlan]}</strong> est
                  actuellement en attente de validation par l’administration. En attendant, vous
                  conservez l’accès aux fichiers gratuits.
                </span>
              </div>
            )}

            {expired && (
              <div
                className="p-3 border btn-radius text-xs flex items-start gap-2"
                style={{
                  borderColor: '#DC2626',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>
                  Votre précédent abonnement a expiré le{' '}
                  <strong className="font-mono-tabular">{userProfile?.subscriptionExpiresAt}</strong>.
                  Renouvelez votre formule pour retrouver l’accès aux fichiers réservés.
                </span>
              </div>
            )}

            {/* Progress bar of unlocked documents */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--text-muted)' }}>
                  Couverture du fonds documentaire débloqué
                </span>
                <span className="font-mono-tabular font-semibold">
                  {unlockedFilesStats.unlocked} / {unlockedFilesStats.total} notices
                </span>
              </div>
              <div
                className="h-2 w-full overflow-hidden btn-radius"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${unlockedFilesStats.pct}%`,
                    backgroundColor: 'var(--brand-primary)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* 4-Tier Unlock Breakdown */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Niveaux d’accès inclus dans votre compte
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {(
                [
                  { id: 'none', title: 'Accès Libre (Gratuit)', price: 0 },
                  {
                    id: 'student_monthly',
                    title: 'Pass Étudiant Mensuel',
                    price: settings.studentMonthlyPriceXof,
                  },
                  {
                    id: 'researcher_annual',
                    title: 'Pass Chercheur Annuel',
                    price: settings.researcherAnnualPriceXof,
                  },
                  {
                    id: 'institution',
                    title: 'Pass Institution & Labo',
                    price: settings.institutionAnnualPriceXof,
                  },
                ] as { id: PlanId; title: string; price: number }[]
              ).map((tier) => {
                const isUnlocked =
                  isAdmin ||
                  !settings.requirePaymentForFullText ||
                  PLAN_RANK[effectivePlan] >= PLAN_RANK[tier.id];
                return (
                  <div
                    key={tier.id}
                    className="p-3.5 border btn-radius theme-canvas flex items-start justify-between gap-3"
                    style={{
                      borderColor: isUnlocked ? 'var(--brand-primary)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="font-semibold flex items-center gap-1.5">
                        {isUnlocked ? (
                          <Unlock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--brand-primary)' }} />
                        ) : (
                          <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                        )}
                        <span className="truncate">{tier.title}</span>
                      </p>
                      <p style={{ color: 'var(--text-muted)' }}>
                        {isUnlocked ? 'Débloqué sur ce compte' : 'Abonnement requis'}
                      </p>
                    </div>
                    {tier.id !== 'none' && !isUnlocked && (
                      <button
                        type="button"
                        onClick={() => onNavigateSubscription(tier.id as PaidPlanId)}
                        className="px-2.5 py-1 text-[11px] font-semibold border btn-radius cursor-pointer whitespace-nowrap shrink-0"
                        style={{
                          borderColor: 'var(--brand-primary)',
                          color: 'var(--brand-primary)',
                        }}
                      >
                        {formatAmount(tier.price, currency)}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Paiements pris en charge : Orange Money, MTN MoMo, Moov Money, Wave, Virement & Carte.
            </p>
            <button
              type="button"
              onClick={() => onNavigateSubscription()}
              className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>Souscrire ou changer de formule</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Payment History Table */}
      <section
        className="p-6 border theme-surface card-radius space-y-5"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2.5">
            <Wallet className="w-4 h-4 shrink-0" style={{ color: 'var(--brand-primary)' }} />
            <div>
              <h2 className="font-display text-2xl font-semibold">
                Historique des paiements
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Suivi chronologique de vos règlements Mobile Money, Wave et bancaires ({userPayments.length}{' '}
                transaction{userPayments.length > 1 ? 's' : ''})
              </p>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-1 p-1 border btn-radius"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)' }}
          >
            {(
              [
                { id: 'all', label: 'Tous' },
                { id: 'verified', label: 'Validés' },
                { id: 'pending', label: 'En attente' },
                { id: 'rejected', label: 'Refusés' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPaymentFilter(f.id)}
                className="px-3 py-1 text-xs font-medium btn-radius cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: paymentFilter === f.id ? 'var(--bg-surface)' : 'transparent',
                  color: paymentFilter === f.id ? 'var(--brand-primary)' : 'var(--text-muted)',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {sortedPayments.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="font-display text-xl font-semibold">
              {userPayments.length === 0
                ? 'Aucune transaction enregistrée pour le moment'
                : 'Aucune transaction ne correspond à ce statut'}
            </p>
            <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
              {userPayments.length === 0
                ? 'Souscrivez à un Pass Étudiant, Chercheur ou Institution pour débloquer les fichiers intégraux du fonds archéologique.'
                : 'Changez de filtre ci-dessus pour consulter toutes vos transactions.'}
            </p>
            {userPayments.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigateSubscription()}
                className="btn-primary px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                Voir les formules d’abonnement
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr
                  className="border-b text-xs uppercase tracking-wider"
                  style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
                >
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Référence</th>
                  <th className="py-2.5 pr-4">Formule</th>
                  <th className="py-2.5 pr-4">Moyen de paiement</th>
                  <th className="py-2.5 pr-4">Compte / N°</th>
                  <th className="py-2.5 pr-4 text-right">Montant</th>
                  <th className="py-2.5 pl-4">Statut & Note</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                {sortedPayments.map((p) => (
                  <tr key={p.id} style={{ borderColor: 'var(--border-hairline)' }}>
                    <td
                      className="py-3 pr-4 text-xs font-mono-tabular whitespace-nowrap"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {formatFirestoreDate(p.createdAt)}
                    </td>
                    <td className="py-3 pr-4 font-mono-tabular text-xs font-semibold whitespace-nowrap">
                      {p.referenceCode}
                    </td>
                    <td className="py-3 pr-4 text-xs font-medium">{p.planLabel}</td>
                    <td className="py-3 pr-4 text-xs">
                      {PAYMENT_METHODS_META[p.method]?.label || p.method}
                    </td>
                    <td
                      className="py-3 pr-4 text-xs font-mono-tabular"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {p.phoneOrAccount}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono-tabular text-xs font-semibold whitespace-nowrap">
                      {formatAmount(p.amountXof, currency)}
                    </td>
                    <td className="py-3 pl-4 text-xs">
                      <div className="space-y-0.5">
                        {p.status === 'verified' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Validé
                          </span>
                        )}
                        {p.status === 'pending' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                            <Clock className="w-3.5 h-3.5" /> En vérification
                          </span>
                        )}
                        {p.status === 'rejected' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                            <XCircle className="w-3.5 h-3.5" /> Refusé
                          </span>
                        )}
                        {p.adminNote && (
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {p.adminNote}
                          </p>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bottom Split: User Deposits + Saved Bookmarks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section
          className="p-6 border theme-surface card-radius space-y-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div
            className="flex items-center justify-between border-b pb-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
              <h3 className="font-display text-xl font-semibold">
                Mes mémoires & thèses déposés ({userTheses.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={onNavigateDeposit}
              className="text-xs font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--brand-primary)' }}
            >
              + Nouveau dépôt
            </button>
          </div>

          {userTheses.length === 0 ? (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Vous n’avez pas encore déposé de mémoire ou de thèse dans les archives de l’UP
              Archéologie.
            </p>
          ) : (
            <div className="space-y-2.5">
              {userTheses.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onOpenThesis(t)}
                  className="w-full text-left p-3.5 border btn-radius theme-canvas hover:opacity-90 cursor-pointer flex items-start justify-between gap-3"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-semibold line-clamp-1">{t.title}</p>
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {t.type} · {t.defenseYear} · {t.discipline}
                    </p>
                  </div>
                  <span
                    className="text-[11px] font-semibold shrink-0"
                    style={{
                      color:
                        t.status === 'approved'
                          ? 'var(--brand-primary)'
                          : t.status === 'rejected'
                          ? '#DC2626'
                          : 'var(--brand-accent)',
                    }}
                  >
                    {t.status === 'approved'
                      ? 'Publié'
                      : t.status === 'rejected'
                      ? 'Refusé'
                      : 'En attente'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section
          className="p-6 border theme-surface card-radius space-y-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div
            className="flex items-center justify-between border-b pb-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center gap-2">
              <Bookmark className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
              <h3 className="font-display text-xl font-semibold">
                Documents favoris ({bookmarkedTheses.length})
              </h3>
            </div>
            <FileText className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          </div>

          {bookmarkedTheses.length === 0 ? (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Enregistrez vos notices clés depuis le catalogue pour les retrouver dans votre profil
              chercheur.
            </p>
          ) : (
            <div className="space-y-2.5">
              {bookmarkedTheses.slice(0, 4).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onOpenThesis(t)}
                  className="w-full text-left p-3.5 border btn-radius theme-canvas hover:opacity-90 cursor-pointer space-y-0.5"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <p className="text-xs font-semibold line-clamp-1">{t.title}</p>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {t.authorName} · {t.defenseYear} · {t.university}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
