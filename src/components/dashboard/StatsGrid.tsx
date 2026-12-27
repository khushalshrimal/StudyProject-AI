import React from 'react';
import { DASHBOARD_STATS } from '../../data/mockData';
import { StatCard } from './StatCard';

export const StatsGrid: React.FC = () => {
  return (
    <section aria-label="Academic statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {DASHBOARD_STATS.map((stat) => (
        <StatCard key={stat.id} stat={stat} />
      ))}
    </section>
  );
};
