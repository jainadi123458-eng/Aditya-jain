export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'shop'
  | 'gameover';

export type UpgradeKey =
  | 'blade'
  | 'engine'
  | 'tires'
  | 'salt'
  | 'boost';

export interface UpgradeLevels {
  blade: number;  // 0..3 -> wider plow + angled wings
  engine: number; // 0..3 -> higher top speed & torque
  tires: number;  // 0..3 -> sharper grip, smoother drift, ice resistance
  salt: number;   // 0..3 -> melts trailing edges + passive bonus coins
  boost: number;  // 0..3 -> stronger drift surge & longer combo grace timer
}

export interface UpgradeSpec {
  key: UpgradeKey;
  name: string;
  shortTag: string;
  description: string;
  maxLevel: number;
  costs: number[];
  statSummary: (level: number) => string;
}

export const UPGRADE_SPECS: UpgradeSpec[] = [
  {
    key: 'blade',
    name: 'Wide Steel Blade',
    shortTag: 'Sweep Width',
    description: 'Extends plow width and adds angled snow-wing guards at Level 3.',
    maxLevel: 3,
    costs: [120, 240, 420],
    statSummary: (lvl) => `${(3.1 + lvl * 0.65).toFixed(1)}m blade`,
  },
  {
    key: 'engine',
    name: 'Turbo Diesel',
    shortTag: 'Power & Speed',
    description: 'Boosts top speed, acceleration, and push force through deep drifts.',
    maxLevel: 3,
    costs: [110, 220, 390],
    statSummary: (lvl) => `+${lvl * 16}% torque`,
  },
  {
    key: 'tires',
    name: 'Studded Drift Tires',
    shortTag: 'Grip & Ice Control',
    description: 'Tightens cornering stability and cuts slip on black-ice patches.',
    maxLevel: 3,
    costs: [100, 210, 360],
    statSummary: (lvl) => `${Math.round(lvl * 30)}% ice grip`,
  },
  {
    key: 'salt',
    name: 'Heated Salt Spreader',
    shortTag: 'Trail Melt',
    description: 'Melts missed edge frost behind the truck and boosts coin payout.',
    maxLevel: 3,
    costs: [140, 270, 450],
    statSummary: (lvl) => (lvl === 0 ? 'Inactive' : `Lv ${lvl} melt +${lvl * 15}% coins`),
  },
  {
    key: 'boost',
    name: 'Nitro Drift Beacon',
    shortTag: 'Boost & Combo',
    description: 'Amplifies Spacebar drift-boost surge and extends combo grace time.',
    maxLevel: 3,
    costs: [130, 250, 410],
    statSummary: (lvl) => `${(2.8 + lvl * 0.65).toFixed(1)}s combo hold`,
  },
];

export interface RoadRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface BuildingPlacement {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotation: number;
  style: 'bakery' | 'cottage' | 'timber' | 'post' | 'lodge';
  wallColor: number;
  roofColor: number;
}

export interface ObstaclePlacement {
  x: number;
  z: number;
  rotation: number;
  kind: 'car' | 'snowman' | 'bollard';
  color?: number;
}

export interface IcePatchPlacement {
  x: number;
  z: number;
  rx: number;
  rz: number;
}

export interface DriftPilePlacement {
  x: number;
  z: number;
  radius: number;
  depth: number;
}

export interface TownBlockConfig {
  id: number;
  name: string;
  subtitle: string;
  timeLimit: number;
  targetPercent: number;
  worldSize: number; // total playable square span (e.g., 52)
  snowBaseDepth: number; // 0.85..1.25
  snowfallRate: number; // visual snowfall intensity (0..1)
  spawnX: number;
  spawnZ: number;
  spawnRot: number;
  roads: RoadRect[];
  buildings: BuildingPlacement[];
  obstacles: ObstaclePlacement[];
  icePatches: IcePatchPlacement[];
  driftPiles: DriftPilePlacement[];
  lampCoords: Array<[number, number]>;
  treeCoords: Array<[number, number, number]>; // x, z, scale
  lightingMood: 'dawn' | 'morning' | 'twilight' | 'blizzard';
}

export interface RoundSummary {
  blockNumber: number;
  blockName: string;
  clearedPercent: number;
  targetPercent: number;
  timeRemaining: number;
  peakCombo: number;
  snowCoinsEarned: number;
  timeBonusCoins: number;
  comboBonusCoins: number;
  perfectBonusCoins: number;
  totalEarned: number;
  perfectSweep: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  blockNumber: number;
  blockName: string;
  blockSubtitle: string;
  clearedPercent: number;
  targetPercent: number;
  targetMet: boolean;
  timeRemaining: number;
  timeLimit: number;
  score: number;
  coins: number;
  comboMultiplier: number;
  comboTimerNorm: number; // 0..1
  isDrifting: boolean;
  boostCharge: number; // 0..1
  speedKmh: number;
  peakCombo: number;
  muted: boolean;
  upgrades: UpgradeLevels;
  lastSummary: RoundSummary | null;
  calloutText: string;
  calloutId: number;
  webglError: string | null;
}
