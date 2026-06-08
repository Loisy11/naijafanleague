import React, { Suspense } from 'react';
import Topbar from '@/components/Topbar';
import JoinLeagueFormContent from '@/app/join-league-form/components/JoinLeagueFormContent';

export default function JoinLeagueFormPage() {
  return (
    <main className="min-h-screen bg-background">
      <Topbar />
      <div className="pt-16">
        <Suspense fallback={<div className="flex items-center justify-center min-h-[calc(100vh-4rem)]"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>}>
          <JoinLeagueFormContent />
        </Suspense>
      </div>
    </main>
  );
}