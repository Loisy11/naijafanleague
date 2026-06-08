'use client';
import React from 'react';
import dynamic from 'next/dynamic';

const PointsChartInner = dynamic(() => import('./PointsChartInner'), { ssr: false });

export default function PointsProgressChart() {
  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-foreground">Points Progression</h3>
        <p className="text-xs text-muted-foreground mt-0.5">Cumulative points after each matchday</p>
      </div>
      <PointsChartInner />
    </div>
  );
}