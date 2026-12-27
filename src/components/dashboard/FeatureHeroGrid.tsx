import React from 'react';
import { FeatureCard } from './FeatureCard';
import type { FeatureCardData, RouteId } from '../../types/dashboard';

interface FeatureHeroGridProps {
  features: FeatureCardData[];
  onNavigate: (route: RouteId) => void;
}

export const FeatureHeroGrid: React.FC<FeatureHeroGridProps> = ({
  features,
  onNavigate,
}) => {
  return (
    <section aria-label="Core Studyproject AI tools" className="space-y-3.5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-[15px] font-semibold tracking-tight text-[#252c24] dark:text-[#dce2da]">
          Core Study Tools
        </h2>
        <span className="text-[12px] text-[#757e73] dark:text-[#7c867a]">
          Choose a workspace to begin
        </span>
      </div>

      {features.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-black/12 bg-white p-10 text-center dark:border-white/10 dark:bg-[#151916]">
          <p className="text-[14px] font-medium text-[#5c655b] dark:text-[#98a296]">
            No study tools match your search.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {features.map((feature) => (
            <FeatureCard
              key={feature.id}
              feature={feature}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}
    </section>
  );
};
