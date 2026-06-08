'use client';
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Lock, Loader2, Check, Star, CheckCircle, XCircle, Clock, Zap } from 'lucide-react';
import type { MatchItem } from './PredictionEntryContent';

type Props = {
  match: MatchItem;
  prediction: { a: string; b: string } | undefined;
  onPredictionChange: (a: string, b: string) => void;
  onSave: () => void;
  isSaving: boolean;
};

function useRelativeTime(isoString: string | null | undefined) {
  const [label, setLabel] = useState('');

  useEffect(() => {
    if (!isoString) return;
    const update = () => {
      const date = new Date(isoString);
      const diffMs = Date.now() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);
      if (diffMins < 1) setLabel('just now');
      else if (diffMins < 60) setLabel(`${diffMins}m ago`);
      else if (diffHours < 24) setLabel(`${diffHours}h ago`);
      else if (diffDays === 1) setLabel('Yesterday');
      else setLabel(date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
    };
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, [isoString]);

  return label;
}

/** Clamp score string to 0-20 */
function clampScore(val: string): string {
  if (val === '') return '';
  const n = parseInt(val, 10);
  if (isNaN(n)) return '';
  return String(Math.min(20, Math.max(0, n)));
}

export default function MatchPredictionCard({ match, prediction, onPredictionChange, onSave, isSaving }: Props) {
  const inputARef = useRef<HTMLInputElement>(null);
  const inputBRef = useRef<HTMLInputElement>(null);
  const [justSaved, setJustSaved] = useState(false);

  const currentA = match.existingPredA !== null ? String(match.existingPredA) : (prediction?.a ?? '');
  const currentB = match.existingPredB !== null ? String(match.existingPredB) : (prediction?.b ?? '');

  const hasPrediction = currentA !== '' && currentB !== '';
  const canEdit = !match.isLocked && match.existingPredA === null;

  const hasResult = match.isLocked && match.resultA !== null && match.resultB !== null;

  const getResultLabel = () => {
    if (match.pointsEarned === null) return null;
    if (match.pointsEarned === 6) return { label: 'Exact Score!', color: 'text-accent', icon: Star };
    if (match.pointsEarned === 3) return { label: 'Correct Result', color: 'text-success', icon: CheckCircle };
    return { label: 'Missed', color: 'text-destructive', icon: XCircle };
  };

  const resultLabel = getResultLabel();
  const resultTime = useRelativeTime(match.isLocked ? match.kickoff : null);

  // Quick-submit: auto-save when both scores are filled
  const handleAutoSave = useCallback(() => {
    const a = prediction?.a ?? '';
    const b = prediction?.b ?? '';
    if (a !== '' && b !== '' && match.existingPredA === null && !isSaving) {
      onSave();
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2000);
    }
  }, [prediction, match.existingPredA, isSaving, onSave]);

  const handleChangeA = (val: string) => {
    const clamped = clampScore(val);
    onPredictionChange(clamped, prediction?.b ?? '');
    // Auto-advance to B when a digit is entered
    if (clamped !== '') {
      setTimeout(() => inputBRef.current?.focus(), 0);
    }
  };

  const handleChangeB = (val: string) => {
    const clamped = clampScore(val);
    onPredictionChange(prediction?.a ?? '', clamped);
  };

  // Auto-save when B is filled and A already has a value
  const handleBlurB = () => {
    if ((prediction?.a ?? '') !== '' && (prediction?.b ?? '') !== '') {
      handleAutoSave();
    }
  };

  // Tap on score cell to focus input (larger tap target)
  const tapA = () => { if (canEdit) inputARef.current?.focus(); };
  const tapB = () => { if (canEdit) inputBRef.current?.focus(); };

  return (
    <div
      className={`bg-card border rounded-2xl p-4 transition-all duration-200 ${
        match.isLocked
          ? 'match-card-locked border-border'
          : match.isDoubleForPlayer
          ? 'border-accent/40 bg-accent/5' :'border-border hover:border-primary/30'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        {/* Match info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
              {match.group}
            </span>
            {match.isDoubleForPlayer && !match.isLocked && (
              <span className="double-pts-badge">2× YOUR POINTS</span>
            )}
            {match.isLocked && !hasResult && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Lock size={10} />
                <span>Locked — awaiting result</span>
              </div>
            )}
            {hasResult && (
              <div className="flex items-center gap-1 text-xs font-semibold text-success">
                <Check size={10} />
                <span>Result confirmed</span>
              </div>
            )}
          </div>

          {/* Teams */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{match.teamAFlag}</span>
              <span className="font-semibold text-sm text-foreground">{match.teamA}</span>
            </div>
            <span className="text-xs font-bold text-muted-foreground">vs</span>
            <div className="flex items-center gap-2">
              <span className="text-2xl">{match.teamBFlag}</span>
              <span className="font-semibold text-sm text-foreground">{match.teamB}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-muted-foreground">{match.kickoff}</span>
            {match.isLocked && resultTime && (
              <>
                <span className="w-1 h-1 rounded-full bg-border" />
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock size={10} />
                  {hasResult ? `Result confirmed ${resultTime}` : `Locked ${resultTime}`}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Prediction inputs or locked result */}
        <div className="flex items-center gap-3 flex-shrink-0">
          {match.isLocked ? (
            <div className="flex items-center gap-3">
              {/* Player's prediction */}
              <div className="text-center">
                <div className="text-xs text-muted-foreground mb-1">Your pick</div>
                <div className="flex items-center gap-1.5">
                  <div className="w-10 h-10 rounded-lg bg-muted/60 flex items-center justify-center font-display text-xl font-bold text-foreground tabular-nums">
                    {match.existingPredA ?? '–'}
                  </div>
                  <span className="text-muted-foreground font-bold">:</span>
                  <div className="w-10 h-10 rounded-lg bg-muted/60 flex items-center justify-center font-display text-xl font-bold text-foreground tabular-nums">
                    {match.existingPredB ?? '–'}
                  </div>
                </div>
              </div>

              {/* Result */}
              {match.resultA !== null && (
                <div className="text-center">
                  <div className="text-xs text-muted-foreground mb-1">Result</div>
                  <div className="flex items-center gap-1.5">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-display text-xl font-bold tabular-nums ${match.pointsEarned !== null && match.pointsEarned > 0 ? 'bg-success/15 text-success' : 'bg-secondary/60 text-foreground'}`}>
                      {match.resultA}
                    </div>
                    <span className="text-muted-foreground font-bold">:</span>
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-display text-xl font-bold tabular-nums ${match.pointsEarned !== null && match.pointsEarned > 0 ? 'bg-success/15 text-success' : 'bg-secondary/60 text-foreground'}`}>
                      {match.resultB}
                    </div>
                  </div>
                </div>
              )}

              {/* Points earned */}
              {resultLabel && (
                <div className="text-center">
                  <div className="text-xs text-muted-foreground mb-1">Points</div>
                  <div className={`flex items-center gap-1 ${resultLabel.color}`}>
                    <resultLabel.icon size={14} className={resultLabel.color === 'text-accent' ? 'fill-accent' : ''} />
                    <span className="font-display text-xl font-extrabold tabular-nums">
                      {match.pointsEarned !== null && match.pointsEarned > 0 ? `+${match.pointsEarned}` : '0'}
                    </span>
                  </div>
                  <div className={`text-xs font-semibold ${resultLabel.color}`}>{resultLabel.label}</div>
                </div>
              )}
            </div>
          ) : (
            /* Open state — one-tap numeric inputs */
            <div className="flex items-center gap-2">
              {/* Score A */}
              <div className="text-center">
                <div className="text-xs text-muted-foreground mb-1 truncate max-w-[56px]">{match.teamA}</div>
                {/* Tap target wrapper */}
                <div
                  onClick={tapA}
                  className={`relative w-14 h-14 rounded-xl flex items-center justify-center cursor-text transition-all duration-150 ${
                    match.existingPredA !== null
                      ? 'bg-success/15 border border-success/30'
                      : currentA !== '' ?'bg-primary/10 border-2 border-primary' :'bg-muted/60 border-2 border-border hover:border-primary/40'
                  }`}
                >
                  <input
                    ref={inputARef}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={2}
                    value={currentA}
                    disabled={match.existingPredA !== null}
                    onChange={(e) => handleChangeA(e.target.value.replace(/\D/g, ''))}
                    className="absolute inset-0 w-full h-full bg-transparent text-center font-display text-2xl font-extrabold text-foreground tabular-nums focus:outline-none disabled:cursor-not-allowed caret-primary"
                    placeholder="0"
                    aria-label={`${match.teamA} score`}
                  />
                </div>
              </div>

              <span className="font-display text-2xl font-bold text-muted-foreground mt-4">:</span>

              {/* Score B */}
              <div className="text-center">
                <div className="text-xs text-muted-foreground mb-1 truncate max-w-[56px]">{match.teamB}</div>
                <div
                  onClick={tapB}
                  className={`relative w-14 h-14 rounded-xl flex items-center justify-center cursor-text transition-all duration-150 ${
                    match.existingPredB !== null
                      ? 'bg-success/15 border border-success/30'
                      : currentB !== '' ?'bg-primary/10 border-2 border-primary' :'bg-muted/60 border-2 border-border hover:border-primary/40'
                  }`}
                >
                  <input
                    ref={inputBRef}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={2}
                    value={currentB}
                    disabled={match.existingPredB !== null}
                    onChange={(e) => handleChangeB(e.target.value.replace(/\D/g, ''))}
                    onBlur={handleBlurB}
                    className="absolute inset-0 w-full h-full bg-transparent text-center font-display text-2xl font-extrabold text-foreground tabular-nums focus:outline-none disabled:cursor-not-allowed caret-primary"
                    placeholder="0"
                    aria-label={`${match.teamB} score`}
                  />
                </div>
              </div>

              {/* Save / status button */}
              {match.existingPredA === null ? (
                <button
                  onClick={onSave}
                  disabled={isSaving || !hasPrediction}
                  className={`mt-4 w-12 h-12 rounded-xl flex items-center justify-center transition-all duration-150 active:scale-90 ${
                    justSaved
                      ? 'bg-success text-white'
                      : hasPrediction && !isSaving
                      ? 'bg-primary text-primary-foreground hover:opacity-90 active:scale-95 shadow-sm'
                      : 'bg-muted text-muted-foreground cursor-not-allowed'
                  }`}
                  title="Save prediction (or fill both scores to auto-save)"
                >
                  {isSaving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : justSaved ? (
                    <Check size={16} />
                  ) : (
                    <Zap size={16} />
                  )}
                </button>
              ) : (
                <div className="mt-4 w-12 h-12 rounded-xl bg-success/15 flex items-center justify-center">
                  <Check size={16} className="text-success" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Locked — no prediction submitted notice */}
      {match.isLocked && match.existingPredA === null && (
        <div className="mt-3 pt-3 border-t border-border flex items-center gap-2">
          <Lock size={12} className="text-muted-foreground" />
          <span className="text-xs text-muted-foreground italic">
            No prediction submitted before kickoff
          </span>
        </div>
      )}
    </div>
  );
}