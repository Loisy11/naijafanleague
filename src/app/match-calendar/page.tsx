import React from 'react';
import Topbar from '@/components/Topbar';
import MatchCalendarContent from './components/MatchCalendarContent';

export default function MatchCalendarPage() {
  return (
    <main className="min-h-screen bg-background">
      <Topbar />
      <div className="pt-16">
        <MatchCalendarContent />
      </div>
    </main>
  );
}
