import { User } from 'firebase/auth';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  CreditCard,
  FileSpreadsheet,
  LogIn,
  LogOut,
  ShieldCheck,
  Upload,
  UserCircle2,
  X,
} from 'lucide-react';
import { INSTITUTION_SHORT } from '../constants/themes';
import { AppView, UserProfile } from '../types';

interface SidebarNavProps {
  siteName: string;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  pendingInvitesCount?: number;
  onGoogleLogin: () => void;
  onLogout: () => void;
  authBusy: boolean;
}

export function SidebarNav({
  siteName,
  activeView,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  user,
  userProfile,
  isAdmin,
  isSuperAdmin,
  pendingInvitesCount = 0,
  onGoogleLogin,
  onLogout,
  authBusy,
}: SidebarNavProps) {
  const explorationItems: {
    id: AppView;
    label: string;
    icon: typeof BookOpen;
  }[] = [
    { id: 'catalog', label: 'Catalogue complet', icon: BookOpen },
    { id: 'summaries', label: 'Tableau de bord Résumés', icon: FileSpreadsheet },
    { id: 'generations', label: 'Thèmes & Générations', icon: Compass },
  ];

  const contributionItems: {
    id: AppView;
    label: string;
    icon: typeof Upload;
  }[] = [
    { id: 'profile', label: 'Mon Profil', icon: UserCircle2 },
    { id: 'deposit', label: 'Déposer un mémoire', icon: Upload },
    { id: 'subscription', label: 'Inscription & Paiement', icon: CreditCard },
  ];

  const adminLabel = isSuperAdmin
    ? 'Administration & Super Admin'
    : isAdmin
    ? 'Console d’Administration'
    : pendingInvitesCount > 0
    ? 'Paramètres (Invitation)'
    : 'Paramètres & Admin';

  const handleNavClick = (view: AppView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const sidebarBody = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;
    return (
      <div className="flex flex-col h-full justify-between overflow-y-auto">
        <div className="space-y-6 pb-4">
          {/* Sidebar Brand Header */}
          <div
            className="h-16 px-4 border-b flex items-center justify-between gap-2 shrink-0"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {!isCompact && (
              <button
                type="button"
                onClick={() => handleNavClick('catalog')}
                className="min-w-0 cursor-pointer text-left"
              >
                <span
                  className="block font-display text-2xl font-bold tracking-tight whitespace-nowrap truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {siteName}
                </span>
                <span
                  className="block text-[10px] font-medium truncate"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {INSTITUTION_SHORT}
                </span>
              </button>
            )}
            {isMobileDrawer ? (
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-2 border btn-radius cursor-pointer ml-auto"
                style={{ borderColor: 'var(--border-hairline)' }}
                aria-label="Fermer le menu latéral"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="p-1.5 border btn-radius cursor-pointer shrink-0 ml-auto"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-muted)',
                }}
                aria-label={isCompact ? 'Déplier le menu latéral' : 'Réduire le menu latéral'}
                title={isCompact ? 'Déplier le menu' : 'Réduire le menu'}
              >
                {isCompact ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronLeft className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          {/* Section 1: Explorer */}
          <nav className="px-3 space-y-1" aria-label="Exploration de la bibliothèque">
            {!isCompact && (
              <p
                className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-widest"
                style={{ color: 'var(--text-muted)' }}
              >
                Explorer
              </p>
            )}
            {explorationItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  title={isCompact ? item.label : undefined}
                  className="w-full px-3 py-2.5 btn-radius flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                    color: active ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                    justifyContent: isCompact ? 'center' : 'flex-start',
                  }}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {/* Section 2: Contribuer & Abonnement */}
          <nav
            className="px-3 pt-4 border-t space-y-1"
            style={{ borderColor: 'var(--border-hairline)' }}
            aria-label="Contribution et abonnement"
          >
            {!isCompact && (
              <p
                className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-widest"
                style={{ color: 'var(--text-muted)' }}
              >
                Contribuer & Accès
              </p>
            )}
            {contributionItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  title={isCompact ? item.label : undefined}
                  className="w-full px-3 py-2.5 btn-radius flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                    color: active ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                    justifyContent: isCompact ? 'center' : 'flex-start',
                  }}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {/* Section 3: Gouvernance & Administration */}
          <nav
            className="px-3 pt-4 border-t space-y-1"
            style={{ borderColor: 'var(--border-hairline)' }}
            aria-label="Administration et paramètres"
          >
            {!isCompact && (
              <p
                className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-widest"
                style={{ color: 'var(--text-muted)' }}
              >
                Gouvernance
              </p>
            )}
            <button
              type="button"
              onClick={() => handleNavClick('admin')}
              title={isCompact ? adminLabel : undefined}
              className="w-full px-3 py-2.5 btn-radius flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: activeView === 'admin' ? 'var(--brand-primary)' : 'transparent',
                color: activeView === 'admin' ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                justifyContent: isCompact ? 'center' : 'flex-start',
              }}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!isCompact && <span className="truncate">{adminLabel}</span>}
            </button>
          </nav>
        </div>

        {/* Account Footer in Sidebar */}
        <div
          className="p-3 border-t space-y-2 shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {user ? (
            <div className="space-y-2">
              {!isCompact && (
                <button
                  type="button"
                  onClick={() => handleNavClick('profile')}
                  className="w-full text-left px-2 py-1.5 btn-radius hover:opacity-80 cursor-pointer"
                >
                  <p className="text-xs font-semibold truncate">
                    {userProfile?.displayName || user.displayName || 'Chercheur'}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                    {isSuperAdmin
                      ? 'Super Admin'
                      : isAdmin
                      ? 'Administrateur'
                      : userProfile?.subscriptionStatus === 'active'
                      ? 'Pass Actif'
                      : userProfile?.subscriptionStatus === 'pending'
                      ? 'Paiement en attente'
                      : 'Compte Gratuit'}
                    {' · '}
                    {user.email}
                  </p>
                </button>
              )}
              <button
                type="button"
                onClick={onLogout}
                title={isCompact ? 'Déconnexion' : undefined}
                className="w-full px-3 py-2 text-xs font-medium border btn-radius flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                {!isCompact && <span>Déconnexion</span>}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={onGoogleLogin}
              title={isCompact ? 'Connexion Google' : undefined}
              className="w-full btn-primary px-3 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              {!isCompact && <span>{authBusy ? 'Connexion...' : 'Connexion Google'}</span>}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Lateral Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen border-r transition-[width] duration-150 ${
          collapsed ? 'w-[76px]' : 'w-[264px]'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {sidebarBody(false)}
      </aside>

      {/* Mobile Slide-Over Lateral Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Menu latéral"
          onClick={onCloseMobile}
        >
          <aside
            className="w-[280px] max-w-[85vw] h-full border-r shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
