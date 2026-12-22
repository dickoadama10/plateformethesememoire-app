/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MailCheck } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingElements } from './components/FloatingElements';
import { RightSidebarPanel } from './components/RightSidebarPanel';
import { AccessFilterOption, filterAndSortTheses } from './utils/thesisFilter';
import { SidebarNav } from './components/SidebarNav';
import { TopBar } from './components/TopBar';
import { COLOR_THEMES, DEFAULT_PLATFORM_SETTINGS, INSTITUTION_NAME } from './constants/themes';
import { SEED_THESES } from './data/seedTheses';
import {
  acceptAdminInviteAtomic,
  auth,
  checkIsAdminUser,
  checkIsSuperAdminUser,
  ensureUserProfile,
  fetchAdminRoleRecord,
  savePlatformSettings,
  signInWithGoogle,
  signOutUser,
  subscribeAdminInvitesSuperAdmin,
  subscribeAdminRoles,
  subscribeAllPaymentsAdmin,
  subscribeAllThesesAdmin,
  subscribeAllUsersAdmin,
  subscribeApprovedTheses,
  subscribeMyPendingAdminInvites,
  subscribePlatformSettings,
  subscribeUserBookmarks,
  subscribeUserPayments,
  subscribeUserTheses,
  testFirestoreConnection,
  toggleBookmark,
} from './firebase';
import {
  AdminInvite,
  AdminRole,
  AppView,
  Bookmark,
  ColorThemePreset,
  CurrencyCode,
  GenerationKey,
  PaidPlanId,
  PaymentRecord,
  PlatformSettings,
  SortOption,
  Thesis,
  UserProfile,
} from './types';

