import { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowUpRight,
  Bookmark as BookmarkIcon,
  BookOpen,
  CheckCircle2,
  Edit3,
  FileSpreadsheet,
  Layers,
  LayoutList,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Table2,
  Trash2,
  Unlock,
  X,
  XCircle,
} from 'lucide-react';
import { CATEGORIES_LIST, GENERATIONS_META, INSTITUTION_NAME } from '../constants/themes';
import {
  createThesisRecord,
  deleteThesisAdmin,
  resetThesesToSeedSuperAdmin,
  updateThesisAdmin,
  updateThesisAuthorPending,
} from '../firebase';
import { GenerationKey, PlatformSettings, Thesis, UserProfile } from '../types';
import {
  PLAN_LABELS,
  PLAN_SHORT_LABELS,
  checkThesisFileAccess,
  getDefaultPlanForDocumentType,
} from '../utils/accessControl';
import { ThesisEditorModal, ThesisEditorPayload } from './ThesisEditorModal';

interface SummariesDashboardViewProps {
  theses: Thesis[];
  categoriesList: string[];
  persistedIds: Set<string>;
  user: User | null;
  userProfile: UserProfile | null;
  settings: PlatformSettings;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  defaultCountry: string;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (thesis: Thesis) => void;
  onOpenThesis: (thesis: Thesis) => void;
  onNavigateCatalogCategory: (category: string) => void;
  onNavigateDeposit: () => void;
  onRequireLogin: () => void;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
}

