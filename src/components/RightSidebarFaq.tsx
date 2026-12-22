import { useState } from 'react';
import { ArrowRight, ChevronDown, HelpCircle } from 'lucide-react';
import faqData from '../data/subscriptionFaq.json';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

interface RightSidebarFaqProps {
  onNavigateSubscription: () => void;
}

const FAQ_ITEMS: FaqItem[] = Array.isArray(faqData) ? faqData : [];

export function RightSidebarFaq({ onNavigateSubscription }: RightSidebarFaqProps) {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0]?.id || null);

  return (
    <section
      id="right-sidebar-faq"
      className="pt-4 border-t space-y-2.5"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <h3
          className="text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5"
          style={{ color: 'var(--text-muted)' }}
        >
          <HelpCircle className="w-3.5 h-3.5" style={{ color: 'var(--brand-primary)' }} />
          <span>FAQ · Abonnements & Accès</span>
        </h3>
        <span className="font-mono-tabular text-[10px]" style={{ color: 'var(--text-muted)' }}>
          {FAQ_ITEMS.length}
        </span>
      </div>

      <div className="space-y-1.5">
        {FAQ_ITEMS.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div
              key={item.id}
              className="border btn-radius overflow-hidden theme-canvas"
              style={{
                borderColor: isOpen ? 'var(--brand-primary)' : 'var(--border-hairline)',
              }}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="w-full px-3 py-2 text-left flex items-start justify-between gap-2 text-xs font-semibold cursor-pointer"
                style={{
                  color: isOpen ? 'var(--brand-primary)' : 'var(--text-primary)',
                }}
              >
                <span className="leading-snug">{item.question}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 mt-0.5 transition-transform duration-150 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div
                  className="px-3 pb-2.5 pt-1 text-[11px] leading-relaxed border-t"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-muted)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onNavigateSubscription}
        className="w-full px-3 py-1.5 border btn-radius text-xs font-medium inline-flex items-center justify-between gap-2 cursor-pointer"
        style={{
          borderColor: 'var(--border-hairline)',
          color: 'var(--brand-primary)',
        }}
      >
        <span>Voir toutes les formules</span>
        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
      </button>
    </section>
  );
}
