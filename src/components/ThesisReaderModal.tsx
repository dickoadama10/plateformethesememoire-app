import { CSSProperties, useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Bookmark, Check, Copy, ExternalLink, Lock, LogIn, Moon, Quote, ShieldCheck, Sun, Unlock, X } from 'lucide-react';
import { INSTITUTION_SHORT, formatAmount } from '../constants/themes';
import { CurrencyCode, PaidPlanId, PlatformSettings, Thesis, UserProfile } from '../types';
import {
  PLAN_DESCRIPTIONS,
  PLAN_LABELS,
  PLAN_SHORT_LABELS,
  checkThesisFileAccess,
  getRequiredPlanPriceXof,
  toPaidPlanId,
} from '../utils/accessControl';

const FOCUS_NIGHT_STORAGE_KEY = 'savoirci_reader_focus_night';
const AUTO_COPY_APA_STORAGE_KEY = 'savoirci_reader_auto_copy_apa';

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below if Clipboard API is restricted
  }

  try {
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-9999px';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    }
  } catch {
    return false;
  }
  return false;
}

function formatApaCitation(thesis: Thesis): string {
  const cleanAuthor = thesis.authorName.replace(/^(Dr\.?|Pr\.?|Prof\.?)\s+/i, '').trim() || thesis.authorName;
  const locationParts = [thesis.university, thesis.country].filter(Boolean).join(', ');
  const baseCitation = `${cleanAuthor} (${thesis.defenseYear}). ${thesis.title} [${thesis.type}, ${locationParts}]. SavoirCI — ${INSTITUTION_SHORT}.`;
  return thesis.documentUrl ? `${baseCitation} ${thesis.documentUrl}` : baseCitation;
}

const FOCUS_NIGHT_STYLE: CSSProperties = {
  '--bg-canvas': '#0E1116',
  '--bg-surface': '#141923',
  '--bg-subtle': '#1C2230',
  '--text-primary': '#EDE8DF',
  '--text-muted': '#A6AEBC',
  '--border-hairline': 'rgba(237, 232, 223, 0.14)',
  '--brand-primary': '#34D399',
  '--brand-accent': '#F59E0B',
  '--brand-on-primary': '#0B130E',
  colorScheme: 'dark',
} as CSSProperties;

interface ThesisReaderModalProps {
  thesis: Thesis | null;
  onClose: () => void;
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  isBookmarked: boolean;
  onToggleBookmark: (thesis: Thesis) => void;
  onGoogleLogin: () => void;
  settings: PlatformSettings;
  currency: CurrencyCode;
  onUnlockSubscription: (recommendedPlan?: PaidPlanId) => void;
}

