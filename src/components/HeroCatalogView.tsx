import { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bookmark as BookmarkIcon,
  BookOpen,
  Compass,
  FileSpreadsheet,
  Filter,
  Lock,
  RotateCcw,
  Search,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORIES_LIST,
  COUNTRIES_LIST,
  GENERATIONS_META,
  INSTITUTION_NAME,
  formatAmount,
} from '../constants/themes';
import { CurrencyCode, GenerationKey, PlatformSettings, SortOption, Thesis, UserProfile } from '../types';
import {
  PLAN_SHORT_LABELS,
  checkThesisFileAccess,
} from '../utils/accessControl';
import { AccessFilterOption } from '../utils/thesisFilter';

interface HeroCatalogViewProps {
  theses: Thesis[];
  filteredTheses: Thesis[];
  settings: PlatformSettings;
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (thesis: Thesis) => void;
  onOpenThesis: (thesis: Thesis) => void;
  onNavigateSummaries: () => void;
  onNavigateGenerations: () => void;
  onNavigateDeposit: () => void;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  selectedGeneration: 'all' | GenerationKey;
  onSelectGeneration: (gen: 'all' | GenerationKey) => void;
  selectedUniversity: string;
  onSelectUniversity: (u: string) => void;
  selectedCountry: string;
  onSelectCountry: (c: string) => void;
  selectedType: string;
  onSelectType: (t: string) => void;
  selectedAccess: AccessFilterOption;
  onSelectAccess: (a: AccessFilterOption) => void;
  selectedAuthor: string;
  onSelectAuthor: (author: string) => void;
  selectedYear: string;
  onSelectYear: (y: string) => void;
  yearMin: number;
  onYearMinChange: (y: number) => void;
  yearMax: number;
  onYearMaxChange: (y: number) => void;
  sortBy: SortOption;
  onSelectSortBy: (s: SortOption) => void;
  onlySaved: boolean;
  onSetOnlySaved: (fn: boolean | ((prev: boolean) => boolean)) => void;
  onResetAllFilters: () => void;
}

const DEGREE_LEVEL_OPTIONS: { value: string; label: string }[] = [
  { value: 'Thèse de Doctorat', label: 'Doctorat (Thèse de Doctorat)' },
  { value: 'Mémoire de Master', label: 'Master (Mémoire de Master)' },
  { value: 'Mémoire de Licence', label: 'Licence (Mémoire de Licence)' },
  { value: "Rapport d'Ingénieur", label: "Ingénieur (Rapport d'Ingénieur)" },
];

