import { useEffect, useRef, useState } from 'react';
import { SnowPlowEngine } from './game/SnowPlowEngine';
import { HudSnapshot, UpgradeKey } from './game/types';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { UpgradeModal } from './components/UpgradeModal';
import { GameOverModal, PauseModal } from './components/GameModals';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  blockNumber: 1,
  blockName: 'Maple Lane',
  blockSubtitle: 'Quiet morning loop & bakery square',
  clearedPercent: 0,
  targetPercent: 84,
  targetMet: false,
  timeRemaining: 68,
  timeLimit: 68,
  score: 0,
  coins: 0,
  comboMultiplier: 1,
  comboTimerNorm: 0,
  isDrifting: false,
  boostCharge: 1,
  speedKmh: 0,
  peakCombo: 1,
  muted: false,
  upgrades: { blade: 0, engine: 0, tires: 0, salt: 0, boost: 0 },
  lastSummary: null,
  calloutText: '',
  calloutId: 0,
  webglError: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SnowPlowEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new SnowPlowEngine(container, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => engineRef.current?.startNewGame();
  const handleNextBlock = () => engineRef.current?.startNextBlock();
  const handleRetryBlock = () => engineRef.current?.retryCurrentBlock();
  const handleTogglePause = () => engineRef.current?.togglePause();
  const handleToggleMute = () => engineRef.current?.toggleMute();
  const handleFinishEarly = () => engineRef.current?.finishBlockEarly();
  const handleBuyUpgrade = (key: UpgradeKey) => engineRef.current?.purchaseUpgrade(key);
  const handleQuit = () => engineRef.current?.returnToTitle();

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#182230]">
      {/* Isolated WebGL canvas container — React state updates never re-create the canvas */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Graceful WebGL fallback notice if unavailable */}
      {hud.webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#182230]">
          <div className="max-w-md bg-[#1f2c3f] border border-white/15 rounded-2xl p-6 text-center">
            <h1 className="font-display text-2xl font-bold text-white mb-2">Driftplow</h1>
            <p className="text-sm text-[#c5d6ea]">{hud.webglError}</p>
          </div>
        </div>
      )}

      {!hud.webglError && hud.phase === 'title' && (
        <TitleOverlay
          muted={hud.muted}
          onStart={handleStart}
          onToggleMute={handleToggleMute}
        />
      )}

      {!hud.webglError && hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onFinishEarly={handleFinishEarly}
        />
      )}

      {!hud.webglError && hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={handleTogglePause}
          onRetry={handleRetryBlock}
          onQuit={handleQuit}
        />
      )}

      {!hud.webglError && hud.phase === 'shop' && (
        <UpgradeModal
          hud={hud}
          onBuyUpgrade={handleBuyUpgrade}
          onNextBlock={handleNextBlock}
        />
      )}

      {!hud.webglError && hud.phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRetryBlock={handleRetryBlock}
          onRestartRun={handleStart}
        />
      )}
    </main>
  );
}
