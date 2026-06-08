import React, { Suspense } from 'react';
import Topbar from '@/components/Topbar';
import LeagueDashboardContent from '@/app/league-dashboard/components/LeagueDashboardContent';

export default function LeagueDashboardPage() {
  return (
    <main className="min-h-screen bg-background">
      <Topbar />
      <div className="pt-16">
        <Suspense fallback={
          <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        }>
          <LeagueDashboardContent />
        </Suspense>
      </div>
    </main>
  );
}