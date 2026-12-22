import { useEffect, useState } from 'react';
import {
  ArrowUp,
  Bookmark as BookmarkIcon,
  Check,
  Mail,
  Palette,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { COLOR_THEMES } from '../constants/themes';
import { ColorThemePreset, PlatformSettings, Thesis } from '../types';

interface FloatingElementsProps {
  activeThemeId: string;
  onSelectTheme: (theme: ColorThemePreset) => void;
  onResetThemeToAdminDefault: () => void;
  hasLocalOverride: boolean;
  isAdmin: boolean;
  onSaveThemeGlobally: (theme: ColorThemePreset) => Promise<void>;
  settings: PlatformSettings;
  bookmarkedTheses: Thesis[];
  bookmarksOpen: boolean;
  onSetBookmarksOpen: (open: boolean) => void;
  onOpenThesis: (thesis: Thesis) => void;
  onNavigateDeposit: () => void;
  rightSidebarCollapsed?: boolean;
}

export function FloatingElements({
  activeThemeId,
  onSelectTheme,
  onResetThemeToAdminDefault,
  hasLocalOverride,
  isAdmin,
  onSaveThemeGlobally,
  settings,
  bookmarkedTheses,
  bookmarksOpen,
  onSetBookmarksOpen,
  onOpenThesis,
  onNavigateDeposit,
  rightSidebarCollapsed = false,
}: FloatingElementsProps) {
  const rightOffsetClass = rightSidebarCollapsed
    ? 'right-4 sm:right-6 xl:right-[74px]'
    : 'right-4 sm:right-6 xl:right-[316px]';
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 360);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const currentTheme =
    COLOR_THEMES.find((t) => t.id === activeThemeId) || COLOR_THEMES[0];

  const handleGlobalSave = async () => {
    setSavingGlobal(true);
    try {
      await onSaveThemeGlobally(currentTheme);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2200);
    } finally {
      setSavingGlobal(false);
    }
  };

  return (
    <>
      {/* Floating Bookmarks Drawer */}
      {bookmarksOpen && (
        <div
          className="fixed inset-y-0 right-0 z-50 w-full max-w-sm border-l shadow-2xl flex flex-col"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Mes mémoires enregistrés"
        >
          <div
            className="px-5 py-4 border-b flex items-center justify-between"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div>
              <h2 className="font-display text-2xl font-semibold">Mes favoris</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {bookmarkedTheses.length} document(s) sauvegardé(s)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSetBookmarksOpen(false)}
              className="p-2 border btn-radius cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
              aria-label="Fermer les favoris"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {bookmarkedTheses.length === 0 ? (
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Aucun document enregistré pour le moment. Cliquez sur l’icône de signet d’une thèse
                pour la retrouver ici rapidement.
              </p>
            ) : (
              bookmarkedTheses.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSetBookmarksOpen(false);
                    onOpenThesis(t);
                  }}
                  className="w-full text-left p-4 border btn-radius theme-canvas hover:opacity-90 cursor-pointer space-y-1"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <p className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {t.defenseYear} · {t.country}
                  </p>
                  <p className="text-sm font-semibold leading-snug">{t.title}</p>
                  <p className="text-xs" style={{ color: 'var(--brand-primary)' }}>
                    {t.authorName}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Floating Color Studio Popover */}
      {paletteOpen && (
        <div
          className={`fixed bottom-20 ${rightOffsetClass} z-40 w-[calc(100vw-2rem)] max-w-md border card-radius shadow-2xl overflow-hidden transition-[right] duration-150`}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
          role="dialog"
          aria-label="Sélecteur flottant des couleurs de l'application"
        >
          <div
            className="px-4 py-3 border-b flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div>
              <p className="font-display text-xl font-semibold">Couleurs de l’application</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                12 ambiances claires et sombres disponibles
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPaletteOpen(false)}
              className="p-1.5 border btn-radius cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
              aria-label="Fermer le studio couleurs"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 max-h-[55vh] overflow-y-auto grid grid-cols-2 gap-2.5">
            {COLOR_THEMES.map((theme) => {
              const selected = theme.id === activeThemeId;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onSelectTheme(theme)}
                  className="p-3 text-left border btn-radius cursor-pointer space-y-2 transition-transform duration-150 hover:-translate-y-0.5"
                  style={{
                    backgroundColor: theme.bgCanvas,
                    color: theme.textPrimary,
                    borderColor: selected ? theme.brandPrimary : theme.borderHairline,
                    boxShadow: selected ? `0 0 0 1px ${theme.brandPrimary}` : 'none',
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold truncate">{theme.name}</span>
                    {selected && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: theme.brandPrimary }} />}
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-4 h-4 border"
                        style={{ backgroundColor: theme.bgSurface, borderColor: theme.borderHairline }}
                      />
                      <span className="w-4 h-4" style={{ backgroundColor: theme.brandPrimary }} />
                      <span className="w-4 h-4" style={{ backgroundColor: theme.brandAccent }} />
                    </div>
                    <span className="text-[10px] opacity-75">
                      {theme.isDark ? 'Sombre' : 'Clair'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div
            className="px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            {hasLocalOverride && (
              <button
                type="button"
                onClick={onResetThemeToAdminDefault}
                className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Thème par défaut
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                disabled={savingGlobal}
                onClick={handleGlobalSave}
                className="btn-primary px-3.5 py-1.5 text-xs font-semibold ml-auto cursor-pointer disabled:opacity-60"
              >
                {savedToast
                  ? 'Enregistré globalement'
                  : savingGlobal
                  ? 'Enregistrement...'
                  : 'Appliquer à tout le site'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Compact Floating Action Dock (Bottom-Right of main viewport) */}
      <div className={`fixed bottom-4 sm:bottom-6 ${rightOffsetClass} z-40 flex items-center gap-2 transition-[right] duration-150`}>
        {showScrollTop && (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="w-11 h-11 border btn-radius shadow-lg flex items-center justify-center cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
            aria-label="Remonter en haut de page"
            title="Remonter en haut"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onSetBookmarksOpen(!bookmarksOpen)}
          className="hidden sm:inline-flex items-center gap-2 h-11 px-3.5 border btn-radius shadow-lg text-xs font-semibold cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
          aria-label="Ouvrir mes favoris"
        >
          <BookmarkIcon className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
          <span className="font-mono-tabular">{bookmarkedTheses.length}</span>
        </button>

        <button
          type="button"
          onClick={onNavigateDeposit}
          className="hidden sm:inline-flex items-center gap-2 h-11 px-4 border btn-radius shadow-lg text-xs font-semibold cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
        >
          <Upload className="w-3.5 h-3.5" style={{ color: 'var(--brand-accent)' }} />
          <span>Déposer</span>
        </button>

        <a
          href={`mailto:${settings.contactEmail}?subject=${encodeURIComponent(`Assistance ${settings.siteName}`)}`}
          className="h-11 w-11 sm:w-auto sm:px-3.5 border btn-radius shadow-lg flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
          aria-label="Contacter l’assistance par e-mail"
          title={`Contacter l’assistance : ${settings.contactEmail}`}
        >
          <Mail className="w-4 h-4" style={{ color: 'var(--brand-primary)' }} />
          <span className="hidden sm:inline">Aide</span>
        </a>

        <button
          type="button"
          onClick={() => setPaletteOpen((prev) => !prev)}
          className="h-11 px-4 btn-primary shadow-lg flex items-center gap-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          aria-label="Changer les couleurs de l'application"
        >
          <Palette className="w-4 h-4" />
          <span>Couleurs</span>
        </button>
      </div>
    </>
  );
}
