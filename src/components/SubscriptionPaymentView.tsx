import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, Clock, Landmark, ShieldCheck, Smartphone, Wallet, XCircle } from 'lucide-react';
import {
  COUNTRIES_LIST,
  DISCIPLINES_LIST,
  INSTITUTION_NAME,
  formatAmount,
} from '../constants/themes';
import { submitPaymentRecord, updateUserProfileFields } from '../firebase';
import {
  AcademicLevel,
  CurrencyCode,
  FIELD_LIMITS,
  PaidPlanId,
  PaymentMethod,
  PaymentRecord,
  PlatformSettings,
  UserProfile,
} from '../types';
import { PLAN_LABELS, getUserEffectivePlan } from '../utils/accessControl';

interface SubscriptionPaymentViewProps {
  user: User | null;
  userProfile: UserProfile | null;
  userPayments: PaymentRecord[];
  settings: PlatformSettings;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  onGoogleLogin: () => void;
  onProfileUpdated: () => void;
  initialSelectedPlan?: PaidPlanId;
  categoriesList?: string[];
}

export function SubscriptionPaymentView({
  user,
  userProfile,
  userPayments,
  settings,
  currency,
  onCurrencyChange,
  onGoogleLogin,
  onProfileUpdated,
  initialSelectedPlan = 'student_monthly',
  categoriesList,
}: SubscriptionPaymentViewProps) {
  const categoryOptions = useMemo(
    () => (categoriesList && categoriesList.length > 0 ? categoriesList : DISCIPLINES_LIST),
    [categoriesList]
  );

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState("Côte d'Ivoire");
  const [university, setUniversity] = useState('');
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>('Master');
  const [discipline, setDiscipline] = useState(categoryOptions[0] || DISCIPLINES_LIST[0]);

  const [selectedPlan, setSelectedPlan] = useState<PaidPlanId>(initialSelectedPlan);
  const [paymentChannel, setPaymentChannel] = useState<'mobile_money' | 'wave' | 'bank'>(
    'mobile_money'
  );
  const [mobileOperator, setMobileOperator] = useState<'orange_money' | 'mtn_momo' | 'moov_money'>(
    'orange_money'
  );
  const [bankSubMethod, setBankSubMethod] = useState<'bank_transfer' | 'bank_card'>('bank_transfer');
  const [phoneOrAccount, setPhoneOrAccount] = useState('');
  const [referenceCode, setReferenceCode] = useState('');

  const [savingProfile, setSavingProfile] = useState(false);
  const [submittingPay, setSubmittingPay] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [paymentMsg, setPaymentMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setSelectedPlan(initialSelectedPlan);
  }, [initialSelectedPlan]);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
      setCountry(userProfile.country || settings.defaultCountry || "Côte d'Ivoire");
      setUniversity(userProfile.university || '');
      setAcademicLevel(userProfile.academicLevel || 'Master');
      setDiscipline(userProfile.discipline || categoryOptions[0] || DISCIPLINES_LIST[0]);
      if (userProfile.phone && !phoneOrAccount) {
        setPhoneOrAccount(userProfile.phone);
      }
    }
  }, [userProfile, settings.defaultCountry, categoryOptions]);

  const effectiveUserPlan = getUserEffectivePlan(userProfile);

  const plans: {
    id: PaidPlanId;
    title: string;
    audience: string;
    priceXof: number;
    durationLabel: string;
    perks: string[];
  }[] = [
    {
      id: 'student_monthly',
      title: 'Pass Étudiant Mensuel',
      audience: 'Licence & Master · Accès Libre + Fichiers Niveau Étudiant',
      priceXof: settings.studentMonthlyPriceXof,
      durationLabel: '30 jours',
      perks: [
        'Débloque les mémoires de Licence, Master & Rapports',
        'Export bibliographique APA et BibTeX illimité',
        'Accès à l’explorateur de thèmes par génération',
      ],
    },
    {
      id: 'researcher_annual',
      title: 'Pass Chercheur Annuel',
      audience: 'Doctorants & Chercheurs · Inclut les Thèses de Doctorat',
      priceXof: settings.researcherAnnualPriceXof,
      durationLabel: '12 mois',
      perks: [
        'Débloque les niveaux Libre, Étudiant et Thèses de Doctorat',
        'Dépôt prioritaire et suivi de vos publications',
        'Sauvegarde illimitée dans votre bibliothèque personnelle',
      ],
    },
    {
      id: 'institution',
      title: 'Pass Institution & Laboratoire',
      audience: 'Laboratoires, UP Archéologie UFHB & Équipes Internationales',
      priceXof: settings.institutionAnnualPriceXof,
      durationLabel: '12 mois',
      perks: [
        'Accès intégral illimité à tous les fichiers et corpus réservés',
        'Indexation dédiée de vos promotions et missions de fouilles',
        'Support documentaire prioritaire du Département d’Anthropologie',
      ],
    },
  ];

  const activePlan = plans.find((p) => p.id === selectedPlan) || plans[0];

  const resolvedMethod: PaymentMethod =
    paymentChannel === 'wave'
      ? 'wave'
      : paymentChannel === 'bank'
      ? bankSubMethod
      : mobileOperator;

  const merchantInstruction = (() => {
    if (resolvedMethod === 'orange_money') {
      return `Envoyez ${formatAmount(activePlan.priceXof, 'XOF')} via Orange Money au ${settings.orangeMerchantNumber} (ou #144#), puis saisissez votre ID de transaction.`;
    }
    if (resolvedMethod === 'mtn_momo') {
      return `Envoyez ${formatAmount(activePlan.priceXof, 'XOF')} via MTN MoMo au ${settings.mtnMerchantNumber} (*133#), puis saisissez la référence SMS.`;
    }
    if (resolvedMethod === 'moov_money') {
      return `Envoyez ${formatAmount(activePlan.priceXof, 'XOF')} via Moov Money au ${settings.moovMerchantNumber} (*155#), puis saisissez la référence.`;
    }
    if (resolvedMethod === 'wave') {
      return `Effectuez un transfert Wave de ${formatAmount(activePlan.priceXof, 'XOF')} vers le compte marchand ${settings.waveMerchantNumber}, puis entrez l'ID de transaction Wave.`;
    }
    if (resolvedMethod === 'bank_transfer') {
      return `Virement vers ${settings.bankName} · IBAN : ${settings.bankIban}. Indiquez la référence du virement ci-dessous.`;
    }
    return `Paiement par carte bancaire Visa / Mastercard (${formatAmount(activePlan.priceXof, currency)}). Indiquez les 4 derniers chiffres et le code d'autorisation.`;
  })();

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setProfileMsg(null);
    setSavingProfile(true);
    try {
      await updateUserProfileFields(user.uid, {
        displayName: displayName.trim() || 'Chercheur',
        phone: phone.trim(),
        country,
        university: university.trim(),
        academicLevel,
        discipline,
      });
      setProfileMsg('Profil chercheur enregistré avec succès.');
      onProfileUpdated();
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !userProfile) return;
    setPaymentMsg(null);

    const acct = phoneOrAccount.trim();
    const ref = referenceCode.trim();
    if (acct.length < FIELD_LIMITS.payment.phoneOrAccountMin) {
      setPaymentMsg({
        kind: 'error',
        text: 'Veuillez saisir un numéro de téléphone ou compte bancaire valide (4 caractères min).',
      });
      return;
    }
    if (ref.length < FIELD_LIMITS.payment.referenceCodeMin) {
      setPaymentMsg({
        kind: 'error',
        text: 'Veuillez saisir la référence de transaction (4 caractères min).',
      });
      return;
    }

    setSubmittingPay(true);
    try {
      const paymentId = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await submitPaymentRecord({
        id: paymentId,
        userId: user.uid,
        userEmail: user.email || userProfile.email,
        userName: (displayName || userProfile.displayName || 'Chercheur').slice(0, 140),
        planId: activePlan.id,
        planLabel: activePlan.title,
        amountXof: Math.max(100, activePlan.priceXof),
        currency,
        method: resolvedMethod,
        phoneOrAccount: acct.slice(0, FIELD_LIMITS.payment.phoneOrAccountMax),
        referenceCode: ref.slice(0, FIELD_LIMITS.payment.referenceCodeMax),
        country: country.slice(0, 100),
        status: 'pending',
        adminNote: '',
      });
      setPaymentMsg({
        kind: 'success',
        text: `Paiement ${paymentId} soumis avec succès. Votre accès passera à l'état Actif dès validation par l'administration.`,
      });
      setReferenceCode('');
      onProfileUpdated();
    } catch (err) {
      setPaymentMsg({
        kind: 'error',
        text: err instanceof Error ? err.message : "Erreur lors de l'envoi du paiement.",
      });
    } finally {
      setSubmittingPay(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-5 md:px-8 py-10 space-y-12">
      {/* Intro Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 space-y-4">
          <p
            className="text-xs font-medium tracking-widest uppercase"
            style={{ color: 'var(--brand-accent)' }}
          >
            {INSTITUTION_NAME}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-tight text-balance">
            Connexion libre, accès aux fichiers selon votre abonnement.
          </h1>
          <p className="text-base leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Toute personne peut se connecter avec Google et rechercher dans le catalogue de l’UP
            Archéologie (Département d’Anthropologie, UFHB). L’ouverture des fichiers complets et
            PDF dépend de votre formule active (Libre, Étudiant, Chercheur ou Institution).
          </p>
          <div className="flex items-center gap-3 pt-1">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Devise d’affichage :
            </span>
            <select
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="px-3 py-1.5 text-xs font-medium border btn-radius theme-surface"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <option value="XOF">Franc CFA (XOF)</option>
              <option value="EUR">Euro (EUR)</option>
              <option value="USD">Dollar US (USD)</option>
            </select>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div
            className="h-full min-h-[210px] overflow-hidden border card-radius relative"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
          >
            {!imgErr ? (
              <img
                src={`${import.meta.env.BASE_URL}src/assets/images/researcher_studying_campus_1796377410823.jpg`}
                alt="Chercheuse universitaire consultant un mémoire relié"
                referrerPolicy="no-referrer"
                onError={() => setImgErr(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-8">
                <Wallet className="w-10 h-10" style={{ color: 'var(--brand-primary)' }} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pricing Plans Row */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => {
          const isSelected = selectedPlan === plan.id;
          return (
            <button
              key={plan.id}
              type="button"
              onClick={() => setSelectedPlan(plan.id)}
              className="p-6 text-left border card-radius theme-surface flex flex-col justify-between gap-6 cursor-pointer transition-all"
              style={{
                borderColor: isSelected ? 'var(--brand-primary)' : 'var(--border-hairline)',
                boxShadow: isSelected ? '0 0 0 1px var(--brand-primary)' : 'none',
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--brand-accent)' }} className="font-semibold uppercase tracking-wider">
                    {plan.durationLabel}
                  </span>
                  {isSelected && (
                    <span className="font-semibold" style={{ color: 'var(--brand-primary)' }}>
                      Formule sélectionnée
                    </span>
                  )}
                </div>
                <h2 className="font-display text-2xl font-semibold">{plan.title}</h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {plan.audience}
                </p>
                <p className="font-mono-tabular text-3xl font-bold pt-2">
                  {formatAmount(plan.priceXof, currency)}
                </p>
              </div>
              <ul className="space-y-2 text-xs pt-4 border-t" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
                {plan.perks.map((perk) => (
                  <li key={perk}>— {perk}</li>
                ))}
              </ul>
            </button>
          );
        })}
      </section>

      {/* Tiered Access Matrix: Shows clearly what logged-in free vs each subscription unlocks */}
      <section
        className="p-6 border theme-surface card-radius space-y-4"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
            <h2 className="font-display text-2xl font-semibold">
              Droits d’accès aux fichiers selon votre abonnement
            </h2>
          </div>
          {user && (
            <span className="text-xs font-semibold" style={{ color: 'var(--brand-primary)' }}>
              Votre accès actuel :{' '}
              {userProfile?.subscriptionStatus === 'active'
                ? PLAN_LABELS[effectiveUserPlan]
                : userProfile?.subscriptionStatus === 'pending'
                ? 'Paiement en vérification (Accès Libre actif)'
                : 'Compte connecté · Accès Libre uniquement'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div
            className="p-4 border btn-radius theme-canvas space-y-1.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <p className="font-semibold">Compte connecté (Gratuit)</p>
            <p style={{ color: 'var(--text-muted)' }}>
              Recherche avancée, résumés analytiques, favoris et lecture des fichiers en{' '}
              <strong>Accès Libre</strong>.
            </p>
          </div>
          <div
            className="p-4 border btn-radius theme-canvas space-y-1.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <p className="font-semibold" style={{ color: 'var(--brand-primary)' }}>
              Pass Étudiant Mensuel
            </p>
            <p style={{ color: 'var(--text-muted)' }}>
              Ouvre les fichiers <strong>Accès Libre</strong> + mémoires de Master & rapports
              d’études.
            </p>
          </div>
          <div
            className="p-4 border btn-radius theme-canvas space-y-1.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <p className="font-semibold" style={{ color: 'var(--brand-primary)' }}>
              Pass Chercheur Annuel
            </p>
            <p style={{ color: 'var(--text-muted)' }}>
              Ouvre les niveaux précédents + toutes les <strong>Thèses de Doctorat</strong> et
              corpus analytiques.
            </p>
          </div>
          <div
            className="p-4 border btn-radius theme-canvas space-y-1.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <p className="font-semibold" style={{ color: 'var(--brand-accent)' }}>
              Pass Institution & Laboratoire
            </p>
            <p style={{ color: 'var(--text-muted)' }}>
              Accès total illimité à tous les fichiers, y compris les archives phares de l’
              <strong>UP Archéologie UFHB</strong>.
            </p>
          </div>
        </div>
      </section>

      {!user ? (
        <div
          className="p-8 border theme-surface card-radius max-w-2xl space-y-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <h2 className="font-display text-3xl font-semibold">
            Étape 1 : Connectez-vous avec Google pour vous inscrire
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Votre compte Google sécurise votre inscription et associe votre abonnement Mobile Money,
            Wave ou Bancaire à votre profil chercheur sur tous vos appareils.
          </p>
          <button
            type="button"
            onClick={onGoogleLogin}
            className="btn-primary px-6 py-3 text-sm font-semibold cursor-pointer"
          >
            Continuer avec Google
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Registration Profile Form */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-5 p-6 border theme-surface card-radius space-y-5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="border-b pb-3 flex items-center justify-between" style={{ borderColor: 'var(--border-hairline)' }}>
              <h2 className="font-display text-2xl font-semibold">1. Profil d’inscription</h2>
              <span className="text-xs font-semibold" style={{ color: 'var(--brand-primary)' }}>
                Statut :{' '}
                {userProfile?.subscriptionStatus === 'active'
                  ? 'Abonné Actif'
                  : userProfile?.subscriptionStatus === 'pending'
                  ? 'Paiement en attente'
                  : 'Compte Gratuit'}
              </span>
            </div>

            {profileMsg && (
              <p className="text-xs p-3 border btn-radius theme-subtle" style={{ borderColor: 'var(--border-hairline)' }}>
                {profileMsg}
              </p>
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
              <span className="text-xs font-medium">Numéro de téléphone (Mobile Money / Wave)</span>
              <input
                type="tel"
                maxLength={FIELD_LIMITS.user.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+225 07 XX XX XX XX"
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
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
              <span className="text-xs font-medium">Université / Institution</span>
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
              <span className="text-xs font-medium">Discipline principale</span>
              <select
                value={discipline}
                onChange={(e) => setDiscipline(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {categoryOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-2.5 px-4 text-sm font-semibold border btn-radius cursor-pointer"
              style={{
                borderColor: 'var(--brand-primary)',
                color: 'var(--brand-primary)',
                backgroundColor: 'var(--bg-canvas)',
              }}
            >
              {savingProfile ? 'Enregistrement...' : 'Enregistrer mon profil'}
            </button>
          </form>

          {/* Payment Checkout Form */}
          <form
            onSubmit={handlePaymentSubmit}
            className="lg:col-span-7 p-6 sm:p-8 border theme-surface card-radius space-y-6"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="border-b pb-3 flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-hairline)' }}>
              <h2 className="font-display text-2xl font-semibold">
                2. Règlement — {activePlan.title}
              </h2>
              <span className="font-mono-tabular text-lg font-bold" style={{ color: 'var(--brand-primary)' }}>
                {formatAmount(activePlan.priceXof, currency)}
              </span>
            </div>

            {/* Channel Tabs: Mobile Money | Wave | Banque */}
            <div
              className="grid grid-cols-3 gap-1.5 p-1.5 border btn-radius"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)' }}
            >
              <button
                type="button"
                onClick={() => setPaymentChannel('mobile_money')}
                className="py-2.5 px-3 text-xs font-semibold btn-radius flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: paymentChannel === 'mobile_money' ? 'var(--bg-surface)' : 'transparent',
                  color: paymentChannel === 'mobile_money' ? 'var(--brand-primary)' : 'var(--text-muted)',
                }}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Mobile Money
              </button>
              <button
                type="button"
                onClick={() => setPaymentChannel('wave')}
                className="py-2.5 px-3 text-xs font-semibold btn-radius flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: paymentChannel === 'wave' ? 'var(--bg-surface)' : 'transparent',
                  color: paymentChannel === 'wave' ? 'var(--brand-primary)' : 'var(--text-muted)',
                }}
              >
                <Wallet className="w-3.5 h-3.5" />
                Wave
              </button>
              <button
                type="button"
                onClick={() => setPaymentChannel('bank')}
                className="py-2.5 px-3 text-xs font-semibold btn-radius flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: paymentChannel === 'bank' ? 'var(--bg-surface)' : 'transparent',
                  color: paymentChannel === 'bank' ? 'var(--brand-primary)' : 'var(--text-muted)',
                }}
              >
                <Landmark className="w-3.5 h-3.5" />
                Banque
              </button>
            </div>

            {/* Sub-options */}
            {paymentChannel === 'mobile_money' && (
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'orange_money', label: 'Orange Money', enabled: settings.enableOrangeMoney },
                  { id: 'mtn_momo', label: 'MTN MoMo', enabled: settings.enableMtnMomo },
                  { id: 'moov_money', label: 'Moov Money', enabled: settings.enableMoovMoney },
                ].map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    disabled={!op.enabled}
                    onClick={() => setMobileOperator(op.id as typeof mobileOperator)}
                    className="p-3 text-xs font-semibold border btn-radius cursor-pointer disabled:opacity-40"
                    style={{
                      borderColor:
                        mobileOperator === op.id ? 'var(--brand-primary)' : 'var(--border-hairline)',
                      backgroundColor:
                        mobileOperator === op.id ? 'var(--bg-subtle)' : 'var(--bg-canvas)',
                    }}
                  >
                    {op.label}
                  </button>
                ))}
              </div>
            )}

            {paymentChannel === 'bank' && (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!settings.enableBankTransfer}
                  onClick={() => setBankSubMethod('bank_transfer')}
                  className="p-3 text-xs font-semibold border btn-radius cursor-pointer disabled:opacity-40"
                  style={{
                    borderColor:
                      bankSubMethod === 'bank_transfer'
                        ? 'var(--brand-primary)'
                        : 'var(--border-hairline)',
                    backgroundColor:
                      bankSubMethod === 'bank_transfer' ? 'var(--bg-subtle)' : 'var(--bg-canvas)',
                  }}
                >
                  Virement Bancaire (IBAN)
                </button>
                <button
                  type="button"
                  disabled={!settings.enableBankCard}
                  onClick={() => setBankSubMethod('bank_card')}
                  className="p-3 text-xs font-semibold border btn-radius cursor-pointer disabled:opacity-40"
                  style={{
                    borderColor:
                      bankSubMethod === 'bank_card' ? 'var(--brand-primary)' : 'var(--border-hairline)',
                    backgroundColor:
                      bankSubMethod === 'bank_card' ? 'var(--bg-subtle)' : 'var(--bg-canvas)',
                  }}
                >
                  Carte Visa / Mastercard
                </button>
              </div>
            )}

            <div
              className="p-4 border btn-radius theme-canvas text-xs leading-relaxed"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <p className="font-semibold mb-1">Instructions de paiement :</p>
              <p style={{ color: 'var(--text-muted)' }}>{merchantInstruction}</p>
            </div>

            {paymentMsg && (
              <div
                className="p-4 border btn-radius text-sm flex items-start gap-2.5"
                style={{
                  borderColor: paymentMsg.kind === 'success' ? 'var(--brand-primary)' : '#DC2626',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                {paymentMsg.kind === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--brand-primary)' }} />
                ) : (
                  <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                )}
                <span>{paymentMsg.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium">
                  {paymentChannel === 'bank'
                    ? 'Titulaire / Compte ou 4 derniers chiffres'
                    : 'Numéro Mobile Money / Wave utilisé *'}
                </span>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.payment.phoneOrAccountMax}
                  value={phoneOrAccount}
                  onChange={(e) => setPhoneOrAccount(e.target.value)}
                  placeholder={paymentChannel === 'bank' ? 'Ex : SGBCI •••• 4821' : '+225 07 XX XX XX XX'}
                  className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium">ID / Référence de transaction *</span>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.payment.referenceCodeMax}
                  value={referenceCode}
                  onChange={(e) => setReferenceCode(e.target.value)}
                  placeholder="Ex : WV-849201 ou OM-2026-991"
                  className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas font-mono-tabular"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={submittingPay}
              className="w-full btn-primary px-6 py-3 text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {submittingPay ? 'Envoi de la preuve de paiement...' : 'Confirmer et envoyer le paiement'}
            </button>
          </form>
        </div>
      )}

      {/* Payment History Table */}
      {user && userPayments.length > 0 && (
        <section
          className="p-6 border theme-surface card-radius space-y-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <h3 className="font-display text-2xl font-semibold">Historique de vos transactions</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-xs uppercase tracking-wider" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
                  <th className="py-2.5 pr-4">Référence</th>
                  <th className="py-2.5 pr-4">Formule</th>
                  <th className="py-2.5 pr-4">Canal</th>
                  <th className="py-2.5 pr-4 text-right">Montant</th>
                  <th className="py-2.5 pl-4">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                {userPayments.map((p) => (
                  <tr key={p.id} style={{ borderColor: 'var(--border-hairline)' }}>
                    <td className="py-3 pr-4 font-mono-tabular text-xs">{p.referenceCode}</td>
                    <td className="py-3 pr-4">{p.planLabel}</td>
                    <td className="py-3 pr-4 text-xs uppercase">{p.method.replace('_', ' ')}</td>
                    <td className="py-3 pr-4 text-right font-mono-tabular">
                      {formatAmount(p.amountXof, currency)}
                    </td>
                    <td className="py-3 pl-4 text-xs font-semibold">
                      {p.status === 'verified' && (
                        <span className="inline-flex items-center gap-1 text-emerald-600">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Validé
                        </span>
                      )}
                      {p.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 text-amber-600">
                          <Clock className="w-3.5 h-3.5" /> En vérification
                        </span>
                      )}
                      {p.status === 'rejected' && (
                        <span className="inline-flex items-center gap-1 text-red-600">
                          <XCircle className="w-3.5 h-3.5" /> Refusé
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
