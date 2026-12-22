import { User } from 'firebase/auth';
import { Check, Lock, MailCheck, Palette, RotateCcw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { BOOTSTRAP_ADMIN_EMAIL, COLOR_THEMES, formatAmount } from '../constants/themes';
import { AdminInvite, ColorThemePreset, CurrencyCode, PlatformSettings } from '../types';

interface SettingsAndAdminAccessViewProps {
  user: User | null;
  settings: PlatformSettings;
  activeThemeId: string;
  onSelectTheme: (theme: ColorThemePreset) => void;
  onResetTheme: () => void;
  hasLocalOverride: boolean;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  onGoogleLogin: () => void;
  authBusy: boolean;
  pendingInvites?: AdminInvite[];
  acceptingInvite?: boolean;
  onAcceptInvite?: (invite: AdminInvite) => void;
}

export function SettingsAndAdminAccessView({
  user,
  settings,
  activeThemeId,
  onSelectTheme,
  onResetTheme,
  hasLocalOverride,
  currency,
  onCurrencyChange,
  onGoogleLogin,
  authBusy,
  pendingInvites = [],
  acceptingInvite = false,
  onAcceptInvite,
}: SettingsAndAdminAccessViewProps) {
  const [toneFilter, setToneFilter] = useState<'all' | 'light' | 'dark'>('all');

  const filteredThemes = COLOR_THEMES.filter((t) => {
    if (toneFilter === 'light') return !t.isDark;
    if (toneFilter === 'dark') return t.isDark;
    return true;
  });

  return (
    <div className="max-w-[1360px] mx-auto px-5 md:px-8 py-10 space-y-10">
      <header className="space-y-2 border-b pb-6" style={{ borderColor: 'var(--border-hairline)' }}>
        <p
          className="text-xs font-medium uppercase tracking-widest"
          style={{ color: 'var(--brand-accent)' }}
        >
          Préférences & Gouvernance
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold">
          Paramètres & Console d’Administration
        </h1>
        <p className="text-sm sm:text-base max-w-2xl" style={{ color: 'var(--text-muted)' }}>
          Personnalisez vos préférences d’affichage (couleurs et devise) ou connectez-vous en tant
          qu’administrateur pour gérer les tarifs, passerelles de paiement et modérations.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Personal Appearance & Currency Preferences */}
        <section
          className="lg:col-span-8 p-6 sm:p-8 border theme-surface card-radius space-y-6"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center gap-2.5">
              <Palette className="w-5 h-5" style={{ color: 'var(--brand-primary)' }} />
              <div>
                <h2 className="font-display text-2xl font-semibold">
                  Paramètres de couleurs & affichage
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Testez instantanément les 12 thèmes de l’application
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div
                className="flex items-center gap-1 p-1 border btn-radius"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {[
                  { id: 'all', label: 'Tous (12)' },
                  { id: 'light', label: 'Clairs (8)' },
                  { id: 'dark', label: 'Sombres (4)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setToneFilter(opt.id as typeof toneFilter)}
                    className="px-2.5 py-1 text-xs font-medium btn-radius cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: toneFilter === opt.id ? 'var(--bg-surface)' : 'transparent',
                      color: toneFilter === opt.id ? 'var(--brand-primary)' : 'var(--text-muted)',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {hasLocalOverride && (
                <button
                  type="button"
                  onClick={onResetTheme}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border btn-radius cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)' }}
                  title="Revenir au thème global"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Défaut
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredThemes.map((theme) => {
              const selected = activeThemeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onSelectTheme(theme)}
                  className="p-4 text-left border card-radius cursor-pointer space-y-2.5 transition-transform duration-150 hover:-translate-y-0.5"
                  style={{
                    backgroundColor: theme.bgCanvas,
                    color: theme.textPrimary,
                    borderColor: selected ? theme.brandPrimary : theme.borderHairline,
                    boxShadow: selected ? `0 0 0 1px ${theme.brandPrimary}` : 'none',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate">{theme.name}</span>
                    {selected && (
                      <Check className="w-4 h-4 shrink-0" style={{ color: theme.brandPrimary }} />
                    )}
                  </div>
                  <p className="text-xs opacity-80 leading-relaxed line-clamp-2">
                    {theme.description}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-5 h-5 border"
                        style={{
                          backgroundColor: theme.bgSurface,
                          borderColor: theme.borderHairline,
                        }}
                      />
                      <span className="w-5 h-5" style={{ backgroundColor: theme.brandPrimary }} />
                      <span className="w-5 h-5" style={{ backgroundColor: theme.brandAccent }} />
                    </div>
                    <span className="text-[11px] font-mono-tabular opacity-75">
                      {theme.isDark ? 'Sombre' : 'Clair'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div
            className="pt-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-4 items-center"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Devise d’affichage préférée
              </span>
              <select
                value={currency}
                onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
                className="w-full px-3 py-2 text-sm border btn-radius theme-canvas cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <option value="XOF">Franc CFA (XOF)</option>
                <option value="EUR">Euro (EUR)</option>
                <option value="USD">Dollar américain (USD)</option>
              </select>
            </label>

            <div className="p-3.5 border btn-radius theme-canvas text-xs space-y-1" style={{ borderColor: 'var(--border-hairline)' }}>
              <p className="font-semibold">Tarifs en vigueur sur {settings.siteName}</p>
              <p className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                Étudiant : {formatAmount(settings.studentMonthlyPriceXof, currency)} · Chercheur :{' '}
                {formatAmount(settings.researcherAnnualPriceXof, currency)}
              </p>
            </div>
          </div>
        </section>

        {/* Right: Admin Console Access Gate */}
        <aside className="lg:col-span-4 space-y-6">
          <div
            className="p-6 sm:p-8 border theme-surface card-radius space-y-5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5" style={{ color: 'var(--brand-primary)' }} />
              <h2 className="font-display text-2xl font-semibold">Administration globale</h2>
            </div>

            {!user ? (
              <>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Connectez-vous avec votre compte Google Super Administrateur ou avec l’email
                  Google invité par le Super Admin ({BOOTSTRAP_ADMIN_EMAIL}) pour activer votre
                  accès administrateur et gérer la bibliothèque.
                </p>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onGoogleLogin}
                  className="w-full btn-primary px-5 py-3 text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {authBusy ? 'Connexion...' : 'Connexion Administrateur Google'}
                </button>
              </>
            ) : pendingInvites.length > 0 && onAcceptInvite ? (
              <div className="space-y-4">
                {pendingInvites.map((invite) => (
                  <div
                    key={invite.id}
                    className="p-4 border btn-radius theme-canvas space-y-3 text-xs"
                    style={{ borderColor: 'var(--brand-primary)' }}
                  >
                    <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--brand-primary)' }}>
                      <MailCheck className="w-4 h-4 shrink-0" />
                      <span>Invitation {invite.roleLabel} détectée</span>
                    </div>
                    <p style={{ color: 'var(--text-muted)' }}>
                      Le Super Administrateur ({invite.invitedBy}) a invité votre adresse email{' '}
                      <strong>{invite.email}</strong>.
                    </p>
                    <button
                      type="button"
                      disabled={acceptingInvite}
                      onClick={() => onAcceptInvite(invite)}
                      className="w-full btn-primary px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {acceptingInvite
                        ? 'Activation en cours...'
                        : `Activer mon accès ${invite.roleLabel}`}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  className="p-4 border btn-radius theme-canvas space-y-1.5 text-xs"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Lock className="w-3.5 h-3.5" style={{ color: 'var(--brand-accent)' }} />
                    <span>Accès sur invitation du Super Admin</span>
                  </div>
                  <p style={{ color: 'var(--text-muted)' }}>
                    Vous êtes connecté avec <strong>{user.email}</strong>. Seul le Super
                    Administrateur (<strong>{BOOTSTRAP_ADMIN_EMAIL}</strong>) peut envoyer une
                    invitation par email pour autoriser un nouvel administrateur.
                  </p>
                </div>
                <p className="text-xs font-mono-tabular break-all" style={{ color: 'var(--text-muted)' }}>
                  Votre UID : {user.uid}
                </p>
              </div>
            )}

            <div
              className="pt-4 border-t space-y-2 text-xs"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
            >
              <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                Paramètres actifs de la plateforme :
              </p>
              <p>Pays principal : {settings.defaultCountry}</p>
              <p>
                Texte intégral :{' '}
                {settings.requirePaymentForFullText ? 'Abonnement requis' : 'Accès libre'}
              </p>
              <p>
                Paiements actifs :{' '}
                {[
                  settings.enableOrangeMoney && 'Orange Money',
                  settings.enableMtnMomo && 'MTN MoMo',
                  settings.enableMoovMoney && 'Moov Money',
                  settings.enableWave && 'Wave',
                  settings.enableBankTransfer && 'Virement',
                  settings.enableBankCard && 'Carte',
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
