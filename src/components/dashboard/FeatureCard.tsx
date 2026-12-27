import React from 'react';
import {
  ArrowRight,
  BarChart3,
  Bot,
  CalendarClock,
  FileCode2,
} from 'lucide-react';
import type { FeatureCardData, RouteId } from '../../types/dashboard';

interface FeatureCardProps {
  feature: FeatureCardData;
  onNavigate: (route: RouteId) => void;
}

const ACCENT_STYLES: Record<
  FeatureCardData['accent'],
  {
    Icon: React.ComponentType<{ className?: string }>;
    cardClass: string;
    glowClass: string;
    iconBoxClass: string;
    tagClass: string;
    ctaClass: string;
  }
> = {
  violet: {
    Icon: Bot,
    cardClass:
      'border-[#8b5cf6]/25 bg-gradient-to-br from-[#faf8ff] via-white to-[#f3effe] hover:border-[#8b5cf6]/50 dark:border-[#a78bfa]/20 dark:from-[#1b1726] dark:via-[#16151c] dark:to-[#151916] dark:hover:border-[#a78bfa]/45',
    glowClass: 'bg-[#8b5cf6]/15 dark:bg-[#a78bfa]/12',
    iconBoxClass:
      'bg-[#8b5cf6]/15 text-[#6d28d9] ring-1 ring-[#8b5cf6]/25 dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd] dark:ring-[#a78bfa]/25',
    tagClass:
      'bg-[#8b5cf6]/10 text-[#6d28d9] dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd]',
    ctaClass:
      'bg-[#7c3aed] text-white hover:bg-[#6d28d9] dark:bg-[#8b5cf6] dark:hover:bg-[#9f75ff]',
  },
  amber: {
    Icon: FileCode2,
    cardClass:
      'border-[#f59e0b]/25 bg-gradient-to-br from-[#fffcf5] via-white to-[#fef4e2] hover:border-[#f59e0b]/50 dark:border-[#fbbf24]/20 dark:from-[#231c13] dark:via-[#181614] dark:to-[#151916] dark:hover:border-[#fbbf24]/45',
    glowClass: 'bg-[#f59e0b]/15 dark:bg-[#fbbf24]/12',
    iconBoxClass:
      'bg-[#f59e0b]/15 text-[#b45309] ring-1 ring-[#f59e0b]/25 dark:bg-[#fbbf24]/15 dark:text-[#fcd34d] dark:ring-[#fbbf24]/25',
    tagClass:
      'bg-[#f59e0b]/10 text-[#b45309] dark:bg-[#fbbf24]/15 dark:text-[#fcd34d]',
    ctaClass:
      'bg-[#d97706] text-white hover:bg-[#b45309] dark:bg-[#f59e0b] dark:text-[#171107] dark:hover:bg-[#fbbf24]',
  },
  cyan: {
    Icon: CalendarClock,
    cardClass:
      'border-[#06b6d4]/25 bg-gradient-to-br from-[#f5fcfd] via-white to-[#e7f8fb] hover:border-[#06b6d4]/50 dark:border-[#22d3ee]/20 dark:from-[#122225] dark:via-[#141a1b] dark:to-[#151916] dark:hover:border-[#22d3ee]/45',
    glowClass: 'bg-[#06b6d4]/15 dark:bg-[#22d3ee]/12',
    iconBoxClass:
      'bg-[#06b6d4]/15 text-[#0e7490] ring-1 ring-[#06b6d4]/25 dark:bg-[#22d3ee]/15 dark:text-[#67e8f9] dark:ring-[#22d3ee]/25',
    tagClass:
      'bg-[#06b6d4]/10 text-[#0e7490] dark:bg-[#22d3ee]/15 dark:text-[#67e8f9]',
    ctaClass:
      'bg-[#0891b2] text-white hover:bg-[#0e7490] dark:bg-[#22d3ee] dark:text-[#081c20] dark:hover:bg-[#4ee0f6]',
  },
  lime: {
    Icon: BarChart3,
    cardClass:
      'border-[#84cc16]/25 bg-gradient-to-br from-[#f8fcf2] via-white to-[#edf6df] hover:border-[#84cc16]/55 dark:border-[#a9d155]/20 dark:from-[#1a2415] dark:via-[#161b14] dark:to-[#151916] dark:hover:border-[#a9d155]/45',
    glowClass: 'bg-[#a9d155]/20 dark:bg-[#a9d155]/12',
    iconBoxClass:
      'bg-[#84cc16]/15 text-[#4d7c0f] ring-1 ring-[#84cc16]/25 dark:bg-[#a9d155]/15 dark:text-[#bae068] dark:ring-[#a9d155]/25',
    tagClass:
      'bg-[#84cc16]/12 text-[#4d7c0f] dark:bg-[#a9d155]/15 dark:text-[#bae068]',
    ctaClass:
      'bg-[#65a30d] text-white hover:bg-[#4d7c0f] dark:bg-[#b5d95b] dark:text-[#101809] dark:hover:bg-[#c5e66f]',
  },
};

export const FeatureCard: React.FC<FeatureCardProps> = ({ feature, onNavigate }) => {
  const style = ACCENT_STYLES[feature.accent];
  const { Icon } = style;

  return (
    <article
      onClick={() => onNavigate(feature.route)}
      className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-6 shadow-xs transition-all duration-250 hover:-translate-y-1 hover:shadow-xl dark:shadow-black/30 ${style.cardClass}`}
    >
      {/* Subtle corner atmospheric glow */}
      <div
        className={`pointer-events-none absolute -top-14 -right-14 h-40 w-40 rounded-full blur-2xl transition-opacity duration-300 group-hover:opacity-100 opacity-70 ${style.glowClass}`}
        aria-hidden="true"
      />

      <div className="relative z-10">
        <div className="flex items-start justify-between gap-3">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${style.iconBoxClass}`}
          >
            <Icon className="h-6 w-6" />
          </div>

          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ${style.tagClass}`}
          >
            {feature.tag}
          </span>
        </div>

        <h2 className="font-display mt-5 text-[19px] font-bold tracking-tight text-[#141714] dark:text-[#f5f8f2]">
          {feature.title}
        </h2>

        <p className="mt-2 text-[13.5px] leading-relaxed text-[#525c50] dark:text-[#9ca69a]">
          {feature.description}
        </p>
      </div>

      <div className="relative z-10 mt-6 flex items-center">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavigate(feature.route);
          }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold shadow-xs transition-all duration-200 ${style.ctaClass}`}
        >
          <span>{feature.cta}</span>
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </button>
      </div>
    </article>
  );
};
