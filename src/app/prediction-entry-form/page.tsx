import React from 'react';
import Topbar from '@/components/Topbar';
import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';

const PredictionEntryContent = dynamic(
  () => import('@/app/prediction-entry-form/components/PredictionEntryContent'),
  {
    loading: () => (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <Loader2 size={32} className="animate-spin text-primary" />
        <p className="text-muted-foreground text-sm">Loading predictions…</p>
      </div>
    ),
  }
);

export default function PredictionEntryFormPage() {
  return (
    <main className="min-h-screen bg-background">
      <Topbar />
      <div className="pt-16">
        <PredictionEntryContent />
      </div>
    </main>
  );
}