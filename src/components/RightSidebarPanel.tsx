import { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowDownWideNarrow,
  ArrowRight,
  ArrowUpDown,
  ArrowUpNarrowWide,
  Bookmark as BookmarkIcon,
  Building2,
  CalendarRange,
  Check,
  CreditCard,
  Download,
  FileSpreadsheet,
  GraduationCap,
  HelpCircle,
  KeyRound,
  Landmark,
  Lock,
  LogIn,
  Moon,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  Unlock,
  Upload,
  UserCircle2,
  UserSearch,
  X,
} from 'lucide-react';
import {
  COLOR_THEMES,
  GENERATIONS_META,
  INSTITUTION_SHORT,
} from '../constants/themes';
import {
  AppView,
  ColorThemePreset,
  CurrencyCode,
  GenerationKey,
  PlanId,
  PlatformSettings,
  SortOption,
  Thesis,
  UserProfile,
} from '../types';
import {
  PLAN_SHORT_LABELS,
  checkThesisFileAccess,
  getUserEffectivePlan,
  isSubscriptionExpired,
  resolveThesisRequiredPlan,
} from '../utils/accessControl';
import { AccessFilterOption, exportThesesToCsv } from '../utils/thesisFilter';
import { RightSidebarFaq } from './RightSidebarFaq';

export type { AccessFilterOption };

interface RightSidebarPanelProps {
  theses: Thesis[];
  filteredTheses: Thesis[];
  settings: PlatformSettings;
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenThesis: (thesis: Thesis) => void;
  bookmarkedTheses: Thesis[];
  onOpenBookmarksDrawer: () => void;
  selectedAccess: AccessFilterOption;
  onSelectAccess: (access: AccessFilterOption) => void;
  selectedType: string;
  onSelectType: (type: string) => void;
  selectedUniversity: string;
  onSelectUniversity: (uni: string) => void;
  selectedGeneration: 'all' | GenerationKey;
  onSelectGeneration: (gen: 'all' | GenerationKey) => void;
  selectedAuthor: string;
  onSelectAuthor: (author: string) => void;
  sortBy: SortOption;
  onSelectSortBy: (sort: SortOption) => void;
  onlySaved: boolean;
  onToggleOnlySaved: () => void;
  activeFiltersCount: number;
  onResetAllFilters: () => void;
  activeThemeId: string;
  onSelectTheme: (theme: ColorThemePreset) => void;
  hasLocalOverride: boolean;
  onResetTheme: () => void;
  isDarkTheme: boolean;
  onToggleLightDark: () => void;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  onGoogleLogin: () => void;
  authBusy: boolean;
}

const DEGREE_FILTERS: { value: string; shortLabel: string }[] = [
  { value: 'Thèse de Doctorat', shortLabel: 'Thèse de Doctorat' },
  { value: 'Mémoire de Master', shortLabel: 'Mémoire de Master' },
  { value: 'Mémoire de Licence', shortLabel: 'Mémoire de Licence' },
  { value: "Rapport d'Ingénieur", shortLabel: "Rapport d'Ingénieur" },
];

const QUICK_THEME_IDS = ['eburnie', 'lapis', 'grand_bassam', 'obsidienne'];

