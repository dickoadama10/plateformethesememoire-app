import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { BookOpen, CheckCircle2, Clock, Edit3, RotateCcw, Trash2, Upload, XCircle } from 'lucide-react';
import {
  CATEGORIES_LIST,
  COUNTRIES_LIST,
  INSTITUTION_NAME,
  getGenerationFromYear,
} from '../constants/themes';
import {
  createThesisRecord,
  deleteThesisAdmin,
  updateThesisAdmin,
  updateThesisAuthorPending,
} from '../firebase';
import {
  DocumentType,
  FIELD_LIMITS,
  PlatformSettings,
  Thesis,
} from '../types';
import { getDefaultPlanForDocumentType } from '../utils/accessControl';
import { ThesisEditorModal, ThesisEditorPayload } from './ThesisEditorModal';

interface DepositThesisViewProps {
  user: User | null;
  onGoogleLogin: () => void;
  userTheses: Thesis[];
  settings: PlatformSettings;
  isAdmin: boolean;
}

export function DepositThesisView({
  user,
  onGoogleLogin,
  userTheses,
  settings,
  isAdmin,
}: DepositThesisViewProps) {
  const activeCategories = useMemo(
    () =>
      settings.categories && settings.categories.length > 0
        ? settings.categories
        : [...CATEGORIES_LIST],
    [settings.categories]
  );

  const [title, setTitle] = useState('');
  const [type, setType] = useState<DocumentType>('Mémoire de Master');
  const [authorName, setAuthorName] = useState(user?.displayName || '');
  const [supervisor, setSupervisor] = useState('');
  const [university, setUniversity] = useState('');
  const [country, setCountry] = useState(settings.defaultCountry || "Côte d'Ivoire");
  const [discipline, setDiscipline] = useState<string>(activeCategories[0] || CATEGORIES_LIST[0]);
  const [theme, setTheme] = useState('');
  const [defenseYear, setDefenseYear] = useState(2025);
  const [promotion, setPromotion] = useState('Promotion 2025');
  const [pagesCount, setPagesCount] = useState(110);
  const [language, setLanguage] = useState('Français');
  const [keywordsRaw, setKeywordsRaw] = useState('');
  const [abstract, setAbstract] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [methodology, setMethodology] = useState('');
  const [fullContentPreview, setFullContentPreview] = useState('');
  const [documentUrl, setDocumentUrl] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; msg: string } | null>(null);
  const [imgErr, setImgErr] = useState(false);
  const [editingDeposit, setEditingDeposit] = useState<Thesis | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleResetForm = () => {
    setTitle('');
    setType('Mémoire de Master');
    setAuthorName(user?.displayName || '');
    setSupervisor('');
    setUniversity('');
    setCountry(settings.defaultCountry || "Côte d'Ivoire");
    setDiscipline(activeCategories[0] || CATEGORIES_LIST[0]);
    setTheme('');
    setDefenseYear(2025);
    setPromotion('Promotion 2025');
    setPagesCount(110);
    setLanguage('Français');
    setKeywordsRaw('');
    setAbstract('');
    setProblemStatement('');
    setMethodology('');
    setFullContentPreview('');
    setDocumentUrl('');
    setFeedback(null);
  };

  const handleEditDepositSubmit = async (payload: ThesisEditorPayload) => {
    if (!editingDeposit) return;
    if (isAdmin) {
      await updateThesisAdmin(editingDeposit.id, {
        ...payload,
        status: payload.status || editingDeposit.status,
        isFeatured: payload.isFeatured ?? editingDeposit.isFeatured,
      });
    } else {
      await updateThesisAuthorPending(editingDeposit.id, payload);
    }
    setFeedback({
      kind: 'success',
      msg: `Votre dépôt « ${payload.title} » a été modifié avec succès.`,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFeedback(null);

    const cleanTitle = title.trim();
    const cleanAuthor = (authorName || user.displayName || 'Chercheur').trim();
    const cleanAbstract = abstract.trim();
    const cleanUniv = university.trim();
    const cleanTheme = theme.trim();

    if (cleanTitle.length < FIELD_LIMITS.thesis.titleMin) {
      setFeedback({ kind: 'error', msg: 'Le titre doit comporter au moins 5 caractères.' });
      return;
    }
    if (cleanAbstract.length < FIELD_LIMITS.thesis.abstractMin) {
      setFeedback({ kind: 'error', msg: 'Le résumé doit comporter au moins 20 caractères.' });
      return;
    }
    if (cleanUniv.length < 2 || cleanTheme.length < 2) {
      setFeedback({
        kind: 'error',
        msg: 'Veuillez renseigner votre université et le thème exact.',
      });
      return;
    }
    if (documentUrl.trim() && !/^https?:\/\//i.test(documentUrl.trim())) {
      setFeedback({
        kind: 'error',
        msg: "L'URL du document PDF doit commencer par https:// ou http://.",
      });
      return;
    }

    const keywords = keywordsRaw
      .split(',')
      .map((k) => k.trim().slice(0, FIELD_LIMITS.thesis.keywordMaxLen))
      .filter(Boolean)
      .slice(0, FIELD_LIMITS.thesis.keywordsMaxCount);

    const safeYear = Math.min(
      FIELD_LIMITS.thesis.yearMax,
      Math.max(FIELD_LIMITS.thesis.yearMin, Math.round(Number(defenseYear) || 2025))
    );
    const safePages = Math.min(
      FIELD_LIMITS.thesis.pagesMax,
      Math.max(FIELD_LIMITS.thesis.pagesMin, Math.round(Number(pagesCount) || 80))
    );

    const thesisId = `th_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const initialStatus = isAdmin || settings.autoApproveDeposits ? 'approved' : 'pending';

    setSubmitting(true);
    try {
      await createThesisRecord({
        id: thesisId,
        title: cleanTitle.slice(0, FIELD_LIMITS.thesis.titleMax),
        type,
        authorName: cleanAuthor.slice(0, FIELD_LIMITS.thesis.authorMax),
        authorId: user.uid,
        supervisor: supervisor.trim().slice(0, FIELD_LIMITS.thesis.supervisorMax),
        university: cleanUniv.slice(0, FIELD_LIMITS.thesis.universityMax),
        country: country.trim().slice(0, FIELD_LIMITS.thesis.countryMax),
        discipline: discipline.trim().slice(0, FIELD_LIMITS.thesis.disciplineMax),
        theme: cleanTheme.slice(0, FIELD_LIMITS.thesis.themeMax),
        generation: getGenerationFromYear(safeYear),
        promotion: (promotion.trim() || `Promotion ${safeYear}`).slice(0, FIELD_LIMITS.thesis.promotionMax),
        defenseYear: safeYear,
        abstract: cleanAbstract.slice(0, FIELD_LIMITS.thesis.abstractMax),
        problemStatement: problemStatement.trim().slice(0, FIELD_LIMITS.thesis.problemStatementMax),
        methodology: methodology.trim().slice(0, FIELD_LIMITS.thesis.methodologyMax),
        fullContentPreview: fullContentPreview.trim().slice(0, FIELD_LIMITS.thesis.fullContentPreviewMax),
        documentUrl: documentUrl.trim().slice(0, FIELD_LIMITS.thesis.documentUrlMax),
        keywords,
        pagesCount: safePages,
        language: (language.trim() || 'Français').slice(0, 40),
        status: initialStatus,
        requiredPlan: getDefaultPlanForDocumentType(type),
        isFeatured: false,
        viewsCount: 0,
      });

      setFeedback({
        kind: 'success',
        msg:
          initialStatus === 'approved'
            ? 'Votre document a été publié directement dans la bibliothèque.'
            : 'Dépôt enregistré avec succès. Il sera visible publiquement après validation par le comité administratif.',
      });
      setTitle('');
      setTheme('');
      setKeywordsRaw('');
      setAbstract('');
      setProblemStatement('');
      setMethodology('');
      setFullContentPreview('');
      setDocumentUrl('');
    } catch (err) {
      setFeedback({
        kind: 'error',
        msg: err instanceof Error ? err.message : "Impossible d'enregistrer le dépôt.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-5 md:px-8 py-10 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 space-y-4">
          <p
            className="text-xs font-medium tracking-widest uppercase"
            style={{ color: 'var(--brand-accent)' }}
          >
            {INSTITUTION_NAME}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-tight text-balance">
            Déposer un mémoire ou une thèse dans les archives
          </h1>
          <p className="text-base leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Enrichissez le fonds scientifique de l’UP Archéologie du Département d’Anthropologie
            (Université Félix Houphouët-Boigny) et des partenaires internationaux. Chaque dépôt est
            indexé par année de soutenance, génération, discipline et niveau d’accès.
          </p>
        </div>

        <div className="lg:col-span-5">
          <div
            className="h-full min-h-[200px] overflow-hidden border card-radius relative"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
          >
            {!imgErr ? (
              <img
                src={`${import.meta.env.BASE_URL}src/assets/images/archive_theses_volumes_1796377410704.jpg`}
                alt="Volumes reliés de thèses universitaires en archive"
                referrerPolicy="no-referrer"
                onError={() => setImgErr(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-8">
                <BookOpen className="w-10 h-10" style={{ color: 'var(--brand-primary)' }} />
              </div>
            )}
          </div>
        </div>
      </div>

      {!user ? (
        <div
          className="p-8 sm:p-10 border theme-surface card-radius max-w-2xl space-y-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <h2 className="font-display text-3xl font-semibold">Connexion Google requise pour déposer</h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Pour garantir l’authenticité des auteurs et le suivi de validation de vos travaux,
            veuillez vous connecter avec votre compte Google.
          </p>
          <button
            type="button"
            onClick={onGoogleLogin}
            className="btn-primary px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            Se connecter avec Google
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-8 p-6 sm:p-8 border theme-surface card-radius space-y-6"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: 'var(--border-hairline)' }}>
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
                <h2 className="font-display text-2xl font-semibold">Notice de dépôt académique</h2>
              </div>
              <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                Génération calculée : {getGenerationFromYear(defenseYear)}
              </span>
            </div>

            {feedback && (
              <div
                className="p-4 border btn-radius text-sm flex items-start gap-2.5"
                style={{
                  borderColor:
                    feedback.kind === 'success' ? 'var(--brand-primary)' : '#DC2626',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                {feedback.kind === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--brand-primary)' }} />
                ) : (
                  <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                )}
                <span>{feedback.msg}</span>
              </div>
            )}

            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium">Titre complet du mémoire ou de la thèse *</span>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.thesis.titleMax}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex : Optimisation énergétique des coopératives agricoles par mini-réseaux solaires en Côte d'Ivoire"
                  className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Type de travail *</span>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as DocumentType)}
                    className="w-full px-3 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="Thèse de Doctorat">Thèse de Doctorat</option>
                    <option value="Mémoire de Master">Mémoire de Master</option>
                    <option value="Mémoire de Licence">Mémoire de Licence</option>
                    <option value="Rapport d'Ingénieur">Rapport d'Ingénieur</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Catégorie *</span>
                  <select
                    value={discipline}
                    onChange={(e) => setDiscipline(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    {activeCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Nom complet de l’auteur *</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.thesis.authorMax}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Directeur / Encadrant scientifique</span>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.thesis.supervisorMax}
                    value={supervisor}
                    onChange={(e) => setSupervisor(e.target.value)}
                    placeholder="Prof. Koné ..."
                    className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Université / Grande École *</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.thesis.universityMax}
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    placeholder="Université Félix Houphouët-Boigny (UFHB) — UP Archéologie"
                    className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Pays de soutenance *</span>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-medium">Thème spécifique *</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.thesis.themeMax}
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                    placeholder="Ex : Économie circulaire, Droit OHADA"
                    className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Année *</span>
                  <input
                    type="number"
                    required
                    min={FIELD_LIMITS.thesis.yearMin}
                    max={FIELD_LIMITS.thesis.yearMax}
                    value={defenseYear}
                    onChange={(e) => setDefenseYear(Number(e.target.value))}
                    className="w-full px-3 py-2.5 text-sm border btn-radius theme-canvas font-mono-tabular"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Pages</span>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={pagesCount}
                    onChange={(e) => setPagesCount(Number(e.target.value))}
                    className="w-full px-3 py-2.5 text-sm border btn-radius theme-canvas font-mono-tabular"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Promotion / Cohorte</span>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.thesis.promotionMax}
                    value={promotion}
                    onChange={(e) => setPromotion(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Langue du document</span>
                  <input
                    type="text"
                    maxLength={40}
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium">
                  Mots-clés (séparés par des virgules, max 8)
                </span>
                <input
                  type="text"
                  value={keywordsRaw}
                  onChange={(e) => setKeywordsRaw(e.target.value)}
                  placeholder="Céramique, Bâti colonial, Côte d'Ivoire, Grand-Bassam"
                  className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium">Résumé scientifique (Abstract) *</span>
                <textarea
                  required
                  rows={4}
                  maxLength={FIELD_LIMITS.thesis.abstractMax}
                  value={abstract}
                  onChange={(e) => setAbstract(e.target.value)}
                  placeholder="Présentez le contexte, l'objectif et les principaux résultats (minimum 20 caractères)..."
                  className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Problématique centrale</span>
                  <textarea
                    rows={3}
                    maxLength={FIELD_LIMITS.thesis.problemStatementMax}
                    value={problemStatement}
                    onChange={(e) => setProblemStatement(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Méthodologie</span>
                  <textarea
                    rows={3}
                    maxLength={FIELD_LIMITS.thesis.methodologyMax}
                    value={methodology}
                    onChange={(e) => setMethodology(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium">
                  Extrait structuré / Chapitres du mémoire (pour la lecture en ligne)
                </span>
                <textarea
                  rows={5}
                  maxLength={FIELD_LIMITS.thesis.fullContentPreviewMax}
                  value={fullContentPreview}
                  onChange={(e) => setFullContentPreview(e.target.value)}
                  placeholder="Collez l'introduction générale, la table des matières ou les chapitres clés..."
                  className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium">
                  Lien vers le document PDF complet (optionnel, URL https://)
                </span>
                <input
                  type="url"
                  maxLength={FIELD_LIMITS.thesis.documentUrlMax}
                  value={documentUrl}
                  onChange={(e) => setDocumentUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 text-sm border btn-radius theme-canvas"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </label>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary px-6 py-3 text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Enregistrement en cours...' : 'Soumettre le document'}
              </button>
              <button
                type="button"
                onClick={handleResetForm}
                className="px-4 py-3 text-xs font-semibold border btn-radius inline-flex items-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser le formulaire
              </button>
            </div>
          </form>

          {/* User's own submissions */}
          <aside className="lg:col-span-4 space-y-4">
            <div
              className="p-6 border theme-surface card-radius space-y-4"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <h3 className="font-display text-2xl font-semibold">Mes dépôts ({userTheses.length})</h3>
              {userTheses.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  Vous n’avez encore soumis aucun mémoire ou thèse avec ce compte.
                </p>
              ) : (
                <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                  {userTheses.map((item) => {
                    const canEdit = isAdmin || item.status === 'pending';
                    const isConfirmDel = confirmDeleteId === item.id;
                    return (
                      <div key={item.id} className="py-3.5 space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                            {item.defenseYear} · {item.generation}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold">
                            {item.status === 'approved' && (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                Publié
                              </>
                            )}
                            {item.status === 'pending' && (
                              <>
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                En validation
                              </>
                            )}
                            {item.status === 'rejected' && (
                              <>
                                <XCircle className="w-3.5 h-3.5 text-red-600" />
                                Refusé
                              </>
                            )}
                          </span>
                        </div>
                        <p className="text-sm font-semibold leading-snug">{item.title}</p>
                        {(canEdit || isAdmin) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => setEditingDeposit(item)}
                                className="px-2.5 py-1 border btn-radius inline-flex items-center gap-1 cursor-pointer"
                                style={{ borderColor: 'var(--border-hairline)' }}
                              >
                                <Edit3 className="w-3 h-3" />
                                Modifier
                              </button>
                            )}
                            {isAdmin &&
                              (isConfirmDel ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await deleteThesisAdmin(item.id);
                                      setConfirmDeleteId(null);
                                      setFeedback({
                                        kind: 'success',
                                        msg: `Dépôt « ${item.title} » supprimé.`,
                                      });
                                    }}
                                    className="px-2.5 py-1 border btn-radius bg-red-600 text-white font-semibold cursor-pointer"
                                    style={{ borderColor: '#DC2626' }}
                                  >
                                    Confirmer
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1 border btn-radius cursor-pointer"
                                    style={{ borderColor: 'var(--border-hairline)' }}
                                  >
                                    Annuler
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  className="px-2.5 py-1 border btn-radius text-red-600 inline-flex items-center gap-1 cursor-pointer"
                                  style={{ borderColor: 'var(--border-hairline)' }}
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Supprimer
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      <ThesisEditorModal
        open={Boolean(editingDeposit)}
        mode="edit"
        initialThesis={editingDeposit}
        categoriesList={activeCategories}
        defaultCountry={settings.defaultCountry}
        defaultAuthorName={user?.displayName || ''}
        showAdminFields={isAdmin}
        onClose={() => setEditingDeposit(null)}
        onSubmit={handleEditDepositSubmit}
      />
    </div>
  );
}
