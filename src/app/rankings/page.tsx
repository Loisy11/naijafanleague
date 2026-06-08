import React from 'react';
import { Suspense } from 'react';
import RankingsContent from './components/RankingsContent';

export const metadata = {
  title: 'Nigeria Rankings — Naija Fan League',
  description: 'Top predictors in Nigeria for World Cup 2026',
};

export default function RankingsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>}>
      <RankingsContent />
    </Suspense>
  );
}
