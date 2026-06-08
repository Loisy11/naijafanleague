import React, { Suspense } from 'react';
import PredictContent from './components/PredictContent';

export const metadata = {
  title: 'Predict — Naija Fan League',
  description: 'Predict match scores without joining a league',
};

export default function PredictPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>}>
      <PredictContent />
    </Suspense>
  );
}
