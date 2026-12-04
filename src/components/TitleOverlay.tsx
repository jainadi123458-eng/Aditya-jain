import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface TitleOverlayProps {
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  muted,
  onStart,
  onToggleMute,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-8 md:p-12">
      {/* Subtle directional gradient scrim in upper-left so live 3D village stays bright & visible */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 68% 62% at 24% 34%, rgba(19, 28, 41, 0.82) 0%, rgba(19, 28, 41, 0.38) 54%, rgba(19, 28, 41, 0.06) 100%)',
        }}
      />

      {/* Top-right sound button */}
      <div className="relative z-10 flex justify-end">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151e2c]/90 border border-white/15 text-[#e9f0fa] hover:bg-[#1e2a3d] transition-colors text-xs font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f5a638]"
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#9fb2c9]" /> : <Volume2 className="w-4 h-4 text-[#f5a638]" />}
          <span className="whitespace-nowrap">{muted ? 'Sound Off' : 'Sound On'}</span>
        </button>
      </div>

      {/* Main Title Lockup over calm negative space */}
      <div className="relative z-10 max-w-xl my-auto">
        {/* Bespoke inline SVG Title Lockup */}
        <svg
          viewBox="0 0 460 132"
          className="w-full max-w-[420px] h-auto mb-5"
          role="img"
          aria-label="Driftplow"
        >
          {/* Stylized Alpine Snowplow Blade Emblem */}
          <g transform="translate(4, 14)">
            {/* Curved steel scoop silhouette */}
            <path
              d="M8 22 C8 12, 18 6, 32 6 L72 6 C78 6, 82 10, 82 16 L82 64 C82 72, 74 78, 64 78 L26 78 C14 78, 8 70, 8 58 Z"
              fill="#1b2638"
              stroke="#f5a638"
              strokeWidth="2.5"
            />
            {/* Diagonal safety plow stripes */}
            <path d="M18 14 L32 14 L22 30 L14 30 Z" fill="#f5a638" />
            <path d="M40 14 L54 14 L44 30 L30 30 Z" fill="#f5a638" />
            <path d="M62 14 L74 14 L66 30 L52 30 Z" fill="#f5a638" />
            {/* Carved snow wave arc */}
            <path
              d="M16 58 Q36 38 56 52 T76 46"
              fill="none"
              stroke="#eef6ff"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M22 68 Q44 54 72 64"
              fill="none"
              stroke="#9ec5ea"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Warm cherry truck roof accent dot */}
            <rect x="34" y="34" width="22" height="10" rx="3" fill="#d94236" />
          </g>

          {/* Wordmark */}
          <text
            x="104"
            y="74"
            fill="#f7fbff"
            fontFamily="Fraunces, Georgia, serif"
            fontWeight="700"
            fontSize="60"
            letterSpacing="-1.5"
          >
            Driftplow
          </text>

          {/* Subtle golden horizon rule + alpine subtitle */}
          <line x1="106" y1="88" x2="230" y2="88" stroke="#f5a638" strokeWidth="2.5" strokeLinecap="round" />
          <text
            x="106"
            y="112"
            fill="#c6d8ec"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="500"
            fontSize="15"
            letterSpacing="0.3"
          >
            Cozy Alpine Snow-Clearing &amp; Drift Combos
          </text>
        </svg>

        <p className="text-[#dce8f6] text-base leading-relaxed max-w-md mb-7">
          Sweep snowed-in town blocks before sunrise, carve clean drifts to stack combo multipliers,
          and outfit your plow between rounds.
        </p>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onStart}
            className="pointer-events-auto px-7 py-3.5 rounded-lg bg-[#d94236] hover:bg-[#e55044] active:scale-[0.98] text-white font-semibold text-base tracking-tight shadow-lg transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5a638] whitespace-nowrap"
          >
            Start Clearing
          </button>
          <span className="text-xs text-[#bdd0e6] font-mono-num">
            Press Enter or Space
          </span>
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="relative z-10 flex items-center justify-between text-xs text-[#d6e4f5]">
        <div className="bg-[#151e2c]/85 border border-white/12 px-4 py-2 rounded-lg">
          WASD / Arrows Drive <span className="mx-1.5 text-[#7a92b0]">·</span> Space Drift &amp; Boost{' '}
          <span className="mx-1.5 text-[#7a92b0]">·</span> Esc Pause{' '}
          <span className="mx-1.5 text-[#7a92b0]">·</span> M Sound
        </div>
      </div>
    </div>
  );
};