export function ThesisReaderModal({
  thesis,
  onClose,
  user,
  userProfile,
  isAdmin,
  isBookmarked,
  onToggleBookmark,
  onGoogleLogin,
  settings,
  currency,
  onUnlockSubscription,
}: ThesisReaderModalProps) {
  const [copiedCitation, setCopiedCitation] = useState<'apa' | 'bibtex' | null>(null);
  const [autoCopiedNotice, setAutoCopiedNotice] = useState(false);
  const [autoCopyApa, setAutoCopyApa] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(AUTO_COPY_APA_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [focusNightMode, setFocusNightMode] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(FOCUS_NIGHT_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const apaCitation = thesis ? formatApaCitation(thesis) : '';
  const bibtexCitation = thesis
    ? `@thesis{${thesis.id.replace(/[^a-zA-Z0-9]/g, '_')},\n  author = {${thesis.authorName}},\n  title = {${thesis.title}},\n  school = {${thesis.university}},\n  year = {${thesis.defenseYear}},\n  type = {${thesis.type}}\n}`
    : '';

  const handleCopy = useCallback(async (kind: 'apa' | 'bibtex', text: string, fromAuto = false) => {
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    setCopiedCitation(kind);
    setAutoCopiedNotice(fromAuto && kind === 'apa');
  }, []);

  useEffect(() => {
    if (!copiedCitation) return;
    const timer = window.setTimeout(() => {
      setCopiedCitation(null);
      setAutoCopiedNotice(false);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [copiedCitation]);

  const thesisId = thesis?.id;

  useEffect(() => {
    if (!thesisId || !autoCopyApa || !apaCitation) return;
    void handleCopy('apa', apaCitation, true);
  }, [thesisId, apaCitation, autoCopyApa, handleCopy]);

  if (!thesis) return null;

  const toggleFocusNightMode = () => {
    setFocusNightMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(FOCUS_NIGHT_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  const toggleAutoCopyApa = () => {
    setAutoCopyApa((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUTO_COPY_APA_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  const access = checkThesisFileAccess({
    thesis,
    user,
    userProfile,
    isAdmin,
    settings,
  });
  const canReadFullText = access.canAccess;
  const recommendedPaidPlan = toPaidPlanId(access.requiredPlan);
  const requiredPriceXof = getRequiredPlanPriceXof(access.requiredPlan, settings);

  const accessStatusHeadline = (() => {
    if (access.reason === 'admin') return 'Accès éditorial complet (Administration)';
    if (access.reason === 'author') return 'Accès auteur vérifié';
    if (access.reason === 'open_platform') return 'Accès ouvert actif sur toute la bibliothèque';
    if (access.reason === 'free_file') return 'Document en accès libre gratuit';
    return `Débloqué par votre ${PLAN_LABELS[access.userPlan]}`;
  })();

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 transition-colors duration-200 ${
        focusNightMode ? 'bg-black/85 backdrop-blur-sm' : 'bg-black/60 backdrop-blur-xs'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={thesis.title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto border theme-surface card-radius shadow-2xl transition-colors duration-200"
        style={{
          ...(focusNightMode ? FOCUS_NIGHT_STYLE : {}),
          borderColor: 'var(--border-hairline)',
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div
          className="sticky top-0 z-10 px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 theme-surface transition-colors duration-200"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular min-w-0" style={{ color: 'var(--text-muted)' }}>
            <span>Cote : {thesis.id.toUpperCase()}</span>
            <span aria-hidden="true">·</span>
            <span>{thesis.type}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold" style={{ color: canReadFullText ? 'var(--brand-primary)' : 'var(--brand-accent)' }}>
              {PLAN_SHORT_LABELS[access.requiredPlan]}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy('apa', apaCitation)}
              title="Copier automatiquement la référence bibliographique au format APA"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border btn-radius cursor-pointer whitespace-nowrap transition-colors"
              style={{
                borderColor: copiedCitation === 'apa' ? 'var(--brand-primary)' : 'var(--border-hairline)',
                backgroundColor: copiedCitation === 'apa' ? 'var(--bg-subtle)' : 'transparent',
                color: copiedCitation === 'apa' ? 'var(--brand-primary)' : 'var(--text-primary)',
              }}
            >
              {copiedCitation === 'apa' ? <Check className="w-3.5 h-3.5" /> : <Quote className="w-3.5 h-3.5" />}
              {copiedCitation === 'apa' ? 'APA copié' : 'Copier APA'}
            </button>
            <button
              type="button"
              onClick={toggleFocusNightMode}
              aria-pressed={focusNightMode}
              title={
                focusNightMode
                  ? 'Désactiver le mode nuit Lecture focus'
                  : 'Activer le mode nuit Lecture focus (fond sombre, texte clair)'
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border btn-radius cursor-pointer whitespace-nowrap transition-colors"
              style={{
                borderColor: focusNightMode ? 'var(--brand-primary)' : 'var(--border-hairline)',
                backgroundColor: focusNightMode ? 'var(--bg-subtle)' : 'transparent',
                color: focusNightMode ? 'var(--brand-primary)' : 'var(--text-primary)',
              }}
            >
              {focusNightMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              Lecture focus
            </button>
            <button
              type="button"
              onClick={() => onToggleBookmark(thesis)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border btn-radius cursor-pointer whitespace-nowrap"
              style={{
                borderColor: 'var(--border-hairline)',
                color: isBookmarked ? 'var(--brand-primary)' : 'var(--text-primary)',
              }}
            >
              <Bookmark className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
              {isBookmarked ? 'Enregistré' : 'Sauvegarder'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 border btn-radius cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
              aria-label="Fermer la notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {autoCopiedNotice && (
          <div
            className="px-6 py-2 border-b text-xs font-medium flex items-center gap-2"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--brand-primary)',
            }}
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>Référence bibliographique APA copiée automatiquement dans le presse-papier.</span>
          </div>
        )}

        {/* Main Content */}
        <div className="p-6 sm:p-10 space-y-8">
          <header className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium" style={{ color: 'var(--brand-accent)' }}>
              <span>{thesis.discipline}</span>
              <span aria-hidden="true">·</span>
              <span>Génération {thesis.generation}</span>
              <span aria-hidden="true">·</span>
              <span>{thesis.promotion || `Soutenu en ${thesis.defenseYear}`}</span>
              <span aria-hidden="true">·</span>
              <span>{INSTITUTION_SHORT}</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-balance">
              {thesis.title}
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Thème de recherche : <strong style={{ color: 'var(--text-primary)' }}>{thesis.theme}</strong>
            </p>
          </header>

          {/* Museum Accession Definition List */}
          <dl
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-5 border theme-canvas card-radius text-sm"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div>
              <dt className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Auteur / Chercheur
              </dt>
              <dd className="font-semibold mt-0.5">{thesis.authorName}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Direction de recherche
              </dt>
              <dd className="font-medium mt-0.5">{thesis.supervisor || 'Non renseigné'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Institution & Pays
              </dt>
              <dd className="font-medium mt-0.5">
                {thesis.university} ({thesis.country})
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Année de soutenance
              </dt>
              <dd className="font-mono-tabular font-medium mt-0.5">{thesis.defenseYear}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Pagination & Langue
              </dt>
              <dd className="font-mono-tabular font-medium mt-0.5">
                {thesis.pagesCount} pages · {thesis.language}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Niveau d’accès requis
              </dt>
              <dd className="mt-0.5 text-xs font-semibold" style={{ color: canReadFullText ? 'var(--brand-primary)' : 'var(--brand-accent)' }}>
                {PLAN_LABELS[access.requiredPlan]}
              </dd>
            </div>
          </dl>

          {/* Abstract & Problem Statement */}
          <section className="space-y-6 max-w-3xl">
            <div className="space-y-2">
              <h3 className="font-display text-2xl font-semibold">Résumé analytique</h3>
              <p className="text-base leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {thesis.abstract}
              </p>
            </div>

            {thesis.problemStatement && (
              <div className="space-y-2 pt-4 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <h3 className="font-display text-xl font-semibold">Problématique centrale</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {thesis.problemStatement}
                </p>
              </div>
            )}

            {thesis.methodology && (
              <div className="space-y-2 pt-4 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <h3 className="font-display text-xl font-semibold">Méthodologie employée</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {thesis.methodology}
                </p>
              </div>
            )}

            {(thesis.keywords || []).length > 0 && (
              <p className="text-xs pt-2" style={{ color: 'var(--text-muted)' }}>
                <strong style={{ color: 'var(--text-primary)' }}>Mots-clés : </strong>
                {(thesis.keywords || []).join(' · ')}
              </p>
            )}
          </section>

          {/* Full Text / Tiered Subscription Gate */}
          <section className="pt-6 border-t space-y-4" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="font-display text-2xl font-semibold">
                  Texte intégral et fichier d’archive
                </h3>
                <p className="text-xs inline-flex items-center gap-1.5" style={{ color: canReadFullText ? 'var(--brand-primary)' : 'var(--text-muted)' }}>
                  {canReadFullText ? (
                    <Unlock className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{canReadFullText ? accessStatusHeadline : PLAN_DESCRIPTIONS[access.requiredPlan]}</span>
                </p>
              </div>

              {thesis.documentUrl && canReadFullText && (
                <a
                  href={thesis.documentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  Ouvrir le fichier PDF <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {canReadFullText ? (
              <div
                className="p-6 border theme-canvas card-radius whitespace-pre-line text-sm leading-relaxed font-serif"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {thesis.fullContentPreview ||
                  "Le manuscrit complet est disponible dans le fonds d'archive numérique."}
              </div>
            ) : (
              <div
                className="p-6 sm:p-8 border theme-subtle card-radius space-y-5"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-start gap-3">
                  <Lock className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--brand-accent)' }} />
                  <div className="space-y-2">
                    <h4 className="font-display text-2xl font-semibold">
                      {access.reason === 'not_logged_in'
                        ? `Connexion & ${PLAN_LABELS[access.requiredPlan]} requis`
                        : access.reason === 'pending_verification'
                        ? 'Paiement en cours de validation administrative'
                        : access.reason === 'expired'
                        ? `Votre abonnement a expiré — ${PLAN_LABELS[access.requiredPlan]} requis`
                        : `Formule supérieure requise : ${PLAN_LABELS[access.requiredPlan]}`}
                    </h4>
                    <p className="text-sm leading-relaxed max-w-2xl" style={{ color: 'var(--text-muted)' }}>
                      {access.reason === 'not_logged_in' ? (
                        <>
                          Vous pouvez rechercher et lire librement les résumés scientifiques. Pour
                          ouvrir ce fichier complet, connectez-vous avec Google puis disposez d’au
                          moins la formule{' '}
                          <strong style={{ color: 'var(--text-primary)' }}>
                            {PLAN_LABELS[access.requiredPlan]}
                          </strong>{' '}
                          (
                          <strong className="font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
                            {formatAmount(requiredPriceXof, currency)}
                          </strong>
                          ).
                        </>
                      ) : access.reason === 'pending_verification' ? (
                        <>
                          Votre demande de souscription est actuellement enregistrée et en attente de
                          vérification Mobile Money / Wave / Banque. Dès validation, ce fichier sera
                          immédiatement débloqué sur votre compte ({user?.email}).
                        </>
                      ) : (
                        <>
                          Votre compte est connecté ({user?.email}) avec le statut{' '}
                          <strong style={{ color: 'var(--text-primary)' }}>
                            {userProfile?.subscriptionStatus === 'active'
                              ? PLAN_LABELS[access.userPlan]
                              : 'Compte Gratuit (Accès Libre uniquement)'}
                          </strong>
                          . Ce document requiert le niveau{' '}
                          <strong style={{ color: 'var(--text-primary)' }}>
                            {PLAN_LABELS[access.requiredPlan]}
                          </strong>{' '}
                          (
                          <strong className="font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
                            {formatAmount(requiredPriceXof, currency)}
                          </strong>
                          ).
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div
                  className="p-3.5 border btn-radius theme-surface text-xs flex flex-wrap items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--brand-primary)' }} />
                    <span>
                      Votre niveau actuel :{' '}
                      <strong>
                        {user
                          ? userProfile?.subscriptionStatus === 'active'
                            ? PLAN_LABELS[access.userPlan]
                            : 'Compte Gratuit'
                          : 'Non connecté'}
                      </strong>
                    </span>
                  </div>
                  <span>
                    Niveau requis : <strong style={{ color: 'var(--brand-accent)' }}>{PLAN_LABELS[access.requiredPlan]}</strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {!user && (
                    <button
                      type="button"
                      onClick={onGoogleLogin}
                      className="px-4 py-2.5 text-sm font-semibold border btn-radius inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                      style={{
                        borderColor: 'var(--brand-primary)',
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--brand-primary)',
                      }}
                    >
                      <LogIn className="w-4 h-4" />
                      Se connecter avec Google
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onUnlockSubscription(recommendedPaidPlan);
                    }}
                    className="btn-primary px-5 py-2.5 text-sm font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {access.reason === 'pending_verification'
                      ? 'Suivre mon paiement'
                      : `Souscrire au ${PLAN_SHORT_LABELS[access.requiredPlan]}`}
                  </button>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Orange Money · MTN MoMo · Moov · Wave · Banque
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Citation Helper */}
          <section
            className="p-5 border theme-canvas card-radius space-y-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Citer ce document dans votre bibliographie (Format APA)
              </p>
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none" style={{ color: 'var(--text-muted)' }}>
                <input
                  type="checkbox"
                  checked={autoCopyApa}
                  onChange={toggleAutoCopyApa}
                  className="accent-current cursor-pointer"
                  style={{ accentColor: 'var(--brand-primary)' }}
                />
                <span>Copie auto APA à l’ouverture</span>
              </label>
            </div>
            <p className="text-xs font-mono leading-relaxed">{apaCitation}</p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleCopy('apa', apaCitation)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border btn-radius cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  borderColor: copiedCitation === 'apa' ? 'var(--brand-primary)' : 'var(--border-hairline)',
                  color: copiedCitation === 'apa' ? 'var(--brand-primary)' : 'var(--text-primary)',
                }}
              >
                {copiedCitation === 'apa' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCitation === 'apa' ? 'Citation APA copiée' : 'Copier format APA'}
              </button>
              <button
                type="button"
                onClick={() => void handleCopy('bibtex', bibtexCitation)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border btn-radius cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  borderColor: copiedCitation === 'bibtex' ? 'var(--brand-primary)' : 'var(--border-hairline)',
                  color: copiedCitation === 'bibtex' ? 'var(--brand-primary)' : 'var(--text-primary)',
                }}
              >
                {copiedCitation === 'bibtex' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCitation === 'bibtex' ? 'BibTeX copié' : 'Copier BibTeX'}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