const AdminDashboardView = lazy(() =>
  import('./components/AdminDashboardView').then((module) => ({
    default: module.AdminDashboardView,
  }))
);
const DepositThesisView = lazy(() =>
  import('./components/DepositThesisView').then((module) => ({
    default: module.DepositThesisView,
  }))
);
const GenerationsExplorerView = lazy(() =>
  import('./components/GenerationsExplorerView').then((module) => ({
    default: module.GenerationsExplorerView,
  }))
);
const HeroCatalogView = lazy(() =>
  import('./components/HeroCatalogView').then((module) => ({
    default: module.HeroCatalogView,
  }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((module) => ({
    default: module.ProfileView,
  }))
);
const SettingsAndAdminAccessView = lazy(() =>
  import('./components/SettingsAndAdminAccessView').then((module) => ({
    default: module.SettingsAndAdminAccessView,
  }))
);
const SubscriptionPaymentView = lazy(() =>
  import('./components/SubscriptionPaymentView').then((module) => ({
    default: module.SubscriptionPaymentView,
  }))
);
const SummariesDashboardView = lazy(() =>
  import('./components/SummariesDashboardView').then((module) => ({
    default: module.SummariesDashboardView,
  }))
);
const ThesisReaderModal = lazy(() =>
  import('./components/ThesisReaderModal').then((module) => ({
    default: module.ThesisReaderModal,
  }))
);

function applyThemeToDocument(settings: PlatformSettings) {
  const preset =
    COLOR_THEMES.find((t) => t.id === settings.activeThemeId) || COLOR_THEMES[0];
  const root = document.documentElement;

  if (preset.isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const primaryHex = /^#[0-9A-Fa-f]{6}$/.test(settings.customPrimaryHex)
    ? settings.customPrimaryHex
    : preset.brandPrimary;
  const accentHex = /^#[0-9A-Fa-f]{6}$/.test(settings.customAccentHex)
    ? settings.customAccentHex
    : preset.brandAccent;

  const radiusCard =
    settings.radiusMode === 'sharp'
      ? '2px'
      : settings.radiusMode === 'soft'
      ? '12px'
      : '6px';

  root.style.setProperty('--bg-canvas', preset.bgCanvas);
  root.style.setProperty('--bg-surface', preset.bgSurface);
  root.style.setProperty('--bg-subtle', preset.bgSubtle);
  root.style.setProperty('--text-primary', preset.textPrimary);
  root.style.setProperty('--text-muted', preset.textMuted);
  root.style.setProperty('--border-hairline', preset.borderHairline);
  root.style.setProperty('--brand-primary', primaryHex);
  root.style.setProperty('--brand-accent', accentHex);
  root.style.setProperty('--brand-on-primary', preset.brandOnPrimary);
  root.style.setProperty('--radius-card', radiusCard);
  root.style.setProperty('--radius-btn', radiusCard);
}

function ViewLoadingFallback() {
  return (
    <div
      className="min-h-[420px] flex items-center justify-center px-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 text-sm" style={{ color: 'var(--text-muted)' }}>
        <span className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" />
        Chargement de la section...
      </div>
    </div>
  );
}

function AppContent() {
  const [activeView, setActiveView] = useState<AppView>('catalog');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [rightSidebarCollapsed, setRightSidebarCollapsed] = useState(false);
  const [mobileRightOpen, setMobileRightOpen] = useState(false);
  const [bookmarksDrawerOpen, setBookmarksDrawerOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [adminRoleLabel, setAdminRoleLabel] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [inviteParam, setInviteParam] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('invite');
  });
  const [myPendingInvites, setMyPendingInvites] = useState<AdminInvite[]>([]);
  const [acceptingInvite, setAcceptingInvite] = useState(false);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [previewSettings, setPreviewSettings] = useState<PlatformSettings | null>(null);
  const [localThemeOverride, setLocalThemeOverride] = useState<ColorThemePreset | null>(null);
  const [currency, setCurrency] = useState<CurrencyCode>('XOF');

  const [approvedTheses, setApprovedTheses] = useState<Thesis[]>([]);
  const [userTheses, setUserTheses] = useState<Thesis[]>([]);
  const [userPayments, setUserPayments] = useState<PaymentRecord[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);

  const [adminTheses, setAdminTheses] = useState<Thesis[]>([]);
  const [adminPayments, setAdminPayments] = useState<PaymentRecord[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminRoles, setAdminRoles] = useState<AdminRole[]>([]);
  const [adminInvites, setAdminInvites] = useState<AdminInvite[]>([]);

  const [selectedThesis, setSelectedThesis] = useState<Thesis | null>(null);
  const [selectedSubscriptionPlan, setSelectedSubscriptionPlan] =
    useState<PaidPlanId>('student_monthly');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedGeneration, setSelectedGeneration] = useState<'all' | GenerationKey>('all');
  const [selectedUniversity, setSelectedUniversity] = useState<string>('all');
  const [selectedCountry, setSelectedCountry] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedAccess, setSelectedAccess] = useState<AccessFilterOption>('all');
  const [selectedAuthor, setSelectedAuthor] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [yearMin, setYearMin] = useState<number>(1990);
  const [yearMax, setYearMax] = useState<number>(2026);
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [onlySaved, setOnlySaved] = useState<boolean>(false);

  const [followedCategories, setFollowedCategories] = useState<string[]>(() =>
    DEFAULT_PLATFORM_SETTINGS.categories.slice(0, 2)
  );
  const [readThesisIds, setReadThesisIds] = useState<Set<string>>(() => new Set());
  const [liveNewThesisIds, setLiveNewThesisIds] = useState<Set<string>>(() => new Set());
  const knownThesisIdsRef = useRef<Set<string> | null>(null);

  const effectiveSettings = useMemo<PlatformSettings>(() => {
    const base = previewSettings || settings;
    if (localThemeOverride) {
      return {
        ...base,
        activeThemeId: localThemeOverride.id,
        customPrimaryHex: localThemeOverride.brandPrimary,
        customAccentHex: localThemeOverride.brandAccent,
      };
    }
    return base;
  }, [previewSettings, settings, localThemeOverride]);

  const isDarkTheme = useMemo(() => {
    const active = COLOR_THEMES.find((t) => t.id === effectiveSettings.activeThemeId);
    return Boolean(active?.isDark);
  }, [effectiveSettings.activeThemeId]);

  useEffect(() => {
    applyThemeToDocument(effectiveSettings);
  }, [effectiveSettings]);

  useEffect(() => {
    const viewTitles: Record<AppView, string> = {
      catalog: 'Catalogue',
      summaries: 'Résumés',
      generations: 'Générations',
      deposit: 'Dépôt',
      subscription: 'Abonnements',
      profile: 'Profil',
      admin: 'Administration',
    };
    document.title = `${viewTitles[activeView]} — ${effectiveSettings.siteName}`;
  }, [activeView, effectiveSettings.siteName]);

  useEffect(() => {
    testFirestoreConnection();
    const unsubSettings = subscribePlatformSettings((next) => {
      setSettings(next);
      setCurrency(next.defaultCurrency);
    });
    const unsubTheses = subscribeApprovedTheses((list) => {
      if (list.length > 0) {
        if (knownThesisIdsRef.current === null) {
          knownThesisIdsRef.current = new Set(list.map((t) => t.id));
        } else {
          const newlyPublished = list
            .filter((t) => !knownThesisIdsRef.current!.has(t.id))
            .map((t) => t.id);
          if (newlyPublished.length > 0) {
            newlyPublished.forEach((id) => knownThesisIdsRef.current!.add(id));
            setLiveNewThesisIds((prev) => {
              const next = new Set(prev);
              newlyPublished.forEach((id) => next.add(id));
              return next;
            });
          }
        }
      }
      setApprovedTheses(list);
    });
    return () => {
      unsubSettings();
      unsubTheses();
    };
  }, []);

  const refreshProfile = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setUserProfile(null);
      return;
    }
    try {
      const profile = await ensureUserProfile(currentUser);
      setUserProfile(profile);
    } catch (err) {
      console.error('Profile sync error:', err);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const superFlag = checkIsSuperAdminUser(nextUser);
        const [adminFlag, roleRec] = await Promise.all([
          checkIsAdminUser(nextUser),
          superFlag ? Promise.resolve(null) : fetchAdminRoleRecord(nextUser.uid),
          refreshProfile(nextUser),
        ]);
        setIsSuperAdmin(superFlag);
        setIsAdmin(adminFlag);
        setAdminRoleLabel(
          superFlag ? 'Super Admin' : roleRec?.roleLabel || (adminFlag ? 'Administrateur' : null)
        );
      } else {
        setIsSuperAdmin(false);
        setIsAdmin(false);
        setAdminRoleLabel(null);
        setMyPendingInvites([]);
        setUserProfile(null);
        setUserTheses([]);
        setUserPayments([]);
        setBookmarks([]);
        setAdminTheses([]);
        setAdminPayments([]);
        setAdminUsers([]);
        setAdminRoles([]);
        setAdminInvites([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [refreshProfile]);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsubUserTheses = subscribeUserTheses(user.uid, setUserTheses);
    const unsubUserPayments = subscribeUserPayments(user.uid, setUserPayments);
    const unsubBookmarks = subscribeUserBookmarks(user.uid, setBookmarks);
    const unsubMyInvites =
      user.emailVerified && user.email && !isSuperAdmin
        ? subscribeMyPendingAdminInvites(user.email, setMyPendingInvites)
        : () => {};
    return () => {
      unsubUserTheses();
      unsubUserPayments();
      unsubBookmarks();
      unsubMyInvites();
    };
  }, [authReady, user, isSuperAdmin]);

  useEffect(() => {
    if (!authReady || !user || !isSuperAdmin) return;
    const unsubAllTheses = subscribeAllThesesAdmin(setAdminTheses);
    const unsubAllPayments = subscribeAllPaymentsAdmin(setAdminPayments);
    const unsubAllUsers = subscribeAllUsersAdmin(setAdminUsers);
    const unsubAdminRoles = subscribeAdminRoles(setAdminRoles);
    const unsubAdminInvites = subscribeAdminInvitesSuperAdmin(setAdminInvites);
    return () => {
      unsubAllTheses();
      unsubAllPayments();
      unsubAllUsers();
      unsubAdminRoles();
      unsubAdminInvites();
    };
  }, [authReady, user, isSuperAdmin]);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'La connexion Google a été interrompue.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOutUser();
    setPreviewSettings(null);
    if (activeView === 'admin') {
      setActiveView('catalog');
    }
  };

  const persistedThesisIds = useMemo(
    () => new Set(approvedTheses.map((t) => t.id)),
    [approvedTheses]
  );

  const catalogTheses = useMemo(() => {
    if (approvedTheses.length > 0) return approvedTheses;
    return SEED_THESES;
  }, [approvedTheses]);

  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.map((b) => b.thesisId)),
    [bookmarks]
  );

  const bookmarkedTheses = useMemo(
    () => catalogTheses.filter((t) => bookmarkedIds.has(t.id)),
    [catalogTheses, bookmarkedIds]
  );

  const handleToggleBookmark = async (thesis: Thesis) => {
    if (!user) {
      await handleGoogleLogin();
      return;
    }
    const existsInFirestore = approvedTheses.some((t) => t.id === thesis.id);
    if (!existsInFirestore) {
      setAuthError(
        'Ce document provient du fonds de démonstration local. Connectez-vous en tant qu’administrateur pour publier le fonds initial dans Firestore.'
      );
      return;
    }
    await toggleBookmark(user.uid, thesis, bookmarkedIds.has(thesis.id));
  };

  const handleNavigate = (view: AppView) => {
    setPreviewSettings(null);
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAcceptInvite = async (invite: AdminInvite) => {
    if (!user) return;
    setAuthError(null);
    setAcceptingInvite(true);
    try {
      await acceptAdminInviteAtomic(invite, user);
      const adminFlag = await checkIsAdminUser(user);
      setIsAdmin(adminFlag);
      setAdminRoleLabel(invite.roleLabel);
      setMyPendingInvites((prev) => prev.filter((i) => i.id !== invite.id));
      if (inviteParam) {
        setInviteParam(null);
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete('invite');
          window.history.replaceState({}, '', url.toString());
        }
      }
      setActiveView('admin');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Impossible d’activer votre invitation administrateur.'
      );
    } finally {
      setAcceptingInvite(false);
    }
  };

  const handleDismissInviteBanner = () => {
    setInviteParam(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleSaveThemeGlobally = async (theme: ColorThemePreset) => {
    if (!isAdmin || !user) return;
    await savePlatformSettings(
      {
        ...settings,
        activeThemeId: theme.id,
        customPrimaryHex: theme.brandPrimary,
        customAccentHex: theme.brandAccent,
      },
      user.email || 'admin'
    );
    setLocalThemeOverride(null);
  };

  const handleToggleLightDark = () => {
    if (isDarkTheme) {
      const firstLight = COLOR_THEMES.find((t) => !t.isDark) || COLOR_THEMES[0];
      setLocalThemeOverride(firstLight);
    } else {
      const firstDark = COLOR_THEMES.find((t) => t.isDark) || COLOR_THEMES[0];
      setLocalThemeOverride(firstDark);
    }
  };

  const uniqueCountriesCount = useMemo(
    () => new Set(catalogTheses.map((t) => t.country).filter(Boolean)).size,
    [catalogTheses]
  );

  const filteredCatalogTheses = useMemo(
    () =>
      filterAndSortTheses({
        theses: catalogTheses,
        searchQuery,
        selectedGeneration,
        selectedCategory,
        selectedUniversity,
        selectedCountry,
        selectedType,
        selectedAccess,
        selectedAuthor,
        selectedYear,
        yearMin,
        yearMax,
        sortBy,
        onlySaved,
        bookmarkedIds,
        user,
        userProfile,
        isAdmin,
        settings: effectiveSettings,
      }),
    [
      catalogTheses,
      searchQuery,
      selectedGeneration,
      selectedCategory,
      selectedUniversity,
      selectedCountry,
      selectedType,
      selectedAccess,
      selectedAuthor,
      selectedYear,
      yearMin,
      yearMax,
      sortBy,
      onlySaved,
      bookmarkedIds,
      user,
      userProfile,
      isAdmin,
      effectiveSettings,
    ]
  );

  const rightActiveFiltersCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim()) count++;
    if (selectedCategory !== 'all') count++;
    if (selectedGeneration !== 'all') count++;
    if (selectedUniversity !== 'all') count++;
    if (selectedCountry !== 'all') count++;
    if (selectedType !== 'all') count++;
    if (selectedAccess !== 'all') count++;
    if (selectedAuthor.trim()) count++;
    if (selectedYear !== 'all') count++;
    else if (yearMin !== 1990 || yearMax !== 2026) count++;
    if (sortBy !== 'recent') count++;
    if (onlySaved) count++;
    return count;
  }, [
    searchQuery,
    selectedCategory,
    selectedGeneration,
    selectedUniversity,
    selectedCountry,
    selectedType,
    selectedAccess,
    selectedAuthor,
    selectedYear,
    yearMin,
    yearMax,
    sortBy,
    onlySaved,
  ]);

  const handleResetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedGeneration('all');
    setSelectedUniversity('all');
    setSelectedCountry('all');
    setSelectedType('all');
    setSelectedAccess('all');
    setSelectedAuthor('');
    setSelectedYear('all');
    setYearMin(1990);
    setYearMax(2026);
    setSortBy('recent');
    setOnlySaved(false);
  };

  // Sync user's followed categories & read notifications from localStorage (seeded from profile discipline)
  const storageSuffix = user?.uid || 'guest';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedCats = window.localStorage.getItem(`savoirci_followed_cats_${storageSuffix}`);
      if (savedCats !== null) {
        const parsed = JSON.parse(savedCats);
        if (Array.isArray(parsed)) {
          setFollowedCategories(parsed.filter((c): c is string => typeof c === 'string'));
        }
      } else if (
        userProfile?.discipline &&
        effectiveSettings.categories.includes(userProfile.discipline)
      ) {
        setFollowedCategories([userProfile.discipline]);
      } else {
        setFollowedCategories(effectiveSettings.categories.slice(0, 2));
      }

      const savedRead = window.localStorage.getItem(`savoirci_read_notifs_${storageSuffix}`);
      if (savedRead) {
        const parsedRead = JSON.parse(savedRead);
        if (Array.isArray(parsedRead)) {
          setReadThesisIds(new Set(parsedRead.filter((id): id is string => typeof id === 'string')));
          return;
        }
      }
      setReadThesisIds(new Set());
    } catch {
      setFollowedCategories(effectiveSettings.categories.slice(0, 2));
      setReadThesisIds(new Set());
    }
  }, [storageSuffix, userProfile?.discipline, effectiveSettings.categories]);

  const persistFollowedCategories = useCallback(
    (next: string[]) => {
      setFollowedCategories(next);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            `savoirci_followed_cats_${storageSuffix}`,
            JSON.stringify(next)
          );
        } catch {
          // ignore storage quota errors
        }
      }
    },
    [storageSuffix]
  );

  const handleToggleFollowedCategory = useCallback(
    (category: string) => {
      const exists = followedCategories.includes(category);
      const next = exists
        ? followedCategories.filter((c) => c !== category)
        : [...followedCategories, category];
      persistFollowedCategories(next);
    },
    [followedCategories, persistFollowedCategories]
  );

  const persistReadIds = useCallback(
    (nextSet: Set<string>) => {
      setReadThesisIds(nextSet);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            `savoirci_read_notifs_${storageSuffix}`,
            JSON.stringify(Array.from(nextSet))
          );
        } catch {
          // ignore storage quota errors
        }
      }
    },
    [storageSuffix]
  );

  const handleMarkNotifAsRead = useCallback(
    (thesisId: string) => {
      if (readThesisIds.has(thesisId)) return;
      const next = new Set(readThesisIds);
      next.add(thesisId);
      persistReadIds(next);
    },
    [readThesisIds, persistReadIds]
  );

  const handleMarkAllNotifsAsRead = useCallback(
    (thesisIds: string[]) => {
      const next = new Set(readThesisIds);
      thesisIds.forEach((id) => next.add(id));
      persistReadIds(next);
    },
    [readThesisIds, persistReadIds]
  );

  return (
    <div className="min-h-screen flex theme-canvas">
      {/* Lateral Sidebar Menu */}
      <SidebarNav
        siteName={effectiveSettings.siteName}
        activeView={activeView}
        onNavigate={handleNavigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        user={user}
        userProfile={userProfile}
        isAdmin={isAdmin}
        isSuperAdmin={isSuperAdmin}
        pendingInvitesCount={myPendingInvites.length}
        onGoogleLogin={handleGoogleLogin}
        onLogout={handleLogout}
        authBusy={authBusy}
      />

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <TopBar
          siteName={effectiveSettings.siteName}
          activeView={activeView}
          onNavigate={handleNavigate}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onOpenMobileRightSidebar={() => setMobileRightOpen(true)}
          user={user}
          userProfile={userProfile}
          isAdmin={isAdmin}
          isSuperAdmin={isSuperAdmin}
          onGoogleLogin={handleGoogleLogin}
          authBusy={authBusy}
          headerSearchQuery={searchQuery}
          onHeaderSearchChange={setSearchQuery}
          selectedGeneration={selectedGeneration}
          onSelectGeneration={setSelectedGeneration}
          currency={currency}
          onCurrencyChange={setCurrency}
          bookmarksCount={bookmarkedTheses.length}
          onOpenBookmarksDrawer={() => setBookmarksDrawerOpen(true)}
          isDarkTheme={isDarkTheme}
          onToggleLightDark={handleToggleLightDark}
          totalThesesCount={catalogTheses.length}
          countriesCount={uniqueCountriesCount}
          theses={catalogTheses}
          categoriesList={effectiveSettings.categories}
          followedCategories={followedCategories}
          onToggleFollowedCategory={handleToggleFollowedCategory}
          onSetFollowedCategories={persistFollowedCategories}
          readThesisIds={readThesisIds}
          liveNewThesisIds={liveNewThesisIds}
          onMarkNotifAsRead={handleMarkNotifAsRead}
          onMarkAllNotifsAsRead={handleMarkAllNotifsAsRead}
          onOpenThesis={setSelectedThesis}
          onSelectCatalogCategory={setSelectedCategory}
        />

        {/* Invitation Banner: Login via Email or One-Click Atomic Activation */}
        {!isAdmin && (inviteParam || myPendingInvites.length > 0) && (
          <div className="max-w-[1360px] mx-auto w-full px-5 md:px-8 pt-4">
            {!user && inviteParam ? (
              <div
                className="p-4 border btn-radius text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 theme-surface"
                style={{ borderColor: 'var(--brand-primary)' }}
              >
                <div className="flex items-start sm:items-center gap-3">
                  <MailCheck className="w-5 h-5 shrink-0" style={{ color: 'var(--brand-primary)' }} />
                  <div>
                    <p className="font-semibold">
                      Invitation Administrateur reçue par lien personnel
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Connectez-vous via Google avec l’adresse email invitée par le Super
                      Administrateur pour activer vos droits.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleGoogleLogin}
                    className="btn-primary px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {authBusy ? 'Connexion...' : 'Se connecter via Google'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissInviteBanner}
                    className="text-xs underline cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Ignorer
                  </button>
                </div>
              </div>
            ) : user && myPendingInvites.length > 0 ? (
              <div
                className="p-4 border btn-radius text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 theme-surface"
                style={{ borderColor: 'var(--brand-primary)' }}
              >
                <div className="flex items-start sm:items-center gap-3">
                  <MailCheck className="w-5 h-5 shrink-0" style={{ color: 'var(--brand-primary)' }} />
                  <div>
                    <p className="font-semibold">
                      Vous êtes invité en tant que {myPendingInvites[0].roleLabel} par{' '}
                      {myPendingInvites[0].invitedBy}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Adresse vérifiée : {user.email} · Cliquez pour activer votre accès à
                      l’espace d’administration.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={acceptingInvite}
                  onClick={() => handleAcceptInvite(myPendingInvites[0])}
                  className="btn-primary px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {acceptingInvite
                    ? 'Activation...'
                    : `Accepter & Activer (${myPendingInvites[0].roleLabel})`}
                </button>
              </div>
            ) : user && inviteParam ? (
              <div
                className="p-3.5 border btn-radius text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 theme-surface"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <span>
                  Aucune invitation active trouvée pour <strong>{user.email}</strong>. Vérifiez que
                  vous êtes connecté avec l’email invité par le Super Administrateur.
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    className="font-semibold underline cursor-pointer"
                    style={{ color: 'var(--brand-primary)' }}
                  >
                    Changer de compte Google
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissInviteBanner}
                    className="underline cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Fermer
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {authError && (
          <div className="max-w-[1360px] mx-auto w-full px-5 md:px-8 pt-4">
            <div
              className="p-3.5 border btn-radius text-xs flex items-center justify-between gap-4 theme-surface"
              style={{ borderColor: '#DC2626' }}
            >
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="font-semibold underline cursor-pointer shrink-0"
              >
                Fermer
              </button>
            </div>
          </div>
        )}

        {effectiveSettings.maintenanceMode && !isAdmin ? (
          <main className="flex-1 flex items-center justify-center px-6 py-20">
            <div
              className="max-w-lg w-full p-8 border theme-surface card-radius space-y-3 text-center"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <h1 className="font-display text-3xl font-semibold">
                Maintenance programmée des archives
              </h1>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                La bibliothèque {effectiveSettings.siteName} effectue une mise à jour de ses fonds
                documentaires. Merci de revenir dans quelques instants.
              </p>
            </div>
          </main>
        ) : (
          <main className="flex-1">
            <Suspense fallback={<ViewLoadingFallback />}>
            {activeView === 'catalog' && (
              <HeroCatalogView
                theses={catalogTheses}
                filteredTheses={filteredCatalogTheses}
                settings={effectiveSettings}
                user={user}
                userProfile={userProfile}
                isAdmin={isAdmin}
                currency={currency}
                onCurrencyChange={setCurrency}
                bookmarkedIds={bookmarkedIds}
                onToggleBookmark={handleToggleBookmark}
                onOpenThesis={setSelectedThesis}
                onNavigateSummaries={() => handleNavigate('summaries')}
                onNavigateGenerations={() => handleNavigate('generations')}
                onNavigateDeposit={() => handleNavigate('deposit')}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                selectedGeneration={selectedGeneration}
                onSelectGeneration={setSelectedGeneration}
                selectedUniversity={selectedUniversity}
                onSelectUniversity={setSelectedUniversity}
                selectedCountry={selectedCountry}
                onSelectCountry={setSelectedCountry}
                selectedType={selectedType}
                onSelectType={setSelectedType}
                selectedAccess={selectedAccess}
                onSelectAccess={setSelectedAccess}
                selectedAuthor={selectedAuthor}
                onSelectAuthor={setSelectedAuthor}
                selectedYear={selectedYear}
                onSelectYear={setSelectedYear}
                yearMin={yearMin}
                onYearMinChange={setYearMin}
                yearMax={yearMax}
                onYearMaxChange={setYearMax}
                sortBy={sortBy}
                onSelectSortBy={setSortBy}
                onlySaved={onlySaved}
                onSetOnlySaved={setOnlySaved}
                onResetAllFilters={handleResetAllFilters}
              />
            )}

            {activeView === 'summaries' && (
              <SummariesDashboardView
                theses={catalogTheses}
                categoriesList={effectiveSettings.categories}
                persistedIds={persistedThesisIds}
                user={user}
                userProfile={userProfile}
                settings={effectiveSettings}
                isAdmin={isAdmin}
                isSuperAdmin={isSuperAdmin}
                defaultCountry={effectiveSettings.defaultCountry}
                bookmarkedIds={bookmarkedIds}
                onToggleBookmark={handleToggleBookmark}
                onOpenThesis={setSelectedThesis}
                onNavigateCatalogCategory={(cat) => {
                  setSelectedCategory(cat);
                  handleNavigate('catalog');
                }}
                onNavigateDeposit={() => handleNavigate('deposit')}
                onRequireLogin={handleGoogleLogin}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
              />
            )}

            {activeView === 'generations' && (
              <GenerationsExplorerView
                theses={catalogTheses}
                categoriesList={effectiveSettings.categories}
                onOpenThesis={setSelectedThesis}
              />
            )}

            {activeView === 'deposit' && (
              <DepositThesisView
                user={user}
                onGoogleLogin={handleGoogleLogin}
                userTheses={userTheses}
                settings={effectiveSettings}
                isAdmin={isAdmin}
              />
            )}

            {activeView === 'subscription' && (
              <SubscriptionPaymentView
                user={user}
                userProfile={userProfile}
                userPayments={userPayments}
                settings={effectiveSettings}
                currency={currency}
                onCurrencyChange={setCurrency}
                onGoogleLogin={handleGoogleLogin}
                onProfileUpdated={() => refreshProfile(user)}
                initialSelectedPlan={selectedSubscriptionPlan}
                categoriesList={effectiveSettings.categories}
              />
            )}

            {activeView === 'profile' && (
              <ProfileView
                user={user}
                userProfile={userProfile}
                userPayments={userPayments}
                userTheses={userTheses}
                catalogTheses={catalogTheses}
                bookmarkedTheses={bookmarkedTheses}
                settings={effectiveSettings}
                currency={currency}
                isAdmin={isAdmin}
                isSuperAdmin={isSuperAdmin}
                adminRoleLabel={adminRoleLabel}
                authBusy={authBusy}
                onGoogleLogin={handleGoogleLogin}
                onLogout={handleLogout}
                onProfileUpdated={() => refreshProfile(user)}
                onNavigateSubscription={(plan) => {
                  if (plan) {
                    setSelectedSubscriptionPlan(plan);
                  }
                  handleNavigate('subscription');
                }}
                onNavigateDeposit={() => handleNavigate('deposit')}
                onOpenThesis={setSelectedThesis}
                followedCategories={followedCategories}
                onToggleFollowedCategory={handleToggleFollowedCategory}
              />
            )}

            {activeView === 'admin' && (
              isAdmin && user ? (
                <AdminDashboardView
                  user={user}
                  isSuperAdmin={isSuperAdmin}
                  adminRoleLabel={adminRoleLabel}
                  settings={settings}
                  onPreviewSettings={(draft) => {
                    setLocalThemeOverride(null);
                    setPreviewSettings(draft);
                  }}
                  allTheses={isSuperAdmin ? adminTheses : approvedTheses}
                  allPayments={isSuperAdmin ? adminPayments : []}
                  allUsers={isSuperAdmin ? adminUsers : []}
                  adminRoles={isSuperAdmin ? adminRoles : []}
                  adminInvites={isSuperAdmin ? adminInvites : []}
                />
              ) : (
                <SettingsAndAdminAccessView
                  user={user}
                  settings={effectiveSettings}
                  activeThemeId={effectiveSettings.activeThemeId}
                  onSelectTheme={(theme) => setLocalThemeOverride(theme)}
                  onResetTheme={() => setLocalThemeOverride(null)}
                  hasLocalOverride={Boolean(localThemeOverride)}
                  currency={currency}
                  onCurrencyChange={setCurrency}
                  onGoogleLogin={handleGoogleLogin}
                  authBusy={authBusy}
                  pendingInvites={myPendingInvites}
                  acceptingInvite={acceptingInvite}
                  onAcceptInvite={handleAcceptInvite}
                />
              )
            )}
            </Suspense>
          </main>
        )}

        <footer
          className="border-t mt-12 py-10 px-5 md:px-8"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="max-w-[1360px] mx-auto space-y-8">
            <div className="grid gap-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <div className="space-y-2">
                <p className="font-display text-2xl font-bold">{effectiveSettings.siteName}</p>
                <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                  {INSTITUTION_NAME}
                </p>
                <p className="max-w-2xl text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {effectiveSettings.tagline}
                </p>
                <a
                  href={`mailto:${effectiveSettings.contactEmail}`}
                  className="inline-flex text-xs font-semibold hover:underline"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  {effectiveSettings.contactEmail}
                </a>
              </div>

              <nav
                className="grid grid-cols-2 content-start gap-x-6 gap-y-3 text-xs font-medium"
                aria-label="Liens de pied de page"
                style={{ color: 'var(--text-muted)' }}
              >
                <button type="button" onClick={() => handleNavigate('catalog')} className="text-left hover:underline cursor-pointer">
                  Catalogue
                </button>
                <button type="button" onClick={() => handleNavigate('summaries')} className="text-left hover:underline cursor-pointer">
                  Résumés & détails
                </button>
                <button type="button" onClick={() => handleNavigate('generations')} className="text-left hover:underline cursor-pointer">
                  Générations & thèmes
                </button>
                <button type="button" onClick={() => handleNavigate('deposit')} className="text-left hover:underline cursor-pointer">
                  Déposer un mémoire
                </button>
                <button type="button" onClick={() => handleNavigate('subscription')} className="text-left hover:underline cursor-pointer">
                  Abonnements & accès
                </button>
                <button type="button" onClick={() => handleNavigate('profile')} className="text-left hover:underline cursor-pointer">
                  Mon profil
                </button>
                <button type="button" onClick={() => handleNavigate('admin')} className="text-left hover:underline cursor-pointer col-span-2">
                  Paramètres & administration
                </button>
              </nav>
            </div>

            <div
              className="border-t pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px]"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
            >
              <span>© {new Date().getFullYear()} {effectiveSettings.siteName} · Archives ouvertes universitaires</span>
              <span>{catalogTheses.length} notices · {uniqueCountriesCount} pays couverts</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Right Lateral Menu (Sticky xl+ & Slide-Over Drawer < xl) */}
      <RightSidebarPanel
        theses={catalogTheses}
        filteredTheses={filteredCatalogTheses}
        settings={effectiveSettings}
        user={user}
        userProfile={userProfile}
        isAdmin={isAdmin}
        isSuperAdmin={isSuperAdmin}
        collapsed={rightSidebarCollapsed}
        onToggleCollapse={() => setRightSidebarCollapsed((c) => !c)}
        mobileOpen={mobileRightOpen}
        onCloseMobile={() => setMobileRightOpen(false)}
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenThesis={setSelectedThesis}
        bookmarkedTheses={bookmarkedTheses}
        onOpenBookmarksDrawer={() => setBookmarksDrawerOpen(true)}
        selectedAccess={selectedAccess}
        onSelectAccess={setSelectedAccess}
        selectedType={selectedType}
        onSelectType={setSelectedType}
        selectedUniversity={selectedUniversity}
        onSelectUniversity={setSelectedUniversity}
        selectedGeneration={selectedGeneration}
        onSelectGeneration={setSelectedGeneration}
        selectedAuthor={selectedAuthor}
        onSelectAuthor={setSelectedAuthor}
        sortBy={sortBy}
        onSelectSortBy={setSortBy}
        onlySaved={onlySaved}
        onToggleOnlySaved={() => setOnlySaved((v) => !v)}
        activeFiltersCount={rightActiveFiltersCount}
        onResetAllFilters={handleResetAllFilters}
        activeThemeId={effectiveSettings.activeThemeId}
        onSelectTheme={(theme) => setLocalThemeOverride(theme)}
        hasLocalOverride={Boolean(localThemeOverride)}
        onResetTheme={() => setLocalThemeOverride(null)}
        isDarkTheme={isDarkTheme}
        onToggleLightDark={handleToggleLightDark}
        currency={currency}
        onCurrencyChange={setCurrency}
        onGoogleLogin={handleGoogleLogin}
        authBusy={authBusy}
      />

      {/* Floating Elements: Color Studio, Bookmarks Drawer, Quick Deposit & Scroll-to-Top */}
      <FloatingElements
        activeThemeId={effectiveSettings.activeThemeId}
        onSelectTheme={(theme) => setLocalThemeOverride(theme)}
        onResetThemeToAdminDefault={() => setLocalThemeOverride(null)}
        hasLocalOverride={Boolean(localThemeOverride)}
        isAdmin={isAdmin}
        onSaveThemeGlobally={handleSaveThemeGlobally}
        settings={effectiveSettings}
        bookmarkedTheses={bookmarkedTheses}
        bookmarksOpen={bookmarksDrawerOpen}
        onSetBookmarksOpen={setBookmarksDrawerOpen}
        onOpenThesis={setSelectedThesis}
        onNavigateDeposit={() => handleNavigate('deposit')}
        rightSidebarCollapsed={rightSidebarCollapsed}
      />

      {selectedThesis && (
        <Suspense fallback={<ViewLoadingFallback />}>
          <ThesisReaderModal
            thesis={selectedThesis}
            onClose={() => setSelectedThesis(null)}
            user={user}
            userProfile={userProfile}
            isAdmin={isAdmin}
            isBookmarked={bookmarkedIds.has(selectedThesis.id)}
            onToggleBookmark={handleToggleBookmark}
            onGoogleLogin={handleGoogleLogin}
            settings={effectiveSettings}
            currency={currency}
            onUnlockSubscription={(recommendedPlan) => {
              if (recommendedPlan) {
                setSelectedSubscriptionPlan(recommendedPlan);
              }
              setSelectedThesis(null);
              handleNavigate('subscription');
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
