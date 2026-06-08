import React, { Suspense } from 'react';
import ResultsContent from './components/ResultsContent';

export default function ResultsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <ResultsContent />
    </Suspense>
  );
}
