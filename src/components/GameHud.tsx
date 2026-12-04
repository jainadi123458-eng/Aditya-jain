import React, { useEffect, useState } from 'react';
import { Pause, Volume2, VolumeX, ChevronDown, ChevronUp, Check } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onFinishEarly: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onTogglePause,
  onToggleMute,
  onFinishEarly,
}) => {
  const [hintsOpen, setHintsOpen] = useState(true);
  const [showCallout, setShowCallout] = useState(false);
  const lowTime = hud.timeRemaining <= 12 && !hud.targetMet;
  const pctRounded = Math.min(100, Math.round(hud.clearedPercent));

  useEffect(() => {
    if (!hud.calloutText || hud.calloutId === 0) return;
    setShowCallout(true);
    const id = window.setTimeout(() => setShowCallout(false), 2400);
    return () => window.clearTimeout(id);
  }, [hud.calloutId, hud.calloutText]);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Block Title & Snow Clearance Progress */}
        <div className="bg-[#151e2c]/90 border border-white/12 rounded-xl px-4 py-3 min-w-[238px] max-w-[290px]">
          <div className="flex items-baseline justify-between gap-3 mb-1.5">
            <span className="font-display text-base font-semibold text-[#f5f9ff] truncate">
              {hud.blockName}
            </span>
            <span className="text-xs text-[#9cb2cc] whitespace-nowrap shrink-0">
              Block {hud.blockNumber}
            </span>
          </div>

          <div className="flex items-baseline justify-between text-xs mb-1.5">
            <span className="text-[#b8cbe0]">Snow Cleared</span>
            <span className="font-mono-num font-semibold text-[#f5f9ff]">
              {pctRounded}%{' '}
              <span className="text-[#8ea5bf] font-normal">/ {hud.targetPercent}%</span>
            </span>
          </div>

          {/* Clearance Bar with Target Notch */}
          <div className="relative h-2.5 w-full rounded-sm bg-[#253347] overflow-hidden">
            <div
              className="h-full transition-transform duration-150 origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${Math.min(1, hud.clearedPercent / 100)})`,
                backgroundColor: hud.targetMet ? '#55c48c' : '#63b4f0',
              }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#f5a638]"
              style={{ left: `${hud.targetPercent}%` }}
              title={`Target: ${hud.targetPercent}%`}
            />
          </div>

          {hud.targetMet && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onFinishEarly();
              }}
              className="pointer-events-auto mt-2.5 w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#55c48c] hover:bg-[#65d49c] text-[#0f1d18] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Finish Block (E)</span>
            </button>
          )}
        </div>

        {/* Top-Center: Countdown Clock */}
        <div
          className={`bg-[#151e2c]/90 border rounded-xl px-5 py-2.5 text-center transition-colors ${
            lowTime ? 'border-[#ef6b5b]' : 'border-white/12'
          }`}
        >
          <div className="text-[11px] text-[#9cb2cc] leading-none mb-1">
            {hud.targetMet ? 'Bonus Time' : 'Time Left'}
          </div>
          <div
            className={`font-mono-num text-2xl font-bold leading-none ${
              lowTime
                ? 'text-[#ff7f70]'
                : hud.targetMet
                  ? 'text-[#6ee0a8]'
                  : 'text-[#f7fbff]'
            }`}
          >
            {formatClock(hud.timeRemaining)}
          </div>
        </div>

        {/* Top-Right: Score, Snow Coins & Utility Actions */}
        <div className="flex items-start gap-2.5">
          <div className="bg-[#151e2c]/90 border border-white/12 rounded-xl px-4 py-2.5 flex items-center gap-5">
            <div>
              <div className="text-[11px] text-[#9cb2cc] leading-none mb-1">Score</div>
              <div className="font-mono-num text-base font-semibold text-[#f7fbff] leading-none">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="w-px h-7 bg-white/10" aria-hidden="true" />
            <div>
              <div className="text-[11px] text-[#9cb2cc] leading-none mb-1">Coins</div>
              <div className="font-mono-num text-base font-semibold text-[#f5b449] leading-none">
                {hud.coins.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
              className="w-10 h-10 rounded-xl bg-[#151e2c]/90 border border-white/12 hover:bg-[#202d40] flex items-center justify-center text-[#dce8f6] transition-colors cursor-pointer"
            >
              {hud.muted ? (
                <VolumeX className="w-4 h-4 text-[#8ea5bf]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#f5b449]" />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              aria-label="Pause game"
              className="w-10 h-10 rounded-xl bg-[#151e2c]/90 border border-white/12 hover:bg-[#202d40] flex items-center justify-center text-[#dce8f6] transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Transient Event Callout (never obscures center plow) */}
      {showCallout && hud.calloutText && (
        <div
          key={hud.calloutId}
          className="self-center mt-2 mb-auto bg-[#151e2c]/88 border border-[#f5a638]/40 px-4 py-1.5 rounded-lg text-xs font-semibold text-[#ffe2a8] tracking-wide"
        >
          {hud.calloutText}
        </div>
      )}

      {/* Bottom Perimeter Row */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Clean-Drift Combo & Drift Boost Reserve */}
        <div className="bg-[#151e2c]/90 border border-white/12 rounded-xl px-4 py-3 min-w-[210px]">
          <div className="flex items-baseline justify-between gap-3 mb-1.5">
            <span className="font-mono-num text-xl font-bold text-[#f5b449] leading-none">
              x{hud.comboMultiplier}
            </span>
            <span className="text-xs font-medium text-[#d4e3f4]">
              {hud.isDrifting
                ? 'Clean Drift Active'
                : hud.comboMultiplier > 1
                  ? 'Sweep Chain'
                  : 'Ready to Drift'}
            </span>
          </div>

          {/* Combo Hold Drain Bar */}
          <div className="h-1.5 w-full rounded-sm bg-[#253347] overflow-hidden mb-2.5">
            <div
              className="h-full origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${hud.comboTimerNorm})`,
                backgroundColor: hud.isDrifting ? '#f5b449' : '#63b4f0',
              }}
            />
          </div>

          {/* Drift Boost Gauge + Speed */}
          <div className="flex items-center justify-between text-[11px] text-[#9cb2cc] mb-1">
            <span>Drift Boost</span>
            <span className="font-mono-num">{hud.speedKmh} km/h</span>
          </div>
          <div className="h-1.5 w-full rounded-sm bg-[#253347] overflow-hidden">
            <div
              className="h-full origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${hud.boostCharge})`,
                backgroundColor: '#e26a4f',
              }}
            />
          </div>
        </div>

        {/* Bottom-Center Collapsible Control Bar */}
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setHintsOpen((v) => !v);
            }}
            className="pointer-events-auto mb-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-t-md bg-[#151e2c]/88 border border-b-0 border-white/12 text-[11px] text-[#a7bcd4] hover:text-white cursor-pointer"
          >
            {hintsOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
            <span>{hintsOpen ? 'Hide Controls' : 'Controls'}</span>
          </button>
          {hintsOpen && (
            <div className="bg-[#151e2c]/88 border border-white/12 rounded-lg px-4 py-2 text-xs text-[#cad9ec] whitespace-nowrap">
              WASD / Arrows Drive <span className="mx-1.5 text-[#6e85a1]">·</span> Space Drift &amp; Boost{' '}
              {hud.targetMet && (
                <>
                  <span className="mx-1.5 text-[#6e85a1]">·</span> E Finish Block
                </>
              )}{' '}
              <span className="mx-1.5 text-[#6e85a1]">·</span> Esc Pause
            </div>
          )}
        </div>

        {/* Spacer to balance bottom row */}
        <div className="hidden md:block w-[210px]" aria-hidden="true" />
      </div>
    </div>
  );
};
