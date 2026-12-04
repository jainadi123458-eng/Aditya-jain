import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { HudSnapshot, UPGRADE_SPECS, UpgradeKey } from '../game/types';

interface UpgradeModalProps {
  hud: HudSnapshot;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onNextBlock: () => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  hud,
  onBuyUpgrade,
  onNextBlock,
}) => {
  const summary = hud.lastSummary;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-8 bg-[#0e1622]/78">
      <div className="w-full max-w-4xl bg-[#172130] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header & Coin Balance */}
        <div className="px-6 md:px-8 pt-6 pb-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#9cb2cc] mb-1">
              Block {summary?.blockNumber ?? hud.blockNumber} Cleared · {summary?.blockName ?? hud.blockName}
            </div>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#f7fbff]">
              {summary?.perfectSweep ? 'Perfect Sweep — Plow Workshop' : 'Snowplow Workshop'}
            </h2>
          </div>

          <div className="text-right">
            <div className="text-xs text-[#9cb2cc] mb-0.5">Available Snow Coins</div>
            <div className="font-mono-num text-2xl font-bold text-[#f5b449]">
              {hud.coins.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Round Breakdown Strip */}
        {summary && (
          <div className="px-6 md:px-8 py-4 bg-[#121b27] border-b border-white/10 grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <div className="text-xs text-[#8fa6c2] mb-0.5">Snow Cleared</div>
              <div className="font-mono-num text-lg font-semibold text-[#f4f8fe]">
                {Math.round(summary.clearedPercent)}%
              </div>
            </div>
            <div>
              <div className="text-xs text-[#8fa6c2] mb-0.5">Peak Clean Drift</div>
              <div className="font-mono-num text-lg font-semibold text-[#f5b449]">
                x{summary.peakCombo}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#8fa6c2] mb-0.5">Time Bonus</div>
              <div className="font-mono-num text-lg font-semibold text-[#6ee0a8]">
                +{Math.round(summary.timeBonusCoins).toLocaleString()} coins
              </div>
            </div>
            <div>
              <div className="text-xs text-[#8fa6c2] mb-0.5">Round Earnings</div>
              <div className="font-mono-num text-lg font-semibold text-[#f5b449]">
                +{Math.round(summary.totalEarned).toLocaleString()} coins
              </div>
            </div>
          </div>
        )}

        {/* Upgrade Grid */}
        <div className="p-6 md:p-8 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {UPGRADE_SPECS.map((spec) => {
            const level = hud.upgrades[spec.key];
            const isMax = level >= spec.maxLevel;
            const cost = isMax ? 0 : spec.costs[level];
            const canAfford = !isMax && hud.coins >= cost;

            return (
              <div
                key={spec.key}
                className="bg-[#1e2b3d] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="font-semibold text-base text-[#f5f9ff]">{spec.name}</h3>
                    <span className="text-xs text-[#9cb2cc] whitespace-nowrap">
                      Lv {level}/{spec.maxLevel}
                    </span>
                  </div>

                  {/* Level pips */}
                  <div className="flex items-center gap-1.5 mb-2.5">
                    {Array.from({ length: spec.maxLevel }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-1.5 flex-1 rounded-sm ${
                          idx < level ? 'bg-[#f5b449]' : 'bg-[#2c3d54]'
                        }`}
                      />
                    ))}
                  </div>

                  <p className="text-xs text-[#b7cae0] leading-relaxed mb-2.5">
                    {spec.description}
                  </p>

                  <div className="text-xs font-mono-num text-[#7ec4f2]">
                    {spec.statSummary(level)}
                    {!isMax && (
                      <span className="text-[#8ea5bf]"> → {spec.statSummary(level + 1)}</span>
                    )}
                  </div>
                </div>

                {isMax ? (
                  <div className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#243448] text-[#6ee0a8] text-xs font-semibold">
                    <Check className="w-3.5 h-3.5" />
                    <span>Maxed Out</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onBuyUpgrade(spec.key)}
                    disabled={!canAfford}
                    className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      canAfford
                        ? 'bg-[#f5a638] hover:bg-[#ffb64d] text-[#171f2b] cursor-pointer'
                        : 'bg-[#27364b] text-[#7c92ad] cursor-not-allowed'
                    }`}
                  >
                    Upgrade · {Math.round(cost).toLocaleString()} Coins
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer CTA */}
        <div className="px-6 md:px-8 py-4 bg-[#121b27] border-t border-white/10 flex items-center justify-between gap-4">
          <span className="text-xs text-[#9cb2cc]">
            Upgrades mount immediately onto your plow truck.
          </span>
          <button
            type="button"
            onClick={onNextBlock}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#d94236] hover:bg-[#e55044] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Next Block</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