export function SummariesDashboardView({
  theses,
  categoriesList,
  persistedIds,
  user,
  userProfile,
  settings,
  isAdmin,
  isSuperAdmin,
  defaultCountry,
  bookmarkedIds,
  onToggleBookmark,
  onOpenThesis,
  onNavigateCatalogCategory,
  onNavigateDeposit,
  onRequireLogin,
  selectedCategory,
  onSelectCategory,
}: SummariesDashboardViewProps) {
  const [query, setQuery] = useState('');
  const [generationFilter, setGenerationFilter] = useState<'all' | GenerationKey>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [displayMode, setDisplayMode] = useState<'details' | 'table'>('details');
  const [selectedThesisId, setSelectedThesisId] = useState<string | null>(null);

  // Add / Edit / Delete / Reset state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<'create' | 'edit'>('create');
  const [editingThesis, setEditingThesis] = useState<Thesis | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetSeed, setConfirmResetSeed] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const activeCategories = useMemo(
    () => (categoriesList.length > 0 ? categoriesList : [...CATEGORIES_LIST]),
    [categoriesList]
  );

  const categorySummaries = useMemo(() => {
    return activeCategories.map((cat) => {
      const items = theses.filter((t) => t.discipline === cat);
      const totalPages = items.reduce((sum, t) => sum + (t.pagesCount || 0), 0);
      const latestYear =
        items.length > 0 ? Math.max(...items.map((t) => t.defenseYear || 0)) : null;
      return {
        category: cat,
        count: items.length,
        totalPages,
        latestYear,
      };
    });
  }, [theses, activeCategories]);

  const filteredTheses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return theses
      .filter((t) => {
        if (selectedCategory !== 'all' && t.discipline !== selectedCategory) return false;
        if (generationFilter !== 'all' && t.generation !== generationFilter) return false;
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (!q) return true;
        return (
          (t.title || '').toLowerCase().includes(q) ||
          (t.authorName || '').toLowerCase().includes(q) ||
          (t.abstract || '').toLowerCase().includes(q) ||
          (t.problemStatement || '').toLowerCase().includes(q) ||
          (t.methodology || '').toLowerCase().includes(q) ||
          (t.theme || '').toLowerCase().includes(q) ||
          (t.university || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.defenseYear || 0) - (a.defenseYear || 0));
  }, [theses, selectedCategory, generationFilter, typeFilter, query]);

  useEffect(() => {
    if (filteredTheses.length === 0) {
      setSelectedThesisId(null);
      return;
    }
    if (!selectedThesisId || !filteredTheses.some((t) => t.id === selectedThesisId)) {
      setSelectedThesisId(filteredTheses[0].id);
    }
  }, [filteredTheses, selectedThesisId]);

  const activeThesis = useMemo(
    () => filteredTheses.find((t) => t.id === selectedThesisId) || filteredTheses[0] || null,
    [filteredTheses, selectedThesisId]
  );

  const totalPagesFiltered = useMemo(
    () => filteredTheses.reduce((sum, t) => sum + (t.pagesCount || 0), 0),
    [filteredTheses]
  );
  const totalViewsFiltered = useMemo(
    () => filteredTheses.reduce((sum, t) => sum + (t.viewsCount || 0), 0),
    [filteredTheses]
  );
  const uniqueUniversitiesCount = useMemo(
    () => new Set(filteredTheses.map((t) => t.university).filter(Boolean)).size,
    [filteredTheses]
  );

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    generationFilter !== 'all' ||
    typeFilter !== 'all' ||
    query.trim().length > 0;

  const handleResetFilters = () => {
    onSelectCategory('all');
    setGenerationFilter('all');
    setTypeFilter('all');
    setQuery('');
    setConfirmDeleteId(null);
  };

  const canEditThesis = (t: Thesis) => {
    if (isAdmin) return true;
    return Boolean(user && user.uid === t.authorId && t.status === 'pending');
  };

  const handleOpenCreate = () => {
    if (!user) {
      onRequireLogin();
      return;
    }
    if (!isAdmin) {
      onNavigateDeposit();
      return;
    }
    setEditorMode('create');
    setEditingThesis(null);
    setEditorOpen(true);
  };

  const handleOpenEdit = (t: Thesis) => {
    setEditorMode('edit');
    setEditingThesis(t);
    setEditorOpen(true);
    setConfirmDeleteId(null);
  };

  const handleEditorSubmit = async (payload: ThesisEditorPayload) => {
    if (!user) return;
    setFeedback(null);

    if (editorMode === 'create') {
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
      setSelectedThesisId(thesisId);
      setFeedback({
        kind: 'ok',
        text: `Résumé et notice « ${payload.title} » ajoutés avec succès.`,
      });
      return;
    }

    if (editingThesis) {
      if (isAdmin) {
        if (persistedIds.has(editingThesis.id)) {
          await updateThesisAdmin(editingThesis.id, {
            ...payload,
            status: payload.status || editingThesis.status,
            isFeatured: payload.isFeatured ?? editingThesis.isFeatured,
          });
        } else {
          await createThesisRecord({
            id: editingThesis.id,
            ...payload,
            authorId: user.uid,
            status: payload.status || 'approved',
            requiredPlan: payload.requiredPlan || getDefaultPlanForDocumentType(payload.type),
            isFeatured: payload.isFeatured ?? editingThesis.isFeatured,
            viewsCount: editingThesis.viewsCount || 0,
          });
        }
      } else {
        await updateThesisAuthorPending(editingThesis.id, payload);
      }
      setFeedback({
        kind: 'ok',
        text: `Notice « ${payload.title} » mise à jour.`,
      });
    }
  };

  const handleDeleteThesis = async (t: Thesis) => {
    if (!isAdmin) return;
    if (!persistedIds.has(t.id)) {
      setConfirmDeleteId(null);
      setFeedback({
        kind: 'err',
        text: "Cette notice provient du jeu de démonstration local. Cliquez sur « Réinitialiser le fonds » ou publiez le fonds initial dans l'Administration pour gérer les suppressions.",
      });
      return;
    }
    setBusyAction(true);
    setFeedback(null);
    try {
      await deleteThesisAdmin(t.id);
      setConfirmDeleteId(null);
      setFeedback({
        kind: 'ok',
        text: `Notice « ${t.title} » supprimée du fonds documentaire.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la suppression.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleResetSeedCatalog = async () => {
    if (!isSuperAdmin) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const count = await resetThesesToSeedSuperAdmin();
      setConfirmResetSeed(false);
      handleResetFilters();
      setFeedback({
        kind: 'ok',
        text: `Fonds documentaire réinitialisé aux ${count} notices scientifiques initiales.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la réinitialisation.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-5 md:px-8 py-10 space-y-8">
      {/* Header */}
      <header
        className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b pb-6"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="space-y-2 max-w-2xl">
          <p
            className="text-xs font-medium uppercase tracking-widest"
            style={{ color: 'var(--brand-accent)' }}
          >
            {INSTITUTION_NAME}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-tight">
            Tableau de bord des résumés et détails
          </h1>
          <p className="text-sm sm:text-base" style={{ color: 'var(--text-muted)' }}>
            Parcourez les {activeCategories.length} catégories de recherche, comparez les résumés
            scientifiques et vérifiez le niveau d’abonnement requis pour ouvrir chaque fichier.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-end">
          <button
            type="button"
            onClick={handleOpenCreate}
            className="btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Ajouter un résumé
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3 py-2 text-xs font-medium border btn-radius inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Réinitialiser filtres
            </button>
          )}

          {isSuperAdmin &&
            (!confirmResetSeed ? (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setConfirmResetSeed(true)}
                className="px-3 py-2 text-xs font-medium border btn-radius inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser le fonds
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleResetSeedCatalog}
                  className="px-3 py-2 text-xs font-semibold border btn-radius bg-red-600 text-white cursor-pointer whitespace-nowrap"
                  style={{ borderColor: '#DC2626' }}
                >
                  Confirmer réinitialisation
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetSeed(false)}
                  className="px-2.5 py-2 text-xs border btn-radius cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  Annuler
                </button>
              </div>
            ))}

          {/* Display Mode Switch */}
          <div
            className="flex items-center gap-1 p-1 border btn-radius shrink-0"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              onClick={() => setDisplayMode('details')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium btn-radius cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: displayMode === 'details' ? 'var(--bg-surface)' : 'transparent',
                color: displayMode === 'details' ? 'var(--brand-primary)' : 'var(--text-muted)',
              }}
            >
              <LayoutList className="w-3.5 h-3.5" />
              Fiches & Détails
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('table')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium btn-radius cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: displayMode === 'table' ? 'var(--bg-surface)' : 'transparent',
                color: displayMode === 'table' ? 'var(--brand-primary)' : 'var(--text-muted)',
              }}
            >
              <Table2 className="w-3.5 h-3.5" />
              Tableau comparatif
            </button>
          </div>
        </div>
      </header>

      {feedback && (
        <div
          className="p-4 border btn-radius text-xs sm:text-sm flex items-center justify-between gap-3 theme-surface"
          style={{ borderColor: feedback.kind === 'ok' ? 'var(--brand-primary)' : '#DC2626' }}
        >
          <div className="flex items-center gap-2">
            {feedback.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--brand-primary)' }} />
            ) : (
              <XCircle className="w-4 h-4 shrink-0 text-red-600" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline cursor-pointer shrink-0"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Operational KPI Strip */}
      <div
        className="grid grid-cols-2 lg:grid-cols-4 border theme-surface card-radius divide-y lg:divide-y-0 lg:divide-x"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="p-4 sm:p-5" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Résumés filtrés
          </p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1">
            {filteredTheses.length}{' '}
            <span className="text-sm font-normal" style={{ color: 'var(--text-muted)' }}>
              / {theses.length}
            </span>
          </p>
        </div>
        <div className="p-4 sm:p-5" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Volume documentaire
          </p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1">
            {totalPagesFiltered.toLocaleString('fr-FR')} pages
          </p>
        </div>
        <div className="p-4 sm:p-5" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Institutions source
          </p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1">
            {uniqueUniversitiesCount} universités
          </p>
        </div>
        <div className="p-4 sm:p-5" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Consultations cumulées
          </p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1">
            {totalViewsFiltered.toLocaleString('fr-FR')}
          </p>
        </div>
      </div>

      {/* Integrated Categories Overview Grid (inside page content, outside lateral menu) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
            <h2 className="font-display text-2xl font-semibold">
              Synthèse par catégorie scientifique
            </h2>
          </div>
          {selectedCategory !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="text-xs font-semibold underline cursor-pointer"
              style={{ color: 'var(--brand-primary)' }}
            >
              Afficher les {activeCategories.length} catégories
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {categorySummaries.map((cat) => {
            const active = selectedCategory === cat.category;
            return (
              <button
                key={cat.category}
                type="button"
                onClick={() => onSelectCategory(active ? 'all' : cat.category)}
                className="p-4 text-left border card-radius cursor-pointer transition-colors space-y-2"
                style={{
                  backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--brand-primary)' : 'var(--border-hairline)',
                  color: active ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold truncate">{cat.category}</span>
                  <span className="font-mono-tabular text-xs font-semibold shrink-0">
                    {cat.count}
                  </span>
                </div>
                <div
                  className="text-xs font-mono-tabular flex items-center justify-between gap-2"
                  style={{ opacity: active ? 0.9 : 0.7 }}
                >
                  <span>{cat.totalPages.toLocaleString('fr-FR')} p.</span>
                  <span>{cat.latestYear ? `Réc. ${cat.latestYear}` : 'Aucun dépôt'}</span>
                </div>
              </button>
            );
          })}

          {/* Summary All-Categories Card */}
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="p-4 text-left border card-radius cursor-pointer transition-colors space-y-2"
            style={{
              backgroundColor: selectedCategory === 'all' ? 'var(--bg-subtle)' : 'var(--bg-surface)',
              borderColor:
                selectedCategory === 'all' ? 'var(--brand-primary)' : 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Toutes les catégories</span>
              <span className="font-mono-tabular text-xs font-semibold">{theses.length}</span>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Vue globale des {activeCategories.length} disciplines
            </p>
          </button>
        </div>
      </section>

      {/* Filter Bar for Summaries */}
      <section
        className="p-4 sm:p-5 border theme-surface card-radius grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div
          className="md:col-span-6 flex items-center gap-2.5 px-3 py-2 border btn-radius theme-canvas"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer dans les résumés, problématiques, méthodologies, auteurs..."
            className="w-full bg-transparent text-xs sm:text-sm focus:outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Effacer le filtre texte"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <select
          value={generationFilter}
          onChange={(e) => setGenerationFilter(e.target.value as 'all' | GenerationKey)}
          className="md:col-span-3 px-3 py-2 text-xs sm:text-sm border btn-radius theme-canvas cursor-pointer font-mono-tabular"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <option value="all">Toutes générations (1990–2026)</option>
          {(Object.keys(GENERATIONS_META) as GenerationKey[]).map((g) => (
            <option key={g} value={g}>
              {GENERATIONS_META[g].label}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="md:col-span-3 px-3 py-2 text-xs sm:text-sm border btn-radius theme-canvas cursor-pointer"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <option value="all">Tous niveaux de diplôme</option>
          <option value="Thèse de Doctorat">Thèse de Doctorat</option>
          <option value="Mémoire de Master">Mémoire de Master</option>
          <option value="Mémoire de Licence">Mémoire de Licence</option>
          <option value="Rapport d'Ingénieur">Rapport d'Ingénieur</option>
        </select>
      </section>

      {/* Main Content Area: Master-Detail OR Comparative Table */}
      {filteredTheses.length === 0 ? (
        <div
          className="p-10 text-center border theme-surface card-radius space-y-3"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <FileSpreadsheet className="w-8 h-8 mx-auto" style={{ color: 'var(--text-muted)' }} />
          <p className="font-display text-2xl font-semibold">
            Aucun résumé ne correspond à cette sélection
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : displayMode === 'details' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Master List */}
          <div
            className="lg:col-span-5 border theme-surface card-radius divide-y max-h-[760px] overflow-y-auto"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {filteredTheses.map((item) => {
              const selected = activeThesis?.id === item.id;
              const itemAccess = checkThesisFileAccess({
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
                    setSelectedThesisId(item.id);
                    setConfirmDeleteId(null);
                  }}
                  className="w-full p-4 text-left cursor-pointer transition-colors space-y-1.5"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: selected ? 'var(--bg-subtle)' : 'transparent',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold" style={{ color: 'var(--brand-primary)' }}>
                      {item.discipline}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 font-medium"
                      style={{ color: itemAccess.canAccess ? 'var(--brand-primary)' : 'var(--brand-accent)' }}
                    >
                      {itemAccess.canAccess ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      {PLAN_SHORT_LABELS[itemAccess.requiredPlan]}
                    </span>
                  </div>
                  <p className="font-display text-lg font-semibold leading-snug">{item.title}</p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    {item.defenseYear} · {item.authorName} · {item.university}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Detailed Summary Inspector */}
          {activeThesis && (() => {
            const activeAccess = checkThesisFileAccess({
              thesis: activeThesis,
              user,
              userProfile,
              isAdmin,
              settings,
            });
            return (
            <article
              className="lg:col-span-7 p-6 sm:p-8 border theme-surface card-radius space-y-6"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="space-y-3 border-b pb-5" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="flex flex-wrap items-center gap-2 text-xs font-medium"
                    style={{ color: 'var(--brand-accent)' }}
                  >
                    <span>{activeThesis.discipline}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeThesis.type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      Soutenu en {activeThesis.defenseYear} ({activeThesis.generation})
                    </span>
                  </div>

                  {(canEditThesis(activeThesis) || isAdmin) && (
                    <div className="flex items-center gap-2 shrink-0">
                      {canEditThesis(activeThesis) && (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(activeThesis)}
                          className="px-2.5 py-1 text-xs font-medium border btn-radius inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <Edit3 className="w-3 h-3" />
                          Modifier
                        </button>
                      )}
                      {isAdmin &&
                        (confirmDeleteId === activeThesis.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleDeleteThesis(activeThesis)}
                              className="px-2.5 py-1 text-xs font-semibold border btn-radius bg-red-600 text-white cursor-pointer"
                              style={{ borderColor: '#DC2626' }}
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs border btn-radius cursor-pointer"
                              style={{ borderColor: 'var(--border-hairline)' }}
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(activeThesis.id)}
                            className="px-2.5 py-1 text-xs font-medium border btn-radius text-red-600 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <Trash2 className="w-3 h-3" />
                            Supprimer
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight">
                  {activeThesis.title}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Auteur : </span>
                    <span className="font-semibold">{activeThesis.authorName}</span>
                  </div>
                  {activeThesis.supervisor && (
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Direction : </span>
                      <span className="font-semibold">{activeThesis.supervisor}</span>
                    </div>
                  )}
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Institution : </span>
                    <span className="font-semibold">
                      {activeThesis.university} ({activeThesis.country})
                    </span>
                  </div>
                  <div className="font-mono-tabular">
                    <span style={{ color: 'var(--text-muted)' }}>Volume : </span>
                    <span className="font-semibold">
                      {activeThesis.pagesCount} pages · {activeThesis.language} ·{' '}
                      {activeThesis.viewsCount} vues
                    </span>
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                    <span style={{ color: 'var(--text-muted)' }}>Accès au fichier : </span>
                    <span
                      className="inline-flex items-center gap-1 font-semibold"
                      style={{ color: activeAccess.canAccess ? 'var(--brand-primary)' : 'var(--brand-accent)' }}
                    >
                      {activeAccess.canAccess ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      {PLAN_LABELS[activeAccess.requiredPlan]}
                      {activeAccess.canAccess
                        ? ' (Débloqué pour votre compte)'
                        : ' (Souscription requise)'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-5 text-sm leading-relaxed">
                <section className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--brand-primary)' }}>
                    Résumé scientifique
                  </h3>
                  <p>{activeThesis.abstract}</p>
                </section>

                {activeThesis.problemStatement && (
                  <section
                    className="p-4 border btn-radius theme-canvas space-y-1.5"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--brand-accent)' }}>
                      Problématique centrale
                    </h3>
                    <p>{activeThesis.problemStatement}</p>
                  </section>
                )}

                {activeThesis.methodology && (
                  <section className="space-y-1.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      Méthodologie & Protocole
                    </h3>
                    <p>{activeThesis.methodology}</p>
                  </section>
                )}

                {activeThesis.fullContentPreview && (
                  <section
                    className="pt-4 border-t space-y-1.5"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      Aperçu des chapitres
                    </h3>
                    <p className="text-xs whitespace-pre-line line-clamp-6" style={{ color: 'var(--text-muted)' }}>
                      {activeThesis.fullContentPreview}
                    </p>
                  </section>
                )}

                {(activeThesis.keywords || []).length > 0 && (
                  <p className="text-xs pt-2" style={{ color: 'var(--text-muted)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>Mots-clés : </strong>
                    {(activeThesis.keywords || []).join(' · ')}
                  </p>
                )}
              </div>

              <div
                className="pt-4 border-t flex flex-wrap items-center justify-between gap-3"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenThesis(activeThesis)}
                    className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    {activeAccess.canAccess
                      ? 'Lire le texte intégral & Citations'
                      : 'Consulter la notice & Débloquer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(activeThesis)}
                    className="px-3.5 py-2 text-xs font-medium border btn-radius inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      color: bookmarkedIds.has(activeThesis.id)
                        ? 'var(--brand-primary)'
                        : 'var(--text-primary)',
                    }}
                  >
                    <BookmarkIcon
                      className="w-3.5 h-3.5"
                      fill={bookmarkedIds.has(activeThesis.id) ? 'currentColor' : 'none'}
                    />
                    {bookmarkedIds.has(activeThesis.id) ? 'Enregistré' : 'Sauvegarder'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateCatalogCategory(activeThesis.discipline)}
                  className="text-xs font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Explorer « {activeThesis.discipline} » dans le catalogue
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
            );
          })()}
        </div>
      ) : (
        /* Comparative Table Mode */
        <div
          className="border theme-surface card-radius overflow-x-auto"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr
                className="border-b uppercase tracking-wider"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-muted)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <th className="py-3 px-4">Année</th>
                <th className="py-3 px-4">Catégorie & Accès</th>
                <th className="py-3 px-4">Titre & Auteur</th>
                <th className="py-3 px-4">Résumé & Problématique</th>
                <th className="py-3 px-4">Méthodologie</th>
                <th className="py-3 px-4 text-right">Pages</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
              {filteredTheses.map((t) => {
                const isConfirmDel = confirmDeleteId === t.id;
                const tAccess = checkThesisFileAccess({
                  thesis: t,
                  user,
                  userProfile,
                  isAdmin,
                  settings,
                });
                return (
                  <tr key={t.id} style={{ borderColor: 'var(--border-hairline)' }}>
                    <td className="py-3.5 px-4 font-mono-tabular whitespace-nowrap align-top">
                      <p className="font-semibold">{t.defenseYear}</p>
                      <p style={{ color: 'var(--text-muted)' }}>{t.generation}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap align-top space-y-1">
                      <p className="font-semibold" style={{ color: 'var(--brand-primary)' }}>
                        {t.discipline}
                      </p>
                      <p style={{ color: 'var(--text-muted)' }}>{t.type}</p>
                      <p
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{ color: tAccess.canAccess ? 'var(--brand-primary)' : 'var(--brand-accent)' }}
                      >
                        {tAccess.canAccess ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        {PLAN_SHORT_LABELS[tAccess.requiredPlan]}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-[230px] align-top space-y-1">
                      <p className="font-semibold leading-snug">{t.title}</p>
                      <p style={{ color: 'var(--text-muted)' }}>
                        {t.authorName} · {t.university} ({t.country})
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-[280px] align-top space-y-1">
                      <p className="line-clamp-3 leading-relaxed">{t.abstract}</p>
                      {t.problemStatement && (
                        <p className="line-clamp-2 italic" style={{ color: 'var(--text-muted)' }}>
                          Problématique : {t.problemStatement}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 max-w-[220px] align-top">
                      <p className="line-clamp-3" style={{ color: 'var(--text-muted)' }}>
                        {t.methodology || 'Non précisée'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular whitespace-nowrap align-top">
                      {t.pagesCount} p.
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap align-top space-x-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenThesis(t)}
                        className="btn-primary px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Ouvrir
                      </button>
                      {canEditThesis(t) && (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(t)}
                          className="px-2 py-1.5 border btn-radius inline-flex items-center gap-1 cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <Edit3 className="w-3 h-3" />
                          Modifier
                        </button>
                      )}
                      {isAdmin &&
                        (isConfirmDel ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleDeleteThesis(t)}
                              className="px-2 py-1.5 border btn-radius bg-red-600 text-white font-semibold cursor-pointer"
                              style={{ borderColor: '#DC2626' }}
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 border btn-radius cursor-pointer"
                              style={{ borderColor: 'var(--border-hairline)' }}
                            >
                              Annuler
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(t.id)}
                            className="p-1.5 text-red-600 cursor-pointer inline-flex align-middle"
                            aria-label="Supprimer cette notice"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ThesisEditorModal
        open={editorOpen}
        mode={editorMode}
        initialThesis={editingThesis}
        categoriesList={activeCategories}
        defaultCountry={defaultCountry}
        defaultAuthorName={user?.displayName || ''}
        showAdminFields={isAdmin}
        onClose={() => {
          setEditorOpen(false);
          setEditingThesis(null);
        }}
        onSubmit={handleEditorSubmit}
      />
    </div>
  );
}
