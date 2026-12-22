import { User } from 'firebase/auth';
import { GenerationKey, PlanId, PlatformSettings, SortOption, Thesis, UserProfile } from '../types';
import { PLAN_SHORT_LABELS, checkThesisFileAccess, resolveThesisRequiredPlan } from './accessControl';

export type AccessFilterOption = 'all' | 'unlocked' | PlanId;

export interface ThesisFilterParams {
  theses: Thesis[];
  searchQuery: string;
  selectedGeneration: 'all' | GenerationKey;
  selectedCategory: string;
  selectedUniversity: string;
  selectedCountry: string;
  selectedType: string;
  selectedAccess: AccessFilterOption;
  selectedAuthor: string;
  selectedYear: string;
  yearMin: number;
  yearMax: number;
  sortBy: SortOption;
  onlySaved: boolean;
  bookmarkedIds: Set<string>;
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  settings: PlatformSettings;
}

export function filterAndSortTheses(params: ThesisFilterParams): Thesis[] {
  const {
    theses,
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
    settings,
  } = params;

  const q = searchQuery.trim().toLowerCase();
  const authorQ = selectedAuthor.trim().toLowerCase();
  const exactYear = selectedYear !== 'all' ? Number(selectedYear) : null;

  return theses
    .filter((t) => {
      if (onlySaved && !bookmarkedIds.has(t.id)) return false;
      if (selectedGeneration !== 'all' && t.generation !== selectedGeneration) return false;
      if (selectedCategory !== 'all' && t.discipline !== selectedCategory) return false;
      if (selectedUniversity !== 'all' && t.university !== selectedUniversity) return false;
      if (selectedCountry !== 'all' && t.country !== selectedCountry) return false;
      if (selectedType !== 'all' && t.type !== selectedType) return false;
      if (authorQ && !(t.authorName || '').toLowerCase().includes(authorQ)) return false;

      if (selectedAccess !== 'all') {
        if (selectedAccess === 'unlocked') {
          const decision = checkThesisFileAccess({
            thesis: t,
            user,
            userProfile,
            isAdmin,
            settings,
          });
          if (!decision.canAccess) return false;
        } else if (resolveThesisRequiredPlan(t) !== selectedAccess) {
          return false;
        }
      }

      if (exactYear !== null && t.defenseYear !== exactYear) return false;
      if (exactYear === null && (t.defenseYear < yearMin || t.defenseYear > yearMax)) {
        return false;
      }

      if (!q) return true;
      return (
        (t.title || '').toLowerCase().includes(q) ||
        (t.authorName || '').toLowerCase().includes(q) ||
        (t.theme || '').toLowerCase().includes(q) ||
        (t.discipline || '').toLowerCase().includes(q) ||
        (t.university || '').toLowerCase().includes(q) ||
        (t.abstract || '').toLowerCase().includes(q) ||
        (t.problemStatement || '').toLowerCase().includes(q) ||
        (t.keywords || []).some((k) => (k || '').toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (sortBy === 'oldest') {
        const yearDiff = (a.defenseYear || 0) - (b.defenseYear || 0);
        if (yearDiff !== 0) return yearDiff;
        return (a.title || '').localeCompare(b.title || '', 'fr');
      }
      if (sortBy === 'popular') return (b.viewsCount || 0) - (a.viewsCount || 0);
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '', 'fr');
      const yearDiff = (b.defenseYear || 0) - (a.defenseYear || 0);
      if (yearDiff !== 0) return yearDiff;
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      return (b.viewsCount || 0) - (a.viewsCount || 0);
    });
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const raw = value === undefined || value === null ? '' : String(value);
  const normalized = raw.replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  if (/[",;\n]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return `"${normalized}"`;
}

export function exportThesesToCsv(theses: Thesis[]): void {
  if (typeof window === 'undefined' || theses.length === 0) return;

  const headers = [
    'ID',
    'Titre',
    'Type de diplôme',
    'Auteur',
    'Directeur de recherche',
    'Université',
    'Pays',
    'Catégorie',
    'Thème',
    'Génération',
    'Année de soutenance',
    'Pages',
    'Langue',
    "Formule d'accès",
    'Consultations',
    'Mots-clés',
    'Résumé',
  ];

  const rows = theses.map((t) => {
    const requiredPlan = resolveThesisRequiredPlan(t);
    return [
      escapeCsvCell(t.id),
      escapeCsvCell(t.title),
      escapeCsvCell(t.type),
      escapeCsvCell(t.authorName),
      escapeCsvCell(t.supervisor),
      escapeCsvCell(t.university),
      escapeCsvCell(t.country),
      escapeCsvCell(t.discipline),
      escapeCsvCell(t.theme),
      escapeCsvCell(t.generation),
      escapeCsvCell(t.defenseYear),
      escapeCsvCell(t.pagesCount),
      escapeCsvCell(t.language),
      escapeCsvCell(PLAN_SHORT_LABELS[requiredPlan]),
      escapeCsvCell(t.viewsCount || 0),
      escapeCsvCell((t.keywords || []).join(' ; ')),
      escapeCsvCell(t.abstract),
    ].join(';');
  });

  const csvContent = `\uFEFF${headers.map(escapeCsvCell).join(';')}\r\n${rows.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `savoirci_theses_filtrees_${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
