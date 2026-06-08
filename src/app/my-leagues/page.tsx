import React from 'react';
import Topbar from '@/components/Topbar';
import MyLeaguesContent from './components/MyLeaguesContent';

export default function MyLeaguesPage() {
  return (
    <main className="min-h-screen bg-background">
      <Topbar />
      <div className="pt-16">
        <MyLeaguesContent />
      </div>
    </main>
  );
}