export function HeroCatalogView({
  theses,
  filteredTheses,
  settings,
  user,
  userProfile,
  isAdmin,
  currency,
  onCurrencyChange,
  bookmarkedIds,
  onToggleBookmark,
  onOpenThesis,
  onNavigateSummaries,
  onNavigateGenerations,
  onNavigateDeposit,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchQueryChange: setSearchQuery,
  selectedGeneration,
  onSelectGeneration: setSelectedGeneration,
  selectedUniversity,
  onSelectUniversity: setSelectedUniversity,
  selectedCountry,
  onSelectCountry: setSelectedCountry,
  selectedType,
  onSelectType: setSelectedType,
  selectedAccess,
  onSelectAccess: setSelectedAccess,
  selectedAuthor,
  onSelectAuthor,
  selectedYear,
  onSelectYear: setSelectedYear,
  yearMin,
  onYearMinChange: setYearMin,
  yearMax,
  onYearMaxChange: setYearMax,
  sortBy,
  onSelectSortBy: setSortBy,
  onlySaved,
  onSetOnlySaved: setOnlySaved,
  onResetAllFilters,
}: HeroCatalogViewProps) {
  const selectedDiscipline = selectedCategory;
  const setSelectedDiscipline = onSelectCategory;
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const uniqueCountries = useMemo(() => {
    const set = new Set(theses.map((t) => t.country).filter(Boolean));
    COUNTRIES_LIST.forEach((c) => {
      if (set.has(c)) set.add(c);
    });
    return Array.from(set).sort();
  }, [theses]);

  const activeCategories = useMemo(
    () =>
      settings.categories && settings.categories.length > 0
        ? settings.categories
        : [...CATEGORIES_LIST],
    [settings.categories]
  );

  const uniqueDisciplines = useMemo(() => {
    const set = new Set([...activeCategories, ...theses.map((t) => t.discipline)]);
    return Array.from(set).filter(Boolean);
  }, [theses, activeCategories]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cat of activeCategories) counts.set(cat, 0);
    for (const t of theses) {
      counts.set(t.discipline, (counts.get(t.discipline) || 0) + 1);
    }
    return counts;
  }, [theses, activeCategories]);

  const uniqueUniversities = useMemo(() => {
    const set = new Set(theses.map((t) => t.university).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [theses]);

  const uniqueYears = useMemo(() => {
    const set = new Set(theses.map((t) => t.defenseYear).filter(Boolean));
    return Array.from(set).sort((a, b) => b - a);
  }, [theses]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim()) count++;
    if (selectedGeneration !== 'all') count++;
    if (selectedDiscipline !== 'all') count++;
    if (selectedUniversity !== 'all') count++;
    if (selectedCountry !== 'all') count++;
    if (selectedType !== 'all') count++;
    if (selectedAccess !== 'all') count++;
    if (selectedAuthor.trim()) count++;
    if (selectedYear !== 'all') count++;
    else if (yearMin !== 1990 || yearMax !== 2026) count++;
    if (onlySaved) count++;
    return count;
  }, [
    searchQuery,
    selectedGeneration,
    selectedDiscipline,
    selectedUniversity,
    selectedCountry,
    selectedType,
    selectedAccess,
    selectedAuthor,
    selectedYear,
    yearMin,
    yearMax,
    onlySaved,
  ]);

  const leadThesis = filteredTheses[0] || null;
  const secondaryTheses = filteredTheses.slice(1, 3);
  const archiveTheses = filteredTheses.slice(3);

  const resetFilters = () => {
    onResetAllFilters();
  };

  return (
    <div className="space-y-12 pb-16">
      {/* Announcement strip when configured by admin */}
      {settings.announcementBanner && (
        <div
          className="border-b px-5 py-2.5 text-center text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
        >
          <span>{settings.announcementBanner}</span>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          <span className="font-mono-tabular">
            Pass dès {formatAmount(settings.studentMonthlyPriceXof, currency)}/mois
          </span>
        </div>
      )}

      {/* Editorial Split Hero */}
      <section className="max-w-[1360px] mx-auto px-5 md:px-8 pt-6 md:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6 py-2">
            <div className="space-y-4">
              <p
                className="text-xs font-medium tracking-widest uppercase"
                style={{ color: 'var(--brand-accent)' }}
              >
                {INSTITUTION_NAME}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-tight text-balance">
                Mémoires et thèses d’hier à aujourd’hui, classés par générations et thèmes.
              </h1>
              <p
                className="text-base sm:text-lg leading-relaxed max-w-2xl"
                style={{ color: 'var(--text-muted)' }}
              >
                {settings.tagline}. Recherchez librement les notices et résumés ; l’ouverture des
                fichiers intégraux dépend de votre abonnement actif.
              </p>
            </div>

            {/* Instant Search Bar */}
            <div className="space-y-4">
              <div
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 border theme-surface card-radius"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center gap-3 flex-1 px-3 py-1.5">
                  <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un thème, une problématique, un auteur, une université..."
                    className="w-full bg-transparent text-sm focus:outline-none"
                    style={{ color: 'var(--text-primary)' }}
                    aria-label="Rechercher dans le catalogue"
                  />
                </div>
                <a
                  href="#catalogue-archives"
                  className="btn-primary px-5 py-2.5 text-sm font-semibold text-center whitespace-nowrap shrink-0"
                >
                  Explorer ({filteredTheses.length})
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-sm">
                <button
                  type="button"
                  onClick={onNavigateSummaries}
                  className="inline-flex items-center gap-2 font-medium hover:underline cursor-pointer whitespace-nowrap"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                  Tableau de bord Résumés & Détails
                </button>
                <span aria-hidden="true" style={{ color: 'var(--border-hairline)' }}>
                  |
                </span>
                <button
                  type="button"
                  onClick={onNavigateGenerations}
                  className="inline-flex items-center gap-2 font-medium hover:underline cursor-pointer whitespace-nowrap"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  Thèmes par génération
                </button>
                <span aria-hidden="true" style={{ color: 'var(--border-hairline)' }}>
                  |
                </span>
                <button
                  type="button"
                  onClick={onNavigateDeposit}
                  className="inline-flex items-center gap-2 font-medium hover:underline cursor-pointer whitespace-nowrap"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  Déposer un mémoire
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div
              className="h-full min-h-[280px] lg:min-h-[390px] overflow-hidden border card-radius relative"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              {!heroImgFailed ? (
                <img
                  src={`${import.meta.env.BASE_URL}src/assets/images/hero_library_abidjan_1796377410464.jpg`}
                  alt="Salle de lecture universitaire en Côte d'Ivoire avec archives de thèses et chercheurs"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                  <BookOpen className="w-10 h-10 mb-3" style={{ color: 'var(--brand-primary)' }} />
                  <p className="font-display text-2xl font-semibold">{settings.siteName}</p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    Archives Universitaires Numériques
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white">
                <p className="text-xs font-serif italic">
                  Fig. 1 — Salle de recherche universitaire · Fonds documentaire inter-générationnel (1990–2026)
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column Operational Utility Strip */}
        <div
          className="mt-8 grid grid-cols-2 lg:grid-cols-4 border card-radius theme-surface divide-y lg:divide-y-0 lg:divide-x"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="p-4 sm:p-5" style={{ borderColor: 'var(--border-hairline)' }}>
            <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Documents indexés
            </p>
            <p className="font-mono-tabular text-2xl font-semibold mt-1">{theses.length}</p>
          </div>
          <div className="p-4 sm:p-5" style={{ borderColor: 'var(--border-hairline)' }}>
            <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Générations couvertes
            </p>
            <p className="font-mono-tabular text-2xl font-semibold mt-1">1990 – 2026</p>
          </div>
          <div className="p-4 sm:p-5" style={{ borderColor: 'var(--border-hairline)' }}>
            <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Pays contributeurs
            </p>
            <p className="font-mono-tabular text-2xl font-semibold mt-1">
              {new Set(theses.map((t) => t.country)).size} pays
            </p>
          </div>
          <div
            className="p-4 sm:p-5 flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div>
              <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Devise d’affichage
              </p>
              <p className="font-mono-tabular text-sm font-semibold mt-1">
                {formatAmount(settings.studentMonthlyPriceXof, currency)} / mois
              </p>
            </div>
            <select
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              aria-label="Choisir la devise"
              className="px-2.5 py-1.5 text-xs font-medium border btn-radius bg-transparent cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            >
              <option value="XOF">XOF (FCFA)</option>
              <option value="EUR">EUR (€)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Multi-dimensional Filter Bar */}
      <section
        id="catalogue-archives"
        className="max-w-[1360px] mx-auto px-5 md:px-8 space-y-6"
      >
        <div
          className="p-5 sm:p-6 border theme-surface card-radius space-y-5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {/* Header Row */}
          <div
            className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center gap-2.5">
              <Filter className="w-4 h-4 shrink-0" style={{ color: 'var(--brand-primary)' }} />
              <div>
                <h2 className="font-display text-2xl font-semibold">
                  Barre de recherche avancée du catalogue
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Filtrez les thèses et mémoires par année, domaine d’études, université d’origine et niveau de diplôme.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setOnlySaved((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border btn-radius cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: onlySaved ? 'var(--brand-primary)' : 'var(--border-hairline)',
                  backgroundColor: onlySaved ? 'var(--bg-subtle)' : 'transparent',
                  color: onlySaved ? 'var(--brand-primary)' : 'var(--text-primary)',
                }}
              >
                <BookmarkIcon className="w-3.5 h-3.5" />
                Mes favoris ({bookmarkedIds.size})
              </button>
              {activeFiltersCount > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border btn-radius cursor-pointer whitespace-nowrap"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Réinitialiser ({activeFiltersCount})
                </button>
              )}
            </div>
          </div>

          {/* Quick Interactive Category Strip (7 Official Categories) */}
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Catégories de recherche
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDiscipline('all')}
                className="px-3 py-1.5 text-xs font-medium border btn-radius whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor:
                    selectedDiscipline === 'all' ? 'var(--brand-primary)' : 'var(--bg-canvas)',
                  borderColor:
                    selectedDiscipline === 'all' ? 'var(--brand-primary)' : 'var(--border-hairline)',
                  color:
                    selectedDiscipline === 'all' ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                }}
              >
                Toutes ({theses.length})
              </button>
              {activeCategories.map((cat) => {
                const active = selectedDiscipline === cat;
                const count = categoryCounts.get(cat) || 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedDiscipline(active ? 'all' : cat)}
                    className="px-3 py-1.5 text-xs font-medium border btn-radius whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-canvas)',
                      borderColor: active ? 'var(--brand-primary)' : 'var(--border-hairline)',
                      color: active ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                    }}
                  >
                    {cat} <span className="font-mono-tabular opacity-80">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Direct Keyword Search + Sort */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div
              className="lg:col-span-9 flex items-center gap-3 px-3.5 py-2.5 border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher par mots-clés, titre, auteur, problématique ou sujet..."
                className="w-full bg-transparent text-sm focus:outline-none"
                style={{ color: 'var(--text-primary)' }}
                aria-label="Recherche textuelle dans la barre avancée"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Effacer le texte recherché"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <label className="lg:col-span-3 flex items-center gap-2 px-3 py-2 border btn-radius theme-canvas" style={{ borderColor: 'var(--border-hairline)' }}>
              <span className="text-xs font-medium whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                Trier :
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Trier les résultats"
                className="w-full bg-transparent text-sm font-medium focus:outline-none cursor-pointer"
                style={{ color: 'var(--text-primary)' }}
              >
                <option value="recent">Plus récents</option>
                <option value="oldest">Plus anciens</option>
                <option value="popular">Plus consultés</option>
                <option value="title">Titre (A–Z)</option>
              </select>
            </label>
          </div>

          {/* Primary 4 Criteria Requested: Année, Domaine d'études, Université d'origine, Niveau de diplôme */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Année de soutenance
              </span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas font-mono-tabular cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <option value="all">Toutes les années ({yearMin}–{yearMax})</option>
                {uniqueYears.map((yr) => (
                  <option key={yr} value={String(yr)}>
                    Année {yr}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Catégorie / Domaine d’études
              </span>
              <select
                value={selectedDiscipline}
                onChange={(e) => setSelectedDiscipline(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <option value="all">Toutes les catégories</option>
                {uniqueDisciplines.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Université d’origine
              </span>
              <select
                value={selectedUniversity}
                onChange={(e) => setSelectedUniversity(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <option value="all">Toutes les universités</option>
                {uniqueUniversities.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Niveau de diplôme
              </span>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <option value="all">Tous les niveaux</option>
                {DEGREE_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Secondary Row: Generation Segmented Control + Access Tier + Country + Custom Year Range */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="lg:col-span-5 space-y-1.5">
              <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Génération académique
              </p>
              <div
                className="flex flex-wrap items-center gap-1 p-1 border btn-radius"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setSelectedGeneration('all')}
                  className="px-2.5 py-1.5 text-xs font-medium btn-radius whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: selectedGeneration === 'all' ? 'var(--bg-surface)' : 'transparent',
                    color: selectedGeneration === 'all' ? 'var(--brand-primary)' : 'var(--text-muted)',
                  }}
                >
                  Toutes
                </button>
                {(Object.keys(GENERATIONS_META) as GenerationKey[]).map((gen) => (
                  <button
                    key={gen}
                    type="button"
                    onClick={() => setSelectedGeneration(gen)}
                    className="px-2.5 py-1.5 text-xs font-medium btn-radius whitespace-nowrap shrink-0 cursor-pointer transition-colors font-mono-tabular"
                    style={{
                      backgroundColor: selectedGeneration === gen ? 'var(--bg-surface)' : 'transparent',
                      color: selectedGeneration === gen ? 'var(--brand-primary)' : 'var(--text-muted)',
                    }}
                  >
                    {GENERATIONS_META[gen].label}
                  </button>
                ))}
              </div>
            </div>

            <label className="lg:col-span-3 block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Accès / Abonnement fichier
              </span>
              <select
                value={selectedAccess}
                onChange={(e) => setSelectedAccess(e.target.value as AccessFilterOption)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <option value="all">Tous niveaux d’accès</option>
                <option value="unlocked">Débloqués pour mon compte</option>
                <option value="none">Accès Libre (Gratuit)</option>
                <option value="student_monthly">Pass Étudiant Mensuel</option>
                <option value="researcher_annual">Pass Chercheur Annuel</option>
                <option value="institution">Pass Institution & Labo</option>
              </select>
            </label>

            <label className="lg:col-span-2 block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Pays de soutenance
              </span>
              <select
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <option value="all">Tous les pays</option>
                {uniqueCountries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <div className="lg:col-span-2 grid grid-cols-2 gap-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  De
                </span>
                <input
                  type="number"
                  min={1960}
                  max={2030}
                  disabled={selectedYear !== 'all'}
                  value={yearMin}
                  onChange={(e) => setYearMin(Number(e.target.value) || 1960)}
                  className="w-full px-2.5 py-2 text-sm border btn-radius theme-canvas font-mono-tabular disabled:opacity-50"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  À
                </span>
                <input
                  type="number"
                  min={1960}
                  max={2030}
                  disabled={selectedYear !== 'all'}
                  value={yearMax}
                  onChange={(e) => setYearMax(Number(e.target.value) || 2030)}
                  className="w-full px-2.5 py-2 text-sm border btn-radius theme-canvas font-mono-tabular disabled:opacity-50"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </label>
            </div>
          </div>

          {/* Live Results Summary Strip */}
          <div
            className="pt-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
          >
            <p className="font-mono-tabular font-medium" style={{ color: 'var(--text-primary)' }}>
              {filteredTheses.length} {filteredTheses.length > 1 ? 'résultats trouvés' : 'résultat trouvé'} sur {theses.length}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {selectedYear !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedYear('all')}
                  className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Année : {selectedYear} <X className="w-3 h-3" />
                </button>
              )}
              {selectedDiscipline !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedDiscipline('all')}
                  className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Catégorie : {selectedDiscipline} <X className="w-3 h-3" />
                </button>
              )}
              {selectedUniversity !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedUniversity('all')}
                  className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Université : {selectedUniversity} <X className="w-3 h-3" />
                </button>
              )}
              {selectedType !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedType('all')}
                  className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Diplôme : {selectedType} <X className="w-3 h-3" />
                </button>
              )}
              {selectedAuthor.trim() && (
                <button
                  type="button"
                  onClick={() => onSelectAuthor('')}
                  className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Auteur : {selectedAuthor.trim()} <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Empty State */}
        {filteredTheses.length === 0 ? (
          <div
            className="p-12 text-center border theme-surface card-radius space-y-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <p className="font-display text-2xl font-semibold">
              Aucun document ne correspond à ces critères
            </p>
            <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
              Élargissez la plage d’années ou réinitialisez les filtres de génération et de pays pour
              consulter l’ensemble du fonds documentaire.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="btn-primary px-5 py-2 text-sm font-medium cursor-pointer"
            >
              Afficher tout le catalogue
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Editorial 3-Tier Salience: Lead Work + 2 Secondary Features */}
            {leadThesis && (() => {
              const leadAccess = checkThesisFileAccess({
                thesis: leadThesis,
                user,
                userProfile,
                isAdmin,
                settings,
              });
              return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Lead Feature Card */}
                <article
                  className="lg:col-span-7 p-6 sm:p-8 border theme-surface card-radius flex flex-col justify-between gap-6 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
                  style={{ borderColor: 'var(--border-hairline)' }}
                  onClick={() => onOpenThesis(leadThesis)}
                >
                  <div className="space-y-4">
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium"
                    >
                      <div className="flex flex-wrap items-center gap-2" style={{ color: 'var(--brand-accent)' }}>
                        <span>{leadThesis.type}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">Soutenu en {leadThesis.defenseYear}</span>
                        <span aria-hidden="true">·</span>
                        <span>Génération {leadThesis.generation}</span>
                      </div>
                      <span
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{ color: leadAccess.canAccess ? 'var(--brand-primary)' : 'var(--brand-accent)' }}
                      >
                        {leadAccess.canAccess ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        {PLAN_SHORT_LABELS[leadAccess.requiredPlan]}
                        {leadAccess.canAccess ? ' · Débloqué' : ' · Abonnement requis'}
                      </span>
                    </div>

                    <h3 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-balance">
                      {leadThesis.title}
                    </h3>

                    <p
                      className="text-sm sm:text-base leading-relaxed line-clamp-3"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {leadThesis.abstract}
                    </p>
                  </div>

                  <div
                    className="pt-4 border-t flex flex-wrap items-center justify-between gap-4 text-xs"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {leadThesis.authorName}
                      </p>
                      <p style={{ color: 'var(--text-muted)' }}>
                        {leadThesis.university} · {leadThesis.country}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBookmark(leadThesis);
                        }}
                        className="p-2 border btn-radius cursor-pointer"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          color: bookmarkedIds.has(leadThesis.id)
                            ? 'var(--brand-primary)'
                            : 'var(--text-muted)',
                        }}
                        aria-label="Enregistrer dans les favoris"
                      >
                        <BookmarkIcon
                          className="w-4 h-4"
                          fill={bookmarkedIds.has(leadThesis.id) ? 'currentColor' : 'none'}
                        />
                      </button>
                      <span
                        className="btn-primary px-4 py-2 text-xs font-semibold whitespace-nowrap"
                      >
                        {leadAccess.canAccess ? 'Lire le fichier' : 'Voir notice & accès'}
                      </span>
                    </div>
                  </div>
                </article>

                {/* Secondary Features Stack */}
                <div className="lg:col-span-5 flex flex-col gap-6">
                  {secondaryTheses.map((item) => {
                    const itemAccess = checkThesisFileAccess({
                      thesis: item,
                      user,
                      userProfile,
                      isAdmin,
                      settings,
                    });
                    return (
                    <article
                      key={item.id}
                      onClick={() => onOpenThesis(item)}
                      className="flex-1 p-6 border theme-surface card-radius flex flex-col justify-between gap-4 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <div className="space-y-2.5">
                        <div
                          className="flex flex-wrap items-center justify-between gap-2 text-xs"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span style={{ color: 'var(--brand-primary)' }} className="font-medium">
                              {item.discipline}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">{item.defenseYear}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.country}</span>
                          </div>
                          <span
                            className="inline-flex items-center gap-1 font-semibold"
                            style={{ color: itemAccess.canAccess ? 'var(--brand-primary)' : 'var(--brand-accent)' }}
                          >
                            {itemAccess.canAccess ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            {PLAN_SHORT_LABELS[itemAccess.requiredPlan]}
                          </span>
                        </div>
                        <h3 className="font-display text-2xl font-semibold leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-sm line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                          {item.abstract}
                        </p>
                      </div>
                      <div
                        className="pt-3 border-t flex items-center justify-between gap-3 text-xs"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <span className="truncate font-medium">
                          {item.authorName} · {item.university}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleBookmark(item);
                          }}
                          className="p-1.5 cursor-pointer"
                          style={{
                            color: bookmarkedIds.has(item.id)
                              ? 'var(--brand-primary)'
                              : 'var(--text-muted)',
                          }}
                          aria-label="Enregistrer dans les favoris"
                        >
                          <BookmarkIcon
                            className="w-4 h-4"
                            fill={bookmarkedIds.has(item.id) ? 'currentColor' : 'none'}
                          />
                        </button>
                      </div>
                    </article>
                    );
                  })}
                </div>
              </div>
              );
            })()}

            {/* Department / Archive List */}
            {archiveTheses.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-hairline)' }}>
                  <h3 className="font-display text-2xl font-semibold">
                    Fonds documentaire complet
                  </h3>
                  <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {archiveTheses.length} notices complémentaires
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {archiveTheses.map((item) => {
                    const itemAccess = checkThesisFileAccess({
                      thesis: item,
                      user,
                      userProfile,
                      isAdmin,
                      settings,
                    });
                    return (
                    <article
                      key={item.id}
                      onClick={() => onOpenThesis(item)}
                      className="p-6 border theme-surface card-radius flex flex-col justify-between gap-4 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <div className="space-y-2.5">
                        <div
                          className="flex flex-wrap items-center justify-between gap-2 text-xs"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <div className="flex items-center gap-2">
                            <span>{item.type}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">{item.defenseYear}</span>
                          </div>
                          <span
                            className="inline-flex items-center gap-1 font-semibold"
                            style={{ color: itemAccess.canAccess ? 'var(--brand-primary)' : 'var(--brand-accent)' }}
                          >
                            {itemAccess.canAccess ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            {PLAN_SHORT_LABELS[itemAccess.requiredPlan]}
                          </span>
                        </div>
                        <h4 className="font-display text-xl font-semibold leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-xs font-medium" style={{ color: 'var(--brand-primary)' }}>
                          {item.discipline} · {item.theme}
                        </p>
                        <p className="text-sm line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                          {item.abstract}
                        </p>
                      </div>
                      <div
                        className="pt-3 border-t flex items-center justify-between gap-2 text-xs"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="truncate">
                          <span className="font-medium">{item.authorName}</span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span style={{ color: 'var(--text-muted)' }}>{item.country}</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleBookmark(item);
                          }}
                          className="p-1.5 cursor-pointer shrink-0"
                          style={{
                            color: bookmarkedIds.has(item.id)
                              ? 'var(--brand-primary)'
                              : 'var(--text-muted)',
                          }}
                          aria-label="Enregistrer dans les favoris"
                        >
                          <BookmarkIcon
                            className="w-4 h-4"
                            fill={bookmarkedIds.has(item.id) ? 'currentColor' : 'none'}
                          />
                        </button>
                      </div>
                    </article>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
