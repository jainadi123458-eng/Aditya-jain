import { TownBlockConfig, BuildingPlacement } from './types';

function makePerimeterTrees(worldSize: number, seedOffset: number): Array<[number, number, number]> {
  const half = worldSize / 2;
  const trees: Array<[number, number, number]> = [];
  let s = 1337 + seedOffset * 97;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Ring of alpine pines outside the town block perimeter so world blends into winter forest
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2 + (rand() - 0.5) * 0.08;
    const dist = half + 6.5 + rand() * 14;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const scale = 0.85 + rand() * 0.55;
    trees.push([x, z, scale]);
  }
  return trees;
}

const HANDCRAFTED_BLOCKS: TownBlockConfig[] = [
  // BLOCK 1: Maple Lane — Cozy morning town loop + central sunlit plaza
  {
    id: 1,
    name: 'Maple Lane',
    subtitle: 'Quiet morning loop & bakery square',
    timeLimit: 68,
    targetPercent: 84,
    worldSize: 48,
    snowBaseDepth: 0.9,
    snowfallRate: 0.45,
    spawnX: 0,
    spawnZ: 14,
    spawnRot: Math.PI / 2,
    lightingMood: 'morning',
    roads: [
      { x: 0, z: -14, w: 36, d: 8.2 }, // North avenue
      { x: 0, z: 14, w: 36, d: 8.2 },  // South avenue
      { x: -14, z: 0, w: 8.2, d: 36 }, // West avenue
      { x: 14, z: 0, w: 8.2, d: 36 },  // East avenue
      { x: 0, z: 0, w: 32, d: 7.4 },   // Mid-town crossing
      { x: 0, z: 0, w: 12.5, d: 12.5 }, // Central Maple Plaza
    ],
    buildings: [
      { x: -23, z: -12, w: 5.4, d: 6.2, h: 3.6, rotation: Math.PI / 2, style: 'bakery', wallColor: 0xe6d5b8, roofColor: 0x7a3a30 },
      { x: -23, z: 2, w: 5.0, d: 5.8, h: 3.2, rotation: Math.PI / 2, style: 'cottage', wallColor: 0xc9d7c5, roofColor: 0x3b4d5e },
      { x: -23, z: 14, w: 5.2, d: 5.6, h: 3.4, rotation: Math.PI / 2, style: 'timber', wallColor: 0xd9b696, roofColor: 0x5c382c },
      { x: 23, z: -12, w: 5.4, d: 6.0, h: 3.7, rotation: -Math.PI / 2, style: 'post', wallColor: 0xd4c3b0, roofColor: 0x2f5359 },
      { x: 23, z: 4, w: 5.2, d: 5.8, h: 3.3, rotation: -Math.PI / 2, style: 'cottage', wallColor: 0xe2c7be, roofColor: 0x475569 },
      { x: -9, z: -23, w: 6.2, d: 5.0, h: 3.5, rotation: 0, style: 'lodge', wallColor: 0xc5a888, roofColor: 0x54352a },
      { x: 8, z: -23, w: 5.8, d: 5.0, h: 3.3, rotation: 0, style: 'bakery', wallColor: 0xe8dcc8, roofColor: 0x803e32 },
      { x: -9, z: 23, w: 5.8, d: 5.0, h: 3.2, rotation: Math.PI, style: 'cottage', wallColor: 0xcad6d1, roofColor: 0x3e4c5e },
      { x: 9, z: 23, w: 6.0, d: 5.0, h: 3.4, rotation: Math.PI, style: 'timber', wallColor: 0xdfc8aa, roofColor: 0x623b2c },
    ],
    obstacles: [
      { x: -16.8, z: -6.5, rotation: 0, kind: 'car', color: 0x3b6e8c },
      { x: 16.8, z: 7.5, rotation: Math.PI, kind: 'car', color: 0x4f7a58 },
      { x: -7.6, z: -8.6, rotation: 0.4, kind: 'snowman' },
      { x: 7.6, z: 8.6, rotation: -0.5, kind: 'snowman' },
    ],
    icePatches: [],
    driftPiles: [
      { x: -14, z: -14, radius: 3.2, depth: 1.55 },
      { x: 14, z: -14, radius: 3.2, depth: 1.55 },
      { x: 0, z: 0, radius: 3.6, depth: 1.6 },
      { x: 14, z: 14, radius: 3.0, depth: 1.5 },
    ],
    lampCoords: [
      [-9.2, -9.2],
      [9.2, -9.2],
      [-9.2, 9.2],
      [9.2, 9.2],
      [-18.8, -18.8],
      [18.8, -18.8],
      [-18.8, 18.8],
      [18.8, 18.8],
    ],
    treeCoords: [
      [-7.4, -7.8, 0.9],
      [7.4, -8.1, 0.95],
      [-7.8, 8.2, 0.85],
      ...makePerimeterTrees(48, 1),
    ],
  },

  // BLOCK 2: Baker's Square — Crossroads, twin courtyards, first black-ice patches
  {
    id: 2,
    name: "Baker's Square",
    subtitle: 'Crossroads, frosted cobbles & icy bends',
    timeLimit: 74,
    targetPercent: 86,
    worldSize: 50,
    snowBaseDepth: 1.0,
    snowfallRate: 0.6,
    spawnX: -15,
    spawnZ: 15,
    spawnRot: 0,
    lightingMood: 'dawn',
    roads: [
      { x: 0, z: -15, w: 38, d: 8.0 },
      { x: 0, z: 15, w: 38, d: 8.0 },
      { x: -15, z: 0, w: 8.0, d: 38 },
      { x: 15, z: 0, w: 8.0, d: 38 },
      { x: 0, z: 0, w: 8.4, d: 34 },  // North-South High Street
      { x: 0, z: 0, w: 34, d: 8.4 },  // East-West Market Street
    ],
    buildings: [
      // Four cozy inner corner cottages neatly tucked inside the courtyard islands
      { x: -7.6, z: -7.6, w: 4.0, d: 4.0, h: 3.4, rotation: 0, style: 'bakery', wallColor: 0xebd7bc, roofColor: 0x863b30 },
      { x: 7.6, z: -7.6, w: 4.0, d: 4.0, h: 3.5, rotation: -Math.PI / 2, style: 'post', wallColor: 0xc9d8d4, roofColor: 0x2c4e59 },
      { x: -7.6, z: 7.6, w: 4.0, d: 4.0, h: 3.2, rotation: Math.PI / 2, style: 'timber', wallColor: 0xd9bea0, roofColor: 0x5c392a },
      { x: 7.6, z: 7.6, w: 4.0, d: 4.0, h: 3.6, rotation: Math.PI, style: 'cottage', wallColor: 0xe3c6be, roofColor: 0x455264 },
      // Outer town border cottages
      { x: -24, z: -14, w: 5.2, d: 6.0, h: 3.5, rotation: Math.PI / 2, style: 'cottage', wallColor: 0xd4d0c5, roofColor: 0x3b4b5c },
      { x: -24, z: 12, w: 5.2, d: 6.0, h: 3.4, rotation: Math.PI / 2, style: 'lodge', wallColor: 0xc7a889, roofColor: 0x5e3929 },
      { x: 24, z: -12, w: 5.2, d: 6.0, h: 3.7, rotation: -Math.PI / 2, style: 'bakery', wallColor: 0xe9dbc4, roofColor: 0x7c382f },
      { x: 24, z: 13, w: 5.2, d: 5.8, h: 3.3, rotation: -Math.PI / 2, style: 'timber', wallColor: 0xd5c0aa, roofColor: 0x364f54 },
      { x: -12, z: -24, w: 6.0, d: 5.0, h: 3.4, rotation: 0, style: 'cottage', wallColor: 0xc9d4ca, roofColor: 0x435061 },
      { x: 12, z: -24, w: 6.0, d: 5.0, h: 3.6, rotation: 0, style: 'lodge', wallColor: 0xdec4a6, roofColor: 0x673a2d },
      { x: 0, z: 24, w: 6.6, d: 5.0, h: 3.5, rotation: Math.PI, style: 'post', wallColor: 0xd8cec2, roofColor: 0x344e57 },
    ],
    obstacles: [
      { x: -17.6, z: -7.2, rotation: 0, kind: 'car', color: 0x8f3f3a },
      { x: 17.6, z: 6.2, rotation: Math.PI, kind: 'car', color: 0x385e7c },
      { x: 7.4, z: -17.6, rotation: Math.PI / 2, kind: 'car', color: 0xc28a32 },
      { x: -10.5, z: 10.5, rotation: 0, kind: 'bollard' },
      { x: 10.5, z: -10.5, rotation: 0, kind: 'bollard' },
    ],
    icePatches: [
      { x: 0, z: -15, rx: 4.5, rz: 3.2 },
      { x: 15, z: 0, rx: 3.2, rz: 4.5 },
      { x: -15, z: 0, rx: 3.2, rz: 4.2 },
    ],
    driftPiles: [
      { x: 0, z: 0, radius: 3.5, depth: 1.75 },
      { x: -15, z: -15, radius: 3.3, depth: 1.65 },
      { x: 15, z: -15, radius: 3.3, depth: 1.65 },
      { x: 15, z: 15, radius: 3.2, depth: 1.65 },
      { x: 0, z: 15, radius: 3.0, depth: 1.6 },
    ],
    lampCoords: [
      [-10.4, -10.4],
      [10.4, -10.4],
      [-10.4, 10.4],
      [10.4, 10.4],
      [-4.6, -4.6],
      [4.6, 4.6],
      [-19.8, -19.8],
      [19.8, 19.8],
    ],
    treeCoords: [
      [-23, -1, 1.0],
      [23, 0, 1.05],
      [0, -23.5, 1.1],
      ...makePerimeterTrees(50, 2),
    ],
  },

  // BLOCK 3: Pinecrest Terrace — Twilight lantern glow, sweeping S-avenue & wide plazas
  {
    id: 3,
    name: 'Pinecrest Terrace',
    subtitle: 'Lantern-lit avenues & deep snowbanks',
    timeLimit: 80,
    targetPercent: 88,
    worldSize: 52,
    snowBaseDepth: 1.1,
    snowfallRate: 0.72,
    spawnX: -16,
    spawnZ: 16,
    spawnRot: Math.PI / 2,
    lightingMood: 'twilight',
    roads: [
      { x: 0, z: -16, w: 40, d: 8.0 },
      { x: 0, z: 16, w: 40, d: 8.0 },
      { x: -16, z: 0, w: 8.0, d: 40 },
      { x: 16, z: 0, w: 8.0, d: 40 },
      { x: -8, z: -2, w: 12.5, d: 13.0 }, // West Market Terrace
      { x: 8, z: 2, w: 12.5, d: 13.0 },   // East Fountain Terrace
      { x: 0, z: 0, w: 14.0, d: 8.2 },    // Connecting bridge road
    ],
    buildings: [
      { x: -25, z: -14, w: 5.4, d: 6.2, h: 3.9, rotation: Math.PI / 2, style: 'lodge', wallColor: 0xc9a989, roofColor: 0x4d3126 },
      { x: -25, z: 0, w: 5.2, d: 6.0, h: 3.5, rotation: Math.PI / 2, style: 'bakery', wallColor: 0xe6d6bc, roofColor: 0x7c392e },
      { x: -25, z: 14, w: 5.4, d: 6.0, h: 3.6, rotation: Math.PI / 2, style: 'cottage', wallColor: 0xc8d4ce, roofColor: 0x354657 },
      { x: 25, z: -14, w: 5.4, d: 6.0, h: 3.7, rotation: -Math.PI / 2, style: 'post', wallColor: 0xd8cfc2, roofColor: 0x2d4f57 },
      { x: 25, z: 0, w: 5.2, d: 6.0, h: 3.4, rotation: -Math.PI / 2, style: 'timber', wallColor: 0xdec4a4, roofColor: 0x5c392b },
      { x: 25, z: 14, w: 5.4, d: 6.2, h: 3.8, rotation: -Math.PI / 2, style: 'cottage', wallColor: 0xe1c5bc, roofColor: 0x435061 },
      { x: -12, z: -25, w: 6.2, d: 5.2, h: 3.6, rotation: 0, style: 'bakery', wallColor: 0xe8d9c0, roofColor: 0x7e3b30 },
      { x: 10, z: -25, w: 6.4, d: 5.2, h: 3.8, rotation: 0, style: 'lodge', wallColor: 0xc7a78a, roofColor: 0x513429 },
      { x: -10, z: 25, w: 6.2, d: 5.2, h: 3.5, rotation: Math.PI, style: 'cottage', wallColor: 0xcad6d2, roofColor: 0x3b4a5b },
      { x: 12, z: 25, w: 6.2, d: 5.2, h: 3.7, rotation: Math.PI, style: 'timber', wallColor: 0xdbc1a2, roofColor: 0x5f3b2c },
    ],
    obstacles: [
      { x: -18.8, z: -8, rotation: 0, kind: 'car', color: 0x3a6485 },
      { x: 18.8, z: -8, rotation: Math.PI, kind: 'car', color: 0x94423b },
      { x: -6, z: 18.8, rotation: Math.PI / 2, kind: 'car', color: 0x4e7a5b },
      { x: 8, z: -18.8, rotation: -Math.PI / 2, kind: 'car', color: 0xc99136 },
      { x: -8.5, z: -10.5, rotation: 0, kind: 'snowman' },
      { x: 8.5, z: 10.5, rotation: 0.4, kind: 'snowman' },
    ],
    icePatches: [
      { x: -8, z: -2, rx: 4.0, rz: 4.0 },
      { x: 8, z: 2, rx: 4.0, rz: 4.0 },
      { x: 0, z: -16, rx: 5.0, rz: 3.0 },
      { x: 0, z: 16, rx: 5.0, rz: 3.0 },
    ],
    driftPiles: [
      { x: -16, z: -16, radius: 3.6, depth: 1.85 },
      { x: 16, z: -16, radius: 3.6, depth: 1.85 },
      { x: 16, z: 16, radius: 3.6, depth: 1.85 },
      { x: -8, z: -2, radius: 3.4, depth: 1.8 },
      { x: 8, z: 2, radius: 3.4, depth: 1.8 },
      { x: 0, z: -16, radius: 3.2, depth: 1.75 },
    ],
    lampCoords: [
      [-20.8, -20.8],
      [20.8, -20.8],
      [-20.8, 20.8],
      [20.8, 20.8],
      [-1.5, -11.2],
      [1.5, 11.2],
      [-11.2, 8.8],
      [11.2, -8.8],
    ],
    treeCoords: [
      [8.5, -10.2, 0.92],
      [-8.5, 10.2, 0.92],
      [0, -24.5, 1.15],
      [0, 24.5, 1.1],
      ...makePerimeterTrees(52, 3),
    ],
  },

  // BLOCK 4: Lantern Market — Blizzard shift with dense historic alleys & big plazas
  {
    id: 4,
    name: 'Lantern Market',
    subtitle: 'Heavy alpine snowfall across old-town grid',
    timeLimit: 86,
    targetPercent: 89,
    worldSize: 52,
    snowBaseDepth: 1.2,
    snowfallRate: 0.95,
    spawnX: 0,
    spawnZ: 17,
    spawnRot: -Math.PI / 2,
    lightingMood: 'blizzard',
    roads: [
      { x: 0, z: -17, w: 42, d: 7.8 },
      { x: 0, z: 17, w: 42, d: 7.8 },
      { x: -17, z: 0, w: 7.8, d: 42 },
      { x: 17, z: 0, w: 7.8, d: 42 },
      { x: -6, z: 0, w: 7.4, d: 36 },
      { x: 6, z: 0, w: 7.4, d: 36 },
      { x: 0, z: 0, w: 36, d: 8.6 },
    ],
    buildings: [
      { x: -25.5, z: -15, w: 5.2, d: 6.2, h: 3.9, rotation: Math.PI / 2, style: 'lodge', wallColor: 0xcba987, roofColor: 0x523429 },
      { x: -25.5, z: 0, w: 5.2, d: 6.0, h: 3.7, rotation: Math.PI / 2, style: 'bakery', wallColor: 0xe6d7bd, roofColor: 0x803c32 },
      { x: -25.5, z: 15, w: 5.2, d: 6.2, h: 3.6, rotation: Math.PI / 2, style: 'post', wallColor: 0xd0dad6, roofColor: 0x2f515b },
      { x: 25.5, z: -15, w: 5.2, d: 6.2, h: 3.8, rotation: -Math.PI / 2, style: 'cottage', wallColor: 0xe0c4bb, roofColor: 0x455364 },
      { x: 25.5, z: 0, w: 5.2, d: 6.0, h: 3.6, rotation: -Math.PI / 2, style: 'timber', wallColor: 0xdcc2a3, roofColor: 0x5d392a },
      { x: 25.5, z: 15, w: 5.2, d: 6.2, h: 3.9, rotation: -Math.PI / 2, style: 'bakery', wallColor: 0xe9dcc5, roofColor: 0x7b382f },
      { x: -13, z: -25.5, w: 6.2, d: 5.2, h: 3.7, rotation: 0, style: 'cottage', wallColor: 0xc9d5cf, roofColor: 0x3b4c5e },
      { x: 0, z: -25.5, w: 6.4, d: 5.2, h: 4.1, rotation: 0, style: 'lodge', wallColor: 0xc8a789, roofColor: 0x54352a },
      { x: 13, z: -25.5, w: 6.2, d: 5.2, h: 3.6, rotation: 0, style: 'post', wallColor: 0xd8cec0, roofColor: 0x2e4f58 },
      { x: -13, z: 25.5, w: 6.2, d: 5.2, h: 3.5, rotation: Math.PI, style: 'timber', wallColor: 0xdec5a8, roofColor: 0x5e3a2b },
      { x: 13, z: 25.5, w: 6.2, d: 5.2, h: 3.6, rotation: Math.PI, style: 'cottage', wallColor: 0xe2c7be, roofColor: 0x445163 },
    ],
    obstacles: [
      { x: -19.8, z: -8.5, rotation: 0, kind: 'car', color: 0x385e7c },
      { x: 19.8, z: 8.5, rotation: Math.PI, kind: 'car', color: 0x8f3f3a },
      { x: -11.5, z: -19.8, rotation: Math.PI / 2, kind: 'car', color: 0x4c7958 },
      { x: 11.5, z: 19.8, rotation: -Math.PI / 2, kind: 'car', color: 0xc48b31 },
      { x: -11.5, z: -8.8, rotation: 0, kind: 'bollard' },
      { x: 11.5, z: 8.8, rotation: 0, kind: 'bollard' },
      { x: -11.5, z: 8.8, rotation: 0.2, kind: 'snowman' },
      { x: 11.5, z: -8.8, rotation: -0.3, kind: 'snowman' },
    ],
    icePatches: [
      { x: -6, z: -9, rx: 3.4, rz: 4.2 },
      { x: 6, z: 9, rx: 3.4, rz: 4.2 },
      { x: 0, z: 0, rx: 4.6, rz: 3.8 },
      { x: -17, z: 8, rx: 3.2, rz: 4.0 },
      { x: 17, z: -8, rx: 3.2, rz: 4.0 },
    ],
    driftPiles: [
      { x: -17, z: -17, radius: 3.6, depth: 2.0 },
      { x: 17, z: -17, radius: 3.6, depth: 2.0 },
      { x: -17, z: 17, radius: 3.6, depth: 1.95 },
      { x: 17, z: 17, radius: 3.6, depth: 1.95 },
      { x: -6, z: 0, radius: 3.4, depth: 1.9 },
      { x: 6, z: 0, radius: 3.4, depth: 1.9 },
      { x: 0, z: -17, radius: 3.4, depth: 1.9 },
    ],
    lampCoords: [
      [-11.5, -12],
      [11.5, -12],
      [-11.5, 12],
      [11.5, 12],
      [0, -11.5],
      [0, 11.5],
      [-21.5, -21.5],
      [21.5, 21.5],
    ],
    treeCoords: [
      [0, 24.5, 1.15],
      ...makePerimeterTrees(52, 4),
    ],
  },
];

