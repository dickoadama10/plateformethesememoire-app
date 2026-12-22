import { User } from 'firebase/auth';
import {
  Bookmark,
  Globe,
  Menu,
  Moon,
  PanelRight,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { INSTITUTION_NAME } from '../constants/themes';
import { AppView, CurrencyCode, GenerationKey, Thesis, UserProfile } from '../types';
import { NotificationsBell } from './NotificationsBell';

interface TopBarProps {
  siteName: string;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenMobileSidebar: () => void;
  onOpenMobileRightSidebar: () => void;
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  onGoogleLogin: () => void;
  authBusy: boolean;
  headerSearchQuery: string;
  onHeaderSearchChange: (q: string) => void;
  selectedGeneration: 'all' | GenerationKey;
  onSelectGeneration: (gen: 'all' | GenerationKey) => void;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  bookmarksCount: number;
  onOpenBookmarksDrawer: () => void;
  isDarkTheme: boolean;
  onToggleLightDark: () => void;
  totalThesesCount: number;
  countriesCount: number;
  theses: Thesis[];
  categoriesList: string[];
  followedCategories: string[];
  onToggleFollowedCategory: (category: string) => void;
  onSetFollowedCategories: (categories: string[]) => void;
  readThesisIds: Set<string>;
  liveNewThesisIds: Set<string>;
  onMarkNotifAsRead: (thesisId: string) => void;
  onMarkAllNotifsAsRead: (thesisIds: string[]) => void;
  onOpenThesis: (thesis: Thesis) => void;
  onSelectCatalogCategory: (category: string) => void;
}

const GENERATION_SHORT_OPTIONS: { id: 'all' | GenerationKey; label: string }[] = [
  { id: 'all', label: 'Toutes époques (1990–2026)' },
  { id: '2020-2026', label: '2020–2026' },
  { id: '2010-2019', label: '2010–2019' },
  { id: '2000-2009', label: '2000–2009' },
  { id: '1990-1999', label: '1990–1999' },
];

export function TopBar({
  siteName,
  activeView,
  onNavigate,
  onOpenMobileSidebar,
  onOpenMobileRightSidebar,
  user,
  userProfile,
  isAdmin,
  isSuperAdmin,
  onGoogleLogin,
  authBusy,
  headerSearchQuery,
  onHeaderSearchChange,
  selectedGeneration,
  onSelectGeneration,
  currency,
  onCurrencyChange,
  bookmarksCount,
  onOpenBookmarksDrawer,
  isDarkTheme,
  onToggleLightDark,
  totalThesesCount,
  countriesCount,
  theses,
  categoriesList,
  followedCategories,
  onToggleFollowedCategory,
  onSetFollowedCategories,
  readThesisIds,
  liveNewThesisIds,
  onMarkNotifAsRead,
  onMarkAllNotifsAsRead,
  onOpenThesis,
  onSelectCatalogCategory,
}: TopBarProps) {
  const statusLabel = user
    ? isSuperAdmin
      ? 'Super Admin'
      : isAdmin
      ? 'Administrateur'
      : userProfile?.subscriptionStatus === 'active'
      ? 'Pass Actif'
      : 'Compte Gratuit'
    : 'Visiteur';

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 94%, transparent)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Main Header Utility Bar (elements distinct from lateral menu) */}
      <div className="px-5 md:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left: Mobile drawer trigger + Instant Global Header Search */}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden p-2 border btn-radius cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
            aria-label="Ouvrir le menu latéral"
          >
            <Menu className="w-4 h-4" />
          </button>

          <span
            className="lg:hidden font-display text-xl font-bold whitespace-nowrap shrink-0"
            style={{ color: 'var(--text-primary)' }}
          >
            {siteName}
          </span>

          {/* Quick Global Search Bar in Header */}
          <div
            className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 border btn-radius flex-1 max-w-md theme-surface"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={headerSearchQuery}
              onChange={(e) => {
                onHeaderSearchChange(e.target.value);
                onNavigate('catalog');
              }}
              placeholder="Recherche rapide (titre, auteur, site, mot-clé)..."
              className="w-full bg-transparent text-xs focus:outline-none"
              style={{ color: 'var(--text-primary)' }}
              aria-label="Recherche rapide dans l'en-tête"
            />
            {headerSearchQuery && (
              <button
                type="button"
                onClick={() => onHeaderSearchChange('')}
                className="cursor-pointer shrink-0"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Effacer la recherche"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right: Quick Tools (Era Filter, Currency, Bookmarks, Light/Dark Toggle, Account/CTA) */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Quick Period/Generation Selector */}
          <select
            value={selectedGeneration}
            onChange={(e) => {
              onSelectGeneration(e.target.value as 'all' | GenerationKey);
              onNavigate('catalog');
            }}
            aria-label="Filtrer rapidement par génération"
            className="hidden xl:block px-2.5 py-1.5 text-xs font-medium border btn-radius theme-surface cursor-pointer font-mono-tabular"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
          >
            {GENERATION_SHORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* Currency Switcher */}
          <select
            value={currency}
            onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
            aria-label="Devise d'affichage"
            className="hidden md:block px-2.5 py-1.5 text-xs font-medium border btn-radius theme-surface cursor-pointer font-mono-tabular"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
          >
            <option value="XOF">XOF</option>
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
          </select>

          {/* Bookmarks Drawer Quick Access */}
          <button
            type="button"
            onClick={onOpenBookmarksDrawer}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border btn-radius theme-surface cursor-pointer whitespace-nowrap shrink-0"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            title="Ouvrir mes favoris enregistrés"
          >
            <Bookmark className="w-3.5 h-3.5" style={{ color: 'var(--brand-primary)' }} />
            <span className="hidden sm:inline">Favoris</span>
            <span className="font-mono-tabular font-semibold">{bookmarksCount}</span>
          </button>

          {/* Top Bar Notifications for Followed Categories */}
          <NotificationsBell
            theses={theses}
            categoriesList={categoriesList}
            followedCategories={followedCategories}
            onToggleCategory={onToggleFollowedCategory}
            onSetFollowedCategories={onSetFollowedCategories}
            readThesisIds={readThesisIds}
            liveNewThesisIds={liveNewThesisIds}
            onMarkAsRead={onMarkNotifAsRead}
            onMarkAllAsRead={onMarkAllNotifsAsRead}
            onOpenThesis={onOpenThesis}
            onExploreCategory={(cat) => {
              onSelectCatalogCategory(cat);
              onNavigate('catalog');
            }}
          />

          {/* Instant Light / Dark Mode Switch */}
          <button
            type="button"
            onClick={onToggleLightDark}
            className="p-2 border btn-radius theme-surface cursor-pointer shrink-0"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            aria-label={isDarkTheme ? 'Passer au mode clair' : 'Passer au mode sombre'}
            title={isDarkTheme ? 'Mode clair' : 'Mode sombre'}
          >
            {isDarkTheme ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          {/* Auth / Status CTA */}
          {user ? (
            <button
              type="button"
              onClick={() => onNavigate(isAdmin ? 'admin' : 'subscription')}
              className="btn-primary px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {statusLabel}
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={onGoogleLogin}
              className="btn-primary px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {authBusy ? 'Connexion...' : 'Connexion Google'}
            </button>
          )}

          {/* Tablet/Mobile Right Lateral Menu Trigger */}
          <button
            type="button"
            onClick={onOpenMobileRightSidebar}
            className="xl:hidden p-2 border btn-radius theme-surface cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
            aria-label="Ouvrir le menu latéral droit"
            title="Repères & Filtres rapides"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick navigation and collection metadata */}
      <div
        className="hidden sm:flex items-center justify-between gap-3 px-5 md:px-8 min-h-9 border-t text-[11px]"
        style={{
          borderColor: 'var(--border-hairline)',
          backgroundColor: 'var(--bg-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0 shrink">
          <span className="inline-flex items-center gap-1.5 font-medium truncate max-w-[18rem]" style={{ color: 'var(--text-primary)' }}>
            <Globe className="w-3 h-3 shrink-0" style={{ color: 'var(--brand-accent)' }} />
            <span className="truncate">{INSTITUTION_NAME}</span>
          </span>
        </div>

        <nav className="hidden xl:flex items-center gap-1 shrink-0" aria-label="Navigation rapide">
          {([
            ['catalog', 'Catalogue'],
            ['summaries', 'Résumés'],
            ['generations', 'Générations'],
            ['deposit', 'Déposer'],
          ] as const).map(([view, label]) => (
            <button
              key={view}
              type="button"
              onClick={() => onNavigate(view)}
              aria-current={activeView === view ? 'page' : undefined}
              className="px-2.5 py-1 btn-radius font-medium transition-colors cursor-pointer"
              style={{
                color: activeView === view ? 'var(--brand-primary)' : 'var(--text-muted)',
                backgroundColor: activeView === view ? 'var(--bg-surface)' : 'transparent',
              }}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono-tabular hidden md:inline whitespace-nowrap">
            {totalThesesCount} notices · {countriesCount} pays
          </span>
          <span className="hidden 2xl:inline whitespace-nowrap">
            Accès aux fichiers selon abonnement
          </span>
        </div>
      </div>
    </header>
  );
}
