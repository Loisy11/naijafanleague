'use client';
import React from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend
} from 'recharts';

const chartData = [
  { matchday: 'MD1', chukwuemeka: 15, adaeze: 18, tunde: 12, ngozi: 9, segun: 9 },
  { matchday: 'MD2', chukwuemeka: 28, adaeze: 27, tunde: 20, ngozi: 18, segun: 15 },
  { matchday: 'MD3', chukwuemeka: 47, adaeze: 39, tunde: 35, ngozi: 30, segun: 27 },
];

const LINES = [
  { id: 'line-chuk', key: 'chukwuemeka', name: 'Chukwuemeka', color: '#FFD700' },
  { id: 'line-ada', key: 'adaeze', name: 'Adaeze', color: '#00A651' },
  { id: 'line-tunde', key: 'tunde', name: 'Tunde', color: '#60A5FA' },
  { id: 'line-ngozi', key: 'ngozi', name: 'Ngozi', color: '#F97316' },
  { id: 'line-segun', key: 'segun', name: 'Segun', color: '#A78BFA' },
];

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl p-3 shadow-lg min-w-36">
      <div className="text-xs font-semibold text-muted-foreground mb-2">{label}</div>
      {[...payload].sort((a, b) => b.value - a.value).map((entry) => (
        <div key={`tt-${entry.name}`} className="flex items-center justify-between gap-4 mb-1">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="text-xs text-foreground">{entry.name}</span>
          </div>
          <span className="text-xs font-bold tabular-nums" style={{ color: entry.color }}>{entry.value}pts</span>
        </div>
      ))}
    </div>
  );
};

export default function PointsChartInner() {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis
          dataKey="matchday"
          tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 11, color: 'var(--muted-foreground)', paddingTop: 12 }}
        />
        {LINES.map((line) => (
          <Line
            key={line.id}
            type="monotone"
            dataKey={line.key}
            name={line.name}
            stroke={line.color}
            strokeWidth={2}
            dot={{ r: 4, fill: line.color, strokeWidth: 0 }}
            activeDot={{ r: 6 }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}