const ENDLESS_NAMES = [
  'Frostbite Ridge',
  'Hearthstone Hollow',
  'Timberbell Square',
  'Snowdrop Crossing',
  'Glacier Row',
  'Candleglow Lane',
];

export function getTownBlockConfig(blockNumber: number): TownBlockConfig {
  if (blockNumber <= HANDCRAFTED_BLOCKS.length) {
    return HANDCRAFTED_BLOCKS[blockNumber - 1];
  }
  // Endless Alpine Shift: remix a base layout with rotated mood, deeper snow, and denser drifts
  const baseIdx = (blockNumber - 1) % HANDCRAFTED_BLOCKS.length;
  const base = HANDCRAFTED_BLOCKS[baseIdx];
  const tier = blockNumber - HANDCRAFTED_BLOCKS.length;
  const moods: Array<TownBlockConfig['lightingMood']> = ['morning', 'dawn', 'twilight', 'blizzard'];
  const buildings: BuildingPlacement[] = base.buildings.map((b) => ({ ...b }));

  return {
    ...base,
    id: blockNumber,
    name: ENDLESS_NAMES[(blockNumber - 1) % ENDLESS_NAMES.length],
    subtitle: `Alpine Shift ${blockNumber} · Deep powder & icy drifts`,
    timeLimit: Math.max(66, base.timeLimit - Math.min(8, tier * 2)),
    targetPercent: Math.min(92, base.targetPercent + Math.min(3, tier)),
    snowBaseDepth: Math.min(1.45, base.snowBaseDepth + tier * 0.08),
    snowfallRate: Math.min(1.0, 0.7 + tier * 0.08),
    lightingMood: moods[(blockNumber + 1) % moods.length],
    buildings,
  };
}