export function RightSidebarPanel({
  theses,
  filteredTheses,
  settings,
  user,
  userProfile,
  isAdmin,
  isSuperAdmin,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onOpenThesis,
  bookmarkedTheses,
  onOpenBookmarksDrawer,
  selectedAccess,
  onSelectAccess,
  selectedType,
  onSelectType,
  selectedUniversity,
  onSelectUniversity,
  selectedGeneration,
  onSelectGeneration,
  selectedAuthor,
  onSelectAuthor,
  sortBy,
  onSelectSortBy,
  onlySaved,
  onToggleOnlySaved,
  activeFiltersCount,
  onResetAllFilters,
  activeThemeId,
  onSelectTheme,
  hasLocalOverride,
  onResetTheme,
  isDarkTheme,
  onToggleLightDark,
  currency,
  onCurrencyChange,
  onGoogleLogin,
  authBusy,
}: RightSidebarPanelProps) {
  const [highlightTab, setHighlightTab] = useState<'featured' | 'popular'>('featured');
  const [csvExportedFeedback, setCsvExportedFeedback] = useState(false);

  const handleExportCsv = () => {
    if (filteredTheses.length === 0) return;
    exportThesesToCsv(filteredTheses);
    setCsvExportedFeedback(true);
    setTimeout(() => setCsvExportedFeedback(false), 2200);
  };

  const accessSummary = useMemo(() => {
    let unlockedCount = 0;
    const planCounts: Record<PlanId, number> = {
      none: 0,
      student_monthly: 0,
      researcher_annual: 0,
      institution: 0,
    };

    for (const t of theses) {
      const req = resolveThesisRequiredPlan(t);
      planCounts[req] = (planCounts[req] || 0) + 1;
      const decision = checkThesisFileAccess({
        thesis: t,
        user,
        userProfile,
        isAdmin,
        settings,
      });
      if (decision.canAccess) unlockedCount++;
    }

    return { unlockedCount, planCounts };
  }, [theses, user, userProfile, isAdmin, settings]);

  const degreeCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of theses) {
      map.set(t.type, (map.get(t.type) || 0) + 1);
    }
    return map;
  }, [theses]);

  const generationCounts = useMemo(() => {
    const map = new Map<GenerationKey, number>();
    for (const t of theses) {
      map.set(t.generation, (map.get(t.generation) || 0) + 1);
    }
    return map;
  }, [theses]);

  const topUniversities = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of theses) {
      if (!t.university) continue;
      map.set(t.university, (map.get(t.university) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'))
      .slice(0, 5);
  }, [theses]);

  const filteredAuthors = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of theses) {
      const name = (t.authorName || '').trim();
      if (!name) continue;
      map.set(name, (map.get(name) || 0) + 1);
    }
    const q = selectedAuthor.trim().toLowerCase();
    return Array.from(map.entries())
      .filter(([name]) => !q || name.toLowerCase().includes(q))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'))
      .slice(0, 6);
  }, [theses, selectedAuthor]);

  const highlightedTheses = useMemo(() => {
    const list = [...theses];
    if (highlightTab === 'popular') {
      return list.sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0)).slice(0, 4);
    }
    return list
      .sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return (b.defenseYear || 0) - (a.defenseYear || 0);
      })
      .slice(0, 4);
  }, [theses, highlightTab]);

  const quickThemes = useMemo(
    () =>
      QUICK_THEME_IDS.map((id) => COLOR_THEMES.find((t) => t.id === id)).filter(
        (t): t is ColorThemePreset => Boolean(t)
      ),
    []
  );

  const effectivePlan = getUserEffectivePlan(userProfile);
  const expired = isSubscriptionExpired(userProfile);

  const accountTierLabel = isSuperAdmin
    ? 'Super Administrateur'
    : isAdmin
    ? 'Administrateur'
    : user
    ? expired
      ? 'Abonnement expiré'
      : userProfile?.subscriptionStatus === 'pending'
      ? 'Paiement en attente'
      : effectivePlan !== 'none'
      ? PLAN_SHORT_LABELS[effectivePlan]
      : 'Compte Gratuit'
    : 'Visiteur non connecté';

  const unlockPercent =
    theses.length > 0 ? Math.round((accessSummary.unlockedCount / theses.length) * 100) : 0;

  const applyCatalogAction = (fn: () => void) => {
    fn();
    onNavigate('catalog');
    onCloseMobile();
  };

  const renderPanelBody = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    if (isCompact) {
      return (
        <div className="flex flex-col h-full items-center py-3 justify-between">
          <div className="flex flex-col items-center gap-2 w-full px-1.5">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              aria-label="Déplier le menu latéral droit"
              title="Déplier le panneau droit"
            >
              <PanelRightOpen className="w-4 h-4" />
            </button>

            <div className="w-6 border-t my-1" style={{ borderColor: 'var(--border-hairline)' }} />

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--brand-primary)' }}
              title="Mon Profil"
              aria-label="Mon Profil"
            >
              <UserCircle2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('subscription')}
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--brand-primary)' }}
              title={`Statut d'accès : ${accountTierLabel} (${accessSummary.unlockedCount}/${theses.length})`}
              aria-label="Statut d'accès et abonnement"
            >
              <KeyRound className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => applyCatalogAction(() => onSelectAccess(selectedAccess === 'unlocked' ? 'all' : 'unlocked'))}
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer"
              style={{
                borderColor: selectedAccess === 'unlocked' ? 'var(--brand-primary)' : 'var(--border-hairline)',
                backgroundColor: selectedAccess === 'unlocked' ? 'var(--brand-primary)' : 'transparent',
                color: selectedAccess === 'unlocked' ? 'var(--brand-on-primary)' : 'var(--text-primary)',
              }}
              title="Filtrer les fichiers débloqués pour mon compte"
              aria-label="Filtrer les fichiers débloqués"
            >
              <Unlock className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() =>
                applyCatalogAction(() =>
                  onSelectSortBy(sortBy === 'recent' ? 'oldest' : 'recent')
                )
              }
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer"
              style={{
                borderColor: sortBy === 'oldest' ? 'var(--brand-primary)' : 'var(--border-hairline)',
                backgroundColor: sortBy === 'oldest' ? 'var(--brand-primary)' : 'transparent',
                color: sortBy === 'oldest' ? 'var(--brand-on-primary)' : 'var(--text-primary)',
              }}
              title={
                sortBy === 'recent'
                  ? 'Tri actuel : Plus récents (cliquer pour Plus anciens)'
                  : 'Basculer le tri par date (Plus récents / Plus anciens)'
              }
              aria-label="Basculer le tri par date de publication"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredTheses.length === 0}
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer disabled:opacity-40"
              style={{
                borderColor: csvExportedFeedback ? 'var(--brand-primary)' : 'var(--border-hairline)',
                color: 'var(--brand-primary)',
              }}
              title={`Exporter la liste filtrée en CSV (${filteredTheses.length})`}
              aria-label="Exporter les thèses filtrées en CSV"
            >
              {csvExportedFeedback ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenBookmarksDrawer}
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              title={`Mes favoris (${bookmarkedTheses.length})`}
              aria-label="Ouvrir mes favoris"
            >
              <BookmarkIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('summaries')}
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              title="Tableau de bord Résumés & Détails"
              aria-label="Tableau de bord Résumés"
            >
              <FileSpreadsheet className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('deposit')}
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--brand-accent)' }}
              title="Déposer un mémoire"
              aria-label="Déposer un mémoire"
            >
              <Upload className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleLightDark}
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              title={isDarkTheme ? 'Mode clair' : 'Mode sombre'}
              aria-label="Basculer clair/sombre"
            >
              {isDarkTheme ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleCollapse();
                setTimeout(() => {
                  document.getElementById('right-sidebar-faq')?.scrollIntoView({ behavior: 'smooth' });
                }, 60);
              }}
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--brand-primary)' }}
              title="FAQ Abonnements & Accès"
              aria-label="Ouvrir la FAQ des abonnements"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={onResetAllFilters}
              className="w-10 h-10 border btn-radius flex items-center justify-center cursor-pointer"
              style={{ borderColor: 'var(--brand-accent)', color: 'var(--brand-accent)' }}
              title={`Réinitialiser ${activeFiltersCount} filtre(s)`}
              aria-label="Réinitialiser les filtres"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col h-full">
        {/* Top Header of Right Lateral Menu */}
        <div
          className="h-16 px-4 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="min-w-0">
            <p className="font-display text-lg font-semibold leading-tight truncate">
              Repères & Accès
            </p>
            <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
              Filtres rapides & sélection documentaire
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={onResetAllFilters}
                className="px-2 py-1 text-[11px] font-medium border btn-radius inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent)',
                }}
                title="Réinitialiser tous les filtres"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{activeFiltersCount}</span>
              </button>
            )}
            {isMobileDrawer ? (
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1.5 border btn-radius cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
                aria-label="Fermer le panneau droit"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="p-1.5 border btn-radius cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
                aria-label="Réduire le menu latéral droit"
                title="Réduire le panneau droit"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Content of Right Lateral Menu */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* 1. Statut Abonnement & Quota Fichiers Débloqués */}
          <section
            className="p-3.5 border card-radius space-y-3 theme-canvas"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p
                  className="text-[10px] font-semibold uppercase tracking-widest"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Statut d’accès aux fichiers
                </p>
                <p className="text-sm font-semibold truncate mt-0.5">{accountTierLabel}</p>
              </div>
              <ShieldCheck
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--brand-primary)' }}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Fichiers accessibles</span>
                <span className="font-mono-tabular font-semibold">
                  {accessSummary.unlockedCount} / {theses.length} ({unlockPercent}%)
                </span>
              </div>
              <div
                className="h-1.5 w-full overflow-hidden btn-radius"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${unlockPercent}%`,
                    backgroundColor: 'var(--brand-primary)',
                  }}
                />
              </div>
              {userProfile?.subscriptionExpiresAt && userProfile.subscriptionStatus === 'active' && (
                <p className="text-[11px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  Validité jusqu’au {userProfile.subscriptionExpiresAt}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              {!user ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onGoogleLogin}
                  className="flex-1 btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{authBusy ? 'Connexion...' : 'Connexion Google'}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('profile');
                      onCloseMobile();
                    }}
                    className="px-2.5 py-1.5 text-xs font-semibold border btn-radius inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <UserCircle2 className="w-3.5 h-3.5" />
                    <span>Mon Profil</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('subscription');
                      onCloseMobile();
                    }}
                    className="flex-1 btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Gérer mon Pass</span>
                  </button>
                </>
              )}
            </div>
          </section>

          {/* 1b. Trier par Date de Publication */}
          <section
            className="pt-4 border-t space-y-2"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between">
              <h3
                className="text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                Tri par publication
              </h3>
              {sortBy !== 'recent' && (
                <button
                  type="button"
                  onClick={() => applyCatalogAction(() => onSelectSortBy('recent'))}
                  className="text-[11px] underline cursor-pointer"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Défaut
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => applyCatalogAction(() => onSelectSortBy('recent'))}
                className="px-2.5 py-2 border btn-radius flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: sortBy === 'recent' ? 'var(--brand-primary)' : 'var(--bg-canvas)',
                  borderColor: sortBy === 'recent' ? 'var(--brand-primary)' : 'var(--border-hairline)',
                  color: sortBy === 'recent' ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                }}
              >
                <ArrowDownWideNarrow className="w-3.5 h-3.5 shrink-0" />
                <span>Plus récents</span>
              </button>
              <button
                type="button"
                onClick={() => applyCatalogAction(() => onSelectSortBy('oldest'))}
                className="px-2.5 py-2 border btn-radius flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: sortBy === 'oldest' ? 'var(--brand-primary)' : 'var(--bg-canvas)',
                  borderColor: sortBy === 'oldest' ? 'var(--brand-primary)' : 'var(--border-hairline)',
                  color: sortBy === 'oldest' ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                }}
              >
                <ArrowUpNarrowWide className="w-3.5 h-3.5 shrink-0" />
                <span>Plus anciens</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => applyCatalogAction(() => onSelectSortBy('popular'))}
                className="px-2.5 py-1.5 border btn-radius text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: sortBy === 'popular' ? 'var(--brand-primary)' : 'transparent',
                  borderColor: sortBy === 'popular' ? 'var(--brand-primary)' : 'var(--border-hairline)',
                  color: sortBy === 'popular' ? 'var(--brand-on-primary)' : 'var(--text-muted)',
                }}
              >
                Plus consultés
              </button>
              <button
                type="button"
                onClick={() => applyCatalogAction(() => onSelectSortBy('title'))}
                className="px-2.5 py-1.5 border btn-radius text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: sortBy === 'title' ? 'var(--brand-primary)' : 'transparent',
                  borderColor: sortBy === 'title' ? 'var(--brand-primary)' : 'var(--border-hairline)',
                  color: sortBy === 'title' ? 'var(--brand-on-primary)' : 'var(--text-muted)',
                }}
              >
                Titre (A–Z)
              </button>
            </div>

            <button
              type="button"
              disabled={filteredTheses.length === 0}
              onClick={handleExportCsv}
              className="w-full px-3 py-2 border btn-radius flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors disabled:opacity-45"
              style={{
                backgroundColor: csvExportedFeedback ? 'var(--brand-primary)' : 'var(--bg-subtle)',
                borderColor: csvExportedFeedback ? 'var(--brand-primary)' : 'var(--border-hairline)',
                color: csvExportedFeedback ? 'var(--brand-on-primary)' : 'var(--text-primary)',
              }}
              title="Télécharger la sélection filtrée au format CSV (Excel / LibreOffice)"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                {csvExportedFeedback ? (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Download className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--brand-primary)' }} />
                )}
                <span>
                  {csvExportedFeedback ? 'Export CSV téléchargé' : 'Exporter la liste (CSV)'}
                </span>
              </span>
              <span className="font-mono-tabular text-[11px] shrink-0 opacity-85">
                {filteredTheses.length}
              </span>
            </button>
          </section>

          {/* 2. Filtrer par Accès & Abonnement */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3
                className="text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                <KeyRound className="w-3.5 h-3.5" />
                Niveau d’abonnement
              </h3>
              {selectedAccess !== 'all' && (
                <button
                  type="button"
                  onClick={() => applyCatalogAction(() => onSelectAccess('all'))}
                  className="text-[11px] underline cursor-pointer"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Tous
                </button>
              )}
            </div>

            <div className="space-y-1">
              {(
                [
                  { id: 'all', label: 'Tous les fichiers', count: theses.length },
                  {
                    id: 'unlocked',
                    label: 'Débloqués pour mon compte',
                    count: accessSummary.unlockedCount,
                  },
                  {
                    id: 'none',
                    label: 'Accès Libre (Gratuit)',
                    count: accessSummary.planCounts.none,
                  },
                  {
                    id: 'student_monthly',
                    label: 'Pass Étudiant',
                    count: accessSummary.planCounts.student_monthly,
                  },
                  {
                    id: 'researcher_annual',
                    label: 'Pass Chercheur',
                    count: accessSummary.planCounts.researcher_annual,
                  },
                  {
                    id: 'institution',
                    label: 'Pass Institution',
                    count: accessSummary.planCounts.institution,
                  },
                ] as { id: AccessFilterOption; label: string; count: number }[]
              ).map((opt) => {
                const active = selectedAccess === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      applyCatalogAction(() =>
                        onSelectAccess(active && opt.id !== 'all' ? 'all' : opt.id)
                      )
                    }
                    className="w-full px-3 py-1.5 border btn-radius flex items-center justify-between gap-2 text-xs font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                      borderColor: active ? 'var(--brand-primary)' : 'var(--border-hairline)',
                      color: active ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                    }}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="font-mono-tabular text-[11px] shrink-0 opacity-85">
                      {opt.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Filtrer par Niveau de Diplôme */}
          <section
            className="pt-4 border-t space-y-2"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between">
              <h3
                className="text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Niveaux de diplôme
              </h3>
              {selectedType !== 'all' && (
                <button
                  type="button"
                  onClick={() => applyCatalogAction(() => onSelectType('all'))}
                  className="text-[11px] underline cursor-pointer"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Tous
                </button>
              )}
            </div>

            <div className="space-y-1">
              {DEGREE_FILTERS.map((deg) => {
                const active = selectedType === deg.value;
                const count = degreeCounts.get(deg.value) || 0;
                return (
                  <button
                    key={deg.value}
                    type="button"
                    onClick={() =>
                      applyCatalogAction(() => onSelectType(active ? 'all' : deg.value))
                    }
                    className="w-full px-3 py-1.5 border btn-radius flex items-center justify-between gap-2 text-xs font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                      borderColor: active ? 'var(--brand-primary)' : 'var(--border-hairline)',
                      color: active ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                    }}
                  >
                    <span className="truncate">{deg.shortLabel}</span>
                    <span className="font-mono-tabular text-[11px] shrink-0 opacity-85">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Repères par Génération (1990–2026) */}
          <section
            className="pt-4 border-t space-y-2"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between">
              <h3
                className="text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                <CalendarRange className="w-3.5 h-3.5" />
                Périodes (1990–2026)
              </h3>
              <button
                type="button"
                onClick={() => {
                  onNavigate('generations');
                  onCloseMobile();
                }}
                className="text-[11px] font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
                style={{ color: 'var(--brand-primary)' }}
              >
                <span>Explorer</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(GENERATIONS_META) as GenerationKey[]).map((gen) => {
                const active = selectedGeneration === gen;
                const count = generationCounts.get(gen) || 0;
                return (
                  <button
                    key={gen}
                    type="button"
                    onClick={() =>
                      applyCatalogAction(() => onSelectGeneration(active ? 'all' : gen))
                    }
                    className="px-2.5 py-2 border btn-radius text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-canvas)',
                      borderColor: active ? 'var(--brand-primary)' : 'var(--border-hairline)',
                      color: active ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                    }}
                  >
                    <span className="block font-mono-tabular text-xs font-semibold">
                      {gen}
                    </span>
                    <span className="block text-[10px] opacity-80 font-mono-tabular">
                      {count} {count > 1 ? 'notices' : 'notice'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5. Sélection À la Une & Les Plus Consultés */}
          <section
            className="pt-4 border-t space-y-2.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3
                className="text-[11px] font-semibold uppercase tracking-widest"
                style={{ color: 'var(--text-muted)' }}
              >
                Sélection du fonds
              </h3>
              <div
                className="flex items-center border btn-radius overflow-hidden text-[11px]"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <button
                  type="button"
                  onClick={() => setHighlightTab('featured')}
                  className="px-2 py-0.5 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor:
                      highlightTab === 'featured' ? 'var(--brand-primary)' : 'transparent',
                    color:
                      highlightTab === 'featured'
                        ? 'var(--brand-on-primary)'
                        : 'var(--text-muted)',
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>À la une</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHighlightTab('popular')}
                  className="px-2 py-0.5 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor:
                      highlightTab === 'popular' ? 'var(--brand-primary)' : 'transparent',
                    color:
                      highlightTab === 'popular'
                        ? 'var(--brand-on-primary)'
                        : 'var(--text-muted)',
                  }}
                >
                  <TrendingUp className="w-3 h-3" />
                  <span>Plus lus</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {highlightedTheses.map((item) => {
                const access = checkThesisFileAccess({
                  thesis: item,
                  user,
                  userProfile,
                  isAdmin,
                  settings,
                });
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onOpenThesis(item);
                      onCloseMobile();
                    }}
                    className="w-full text-left p-2.5 border btn-radius theme-canvas hover:opacity-90 cursor-pointer space-y-1 transition-colors"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div
                      className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span>
                        {item.defenseYear} · {(item.viewsCount || 0).toLocaleString('fr-FR')} vues
                      </span>
                      <span
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{
                          color: access.canAccess ? 'var(--brand-primary)' : 'var(--brand-accent)',
                        }}
                      >
                        {access.canAccess ? (
                          <Unlock className="w-3 h-3" />
                        ) : (
                          <Lock className="w-3 h-3" />
                        )}
                        {PLAN_SHORT_LABELS[access.requiredPlan]}
                      </span>
                    </div>
                    <p className="text-xs font-semibold leading-snug line-clamp-2">
                      {item.title}
                    </p>
                    <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                      {item.authorName}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 6. Universités Contributrices */}
          {topUniversities.length > 0 && (
            <section
              className="pt-4 border-t space-y-2"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between">
                <h3
                  className="text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  Universités d’origine
                </h3>
                {selectedUniversity !== 'all' && (
                  <button
                    type="button"
                    onClick={() => applyCatalogAction(() => onSelectUniversity('all'))}
                    className="text-[11px] underline cursor-pointer"
                    style={{ color: 'var(--brand-primary)' }}
                  >
                    Toutes
                  </button>
                )}
              </div>

              <div className="space-y-1">
                {topUniversities.map(([uni, count]) => {
                  const active = selectedUniversity === uni;
                  return (
                    <button
                      key={uni}
                      type="button"
                      onClick={() =>
                        applyCatalogAction(() => onSelectUniversity(active ? 'all' : uni))
                      }
                      className="w-full px-3 py-1.5 border btn-radius flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                        borderColor: active ? 'var(--brand-primary)' : 'var(--border-hairline)',
                        color: active ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                      }}
                    >
                      <span className="truncate text-left">{uni}</span>
                      <span className="font-mono-tabular text-[11px] shrink-0 opacity-85">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 6b. Filtrer par Nom d'Auteur */}
          <section
            className="pt-4 border-t space-y-2.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between">
              <h3
                className="text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                <UserSearch className="w-3.5 h-3.5" />
                Filtrer par auteur
              </h3>
              {selectedAuthor.trim() !== '' && (
                <button
                  type="button"
                  onClick={() => applyCatalogAction(() => onSelectAuthor(''))}
                  className="text-[11px] underline cursor-pointer"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Effacer
                </button>
              )}
            </div>

            <div
              className="flex items-center gap-2 px-2.5 py-1.5 border btn-radius theme-canvas"
              style={{ borderColor: selectedAuthor.trim() ? 'var(--brand-primary)' : 'var(--border-hairline)' }}
            >
              <input
                type="text"
                value={selectedAuthor}
                onChange={(e) => {
                  onSelectAuthor(e.target.value);
                  onNavigate('catalog');
                }}
                placeholder="Nom d'un chercheur ou auteur..."
                className="w-full bg-transparent text-xs focus:outline-none"
                style={{ color: 'var(--text-primary)' }}
                aria-label="Filtrer par nom d'auteur"
              />
              {selectedAuthor && (
                <button
                  type="button"
                  onClick={() => onSelectAuthor('')}
                  className="cursor-pointer shrink-0"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Effacer le filtre auteur"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {filteredAuthors.length > 0 ? (
              <div className="space-y-1 max-h-[168px] overflow-y-auto">
                {filteredAuthors.map(([authorName, count]) => {
                  const active =
                    selectedAuthor.trim().toLowerCase() === authorName.toLowerCase();
                  return (
                    <button
                      key={authorName}
                      type="button"
                      onClick={() =>
                        applyCatalogAction(() => onSelectAuthor(active ? '' : authorName))
                      }
                      className="w-full px-3 py-1.5 border btn-radius flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                        borderColor: active ? 'var(--brand-primary)' : 'var(--border-hairline)',
                        color: active ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                      }}
                    >
                      <span className="truncate text-left">{authorName}</span>
                      <span className="font-mono-tabular text-[11px] shrink-0 opacity-85">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Aucun auteur ne correspond à cette saisie.
              </p>
            )}
          </section>

          {/* 7. Mes Favoris Récents */}
          <section
            className="pt-4 border-t space-y-2"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between">
              <h3
                className="text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                <BookmarkIcon className="w-3.5 h-3.5" />
                Mes favoris ({bookmarkedTheses.length})
              </h3>
              <button
                type="button"
                onClick={onOpenBookmarksDrawer}
                className="text-[11px] font-medium hover:underline cursor-pointer"
                style={{ color: 'var(--brand-primary)' }}
              >
                Tout ouvrir
              </button>
            </div>

            {bookmarkedTheses.length === 0 ? (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Ajoutez des thèses à vos favoris pour les retrouver instantanément dans ce volet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {bookmarkedTheses.slice(0, 3).map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() => {
                      onOpenThesis(bm);
                      onCloseMobile();
                    }}
                    className="w-full text-left px-3 py-2 border btn-radius theme-canvas hover:opacity-90 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <p className="text-xs font-medium line-clamp-1">{bm.title}</p>
                    <p className="text-[10px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                      {bm.defenseYear} · {bm.authorName}
                    </p>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => applyCatalogAction(onToggleOnlySaved)}
                  className="w-full px-3 py-1.5 border btn-radius text-xs font-medium cursor-pointer"
                  style={{
                    borderColor: onlySaved ? 'var(--brand-primary)' : 'var(--border-hairline)',
                    backgroundColor: onlySaved ? 'var(--bg-subtle)' : 'transparent',
                    color: onlySaved ? 'var(--brand-primary)' : 'var(--text-primary)',
                  }}
                >
                  {onlySaved ? 'Afficher tout le catalogue' : 'Filtrer le catalogue sur mes favoris'}
                </button>
              </div>
            )}
          </section>

          {/* 8. Ambiance, Devise & Raccourcis Rapides */}
          <section
            className="pt-4 border-t space-y-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between">
              <h3
                className="text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                <Palette className="w-3.5 h-3.5" />
                Ambiance & Devise
              </h3>
              {hasLocalOverride && (
                <button
                  type="button"
                  onClick={onResetTheme}
                  className="text-[11px] underline cursor-pointer"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Défaut
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {quickThemes.map((t) => {
                const selected = t.id === activeThemeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTheme(t)}
                    className="p-2 border btn-radius text-left cursor-pointer space-y-1"
                    style={{
                      backgroundColor: t.bgCanvas,
                      color: t.textPrimary,
                      borderColor: selected ? t.brandPrimary : t.borderHairline,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-semibold truncate">{t.name}</span>
                      {selected && <Check className="w-3 h-3 shrink-0" style={{ color: t.brandPrimary }} />}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-3 h-3" style={{ backgroundColor: t.brandPrimary }} />
                      <span className="w-3 h-3" style={{ backgroundColor: t.brandAccent }} />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center border btn-radius overflow-hidden text-[11px] font-mono-tabular" style={{ borderColor: 'var(--border-hairline)' }}>
                {(['XOF', 'EUR', 'USD'] as CurrencyCode[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onCurrencyChange(c)}
                    className="px-2 py-1 cursor-pointer"
                    style={{
                      backgroundColor: currency === c ? 'var(--brand-primary)' : 'transparent',
                      color: currency === c ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onToggleLightDark}
                className="px-2.5 py-1 border btn-radius text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {isDarkTheme ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
                <span>{isDarkTheme ? 'Clair' : 'Sombre'}</span>
              </button>
            </div>

            {/* 9. FAQ Abonnements & Modalités d'accès */}
            <RightSidebarFaq
              onNavigateSubscription={() => {
                onNavigate('subscription');
                onCloseMobile();
              }}
            />

            {/* Institutional Anchor Footer */}
            <div
              className="p-3 border card-radius space-y-1.5 text-[11px]"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              <p className="font-semibold inline-flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--brand-accent)' }} />
                <span>{INSTITUTION_SHORT}</span>
              </p>
              <p style={{ color: 'var(--text-muted)' }}>
                Consultation libre des résumés. Fichiers PDF régis par formule d’abonnement.
              </p>
              <p className="font-mono-tabular truncate" style={{ color: 'var(--text-primary)' }}>
                {settings.contactEmail}
              </p>
            </div>
          </section>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Right Lateral Menu (xl+) */}
      <aside
        className={`hidden xl:block shrink-0 sticky top-0 h-screen border-l transition-[width] duration-150 ${
          collapsed ? 'w-[58px]' : 'w-[300px]'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        aria-label="Menu latéral droit"
      >
        {renderPanelBody(false)}
      </aside>

      {/* Tablet / Mobile Slide-Over Right Drawer (< xl) */}
      {mobileOpen && (
        <div
          className="xl:hidden fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Menu latéral droit"
          onClick={onCloseMobile}
        >
          <aside
            className="w-[320px] max-w-[90vw] h-full border-l shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {renderPanelBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
