import React, { Suspense } from 'react';
import Topbar from '@/components/Topbar';
import CreateLeagueFormContent from '@/app/create-league-form/components/CreateLeagueFormContent';

export default function CreateLeagueFormPage() {
  return (
    <main className="min-h-screen bg-background">
      <Topbar />
      <div className="pt-16">
        <Suspense fallback={<div className="flex items-center justify-center min-h-[calc(100vh-4rem)]"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>}>
          <CreateLeagueFormContent />
        </Suspense>
      </div>
    </main>
  );
}