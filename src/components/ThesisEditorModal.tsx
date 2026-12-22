import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Save, X, XCircle } from 'lucide-react';
import { COUNTRIES_LIST, getGenerationFromYear } from '../constants/themes';
import { DocumentType, FIELD_LIMITS, GenerationKey, PlanId, Thesis, ThesisStatus } from '../types';
import { getDefaultPlanForDocumentType, resolveThesisRequiredPlan } from '../utils/accessControl';

export interface ThesisEditorPayload {
  title: string;
  type: DocumentType;
  authorName: string;
  supervisor: string;
  university: string;
  country: string;
  discipline: string;
  theme: string;
  generation: GenerationKey;
  promotion: string;
  defenseYear: number;
  abstract: string;
  problemStatement: string;
  methodology: string;
  fullContentPreview: string;
  documentUrl: string;
  keywords: string[];
  pagesCount: number;
  language: string;
  status?: ThesisStatus;
  requiredPlan?: PlanId;
  isFeatured?: boolean;
}

interface ThesisEditorModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialThesis?: Thesis | null;
  categoriesList: string[];
  defaultCountry: string;
  defaultAuthorName?: string;
  showAdminFields?: boolean;
  onClose: () => void;
  onSubmit: (payload: ThesisEditorPayload) => Promise<void>;
}

