import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Edit3,
  FileText,
  Globe,
  LayoutDashboard,
  Lock,
  Mail,
  Palette,
  Plus,
  RotateCcw,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  Sliders,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  CATEGORIES_LIST,
  COLOR_THEMES,
  COUNTRIES_LIST,
  DEFAULT_PLATFORM_SETTINGS,
  GENERATIONS_META,
  INSTITUTION_NAME,
  PAYMENT_METHODS_META,
  formatAmount,
} from '../constants/themes';
import {
  createAdminInvite,
  createThesisRecord,
  deleteAdminInvite,
  deleteThesisAdmin,
  removeAdminRole,
  renameCategoryAcrossThesesAdmin,
  resetThesesToSeedSuperAdmin,
  revokeAdminInvite,
  savePlatformSettings,
  seedInitialThesesToFirestore,
  updateThesisAdmin,
  updateUserSubscriptionAdmin,
  verifyPaymentAdmin,
} from '../firebase';
import {
  AdminInvite,
  AdminRole,
  AdminRoleLabel,
  CurrencyCode,
  DensityMode,
  FIELD_LIMITS,
  GenerationKey,
  PaidPlanId,
  PaymentMethod,
  PaymentRecord,
  PlanId,
  PlatformSettings,
  RadiusMode,
  Thesis,
  UserProfile,
} from '../types';
import {
  PLAN_SHORT_LABELS,
  getDefaultPlanForDocumentType,
  resolveThesisRequiredPlan,
} from '../utils/accessControl';
import { ThesisEditorModal, ThesisEditorPayload } from './ThesisEditorModal';

interface AdminDashboardViewProps {
  user: User;
  isSuperAdmin: boolean;
  adminRoleLabel: string | null;
  settings: PlatformSettings;
  onPreviewSettings: (draft: PlatformSettings) => void;
  allTheses: Thesis[];
  allPayments: PaymentRecord[];
  allUsers: UserProfile[];
  adminRoles: AdminRole[];
  adminInvites: AdminInvite[];
}

