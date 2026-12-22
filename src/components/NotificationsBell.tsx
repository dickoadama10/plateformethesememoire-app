import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { CATEGORIES_LIST } from '../constants/themes';
import { Thesis } from '../types';

interface NotificationsBellProps {
  theses: Thesis[];
  categoriesList: string[];
  followedCategories: string[];
  onToggleCategory: (category: string) => void;
  onSetFollowedCategories: (categories: string[]) => void;
  readThesisIds: Set<string>;
  liveNewThesisIds: Set<string>;
  onMarkAsRead: (thesisId: string) => void;
  onMarkAllAsRead: (thesisIds: string[]) => void;
  onOpenThesis: (thesis: Thesis) => void;
  onExploreCategory: (category: string) => void;
}

function getCreatedTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'string') {
    const t = Date.parse(value);
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    try {
      return (value as { toDate: () => Date }).toDate().getTime();
    } catch {
      return 0;
    }
  }
  return 0;
}

export function NotificationsBell({
  theses,
  categoriesList,
  followedCategories,
  onToggleCategory,
  onSetFollowedCategories,
  readThesisIds,
  liveNewThesisIds,
  onMarkAsRead,
  onMarkAllAsRead,
  onOpenThesis,
  onExploreCategory,
}: NotificationsBellProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'alerts' | 'interests'>('alerts');
  const containerRef = useRef<HTMLDivElement>(null);

  const availableCategories = useMemo(
    () => (categoriesList.length > 0 ? categoriesList : [...CATEGORIES_LIST]),
    [categoriesList]
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cat of availableCategories) counts.set(cat, 0);
    for (const t of theses) {
      counts.set(t.discipline, (counts.get(t.discipline) || 0) + 1);
    }
    return counts;
  }, [theses, availableCategories]);

  // Theses matching user's followed categories, prioritizing live newly-published ones then most recent
  const matchingAlerts = useMemo(() => {
    if (followedCategories.length === 0) return [];
    const followedSet = new Set(followedCategories);
    return theses
      .filter((t) => followedSet.has(t.discipline))
      .sort((a, b) => {
        const aLive = liveNewThesisIds.has(a.id) ? 1 : 0;
        const bLive = liveNewThesisIds.has(b.id) ? 1 : 0;
        if (aLive !== bLive) return bLive - aLive;
        const aTime = getCreatedTimestampMs(a.createdAt);
        const bTime = getCreatedTimestampMs(b.createdAt);
        if (aTime !== bTime) return bTime - aTime;
        return (b.defenseYear || 0) - (a.defenseYear || 0);
      })
      .slice(0, 8);
  }, [theses, followedCategories, liveNewThesisIds]);

  const unreadAlerts = useMemo(
    () => matchingAlerts.filter((t) => !readThesisIds.has(t.id)),
    [matchingAlerts, readThesisIds]
  );

  const unreadCount = unreadAlerts.length;

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleOpenAlert = (thesis: Thesis) => {
    onMarkAsRead(thesis.id);
    setOpen(false);
    onOpenThesis(thesis);
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border btn-radius theme-surface cursor-pointer whitespace-nowrap shrink-0"
        style={{
          borderColor: open ? 'var(--brand-primary)' : 'var(--border-hairline)',
          color: 'var(--text-primary)',
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Notifications (${unreadCount} non lue${unreadCount > 1 ? 's' : ''})`}
        title="Alertes de nouvelles publications selon vos centres d'intérêt"
      >
        <Bell
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: unreadCount > 0 ? 'var(--brand-accent)' : 'var(--text-primary)' }}
        />
        <span className="hidden md:inline">Alertes</span>
        {unreadCount > 0 && (
          <span
            className="px-1.5 py-0.5 text-[10px] font-mono-tabular font-bold leading-none btn-radius"
            style={{
              backgroundColor: 'var(--brand-accent)',
              color: '#FFFFFF',
            }}
          >
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 z-50 w-[370px] max-w-[calc(100vw-2rem)] border card-radius shadow-2xl overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
          role="dialog"
          aria-label="Notifications de nouvelles thèses"
        >
          {/* Popover Header */}
          <div
            className="px-4 py-3 border-b flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="min-w-0">
              <p className="font-display text-lg font-semibold leading-tight">
                Alertes documentaires
              </p>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {followedCategories.length} catégorie{followedCategories.length > 1 ? 's' : ''} suivie
                {followedCategories.length > 1 ? 's' : ''} ·{' '}
                <span className="font-mono-tabular">{unreadCount}</span> non lue
                {unreadCount > 1 ? 's' : ''}
              </p>
            </div>

            {activeTab === 'alerts' && unreadCount > 0 && (
              <button
                type="button"
                onClick={() => onMarkAllAsRead(matchingAlerts.map((t) => t.id))}
                className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0"
                style={{ color: 'var(--brand-primary)' }}
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Tout lire</span>
              </button>
            )}
          </div>

          {/* Sub-tabs: Alertes | Centres d'intérêt */}
          <div
            className="grid grid-cols-2 border-b text-xs font-medium"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              className="py-2 px-3 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: activeTab === 'alerts' ? 'var(--bg-surface)' : 'transparent',
                color: activeTab === 'alerts' ? 'var(--brand-primary)' : 'var(--text-muted)',
              }}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Publications ({matchingAlerts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('interests')}
              className="py-2 px-3 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap border-l"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: activeTab === 'interests' ? 'var(--bg-surface)' : 'transparent',
                color: activeTab === 'interests' ? 'var(--brand-primary)' : 'var(--text-muted)',
              }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Centres d’intérêt ({followedCategories.length})</span>
            </button>
          </div>

          {/* Popover Body */}
          {activeTab === 'alerts' ? (
            <div className="max-h-[360px] overflow-y-auto divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
              {followedCategories.length === 0 ? (
                <div className="p-6 text-center space-y-3">
                  <BookOpen
                    className="w-7 h-7 mx-auto"
                    style={{ color: 'var(--brand-primary)' }}
                  />
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Suivez une ou plusieurs catégories pour recevoir une alerte dès qu’une nouvelle
                    thèse correspondante est publiée.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('interests')}
                    className="btn-primary px-4 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Choisir mes centres d’intérêt
                  </button>
                </div>
              ) : matchingAlerts.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-xs font-medium">
                    Aucune publication trouvée dans vos catégories suivies pour le moment.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('interests')}
                    className="text-xs font-semibold underline cursor-pointer"
                    style={{ color: 'var(--brand-primary)' }}
                  >
                    Ajuster mes catégories suivies
                  </button>
                </div>
              ) : (
                matchingAlerts.map((item) => {
                  const isUnread = !readThesisIds.has(item.id);
                  const isLiveNew = liveNewThesisIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenAlert(item)}
                      className="w-full text-left px-4 py-3 hover:opacity-90 cursor-pointer flex items-start gap-3 transition-colors"
                      style={{
                        backgroundColor: isUnread ? 'var(--bg-canvas)' : 'transparent',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <span
                        className="w-2 h-2 mt-1.5 shrink-0"
                        style={{
                          backgroundColor: isUnread
                            ? 'var(--brand-accent)'
                            : 'var(--border-hairline)',
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span
                            className="font-semibold truncate"
                            style={{ color: 'var(--brand-primary)' }}
                          >
                            {item.discipline}
                          </span>
                          <span
                            className="font-mono-tabular shrink-0 inline-flex items-center gap-1"
                            style={{
                              color: isLiveNew ? 'var(--brand-accent)' : 'var(--text-muted)',
                            }}
                          >
                            {isLiveNew && <Sparkles className="w-3 h-3" />}
                            {isLiveNew ? 'Nouveau' : item.defenseYear}
                          </span>
                        </div>
                        <p
                          className={`text-xs leading-snug line-clamp-2 ${
                            isUnread ? 'font-semibold' : 'font-medium opacity-85'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p
                          className="text-[11px] truncate"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {item.authorName} · {item.university}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <div className="p-4 space-y-3 max-h-[360px] overflow-y-auto">
              <div className="flex items-center justify-between text-[11px]">
                <span style={{ color: 'var(--text-muted)' }}>
                  Cochez vos catégories d’intérêt :
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSetFollowedCategories([...availableCategories])}
                    className="font-medium hover:underline cursor-pointer"
                    style={{ color: 'var(--brand-primary)' }}
                  >
                    Tout suivre
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetFollowedCategories([])}
                    className="hover:underline cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Effacer
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {availableCategories.map((cat) => {
                  const selected = followedCategories.includes(cat);
                  const count = categoryCounts.get(cat) || 0;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => onToggleCategory(cat)}
                      className="w-full px-3 py-2 border btn-radius flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors"
                      style={{
                        borderColor: selected ? 'var(--brand-primary)' : 'var(--border-hairline)',
                        backgroundColor: selected ? 'var(--bg-subtle)' : 'var(--bg-canvas)',
                      }}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-4 h-4 border flex items-center justify-center shrink-0"
                          style={{
                            borderColor: selected
                              ? 'var(--brand-primary)'
                              : 'var(--border-hairline)',
                            backgroundColor: selected ? 'var(--brand-primary)' : 'transparent',
                            color: 'var(--brand-on-primary)',
                          }}
                        >
                          {selected && <Check className="w-3 h-3" />}
                        </span>
                        <span className="font-medium truncate">{cat}</span>
                      </span>
                      <span
                        className="font-mono-tabular text-[11px] shrink-0"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Popover Footer */}
          {followedCategories.length > 0 && (
            <div
              className="px-4 py-2.5 border-t flex items-center justify-between gap-2 text-[11px]"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onExploreCategory(followedCategories[0]);
                }}
                className="font-semibold hover:underline cursor-pointer truncate"
                style={{ color: 'var(--brand-primary)' }}
              >
                Explorer « {followedCategories[0]} » dans le catalogue
              </button>
              <button
                type="button"
                onClick={() => setActiveTab(activeTab === 'alerts' ? 'interests' : 'alerts')}
                className="underline cursor-pointer shrink-0"
                style={{ color: 'var(--text-muted)' }}
              >
                {activeTab === 'alerts' ? 'Gérer' : 'Voir alertes'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