export function ThesisEditorModal({
  open,
  mode,
  initialThesis,
  categoriesList,
  defaultCountry,
  defaultAuthorName = '',
  showAdminFields = false,
  onClose,
  onSubmit,
}: ThesisEditorModalProps) {
  const categoryOptions = useMemo(() => {
    const base = categoriesList.length > 0 ? [...categoriesList] : ['Patrimoine'];
    if (initialThesis?.discipline && !base.includes(initialThesis.discipline)) {
      base.unshift(initialThesis.discipline);
    }
    return base;
  }, [categoriesList, initialThesis?.discipline]);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<DocumentType>('Mémoire de Master');
  const [discipline, setDiscipline] = useState(categoryOptions[0] || 'Céramique');
  const [authorName, setAuthorName] = useState(defaultAuthorName);
  const [supervisor, setSupervisor] = useState('');
  const [university, setUniversity] = useState('');
  const [country, setCountry] = useState(defaultCountry || "Côte d'Ivoire");
  const [theme, setTheme] = useState('');
  const [defenseYear, setDefenseYear] = useState(2025);
  const [pagesCount, setPagesCount] = useState(110);
  const [promotion, setPromotion] = useState('Promotion 2025');
  const [language, setLanguage] = useState('Français');
  const [keywordsRaw, setKeywordsRaw] = useState('');
  const [abstract, setAbstract] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [methodology, setMethodology] = useState('');
  const [fullContentPreview, setFullContentPreview] = useState('');
  const [documentUrl, setDocumentUrl] = useState('');
  const [status, setStatus] = useState<ThesisStatus>('approved');
  const [requiredPlan, setRequiredPlan] = useState<PlanId>('student_monthly');
  const [isFeatured, setIsFeatured] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const populateForm = () => {
    if (mode === 'edit' && initialThesis) {
      setTitle(initialThesis.title);
      setType(initialThesis.type);
      setDiscipline(initialThesis.discipline || categoryOptions[0] || 'Céramique');
      setAuthorName(initialThesis.authorName);
      setSupervisor(initialThesis.supervisor || '');
      setUniversity(initialThesis.university);
      setCountry(initialThesis.country || defaultCountry || "Côte d'Ivoire");
      setTheme(initialThesis.theme);
      setDefenseYear(initialThesis.defenseYear);
      setPagesCount(initialThesis.pagesCount);
      setPromotion(initialThesis.promotion || `Promotion ${initialThesis.defenseYear}`);
      setLanguage(initialThesis.language || 'Français');
      setKeywordsRaw((initialThesis.keywords || []).join(', '));
      setAbstract(initialThesis.abstract);
      setProblemStatement(initialThesis.problemStatement || '');
      setMethodology(initialThesis.methodology || '');
      setFullContentPreview(initialThesis.fullContentPreview || '');
      setDocumentUrl(initialThesis.documentUrl || '');
      setStatus(initialThesis.status);
      setRequiredPlan(resolveThesisRequiredPlan(initialThesis));
      setIsFeatured(Boolean(initialThesis.isFeatured));
    } else {
      setTitle('');
      setType('Mémoire de Master');
      setDiscipline(categoryOptions[0] || 'Céramique');
      setAuthorName(defaultAuthorName);
      setSupervisor('');
      setUniversity('Université Félix Houphouët-Boigny (UFHB) — UP Archéologie');
      setCountry(defaultCountry || "Côte d'Ivoire");
      setTheme('');
      setDefenseYear(2025);
      setPagesCount(110);
      setPromotion('Promotion 2025');
      setLanguage('Français');
      setKeywordsRaw('');
      setAbstract('');
      setProblemStatement('');
      setMethodology('');
      setFullContentPreview('');
      setDocumentUrl('');
      setStatus('approved');
      setRequiredPlan('student_monthly');
      setIsFeatured(false);
    }
    setErrorMsg(null);
  };

  useEffect(() => {
    if (open) {
      populateForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, initialThesis?.id]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanTitle = title.trim();
    const cleanAuthor = authorName.trim();
    const cleanUniv = university.trim();
    const cleanTheme = theme.trim();
    const cleanAbstract = abstract.trim();
    const cleanUrl = documentUrl.trim();

    if (cleanTitle.length < FIELD_LIMITS.thesis.titleMin) {
      setErrorMsg('Le titre doit comporter au moins 5 caractères.');
      return;
    }
    if (cleanAuthor.length < 2) {
      setErrorMsg("Le nom de l'auteur doit comporter au moins 2 caractères.");
      return;
    }
    if (cleanUniv.length < 2 || cleanTheme.length < 2) {
      setErrorMsg("Veuillez renseigner l'université et le thème spécifique.");
      return;
    }
    if (cleanAbstract.length < FIELD_LIMITS.thesis.abstractMin) {
      setErrorMsg('Le résumé scientifique doit comporter au moins 20 caractères.');
      return;
    }
    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
      setErrorMsg("L'URL du document doit commencer par https:// ou http://.");
      return;
    }

    const safeYear = Math.min(
      FIELD_LIMITS.thesis.yearMax,
      Math.max(FIELD_LIMITS.thesis.yearMin, Math.round(Number(defenseYear) || 2025))
    );
    const safePages = Math.min(
      FIELD_LIMITS.thesis.pagesMax,
      Math.max(FIELD_LIMITS.thesis.pagesMin, Math.round(Number(pagesCount) || 80))
    );
    const keywords = keywordsRaw
      .split(',')
      .map((k) => k.trim().slice(0, FIELD_LIMITS.thesis.keywordMaxLen))
      .filter(Boolean)
      .slice(0, FIELD_LIMITS.thesis.keywordsMaxCount);

    setSaving(true);
    try {
      await onSubmit({
        title: cleanTitle.slice(0, FIELD_LIMITS.thesis.titleMax),
        type,
        authorName: cleanAuthor.slice(0, FIELD_LIMITS.thesis.authorMax),
        supervisor: supervisor.trim().slice(0, FIELD_LIMITS.thesis.supervisorMax),
        university: cleanUniv.slice(0, FIELD_LIMITS.thesis.universityMax),
        country: (country.trim() || "Côte d'Ivoire").slice(0, FIELD_LIMITS.thesis.countryMax),
        discipline: discipline.trim().slice(0, FIELD_LIMITS.thesis.disciplineMax),
        theme: cleanTheme.slice(0, FIELD_LIMITS.thesis.themeMax),
        generation: getGenerationFromYear(safeYear),
        promotion: (promotion.trim() || `Promotion ${safeYear}`).slice(
          0,
          FIELD_LIMITS.thesis.promotionMax
        ),
        defenseYear: safeYear,
        abstract: cleanAbstract.slice(0, FIELD_LIMITS.thesis.abstractMax),
        problemStatement: problemStatement.trim().slice(0, FIELD_LIMITS.thesis.problemStatementMax),
        methodology: methodology.trim().slice(0, FIELD_LIMITS.thesis.methodologyMax),
        fullContentPreview: fullContentPreview
          .trim()
          .slice(0, FIELD_LIMITS.thesis.fullContentPreviewMax),
        documentUrl: cleanUrl.slice(0, FIELD_LIMITS.thesis.documentUrlMax),
        keywords,
        pagesCount: safePages,
        language: (language.trim() || 'Français').slice(0, 40),
        status: showAdminFields ? status : undefined,
        requiredPlan: showAdminFields ? requiredPlan : getDefaultPlanForDocumentType(type),
        isFeatured: showAdminFields ? isFeatured : undefined,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'edit' ? 'Modifier la notice scientifique' : 'Ajouter un mémoire ou résumé'}
    >
      <div
        className="w-full max-w-3xl border theme-surface card-radius my-auto max-h-[92vh] flex flex-col overflow-hidden"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div
          className="px-6 py-4 border-b flex items-center justify-between gap-4"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--brand-accent)' }}>
              {mode === 'edit' ? 'Édition de notice' : 'Nouvelle notice'}
            </p>
            <h2 className="font-display text-2xl font-semibold">
              {mode === 'edit' ? 'Modifier le mémoire et son résumé' : 'Ajouter un mémoire ou une thèse'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={populateForm}
              className="px-3 py-1.5 text-xs font-medium border btn-radius inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Réinitialiser
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 border btn-radius cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
              aria-label="Fermer l'éditeur"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {errorMsg && (
            <div
              className="p-3.5 border btn-radius text-xs flex items-center gap-2"
              style={{ borderColor: '#DC2626', backgroundColor: 'var(--bg-subtle)' }}
            >
              <XCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold">Titre complet *</span>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.thesis.titleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Catégorie scientifique *</span>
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

            <label className="block space-y-1">
              <span className="text-xs font-semibold">Niveau de diplôme *</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as DocumentType)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <option value="Thèse de Doctorat">Thèse de Doctorat</option>
                <option value="Mémoire de Master">Mémoire de Master</option>
                <option value="Mémoire de Licence">Mémoire de Licence</option>
                <option value="Rapport d'Ingénieur">Rapport d'Ingénieur</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Auteur *</span>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.thesis.authorMax}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold">Directeur scientifique</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.thesis.supervisorMax}
                value={supervisor}
                onChange={(e) => setSupervisor(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Université / Institution *</span>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.thesis.universityMax}
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold">Pays *</span>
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold">Thème spécifique *</span>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.thesis.themeMax}
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Année *</span>
              <input
                type="number"
                required
                min={FIELD_LIMITS.thesis.yearMin}
                max={FIELD_LIMITS.thesis.yearMax}
                value={defenseYear}
                onChange={(e) => setDefenseYear(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas font-mono-tabular"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Pages *</span>
              <input
                type="number"
                required
                min={FIELD_LIMITS.thesis.pagesMin}
                max={FIELD_LIMITS.thesis.pagesMax}
                value={pagesCount}
                onChange={(e) => setPagesCount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas font-mono-tabular"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Promotion</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.thesis.promotionMax}
                value={promotion}
                onChange={(e) => setPromotion(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Langue</span>
              <input
                type="text"
                maxLength={40}
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Mots-clés (virgules)</span>
              <input
                type="text"
                value={keywordsRaw}
                onChange={(e) => setKeywordsRaw(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold">Résumé scientifique * (min. 20 car.)</span>
            <textarea
              required
              rows={3}
              maxLength={FIELD_LIMITS.thesis.abstractMax}
              value={abstract}
              onChange={(e) => setAbstract(e.target.value)}
              className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Problématique centrale</span>
              <textarea
                rows={3}
                maxLength={FIELD_LIMITS.thesis.problemStatementMax}
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Méthodologie & Protocole</span>
              <textarea
                rows={3}
                maxLength={FIELD_LIMITS.thesis.methodologyMax}
                value={methodology}
                onChange={(e) => setMethodology(e.target.value)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold">Extrait structuré / Chapitres clés</span>
            <textarea
              rows={3}
              maxLength={FIELD_LIMITS.thesis.fullContentPreviewMax}
              value={fullContentPreview}
              onChange={(e) => setFullContentPreview(e.target.value)}
              className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold">Lien PDF complet (https://...)</span>
            <input
              type="url"
              maxLength={FIELD_LIMITS.thesis.documentUrlMax}
              value={documentUrl}
              onChange={(e) => setDocumentUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 text-sm border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          </label>

          {showAdminFields && (
            <div
              className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3.5 border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <label className="block space-y-1">
                <span className="text-xs font-semibold">Statut de publication</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ThesisStatus)}
                  className="w-full px-3 py-2 text-sm border btn-radius theme-surface"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <option value="approved">Publié (approuvé)</option>
                  <option value="pending">En attente de validation</option>
                  <option value="rejected">Refusé</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold">Abonnement requis (fichier)</span>
                <select
                  value={requiredPlan}
                  onChange={(e) => setRequiredPlan(e.target.value as PlanId)}
                  className="w-full px-3 py-2 text-sm border btn-radius theme-surface"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <option value="none">Accès Libre (Gratuit)</option>
                  <option value="student_monthly">Pass Étudiant Mensuel</option>
                  <option value="researcher_annual">Pass Chercheur Annuel</option>
                  <option value="institution">Pass Institution & Labo</option>
                </select>
              </label>

              <label className="flex items-center gap-2.5 text-xs font-semibold pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                <span>Mettre en Une dans le catalogue</span>
              </label>
            </div>
          )}

          <div
            className="pt-4 border-t flex flex-wrap items-center justify-end gap-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold border btn-radius cursor-pointer whitespace-nowrap"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary px-5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {saving
                ? 'Enregistrement...'
                : mode === 'edit'
                ? 'Enregistrer les modifications'
                : 'Ajouter au fonds documentaire'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