type AdminTab =
  | 'dashboard'
  | 'team'
  | 'appearance'
  | 'general'
  | 'payments_config'
  | 'theses'
  | 'transactions';

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: (string | number | boolean)[][]) {
  const csvContent =
    '\uFEFF' +
    [
      headers.map((h) => escapeCsvCell(h)).join(';'),
      ...rows.map((r) => r.map((c) => escapeCsvCell(c)).join(';')),
    ].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AdminDashboardView({
  user,
  isSuperAdmin,
  adminRoleLabel,
  settings,
  onPreviewSettings,
  allTheses,
  allPayments,
  allUsers,
  adminRoles,
  adminInvites,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [toneFilter, setToneFilter] = useState<'all' | 'light' | 'dark'>('all');
  const [draft, setDraft] = useState<PlatformSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Super Admin invitation form state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<AdminRoleLabel>('Administrateur');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [lastCreatedInvite, setLastCreatedInvite] = useState<AdminInvite | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Category CRUD state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCatIdx, setEditingCatIdx] = useState<number | null>(null);
  const [editingCatValue, setEditingCatValue] = useState('');
  const [confirmDeleteCatIdx, setConfirmDeleteCatIdx] = useState<number | null>(null);
  const [confirmResetCategories, setConfirmResetCategories] = useState(false);
  const [categoryBusy, setCategoryBusy] = useState(false);

  // Theses CRUD & Reset state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<'create' | 'edit'>('create');
  const [editingThesis, setEditingThesis] = useState<Thesis | null>(null);
  const [confirmDeleteThesisId, setConfirmDeleteThesisId] = useState<string | null>(null);
  const [confirmResetCatalog, setConfirmResetCatalog] = useState(false);
  const [resettingCatalog, setResettingCatalog] = useState(false);
  const [userPlanDrafts, setUserPlanDrafts] = useState<Record<string, PaidPlanId>>({});

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const updateDraft = (patch: Partial<PlatformSettings>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    onPreviewSettings(next);
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setBannerMsg(null);
    if (draft.siteName.trim().length < FIELD_LIMITS.settings.siteNameMin) {
      setBannerMsg({ kind: 'err', text: 'Le nom du site doit contenir au moins 2 caractères.' });
      return;
    }
    if (
      !FIELD_LIMITS.hexRegex.test(draft.customPrimaryHex) ||
      !FIELD_LIMITS.hexRegex.test(draft.customAccentHex)
    ) {
      setBannerMsg({
        kind: 'err',
        text: 'Les codes couleurs hexadécimaux doivent être au format #RRGGBB.',
      });
      return;
    }

    setSaving(true);
    try {
      await savePlatformSettings(draft, user.email || 'admin');
      setBannerMsg({
        kind: 'ok',
        text: 'Paramètres et thème de couleurs enregistrés et appliqués en direct pour tous les utilisateurs.',
      });
    } catch (err) {
      setBannerMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSeedDatabase = async () => {
    setSeeding(true);
    setBannerMsg(null);
    try {
      const inserted = await seedInitialThesesToFirestore();
      setBannerMsg({
        kind: 'ok',
        text:
          inserted > 0
            ? `${inserted} mémoires et thèses de démonstration publiés dans Firestore.`
            : 'Le fonds initial est déjà présent dans Firestore.',
      });
    } catch (err) {
      setBannerMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de l’initialisation.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const buildInviteLink = (inviteId: string) => {
    if (typeof window === 'undefined') return `?invite=${inviteId}`;
    return `${window.location.origin}/?invite=${encodeURIComponent(inviteId)}`;
  };

  const buildMailtoHref = (invite: AdminInvite) => {
    const link = buildInviteLink(invite.id);
    const subject = encodeURIComponent(
      `Invitation ${invite.roleLabel} — ${settings.siteName}`
    );
    const greeting = invite.invitedName ? `Bonjour ${invite.invitedName},` : 'Bonjour,';
    const body = encodeURIComponent(
      `${greeting}\n\n` +
        `Le Super Administrateur de ${settings.siteName} (${user.email || BOOTSTRAP_ADMIN_EMAIL}) vous invite à rejoindre l'équipe d'administration en tant que ${invite.roleLabel}.\n\n` +
        `Comment activer votre accès :\n` +
        `1. Ouvrez ce lien d'invitation : ${link}\n` +
        `2. Connectez-vous via Google avec votre adresse email exacte : ${invite.email}\n` +
        `3. Cliquez sur « Accepter l'invitation » dans le bandeau affiché en haut de la bibliothèque.\n\n` +
        `Cordialement,\n${settings.siteName}`
    );
    return `mailto:${encodeURIComponent(invite.email)}?subject=${subject}&body=${body}`;
  };

  const handleCopyInviteLink = async (inviteId: string) => {
    try {
      await navigator.clipboard.writeText(buildInviteLink(inviteId));
      setCopiedId(inviteId);
      setTimeout(() => setCopiedId((prev) => (prev === inviteId ? null : prev)), 2500);
    } catch {
      setBannerMsg({
        kind: 'err',
        text: 'Copie automatique bloquée par le navigateur. Copiez le lien affiché directement.',
      });
    }
  };

  const handleSendAdminInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setBannerMsg(null);
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
      setBannerMsg({ kind: 'err', text: 'Veuillez saisir une adresse email Google valide.' });
      return;
    }
    if (cleanEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
      setBannerMsg({
        kind: 'err',
        text: 'Le Super Administrateur principal dispose déjà de tous les privilèges.',
      });
      return;
    }
    if (adminRoles.some((a) => a.email.toLowerCase() === cleanEmail)) {
      setBannerMsg({
        kind: 'err',
        text: `${cleanEmail} est déjà administrateur actif.`,
      });
      return;
    }
    if (
      adminInvites.some(
        (inv) => inv.email.toLowerCase() === cleanEmail && inv.status === 'pending'
      )
    ) {
      setBannerMsg({
        kind: 'err',
        text: `Une invitation en attente existe déjà pour ${cleanEmail}. Utilisez le bouton email ou révoquez-la d’abord.`,
      });
      return;
    }

    setInviteBusy(true);
    try {
      const created = await createAdminInvite({
        email: cleanEmail,
        invitedName: inviteName.trim(),
        roleLabel: inviteRole,
        invitedBy: user.email || BOOTSTRAP_ADMIN_EMAIL,
      });
      setLastCreatedInvite(created);
      setInviteEmail('');
      setInviteName('');
      setBannerMsg({
        kind: 'ok',
        text: `Invitation créée pour ${cleanEmail}. Envoyez-lui le lien ou ouvrez votre messagerie ci-dessous pour qu’il se connecte avec son email Google.`,
      });
    } catch (err) {
      setBannerMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Impossible de créer l’invitation.',
      });
    } finally {
      setInviteBusy(false);
    }
  };

  const pendingThesesCount = allTheses.filter((t) => t.status === 'pending').length;
  const approvedThesesCount = allTheses.filter((t) => t.status === 'approved').length;
  const pendingPaymentsCount = allPayments.filter((p) => p.status === 'pending').length;
  const verifiedPaymentsCount = allPayments.filter((p) => p.status === 'verified').length;
  const activeSubscribersCount = allUsers.filter((u) => u.subscriptionStatus === 'active').length;
  const pendingInvitesCount = adminInvites.filter((i) => i.status === 'pending').length;
  const totalRevenueXof = allPayments
    .filter((p) => p.status === 'verified')
    .reduce((sum, p) => sum + p.amountXof, 0);

  // Analytics Computations (strictly derived from real Firestore records)
  const generationStats = useMemo(() => {
    const keys: GenerationKey[] = ['1990-1999', '2000-2009', '2010-2019', '2020-2026'];
    const counts = keys.map((key) => ({
      key,
      label: GENERATIONS_META[key].label,
      era: GENERATIONS_META[key].eraName,
      count: allTheses.filter((t) => t.generation === key).length,
    }));
    const maxCount = Math.max(1, ...counts.map((c) => c.count));
    return { counts, maxCount };
  }, [allTheses]);

  const topCountries = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of allTheses) {
      map.set(t.country, (map.get(t.country) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [allTheses]);

  const activeCategories = useMemo(
    () => (draft.categories && draft.categories.length > 0 ? draft.categories : [...CATEGORIES_LIST]),
    [draft.categories]
  );

  const persistCategories = async (nextCategories: string[], successMessage: string) => {
    const nextSettings: PlatformSettings = { ...draft, categories: nextCategories };
    setDraft(nextSettings);
    onPreviewSettings(nextSettings);
    setCategoryBusy(true);
    setBannerMsg(null);
    try {
      await savePlatformSettings(nextSettings, user.email || 'admin');
      setBannerMsg({ kind: 'ok', text: successMessage });
    } catch (err) {
      setBannerMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la mise à jour des catégories.',
      });
    } finally {
      setCategoryBusy(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim().slice(0, 80);
    if (clean.length < 2) {
      setBannerMsg({ kind: 'err', text: 'Le nom de la catégorie doit contenir au moins 2 caractères.' });
      return;
    }
    if (activeCategories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setBannerMsg({ kind: 'err', text: `La catégorie « ${clean} » existe déjà.` });
      return;
    }
    if (activeCategories.length >= 30) {
      setBannerMsg({ kind: 'err', text: 'Limite maximale de 30 catégories atteinte.' });
      return;
    }
    setNewCategoryName('');
    await persistCategories([...activeCategories, clean], `Catégorie « ${clean} » ajoutée.`);
  };

  const handleSaveRenameCategory = async (idx: number) => {
    const oldName = activeCategories[idx];
    const clean = editingCatValue.trim().slice(0, 80);
    if (clean.length < 2) {
      setBannerMsg({ kind: 'err', text: 'Le nom de la catégorie doit contenir au moins 2 caractères.' });
      return;
    }
    if (
      clean.toLowerCase() !== oldName.toLowerCase() &&
      activeCategories.some((c) => c.toLowerCase() === clean.toLowerCase())
    ) {
      setBannerMsg({ kind: 'err', text: `La catégorie « ${clean} » existe déjà.` });
      return;
    }
    const next = activeCategories.map((c, i) => (i === idx ? clean : c));
    setEditingCatIdx(null);
    setEditingCatValue('');
    await persistCategories(next, `Catégorie « ${oldName} » renommée en « ${clean} ».`);
    if (clean !== oldName && allTheses.some((t) => t.discipline === oldName)) {
      try {
        await renameCategoryAcrossThesesAdmin(oldName, clean, allTheses);
      } catch {
        // Non-blocking if some notices were read-only
      }
    }
  };

  const handleDeleteCategory = async (idx: number) => {
    if (activeCategories.length <= 1) {
      setBannerMsg({ kind: 'err', text: 'Au moins une catégorie doit rester active.' });
      setConfirmDeleteCatIdx(null);
      return;
    }
    const removed = activeCategories[idx];
    const next = activeCategories.filter((_, i) => i !== idx);
    setConfirmDeleteCatIdx(null);
    await persistCategories(next, `Catégorie « ${removed} » supprimée.`);
  };

  const handleResetCategories = async () => {
    setConfirmResetCategories(false);
    await persistCategories(
      [...DEFAULT_PLATFORM_SETTINGS.categories],
      'Les 7 catégories scientifiques par défaut ont été réinitialisées.'
    );
  };

  const handleThesisEditorSubmit = async (payload: ThesisEditorPayload) => {
    setBannerMsg(null);
    if (editorMode === 'edit' && editingThesis) {
      await updateThesisAdmin(editingThesis.id, {
        ...payload,
        status: payload.status || editingThesis.status,
        isFeatured: payload.isFeatured ?? editingThesis.isFeatured,
      });
      setBannerMsg({ kind: 'ok', text: `Notice « ${payload.title} » modifiée avec succès.` });
    } else {
      const thesisId = `th_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await createThesisRecord({
        id: thesisId,
        ...payload,
        authorId: user.uid,
        status: payload.status || 'approved',
        requiredPlan: payload.requiredPlan || getDefaultPlanForDocumentType(payload.type),
        isFeatured: Boolean(payload.isFeatured),
        viewsCount: 0,
      });
      setBannerMsg({ kind: 'ok', text: `Nouveau mémoire « ${payload.title} » ajouté au catalogue.` });
    }
  };

  const handleResetCatalogToSeed = async () => {
    if (!isSuperAdmin) return;
    setResettingCatalog(true);
    setBannerMsg(null);
    try {
      const count = await resetThesesToSeedSuperAdmin();
      setConfirmResetCatalog(false);
      setBannerMsg({
        kind: 'ok',
        text: `Fonds documentaire réinitialisé avec les ${count} notices scientifiques initiales.`,
      });
    } catch (err) {
      setBannerMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la réinitialisation du fonds.',
      });
    } finally {
      setResettingCatalog(false);
    }
  };

  const topDisciplines = useMemo(() => {
    const map = new Map<string, number>();
    for (const cat of activeCategories) map.set(cat, 0);
    for (const t of allTheses) {
      map.set(t.discipline, (map.get(t.discipline) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([discipline, count]) => ({ discipline, count }))
      .sort((a, b) => b.count - a.count);
  }, [allTheses, activeCategories]);

  const paymentMethodStats = useMemo(() => {
    const methods: PaymentMethod[] = [
      'orange_money',
      'mtn_momo',
      'moov_money',
      'wave',
      'bank_transfer',
      'bank_card',
    ];
    return methods.map((m) => {
      const matching = allPayments.filter((p) => p.method === m);
      const verifiedSum = matching
        .filter((p) => p.status === 'verified')
        .reduce((s, p) => s + p.amountXof, 0);
      return {
        method: m,
        label: PAYMENT_METHODS_META[m].label,
        count: matching.length,
        verifiedSum,
      };
    });
  }, [allPayments]);

  const handleExportThesesCsv = () => {
    downloadCsv(
      `savoirci-catalogue-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Année', 'Génération', 'Type', 'Titre', 'Auteur', 'Université', 'Pays', 'Discipline', 'Statut'],
      allTheses.map((t) => [
        t.id,
        t.defenseYear,
        t.generation,
        t.type,
        t.title,
        t.authorName,
        t.university,
        t.country,
        t.discipline,
        t.status,
      ])
    );
  };

  const handleExportPaymentsCsv = () => {
    downloadCsv(
      `savoirci-paiements-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Chercheur', 'Email', 'Formule', 'Canal', 'Référence', 'Montant (XOF)', 'Pays', 'Statut'],
      allPayments.map((p) => [
        p.id,
        p.userName,
        p.userEmail,
        p.planLabel,
        p.method,
        p.referenceCode,
        p.amountXof,
        p.country,
        p.status,
      ])
    );
  };

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Tableau de Bord', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'team',
      label: isSuperAdmin
        ? `Super Admin & Invitations (${adminRoles.length + 1})`
        : 'Équipe & Super Admin',
      icon: <UserPlus className="w-4 h-4" />,
    },
    { id: 'appearance', label: 'Apparence & Couleurs', icon: <Palette className="w-4 h-4" /> },
    { id: 'general', label: 'Paramètres Généraux', icon: <Settings className="w-4 h-4" /> },
    { id: 'payments_config', label: 'Tarifs & Paiements', icon: <Sliders className="w-4 h-4" /> },
    {
      id: 'theses',
      label: `Mémoires (${pendingThesesCount} en attente)`,
      icon: <FileText className="w-4 h-4" />,
    },
    {
      id: 'transactions',
      label: `Paiements & Abonnés (${pendingPaymentsCount})`,
      icon: <Wallet className="w-4 h-4" />,
    },
  ];

  return (
    <div className="max-w-[1360px] mx-auto px-5 md:px-8 py-10 space-y-8">
      {/* Admin Top Header */}
      <div
        className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b pb-6"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="space-y-1.5">
          <p
            className="text-xs font-medium uppercase tracking-widest"
            style={{ color: 'var(--brand-accent)' }}
          >
            {isSuperAdmin ? 'Super Administration' : adminRoleLabel || 'Administration'} ·{' '}
            {user.email} · {INSTITUTION_NAME}
          </p>
          <h1 className="font-display text-4xl font-semibold">
            Tableau de Bord, Gouvernance & Paramètres
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setDraft(DEFAULT_PLATFORM_SETTINGS);
              onPreviewSettings(DEFAULT_PLATFORM_SETTINGS);
              setBannerMsg({
                kind: 'ok',
                text: 'Valeurs par défaut restaurées dans l’aperçu. Cliquez sur « Enregistrer la configuration » pour confirmer.',
              });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border btn-radius cursor-pointer whitespace-nowrap shrink-0"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Réinitialiser
          </button>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedDatabase}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border btn-radius cursor-pointer whitespace-nowrap shrink-0"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
          >
            <Database className="w-3.5 h-3.5" />
            {seeding ? 'Importation...' : 'Publier le fonds initial'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveSettings()}
            className="btn-primary px-5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            {saving ? 'Sauvegarde...' : 'Enregistrer la configuration'}
          </button>
        </div>
      </div>

      {/* Operational KPI Grid */}
      <div
        className="grid grid-cols-2 lg:grid-cols-4 border theme-surface card-radius divide-y lg:divide-y-0 lg:divide-x"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="p-4" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Fonds documentaire
          </p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1">{allTheses.length}</p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {approvedThesesCount} publiés · {pendingThesesCount} en attente
          </p>
        </div>
        <div className="p-4" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            {isSuperAdmin ? 'Chercheurs & Abonnés' : 'Statut d’accès'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1">
            {isSuperAdmin ? allUsers.length : adminRoleLabel || 'Admin'}
          </p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {isSuperAdmin
              ? `${activeSubscribersCount} abonnements actifs`
              : 'Délégation par invitation'}
          </p>
        </div>
        <div className="p-4" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            {isSuperAdmin ? 'Recettes validées' : 'Passerelles actives'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1">
            {isSuperAdmin
              ? formatAmount(totalRevenueXof, 'XOF')
              : `${
                  [
                    draft.enableOrangeMoney,
                    draft.enableMtnMomo,
                    draft.enableMoovMoney,
                    draft.enableWave,
                    draft.enableBankTransfer,
                    draft.enableBankCard,
                  ].filter(Boolean).length
                } / 6`}
          </p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {isSuperAdmin
              ? `${verifiedPaymentsCount} validés · ${pendingPaymentsCount} à vérifier`
              : 'Mobile Money · Wave · Banque'}
          </p>
        </div>
        <div className="p-4" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            {isSuperAdmin ? 'Équipe Administration' : 'Thème actif'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1">
            {isSuperAdmin
              ? `${adminRoles.length + 1}`
              : COLOR_THEMES.find((t) => t.id === draft.activeThemeId)?.name || draft.activeThemeId}
          </p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {isSuperAdmin
              ? `${pendingInvitesCount} invitation(s) en attente`
              : 'Palette en vigueur'}
          </p>
        </div>
      </div>

      {bannerMsg && (
        <div
          className="p-4 border btn-radius text-sm flex items-center gap-2.5 theme-surface"
          style={{
            borderColor: bannerMsg.kind === 'ok' ? 'var(--brand-primary)' : '#DC2626',
          }}
        >
          {bannerMsg.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--brand-primary)' }} />
          ) : (
            <XCircle className="w-4 h-4 shrink-0 text-red-600" />
          )}
          <span>{bannerMsg.text}</span>
        </div>
      )}

      {/* Workspace Navigation + Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3 space-y-1.5">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="w-full px-4 py-3 text-left text-sm font-medium border btn-radius flex items-center gap-2.5 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  borderColor: active ? 'var(--brand-primary)' : 'transparent',
                  color: active ? 'var(--brand-primary)' : 'var(--text-muted)',
                }}
              >
                {tab.icon}
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-9 space-y-6">
          {/* TAB 0: EXECUTIVE ANALYTICS DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Quick Actions & Exports */}
              <div
                className="p-6 border theme-surface card-radius flex flex-col md:flex-row md:items-center justify-between gap-4"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="space-y-1">
                  <h2 className="font-display text-3xl font-semibold">
                    Vue analytique & pilotage
                  </h2>
                  <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                    Indicateurs en temps réel du fonds documentaire, de la couverture internationale
                    et des encaissements.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('team')}
                      className="btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Inviter un administrateur
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleExportThesesCsv}
                    className="px-3.5 py-2 text-xs font-semibold border btn-radius inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      backgroundColor: 'var(--bg-canvas)',
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Exporter Catalogue CSV
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={handleExportPaymentsCsv}
                      className="px-3.5 py-2 text-xs font-semibold border btn-radius inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        backgroundColor: 'var(--bg-canvas)',
                      }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exporter Paiements CSV
                    </button>
                  )}
                </div>
              </div>

              {/* Charts Grid: Generations SVG Bar Chart + Countries & Disciplines */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Chart 1: Distribution by Generation */}
                <section
                  className="lg:col-span-7 p-6 border theme-surface card-radius space-y-5"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
                      <h3 className="font-display text-2xl font-semibold">
                        Volumes par génération académique
                      </h3>
                    </div>
                    <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                      Total : {allTheses.length}
                    </span>
                  </div>

                  {/* Clean SVG Bar Chart */}
                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox="0 0 460 180"
                      className="w-full h-44"
                      role="img"
                      aria-label="Graphique du nombre de mémoires par génération"
                    >
                      {[0, 0.5, 1].map((step) => {
                        const y = 140 - step * 110;
                        return (
                          <line
                            key={step}
                            x1="16"
                            y1={y}
                            x2="444"
                            y2={y}
                            stroke="var(--border-hairline)"
                            strokeDasharray="3 3"
                          />
                        );
                      })}
                      {generationStats.counts.map((item, idx) => {
                        const slotW = 104;
                        const barW = 46;
                        const x = 28 + idx * slotW + (slotW - barW) / 2;
                        const barH = Math.max(
                          item.count > 0 ? 12 : 4,
                          Math.round((item.count / generationStats.maxCount) * 105)
                        );
                        const y = 140 - barH;
                        return (
                          <g key={item.key}>
                            <rect
                              x={x}
                              y={y}
                              width={barW}
                              height={barH}
                              rx="3"
                              fill={idx === 3 ? 'var(--brand-accent)' : 'var(--brand-primary)'}
                              opacity={item.count === 0 ? 0.25 : 0.92}
                            />
                            <text
                              x={x + barW / 2}
                              y={y - 7}
                              textAnchor="middle"
                              fontSize="12"
                              fontWeight="600"
                              fill="var(--text-primary)"
                            >
                              {item.count}
                            </text>
                            <text
                              x={x + barW / 2}
                              y="162"
                              textAnchor="middle"
                              fontSize="11"
                              fill="var(--text-muted)"
                            >
                              {item.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  <div
                    className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t text-xs"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    {generationStats.counts.map((g) => (
                      <div key={g.key}>
                        <p className="font-mono-tabular font-semibold">{g.label}</p>
                        <p className="truncate" style={{ color: 'var(--text-muted)' }}>
                          {g.era}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Chart 2: Top Countries & Top Disciplines */}
                <section
                  className="lg:col-span-5 p-6 border theme-surface card-radius space-y-5"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4" style={{ color: 'var(--brand-accent)' }} />
                    <h3 className="font-display text-2xl font-semibold">
                      Rayonnement & Disciplines
                    </h3>
                  </div>

                  <div className="space-y-3">
                    <p
                      className="text-xs font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Principaux pays d’origine
                    </p>
                    {topCountries.length === 0 ? (
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        Aucune donnée disponible.
                      </p>
                    ) : (
                      topCountries.map((row) => {
                        const pct = Math.round((row.count / Math.max(1, allTheses.length)) * 100);
                        return (
                          <div key={row.country} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium truncate">{row.country}</span>
                              <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                                {row.count} ({pct}%)
                              </span>
                            </div>
                            <div
                              className="h-1.5 w-full overflow-hidden"
                              style={{ backgroundColor: 'var(--bg-subtle)' }}
                            >
                              <div
                                className="h-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: 'var(--brand-primary)',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div
                    className="space-y-2.5 pt-4 border-t"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <p
                      className="text-xs font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Répartition par catégorie
                    </p>
                    {topDisciplines.map((d) => (
                      <div key={d.discipline} className="flex items-center justify-between text-xs">
                        <span className="truncate pr-3">{d.discipline}</span>
                        <span className="font-mono-tabular font-semibold shrink-0">{d.count}</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Payment Channels Breakdown & Recent Operational Feed */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section
                  className="lg:col-span-6 p-6 border theme-surface card-radius space-y-4"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Wallet className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
                      <h3 className="font-display text-2xl font-semibold">
                        Performance par canal de paiement
                      </h3>
                    </div>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('transactions')}
                        className="text-xs font-semibold underline cursor-pointer"
                        style={{ color: 'var(--brand-primary)' }}
                      >
                        Gérer
                      </button>
                    )}
                  </div>

                  {!isSuperAdmin ? (
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      Le détail financier et les références Mobile Money / Wave / Banque sont
                      confidentiels et accessibles uniquement au Super Administrateur.
                    </p>
                  ) : (
                    <div className="divide-y text-xs" style={{ borderColor: 'var(--border-hairline)' }}>
                      {paymentMethodStats.map((pm) => (
                        <div
                          key={pm.method}
                          className="py-2.5 flex items-center justify-between gap-4"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <span className="font-medium">{pm.label}</span>
                          <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                            {pm.count} op. ·{' '}
                            <strong style={{ color: 'var(--text-primary)' }}>
                              {formatAmount(pm.verifiedSum, 'XOF')}
                            </strong>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section
                  className="lg:col-span-6 p-6 border theme-surface card-radius space-y-4"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4" style={{ color: 'var(--brand-accent)' }} />
                    <h3 className="font-display text-2xl font-semibold">
                      Activités & actions prioritaires
                    </h3>
                  </div>

                  <div className="divide-y text-xs" style={{ borderColor: 'var(--border-hairline)' }}>
                    {allTheses.slice(0, 4).map((t) => (
                      <div
                        key={t.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{t.title}</p>
                          <p className="truncate" style={{ color: 'var(--text-muted)' }}>
                            {t.authorName} · {t.university} ({t.defenseYear})
                          </p>
                        </div>
                        <span className="font-mono-tabular shrink-0">
                          {t.status === 'approved'
                            ? 'Publié'
                            : t.status === 'pending'
                            ? 'À valider'
                            : 'Refusé'}
                        </span>
                      </div>
                    ))}
                    {isSuperAdmin &&
                      adminInvites
                        .filter((inv) => inv.status === 'pending')
                        .slice(0, 2)
                        .map((inv) => (
                          <div
                            key={inv.id}
                            className="py-2.5 flex items-center justify-between gap-3"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <div className="min-w-0">
                              <p className="font-semibold truncate">
                                Invitation Admin envoyée : {inv.email}
                              </p>
                              <p style={{ color: 'var(--text-muted)' }}>
                                Rôle {inv.roleLabel} · En attente de connexion Google
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveTab('team')}
                              className="underline font-semibold shrink-0 cursor-pointer"
                              style={{ color: 'var(--brand-primary)' }}
                            >
                              Suivre
                            </button>
                          </div>
                        ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* TAB 1: SUPER ADMIN & INVITATIONS MANAGEMENT */}
          {activeTab === 'team' && (
            <div className="space-y-6">
              {!isSuperAdmin ? (
                <div
                  className="p-8 border theme-surface card-radius space-y-4"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <Lock className="w-5 h-5" style={{ color: 'var(--brand-accent)' }} />
                    <h2 className="font-display text-3xl font-semibold">
                      Accès réservé au Super Administrateur
                    </h2>
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Seul le Super Administrateur (<strong>{BOOTSTRAP_ADMIN_EMAIL}</strong>) est
                    habilité à inviter, nommer ou révoquer d’autres administrateurs et modérateurs.
                    Votre compte dispose actuellement d’un accès{' '}
                    <strong>{adminRoleLabel || 'Administrateur invité'}</strong> pour la gestion
                    éditoriale et les paramètres d’apparence.
                  </p>
                </div>
              ) : (
                <>
                  {/* Invite Creator Card */}
                  <div
                    className="p-6 sm:p-8 border theme-surface card-radius space-y-6"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="space-y-1.5 border-b pb-4" style={{ borderColor: 'var(--border-hairline)' }}>
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="w-5 h-5" style={{ color: 'var(--brand-accent)' }} />
                        <h2 className="font-display text-3xl font-semibold">
                          Inviter un administrateur par email
                        </h2>
                      </div>
                      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                        Saisissez l’adresse Gmail / Google de votre collaborateur. Dès qu’il
                        cliquera sur son lien d’invitation et se connectera via Google avec cet
                        email vérifié, son accès administrateur sera activé automatiquement.
                      </p>
                    </div>

                    <form onSubmit={handleSendAdminInvite} className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <label className="block space-y-1.5">
                          <span className="text-xs font-semibold">Email Google invité *</span>
                          <input
                            type="email"
                            required
                            maxLength={FIELD_LIMITS.invite.emailMax}
                            placeholder="collegue@gmail.com"
                            value={inviteEmail}
                            onChange={(e) => setInviteEmail(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          />
                        </label>

                        <label className="block space-y-1.5">
                          <span className="text-xs font-semibold">Nom & fonction</span>
                          <input
                            type="text"
                            maxLength={FIELD_LIMITS.invite.invitedNameMax}
                            placeholder="Dr. Kouadio Konan"
                            value={inviteName}
                            onChange={(e) => setInviteName(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          />
                        </label>

                        <label className="block space-y-1.5">
                          <span className="text-xs font-semibold">Rôle accordé *</span>
                          <select
                            value={inviteRole}
                            onChange={(e) => setInviteRole(e.target.value as AdminRoleLabel)}
                            className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas cursor-pointer"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <option value="Administrateur">Administrateur</option>
                            <option value="Modérateur">Modérateur</option>
                          </select>
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="submit"
                          disabled={inviteBusy}
                          className="btn-primary px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {inviteBusy
                            ? 'Création de l’invitation...'
                            : 'Générer l’invitation par email'}
                        </button>
                      </div>
                    </form>

                    {lastCreatedInvite && (
                      <div
                        className="p-4 border btn-radius theme-canvas space-y-3"
                        style={{ borderColor: 'var(--brand-primary)' }}
                      >
                        <div className="space-y-1">
                          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--brand-primary)' }}>
                            Invitation prête pour {lastCreatedInvite.email}
                          </p>
                          <p className="text-xs font-mono-tabular break-all" style={{ color: 'var(--text-muted)' }}>
                            {buildInviteLink(lastCreatedInvite.id)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <a
                            href={buildMailtoHref(lastCreatedInvite)}
                            className="btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            Envoyer via ma messagerie (Email)
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyInviteLink(lastCreatedInvite.id)}
                            className="px-3.5 py-2 text-xs font-semibold border btn-radius inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <Copy className="w-3.5 h-3.5" />
                            {copiedId === lastCreatedInvite.id
                              ? 'Lien copié'
                              : 'Copier le lien d’invitation'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Invitations History & Actions */}
                  <div
                    className="p-6 border theme-surface card-radius space-y-4"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <h3 className="font-display text-2xl font-semibold">
                      Invitations envoyées ({adminInvites.length})
                    </h3>
                    {adminInvites.length === 0 ? (
                      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                        Aucune invitation envoyée pour le moment. Utilisez le formulaire ci-dessus
                        pour inviter un administrateur via son email Google.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr
                              className="border-b uppercase tracking-wider"
                              style={{
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              <th className="py-2.5 pr-3">Email invité</th>
                              <th className="py-2.5 pr-3">Rôle</th>
                              <th className="py-2.5 pr-3">Statut</th>
                              <th className="py-2.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                            {adminInvites.map((inv) => (
                              <tr key={inv.id} style={{ borderColor: 'var(--border-hairline)' }}>
                                <td className="py-3 pr-3">
                                  <p className="font-semibold">{inv.email}</p>
                                  {inv.invitedName && (
                                    <p style={{ color: 'var(--text-muted)' }}>{inv.invitedName}</p>
                                  )}
                                </td>
                                <td className="py-3 pr-3">{inv.roleLabel}</td>
                                <td className="py-3 pr-3 font-semibold">
                                  {inv.status === 'pending'
                                    ? 'En attente de connexion'
                                    : inv.status === 'accepted'
                                    ? 'Acceptée & Activée'
                                    : 'Révoquée'}
                                </td>
                                <td className="py-3 text-right whitespace-nowrap space-x-2">
                                  {inv.status === 'pending' && (
                                    <>
                                      <a
                                        href={buildMailtoHref(inv)}
                                        className="px-2.5 py-1 border btn-radius inline-flex items-center gap-1"
                                        style={{
                                          borderColor: 'var(--border-hairline)',
                                          color: 'var(--brand-primary)',
                                        }}
                                      >
                                        <Mail className="w-3 h-3" />
                                        Email
                                      </a>
                                      <button
                                        type="button"
                                        onClick={() => handleCopyInviteLink(inv.id)}
                                        className="px-2.5 py-1 border btn-radius cursor-pointer"
                                        style={{ borderColor: 'var(--border-hairline)' }}
                                      >
                                        {copiedId === inv.id ? 'Copié' : 'Copier lien'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => revokeAdminInvite(inv.id)}
                                        className="px-2.5 py-1 border btn-radius text-amber-700 cursor-pointer"
                                        style={{ borderColor: 'var(--border-hairline)' }}
                                      >
                                        Révoquer
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => deleteAdminInvite(inv.id)}
                                    className="p-1.5 text-red-600 cursor-pointer inline-flex align-middle"
                                    aria-label="Supprimer l'invitation"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Active Administrators List */}
                  <div
                    className="p-6 border theme-surface card-radius space-y-4"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
                      <h3 className="font-display text-2xl font-semibold">
                        Administrateurs actifs ({adminRoles.length + 1})
                      </h3>
                    </div>

                    <div className="divide-y text-xs" style={{ borderColor: 'var(--border-hairline)' }}>
                      <div
                        className="py-3 flex items-center justify-between gap-3"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <div>
                          <p className="font-semibold">{BOOTSTRAP_ADMIN_EMAIL}</p>
                          <p style={{ color: 'var(--text-muted)' }}>
                            Super Administrateur racine · Autorité exclusive de gestion d’équipe
                          </p>
                        </div>
                        <span className="font-semibold" style={{ color: 'var(--brand-accent)' }}>
                          Super Admin
                        </span>
                      </div>

                      {adminRoles.map((a) => (
                        <div
                          key={a.uid}
                          className="py-3 flex items-center justify-between gap-3"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <div>
                            <p className="font-semibold">
                              {a.email} · {a.roleLabel || 'Administrateur'}
                            </p>
                            <p className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                              UID : {a.uid} · Invité par {a.addedBy}
                            </p>
                          </div>
                          {a.uid !== user.uid && (
                            <button
                              type="button"
                              onClick={() => removeAdminRole(a.uid)}
                              className="px-3 py-1.5 border btn-radius text-red-600 cursor-pointer whitespace-nowrap shrink-0"
                              style={{ borderColor: 'var(--border-hairline)' }}
                            >
                              Révoquer l’accès
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 2: APPEARANCE & COLOR OPTIONS */}
          {activeTab === 'appearance' && (
            <div
              className="p-6 sm:p-8 border theme-surface card-radius space-y-8"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-3xl font-semibold">
                    12 Thèmes de couleurs, modes clairs/sombres et ergonomie
                  </h2>
                  <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                    Prévisualisez immédiatement chacune des 12 palettes (8 ambiances claires, 4 modes
                    sombres) en cliquant dessus, ajustez vos couleurs hexadécimales, puis cliquez sur
                    « Enregistrer la configuration ».
                  </p>
                </div>

                <div
                  className="flex items-center gap-1 p-1 border btn-radius shrink-0 self-start"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  {[
                    { id: 'all', label: 'Tous (12)' },
                    { id: 'light', label: 'Clairs (8)' },
                    { id: 'dark', label: 'Sombres (4)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setToneFilter(opt.id as typeof toneFilter)}
                      className="px-2.5 py-1 text-xs font-medium btn-radius cursor-pointer whitespace-nowrap"
                      style={{
                        backgroundColor: toneFilter === opt.id ? 'var(--bg-surface)' : 'transparent',
                        color: toneFilter === opt.id ? 'var(--brand-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {COLOR_THEMES.filter((t) =>
                  toneFilter === 'light' ? !t.isDark : toneFilter === 'dark' ? t.isDark : true
                ).map((theme) => {
                  const selected = draft.activeThemeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() =>
                        updateDraft({
                          activeThemeId: theme.id,
                          customPrimaryHex: theme.brandPrimary,
                          customAccentHex: theme.brandAccent,
                        })
                      }
                      className="p-4 text-left border card-radius cursor-pointer space-y-3 transition-all"
                      style={{
                        borderColor: selected ? 'var(--brand-primary)' : 'var(--border-hairline)',
                        backgroundColor: theme.bgCanvas,
                        color: theme.textPrimary,
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{theme.name}</span>
                        <span className="text-xs font-mono-tabular opacity-75">
                          {theme.isDark ? 'Sombre' : 'Clair'}
                        </span>
                      </div>
                      <p className="text-xs opacity-80 leading-relaxed">{theme.description}</p>
                      <div className="flex items-center gap-2 pt-1">
                        <span
                          className="w-6 h-6 border"
                          style={{
                            backgroundColor: theme.bgSurface,
                            borderColor: theme.borderHairline,
                          }}
                          title="Surface"
                        />
                        <span
                          className="w-6 h-6"
                          style={{ backgroundColor: theme.brandPrimary }}
                          title="Couleur principale"
                        />
                        <span
                          className="w-6 h-6"
                          style={{ backgroundColor: theme.brandAccent }}
                          title="Couleur d'accent"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <label className="block space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    Couleur principale personnalisée
                  </span>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={draft.customPrimaryHex}
                      onChange={(e) => updateDraft({ customPrimaryHex: e.target.value })}
                      className="w-12 h-10 p-1 border btn-radius cursor-pointer"
                    />
                    <input
                      type="text"
                      value={draft.customPrimaryHex}
                      onChange={(e) => updateDraft({ customPrimaryHex: e.target.value })}
                      className="flex-1 px-3 py-2 text-sm border btn-radius font-mono-tabular theme-canvas"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </label>

                <label className="block space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    Couleur d’accent personnalisée
                  </span>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={draft.customAccentHex}
                      onChange={(e) => updateDraft({ customAccentHex: e.target.value })}
                      className="w-12 h-10 p-1 border btn-radius cursor-pointer"
                    />
                    <input
                      type="text"
                      value={draft.customAccentHex}
                      onChange={(e) => updateDraft({ customAccentHex: e.target.value })}
                      className="flex-1 px-3 py-2 text-sm border btn-radius font-mono-tabular theme-canvas"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </label>

                <label className="block space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    Style des bordures
                  </span>
                  <select
                    value={draft.radiusMode}
                    onChange={(e) => updateDraft({ radiusMode: e.target.value as RadiusMode })}
                    className="w-full px-3 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="sharp">Rectiligne (2px)</option>
                    <option value="editorial">Éditorial (6px)</option>
                    <option value="soft">Doux (12px)</option>
                  </select>
                </label>

                <label className="block space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    Densité d’affichage
                  </span>
                  <select
                    value={draft.densityMode}
                    onChange={(e) => updateDraft({ densityMode: e.target.value as DensityMode })}
                    className="w-full px-3 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="airy">Aéré</option>
                    <option value="balanced">Équilibré</option>
                    <option value="compact">Compact</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-2 pt-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Bannière d’annonce en haut du site
                </span>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.settings.announcementMax}
                  value={draft.announcementBanner}
                  onChange={(e) => updateDraft({ announcementBanner: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </label>
            </div>
          )}

          {/* TAB 3: GENERAL & GOVERNANCE SETTINGS */}
          {activeTab === 'general' && (
            <div
              className="p-6 sm:p-8 border theme-surface card-radius space-y-6"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <h2 className="font-display text-3xl font-semibold">
                Paramètres généraux de la bibliothèque
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Nom de la plateforme *</span>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.settings.siteNameMax}
                    value={draft.siteName}
                    onChange={(e) => updateDraft({ siteName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Email de contact officiel</span>
                  <input
                    type="email"
                    maxLength={180}
                    value={draft.contactEmail}
                    onChange={(e) => updateDraft({ contactEmail: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium">Slogan institutionnel</span>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.settings.taglineMax}
                  value={draft.tagline}
                  onChange={(e) => updateDraft({ tagline: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Pays par défaut</span>
                  <select
                    value={draft.defaultCountry}
                    onChange={(e) => updateDraft({ defaultCountry: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    {COUNTRIES_LIST.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Devise par défaut</span>
                  <select
                    value={draft.defaultCurrency}
                    onChange={(e) =>
                      updateDraft({ defaultCurrency: e.target.value as CurrencyCode })
                    }
                    className="w-full px-3 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="XOF">XOF (Franc CFA)</option>
                    <option value="EUR">EUR (Euro)</option>
                    <option value="USD">USD (Dollar US)</option>
                  </select>
                </label>
              </div>

              <div
                className="space-y-3 pt-4 border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.requirePaymentForFullText}
                    onChange={(e) =>
                      updateDraft({ requirePaymentForFullText: e.target.checked })
                    }
                    className="mt-1"
                  />
                  <div>
                    <p className="text-sm font-semibold">
                      Exiger un abonnement payant pour lire le texte intégral
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Les notices, résumés et problématiques restent gratuits ; les chapitres
                      complets et liens PDF nécessitent un pass actif.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.autoApproveDeposits}
                    onChange={(e) => updateDraft({ autoApproveDeposits: e.target.checked })}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-sm font-semibold">
                      Publication automatique des nouveaux dépôts
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Si désactivé, chaque mémoire déposé passe en file de modération avant
                      publication.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.maintenanceMode}
                    onChange={(e) => updateDraft({ maintenanceMode: e.target.checked })}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-sm font-semibold">Mode maintenance éditoriale</p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Affiche un avis de maintenance aux visiteurs non-administrateurs.
                    </p>
                  </div>
                </label>
              </div>

              <div
                className="p-4 border btn-radius theme-canvas flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="space-y-0.5 text-xs">
                  <p className="font-semibold">Gouvernance & invitations administrateurs</p>
                  <p style={{ color: 'var(--text-muted)' }}>
                    Seul le Super Administrateur ({BOOTSTRAP_ADMIN_EMAIL}) peut envoyer des
                    invitations par email ou révoquer des administrateurs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('team')}
                  className="px-3.5 py-2 text-xs font-semibold border btn-radius cursor-pointer whitespace-nowrap shrink-0"
                  style={{ borderColor: 'var(--brand-primary)', color: 'var(--brand-primary)' }}
                >
                  Ouvrir Super Admin & Équipe
                </button>
              </div>

              {/* Dynamic Categories Management (Add, Edit, Delete, Reset) */}
              <div
                className="pt-6 border-t space-y-4"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-2xl font-semibold">
                      Gestion des catégories scientifiques ({activeCategories.length})
                    </h3>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Ajoutez, modifiez, supprimez ou réinitialisez les catégories affichées dans le
                      catalogue, les dépôts et le tableau de bord des résumés.
                    </p>
                  </div>

                  {!confirmResetCategories ? (
                    <button
                      type="button"
                      disabled={categoryBusy}
                      onClick={() => setConfirmResetCategories(true)}
                      className="px-3 py-1.5 text-xs font-medium border btn-radius inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Réinitialiser les 7 catégories
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={categoryBusy}
                        onClick={handleResetCategories}
                        className="btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Confirmer la réinitialisation
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetCategories(false)}
                        className="px-2.5 py-1.5 text-xs border btn-radius cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        Annuler
                      </button>
                    </div>
                  )}
                </div>

                <form onSubmit={handleAddCategory} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    maxLength={80}
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Nouvelle catégorie (ex : Anthropologie funéraire, Art rupestre...)"
                    className="flex-1 px-3.5 py-2 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                  <button
                    type="submit"
                    disabled={categoryBusy}
                    className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter la catégorie
                  </button>
                </form>

                <div
                  className="border btn-radius divide-y theme-canvas"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  {activeCategories.map((cat, idx) => {
                    const isEditing = editingCatIdx === idx;
                    const isConfirmDelete = confirmDeleteCatIdx === idx;
                    const usageCount = allTheses.filter((t) => t.discipline === cat).length;
                    return (
                      <div
                        key={`${cat}-${idx}`}
                        className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {isEditing ? (
                          <div className="flex-1 flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              maxLength={80}
                              value={editingCatValue}
                              onChange={(e) => setEditingCatValue(e.target.value)}
                              className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border btn-radius theme-surface"
                              style={{ borderColor: 'var(--brand-primary)' }}
                            />
                            <button
                              type="button"
                              disabled={categoryBusy}
                              onClick={() => handleSaveRenameCategory(idx)}
                              className="btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Enregistrer
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCatIdx(null);
                                setEditingCatValue('');
                              }}
                              className="px-2.5 py-1.5 border btn-radius cursor-pointer"
                              style={{ borderColor: 'var(--border-hairline)' }}
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="font-semibold text-sm truncate">{cat}</span>
                              <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                                {usageCount} doc(s)
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={categoryBusy}
                                onClick={() => {
                                  setEditingCatIdx(idx);
                                  setEditingCatValue(cat);
                                  setConfirmDeleteCatIdx(null);
                                }}
                                className="px-2.5 py-1 border btn-radius inline-flex items-center gap-1 cursor-pointer"
                                style={{ borderColor: 'var(--border-hairline)' }}
                              >
                                <Edit3 className="w-3 h-3" />
                                Modifier
                              </button>

                              {activeCategories.length > 1 &&
                                (isConfirmDelete ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={categoryBusy}
                                      onClick={() => handleDeleteCategory(idx)}
                                      className="px-2.5 py-1 border btn-radius bg-red-600 text-white font-semibold cursor-pointer"
                                      style={{ borderColor: '#DC2626' }}
                                    >
                                      Confirmer
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteCatIdx(null)}
                                      className="px-2 py-1 border btn-radius cursor-pointer"
                                      style={{ borderColor: 'var(--border-hairline)' }}
                                    >
                                      Annuler
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={categoryBusy}
                                    onClick={() => setConfirmDeleteCatIdx(idx)}
                                    className="px-2.5 py-1 border btn-radius text-red-600 inline-flex items-center gap-1 cursor-pointer"
                                    style={{ borderColor: 'var(--border-hairline)' }}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Supprimer
                                  </button>
                                ))}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PRICING & PAYMENT GATEWAYS */}
          {activeTab === 'payments_config' && (
            <div
              className="p-6 sm:p-8 border theme-surface card-radius space-y-8"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <h2 className="font-display text-3xl font-semibold">
                Tarification & Moyens de Paiement (Côte d’Ivoire & International)
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Pass Étudiant Mensuel (FCFA)</span>
                  <input
                    type="number"
                    min={0}
                    value={draft.studentMonthlyPriceXof}
                    onChange={(e) =>
                      updateDraft({ studentMonthlyPriceXof: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-sm border btn-radius theme-canvas font-mono-tabular"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Pass Chercheur Annuel (FCFA)</span>
                  <input
                    type="number"
                    min={0}
                    value={draft.researcherAnnualPriceXof}
                    onChange={(e) =>
                      updateDraft({ researcherAnnualPriceXof: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-sm border btn-radius theme-canvas font-mono-tabular"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Pass Institution Annuel (FCFA)</span>
                  <input
                    type="number"
                    min={0}
                    value={draft.institutionAnnualPriceXof}
                    onChange={(e) =>
                      updateDraft({ institutionAnnualPriceXof: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-sm border btn-radius theme-canvas font-mono-tabular"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>
              </div>

              <div
                className="space-y-4 pt-4 border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <h3 className="font-display text-2xl font-semibold">
                  Passerelles Mobile Money, Wave et Banque
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div
                    className="p-4 border btn-radius space-y-3"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <label className="flex items-center justify-between text-sm font-semibold cursor-pointer">
                      <span>Orange Money CI</span>
                      <input
                        type="checkbox"
                        checked={draft.enableOrangeMoney}
                        onChange={(e) => updateDraft({ enableOrangeMoney: e.target.checked })}
                      />
                    </label>
                    <input
                      type="text"
                      value={draft.orangeMerchantNumber}
                      onChange={(e) => updateDraft({ orangeMerchantNumber: e.target.value })}
                      placeholder="Numéro marchand Orange Money"
                      className="w-full px-3 py-2 text-xs border btn-radius theme-canvas font-mono-tabular"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                  </div>

                  <div
                    className="p-4 border btn-radius space-y-3"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <label className="flex items-center justify-between text-sm font-semibold cursor-pointer">
                      <span>MTN MoMo</span>
                      <input
                        type="checkbox"
                        checked={draft.enableMtnMomo}
                        onChange={(e) => updateDraft({ enableMtnMomo: e.target.checked })}
                      />
                    </label>
                    <input
                      type="text"
                      value={draft.mtnMerchantNumber}
                      onChange={(e) => updateDraft({ mtnMerchantNumber: e.target.value })}
                      placeholder="Numéro marchand MTN MoMo"
                      className="w-full px-3 py-2 text-xs border btn-radius theme-canvas font-mono-tabular"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                  </div>

                  <div
                    className="p-4 border btn-radius space-y-3"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <label className="flex items-center justify-between text-sm font-semibold cursor-pointer">
                      <span>Moov Money</span>
                      <input
                        type="checkbox"
                        checked={draft.enableMoovMoney}
                        onChange={(e) => updateDraft({ enableMoovMoney: e.target.checked })}
                      />
                    </label>
                    <input
                      type="text"
                      value={draft.moovMerchantNumber}
                      onChange={(e) => updateDraft({ moovMerchantNumber: e.target.value })}
                      placeholder="Numéro marchand Moov Money"
                      className="w-full px-3 py-2 text-xs border btn-radius theme-canvas font-mono-tabular"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                  </div>

                  <div
                    className="p-4 border btn-radius space-y-3"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <label className="flex items-center justify-between text-sm font-semibold cursor-pointer">
                      <span>Wave Mobile</span>
                      <input
                        type="checkbox"
                        checked={draft.enableWave}
                        onChange={(e) => updateDraft({ enableWave: e.target.checked })}
                      />
                    </label>
                    <input
                      type="text"
                      value={draft.waveMerchantNumber}
                      onChange={(e) => updateDraft({ waveMerchantNumber: e.target.value })}
                      placeholder="Numéro marchand Wave"
                      className="w-full px-3 py-2 text-xs border btn-radius theme-canvas font-mono-tabular"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </div>

                <div
                  className="p-4 border btn-radius space-y-3"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex flex-wrap items-center gap-6">
                    <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.enableBankTransfer}
                        onChange={(e) => updateDraft({ enableBankTransfer: e.target.checked })}
                      />
                      <span>Virement Bancaire</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.enableBankCard}
                        onChange={(e) => updateDraft({ enableBankCard: e.target.checked })}
                      />
                      <span>Carte Bancaire (Visa / Mastercard)</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={draft.bankName}
                      onChange={(e) => updateDraft({ bankName: e.target.value })}
                      placeholder="Nom de la banque & agence"
                      className="px-3 py-2 text-xs border btn-radius theme-canvas"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                    <input
                      type="text"
                      value={draft.bankIban}
                      onChange={(e) => updateDraft({ bankIban: e.target.value })}
                      placeholder="IBAN / RIB officiel"
                      className="px-3 py-2 text-xs border btn-radius theme-canvas font-mono-tabular"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: THESES MODERATION & CRUD */}
          {activeTab === 'theses' && (
            <div
              className="p-6 border theme-surface card-radius space-y-4"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-3xl font-semibold">
                  Gestion & Modération des Mémoires et Thèses
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditorMode('create');
                      setEditingThesis(null);
                      setEditorOpen(true);
                    }}
                    className="btn-primary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter un mémoire
                  </button>
                  {isSuperAdmin &&
                    (!confirmResetCatalog ? (
                      <button
                        type="button"
                        onClick={() => setConfirmResetCatalog(true)}
                        className="px-3 py-1.5 text-xs font-semibold border btn-radius inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Réinitialiser le fonds initial
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={resettingCatalog}
                          onClick={handleResetCatalogToSeed}
                          className="px-3 py-1.5 text-xs font-semibold border btn-radius bg-red-600 text-white cursor-pointer whitespace-nowrap"
                          style={{ borderColor: '#DC2626' }}
                        >
                          {resettingCatalog ? 'Réinitialisation...' : 'Confirmer réinitialisation'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetCatalog(false)}
                          className="px-2.5 py-1.5 text-xs border btn-radius cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          Annuler
                        </button>
                      </div>
                    ))}
                  <button
                    type="button"
                    onClick={handleExportThesesCsv}
                    className="px-3 py-1.5 text-xs font-semibold border btn-radius inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                </div>
              </div>

              {allTheses.length === 0 ? (
                <p className="text-sm py-6" style={{ color: 'var(--text-muted)' }}>
                  Aucun document dans Firestore pour le moment. Cliquez sur « Ajouter un mémoire »
                  ou « Publier le fonds initial » ci-dessus.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr
                        className="border-b uppercase tracking-wider"
                        style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
                      >
                        <th className="py-2.5 pr-3">Année</th>
                        <th className="py-2.5 pr-3">Titre & Auteur</th>
                        <th className="py-2.5 pr-3">Catégorie / Pays</th>
                        <th className="py-2.5 pr-3">Accès fichier</th>
                        <th className="py-2.5 pr-3">Statut</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                      {allTheses.map((t) => {
                        const isConfirmingDel = confirmDeleteThesisId === t.id;
                        const effectiveRequiredPlan = resolveThesisRequiredPlan(t);
                        return (
                          <tr key={t.id} style={{ borderColor: 'var(--border-hairline)' }}>
                            <td className="py-3 pr-3 font-mono-tabular">{t.defenseYear}</td>
                            <td className="py-3 pr-3 max-w-xs">
                              <p className="font-semibold truncate">{t.title}</p>
                              <p style={{ color: 'var(--text-muted)' }}>
                                {t.authorName} · {t.type}
                              </p>
                            </td>
                            <td className="py-3 pr-3">
                              <p className="font-medium">{t.discipline}</p>
                              <p style={{ color: 'var(--text-muted)' }}>{t.country}</p>
                            </td>
                            <td className="py-3 pr-3">
                              <select
                                value={effectiveRequiredPlan}
                                onChange={(e) =>
                                  updateThesisAdmin(t.id, {
                                    requiredPlan: e.target.value as PlanId,
                                  })
                                }
                                aria-label={`Niveau d'abonnement requis pour ${t.title}`}
                                className="px-2 py-1 text-xs border btn-radius theme-canvas cursor-pointer"
                                style={{ borderColor: 'var(--border-hairline)' }}
                              >
                                <option value="none">Accès Libre</option>
                                <option value="student_monthly">Pass Étudiant</option>
                                <option value="researcher_annual">Pass Chercheur</option>
                                <option value="institution">Pass Institution</option>
                              </select>
                            </td>
                            <td className="py-3 pr-3 font-semibold">
                              {t.status === 'approved'
                                ? 'Publié'
                                : t.status === 'pending'
                                ? 'En attente'
                                : 'Refusé'}
                            </td>
                            <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditorMode('edit');
                                  setEditingThesis(t);
                                  setEditorOpen(true);
                                }}
                                className="px-2.5 py-1 border btn-radius inline-flex items-center gap-1 cursor-pointer"
                                style={{ borderColor: 'var(--border-hairline)' }}
                              >
                                <Edit3 className="w-3 h-3" />
                                Modifier
                              </button>
                              {t.status !== 'approved' && (
                                <button
                                  type="button"
                                  onClick={() => updateThesisAdmin(t.id, { status: 'approved' })}
                                  className="px-2.5 py-1 border btn-radius text-emerald-700 cursor-pointer"
                                  style={{ borderColor: 'var(--border-hairline)' }}
                                >
                                  Approuver
                                </button>
                              )}
                              {t.status !== 'rejected' && (
                                <button
                                  type="button"
                                  onClick={() => updateThesisAdmin(t.id, { status: 'rejected' })}
                                  className="px-2.5 py-1 border btn-radius text-amber-700 cursor-pointer"
                                  style={{ borderColor: 'var(--border-hairline)' }}
                                >
                                  Refuser
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => updateThesisAdmin(t.id, { isFeatured: !t.isFeatured })}
                                className="px-2.5 py-1 border btn-radius cursor-pointer"
                                style={{ borderColor: 'var(--border-hairline)' }}
                              >
                                {t.isFeatured ? 'Retirer Une' : 'Une'}
                              </button>
                              {isConfirmingDel ? (
                                <span className="inline-flex items-center gap-1 align-middle">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await deleteThesisAdmin(t.id);
                                      setConfirmDeleteThesisId(null);
                                      setBannerMsg({
                                        kind: 'ok',
                                        text: `Notice « ${t.title} » supprimée.`,
                                      });
                                    }}
                                    className="px-2 py-1 border btn-radius bg-red-600 text-white font-semibold cursor-pointer"
                                    style={{ borderColor: '#DC2626' }}
                                  >
                                    Confirmer
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteThesisId(null)}
                                    className="px-2 py-1 border btn-radius cursor-pointer"
                                    style={{ borderColor: 'var(--border-hairline)' }}
                                  >
                                    Annuler
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteThesisId(t.id)}
                                  className="p-1.5 text-red-600 cursor-pointer inline-flex align-middle"
                                  aria-label="Supprimer ce mémoire"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: PAYMENTS & USERS (Super Admin scope) */}
          {activeTab === 'transactions' && (
            <div className="space-y-6">
              {!isSuperAdmin ? (
                <div
                  className="p-8 border theme-surface card-radius space-y-3"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-center gap-2">
                    <Lock className="w-5 h-5" style={{ color: 'var(--brand-accent)' }} />
                    <h2 className="font-display text-3xl font-semibold">
                      Transactions & Annuaire réservés au Super Admin
                    </h2>
                  </div>
                  <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                    Pour protéger la confidentialité des chercheurs et des justificatifs financiers,
                    la liste complète des paiements et profils est réservée au Super Administrateur (
                    {BOOTSTRAP_ADMIN_EMAIL}).
                  </p>
                </div>
              ) : (
                <>
                  <div
                    className="p-6 border theme-surface card-radius space-y-4"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="font-display text-3xl font-semibold">
                        Validation des paiements Mobile Money, Wave & Banque
                      </h2>
                      <button
                        type="button"
                        onClick={handleExportPaymentsCsv}
                        className="px-3 py-1.5 text-xs font-semibold border btn-radius inline-flex items-center gap-1.5 cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        Exporter CSV
                      </button>
                    </div>
                    {allPayments.length === 0 ? (
                      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                        Aucune transaction soumise pour le moment.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr
                              className="border-b uppercase tracking-wider"
                              style={{
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              <th className="py-2.5 pr-3">Chercheur</th>
                              <th className="py-2.5 pr-3">Canal & Réf.</th>
                              <th className="py-2.5 pr-3">Formule</th>
                              <th className="py-2.5 pr-3 text-right">Montant</th>
                              <th className="py-2.5 pr-3">Statut</th>
                              <th className="py-2.5 text-right">Décision</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                            {allPayments.map((p) => (
                              <tr key={p.id} style={{ borderColor: 'var(--border-hairline)' }}>
                                <td className="py-3 pr-3">
                                  <p className="font-semibold">{p.userName}</p>
                                  <p style={{ color: 'var(--text-muted)' }}>{p.userEmail}</p>
                                </td>
                                <td className="py-3 pr-3">
                                  <p className="uppercase font-medium">
                                    {p.method.replace('_', ' ')}
                                  </p>
                                  <p className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                                    {p.referenceCode} · {p.phoneOrAccount}
                                  </p>
                                </td>
                                <td className="py-3 pr-3">{p.planLabel}</td>
                                <td className="py-3 pr-3 text-right font-mono-tabular">
                                  {formatAmount(p.amountXof, 'XOF')}
                                </td>
                                <td className="py-3 pr-3 font-semibold">
                                  {p.status === 'verified'
                                    ? 'Validé'
                                    : p.status === 'pending'
                                    ? 'En attente'
                                    : 'Refusé'}
                                </td>
                                <td className="py-3 text-right whitespace-nowrap space-x-2">
                                  {p.status !== 'verified' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        verifyPaymentAdmin(
                                          p,
                                          'verified',
                                          'Validé par administration'
                                        )
                                      }
                                      className="px-2.5 py-1 border btn-radius text-emerald-700 font-semibold cursor-pointer"
                                      style={{ borderColor: 'var(--border-hairline)' }}
                                    >
                                      Valider & Activer
                                    </button>
                                  )}
                                  {p.status !== 'rejected' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        verifyPaymentAdmin(p, 'rejected', 'Référence non trouvée')
                                      }
                                      className="px-2.5 py-1 border btn-radius text-red-600 cursor-pointer"
                                      style={{ borderColor: 'var(--border-hairline)' }}
                                    >
                                      Refuser
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div
                    className="p-6 border theme-surface card-radius space-y-4"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
                      <h3 className="font-display text-2xl font-semibold">
                        Répertoire des chercheurs inscrits ({allUsers.length})
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr
                            className="border-b uppercase tracking-wider"
                            style={{
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            <th className="py-2.5 pr-3">Chercheur</th>
                            <th className="py-2.5 pr-3">Pays & Université</th>
                            <th className="py-2.5 pr-3">Abonnement</th>
                            <th className="py-2.5 text-right">Action directe</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                          {allUsers.map((u) => {
                            const selectedUserPlan: PaidPlanId =
                              userPlanDrafts[u.uid] ||
                              (u.subscriptionPlan !== 'none'
                                ? u.subscriptionPlan
                                : 'student_monthly');
                            return (
                              <tr key={u.uid} style={{ borderColor: 'var(--border-hairline)' }}>
                                <td className="py-3 pr-3">
                                  <p className="font-semibold">{u.displayName}</p>
                                  <p style={{ color: 'var(--text-muted)' }}>{u.email}</p>
                                </td>
                                <td className="py-3 pr-3">
                                  {u.country} · {u.university || 'Non précisée'}
                                </td>
                                <td className="py-3 pr-3 font-semibold">
                                  {u.subscriptionStatus} ({PLAN_SHORT_LABELS[u.subscriptionPlan || 'none']})
                                </td>
                                <td className="py-3 text-right whitespace-nowrap space-x-2">
                                  <select
                                    value={selectedUserPlan}
                                    onChange={(e) =>
                                      setUserPlanDrafts((prev) => ({
                                        ...prev,
                                        [u.uid]: e.target.value as PaidPlanId,
                                      }))
                                    }
                                    aria-label={`Choisir la formule d'abonnement pour ${u.displayName}`}
                                    className="px-2 py-1 text-xs border btn-radius theme-canvas cursor-pointer"
                                    style={{ borderColor: 'var(--border-hairline)' }}
                                  >
                                    <option value="student_monthly">Pass Étudiant</option>
                                    <option value="researcher_annual">Pass Chercheur</option>
                                    <option value="institution">Pass Institution</option>
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateUserSubscriptionAdmin(
                                        u.uid,
                                        'active',
                                        selectedUserPlan,
                                        '2027-12-31'
                                      )
                                    }
                                    className="px-2.5 py-1 border btn-radius cursor-pointer font-semibold"
                                    style={{
                                      borderColor: 'var(--border-hairline)',
                                      color: 'var(--brand-primary)',
                                    }}
                                  >
                                    {u.subscriptionStatus === 'active' ? 'Mettre à jour' : 'Activer'}
                                  </button>
                                  {u.subscriptionStatus === 'active' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateUserSubscriptionAdmin(u.uid, 'free', 'none', '')
                                      }
                                      className="px-2.5 py-1 border btn-radius text-red-600 cursor-pointer"
                                      style={{ borderColor: 'var(--border-hairline)' }}
                                    >
                                      Suspendre
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <ThesisEditorModal
        open={editorOpen}
        mode={editorMode}
        initialThesis={editingThesis}
        categoriesList={activeCategories}
        defaultCountry={draft.defaultCountry}
        defaultAuthorName={user.displayName || ''}
        showAdminFields={true}
        onClose={() => {
          setEditorOpen(false);
          setEditingThesis(null);
        }}
        onSubmit={handleThesisEditorSubmit}
      />
    </div>
  );
}
