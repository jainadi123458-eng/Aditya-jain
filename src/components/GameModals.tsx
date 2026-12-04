import React from 'react';
import { HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRetry: () => void;
  onQuit: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRetry,
  onQuit,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0e1622]/75">
      <div className="w-full max-w-sm bg-[#172130] border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="text-xs text-[#9cb2cc] mb-1">
          Block {hud.blockNumber} · {hud.blockName}
        </div>
        <h2 className="font-display text-2xl font-bold text-[#f7fbff] mb-5">Shift Paused</h2>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 px-4 rounded-lg bg-[#d94236] hover:bg-[#e55044] text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            Resume Clearing
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="w-full py-2.5 px-4 rounded-lg bg-[#233246] hover:bg-[#2c3e56] text-[#e6f0fa] font-medium text-sm transition-colors cursor-pointer"
          >
            Restart Block
          </button>
          <button
            type="button"
            onClick={onQuit}
            className="w-full py-2.5 px-4 rounded-lg bg-transparent hover:bg-white/5 text-[#9cb2cc] hover:text-white font-medium text-sm transition-colors cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  hud: HudSnapshot;
  onRetryBlock: () => void;
  onRestartRun: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  hud,
  onRetryBlock,
  onRestartRun,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0e1622]/80">
      <div className="w-full max-w-md bg-[#172130] border border-white/15 rounded-2xl p-7 shadow-2xl">
        <div className="text-xs text-[#f5b449] mb-1">
          Time Expired · Block {hud.blockNumber} ({hud.blockName})
        </div>
        <h2 className="font-display text-3xl font-bold text-[#f7fbff] mb-2">
          Snowed In Before Dawn
        </h2>
        <p className="text-sm text-[#b8cbe0] mb-6 leading-relaxed">
          You cleared <span className="font-mono-num text-white font-semibold">{Math.round(hud.clearedPercent)}%</span> of the street network, just short of the{' '}
          <span className="font-mono-num text-white font-semibold">{hud.targetPercent}%</span> target.
        </p>

        <div className="grid grid-cols-2 gap-4 py-4 px-4 rounded-xl bg-[#121b27] border border-white/10 mb-6">
          <div>
            <div className="text-xs text-[#8fa6c2] mb-0.5">Total Score</div>
            <div className="font-mono-num text-lg font-semibold text-[#f7fbff]">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#8fa6c2] mb-0.5">Peak Combo</div>
            <div className="font-mono-num text-lg font-semibold text-[#f5b449]">
              x{hud.peakCombo}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onRetryBlock}
            className="flex-1 py-3 px-5 rounded-lg bg-[#d94236] hover:bg-[#e55044] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Retry Block
          </button>
          <button
            type="button"
            onClick={onRestartRun}
            className="flex-1 py-3 px-5 rounded-lg bg-[#233246] hover:bg-[#2c3e56] text-[#e6f0fa] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            New Run
          </button>
        </div>
      </div>
    </div>
  );
};
