import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  GamePhase,
  HudSnapshot,
  RoundSummary,
  TownBlockConfig,
  UpgradeKey,
  UpgradeLevels,
  UPGRADE_SPECS,
} from './types';
import { getTownBlockConfig } from './levels';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import {
  createBollard,
  createCottage,
  createParkedCar,
  createPineTree,
  createPlowTruck,
  createSnowman,
  createStreetLamp,
  PlowTruckRig,
} from './models';
import { CozySynthAudio } from './audio';

// Module-scope reusable scratch objects (zero per-frame GC allocation)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _vec3 = new THREE.Vector3();

interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  kind: 'building' | 'car' | 'bollard' | 'snowman';
  mesh?: THREE.Object3D;
  broken?: boolean;
}

interface DriftZoneState {
  x: number;
  z: number;
  radius: number;
  cleared: boolean;
  markerMesh: THREE.Mesh;
}

interface SnowSprayParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  life: number;
  maxLife: number;
  golden: boolean;
}

interface FallingFlake {
  x: number;
  y: number;
  z: number;
  vy: number;
  driftPhase: number;
  scale: number;
}

interface SmokePuff {
  x: number;
  y: number;
  z: number;
  originX: number;
  originY: number;
  originZ: number;
  life: number;
  maxLife: number;
}

const GRID_RES = 76; // 77 x 77 vertices
const SPRAY_POOL_SIZE = 260;
const SNOWFLAKE_COUNT = 240;
const SMOKE_POOL_SIZE = 44;

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SnowPlowEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private isSoftwareGl: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.OrthographicCamera;
  private textures!: ProceduralTexturePack;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private valleyFloor: THREE.Mesh | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private audio = new CozySynthAudio();

  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private truck!: PlowTruckRig;
  private levelGroup = new THREE.Group();

  // Dynamic snow field
  private snowMesh: THREE.Mesh | null = null;
  private snowGeo: THREE.PlaneGeometry | null = null;
  private snowDepth = new Float32Array((GRID_RES + 1) * (GRID_RES + 1));
  private isRoadCell = new Uint8Array((GRID_RES + 1) * (GRID_RES + 1));
  private totalRoadCells = 1;
  private clearedRoadCells = 0;
  private snowVertsDirty = false;
  private normalRecomputeTick = 0;

  // Colliders & gameplay markers
  private colliders: ColliderBox[] = [];
  private driftZones: DriftZoneState[] = [];
  private chimneyTops: THREE.Vector3[] = [];

  // Pooled particle InstancedMeshes
  private sprayMesh!: THREE.InstancedMesh;
  private sprayPool: SnowSprayParticle[] = [];
  private sprayCursor = 0;

  private flakeMesh!: THREE.InstancedMesh;
  private flakes: FallingFlake[] = [];

  private smokeMesh!: THREE.InstancedMesh;
  private smokePool: SmokePuff[] = [];

  // Truck kinematics & feel state
  private truckX = 0;
  private truckZ = 0;
  private truckYaw = 0;
  private vx = 0;
  private vz = 0;
  private steerAngle = 0;
  private wheelSpin = 0;
  private bodyRoll = 0;
  private bodyPitch = 0;
  private squashImpulse = 0;
  private bladeBounce = 0;
  private boostCharge = 1.0;
  private wasDrifting = false;
  private bumpCooldown = 0;

  // Camera follow & juice
  private camTargetX = 0;
  private camTargetZ = 0;
  private camShake = 0;
  private hitstopTimer = 0;
  private titleOrbitAngle = 0;
  private frustumSize = 27.5;

  // Game & progression state
  private phase: GamePhase = 'title';
  private blockNumber = 1;
  private currentConfig: TownBlockConfig = getTownBlockConfig(1);
  private timeRemaining = 68;
  private score = 0;
  private coins = 0;
  private roundSnowCoins = 0;
  private targetMet = false;

  // Combo system
  private comboMultiplier = 1;
  private comboCharge = 0;
  private comboTimer = 0;
  private peakCombo = 1;
  private driftTickAccum = 0;
  private lastSummary: RoundSummary | null = null;
  private calloutText = '';
  private calloutId = 0;

  private upgrades: UpgradeLevels = {
    blade: 0,
    engine: 0,
    tires: 0,
    salt: 0,
    boost: 0,
  };

  // Input tracking (held vs edge-triggered)
  private heldKeys = new Set<string>();
  private webglError: string | null = null;

  // Loop & lifecycle
  private running = true;
  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private elapsedTotal = 0;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.initScene();
    this.initParticles();
    this.loadBlock(1, false);
    this.stepTitleCamera(0);
    if (this.renderer && this.scene && this.camera) {
      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }
      this.renderer.render(this.scene, this.camera);
    }
    this.bindEvents();
    this.emitHud(true);

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private initScene(): void {
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.webglError = 'WebGL is unavailable on this browser.';
      this.emitHud(true);
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcbdcf0);
    this.scene.fog = new THREE.FogExp2(0xcbdcf0, 0.0085);

    // Mandatory procedural studio environment reflections via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const aspect = width / height;
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      1,
      260,
    );

    // Warm/cool 3-point alpine lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xaad0ff, 0x4b5c78, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe7c2, 1.85);
    this.keyLight.position.set(28, 44, 24);
    this.keyLight.target.position.set(0, 0, 0);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    const d = 34;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 6;
    this.keyLight.shadow.camera.far = 110;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight, this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x8ec5ff, 0.55);
    this.rimLight.position.set(-28, 22, -26);
    this.scene.add(this.rimLight);

    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    // Expansive snowy valley floor extending to horizon fog
    const valleyFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      new THREE.MeshStandardMaterial({
        map: this.textures.snowAlbedo,
        roughness: 0.92,
        metalness: 0.01,
        color: 0xe3eef9,
      }),
    );
    valleyFloor.rotation.x = -Math.PI / 2;
    valleyFloor.position.y = -0.18;
    valleyFloor.receiveShadow = true;
    this.valleyFloor = valleyFloor;
    this.scene.add(valleyFloor);

    // Build hero snowplow truck
    this.truck = createPlowTruck(this.textures);
    this.scene.add(this.truck.root);

    this.scene.add(this.levelGroup);
  }

  private initParticles(): void {
    if (!this.scene) return;

    // 1. Pooled snow spray chunks
    const sprayGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const sprayMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.05,
    });
    this.sprayMesh = new THREE.InstancedMesh(sprayGeo, sprayMat, SPRAY_POOL_SIZE);
    this.sprayMesh.frustumCulled = false;
    this.sprayMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < SPRAY_POOL_SIZE; i++) {
      this.sprayPool.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        life: 0,
        maxLife: 1,
        golden: false,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.sprayMesh.setMatrixAt(i, _dummy.matrix);
      this.sprayMesh.setColorAt(i, _color.setHex(0xf4f9ff));
    }
    this.sprayMesh.instanceMatrix.needsUpdate = true;
    if (this.sprayMesh.instanceColor) this.sprayMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.sprayMesh);

    // 2. Ambient falling snowflakes
    const flakeGeo = new THREE.OctahedronGeometry(0.11, 0);
    const flakeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
    });
    this.flakeMesh = new THREE.InstancedMesh(flakeGeo, flakeMat, SNOWFLAKE_COUNT);
    this.flakeMesh.frustumCulled = false;
    this.flakeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < SNOWFLAKE_COUNT; i++) {
      const f = {
        x: (Math.random() - 0.5) * 76,
        y: Math.random() * 24,
        z: (Math.random() - 0.5) * 76,
        vy: 1.6 + Math.random() * 1.9,
        driftPhase: Math.random() * Math.PI * 2,
        scale: 0.55 + Math.random() * 0.85,
      };
      this.flakes.push(f);
      _dummy.position.set(f.x, f.y, f.z);
      _dummy.scale.setScalar(f.scale);
      _dummy.updateMatrix();
      this.flakeMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.flakeMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.flakeMesh);

    // 3. Cozy rising chimney smoke puffs
    const smokeGeo = new THREE.IcosahedronGeometry(0.32, 0);
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0xe6edf6,
      roughness: 0.95,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_POOL_SIZE);
    this.smokeMesh.frustumCulled = false;
    this.smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
      this.smokePool.push({
        x: 0,
        y: -100,
        z: 0,
        originX: 0,
        originY: -100,
        originZ: 0,
        life: Math.random() * 3.5,
        maxLife: 2.8 + Math.random() * 1.4,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.smokeMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.smokeMesh);
  }

  private clearLevelGroup(): void {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();

    while (this.levelGroup.children.length > 0) {
      const child = this.levelGroup.children[0];
      this.levelGroup.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && mesh.geometry !== this.snowGeo) {
            geos.add(mesh.geometry);
          }
          const mat = mesh.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => mats.add(m));
          } else if (mat) {
            mats.add(mat);
          }
        }
      });
    }
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());

    if (this.snowGeo) {
      this.snowGeo.dispose();
      this.snowGeo = null;
    }
    this.snowMesh = null;
    this.colliders = [];
    this.driftZones = [];
    this.chimneyTops = [];
  }

  private applyMoodLighting(mood: TownBlockConfig['lightingMood']): void {
    if (!this.scene) return;
    if (mood === 'morning') {
      this.scene.background = new THREE.Color(0xcce0f5);
      this.scene.fog = new THREE.FogExp2(0xcce0f5, 0.008);
      this.keyLight.color.setHex(0xffe6bd);
      this.keyLight.intensity = 1.9;
      this.hemiLight.color.setHex(0xb4d7ff);
      this.hemiLight.groundColor.setHex(0x5b6b84);
      this.hemiLight.intensity = 0.88;
    } else if (mood === 'dawn') {
      this.scene.background = new THREE.Color(0xd5d2ea);
      this.scene.fog = new THREE.FogExp2(0xd5d2ea, 0.0088);
      this.keyLight.color.setHex(0xffcca6);
      this.keyLight.intensity = 1.85;
      this.hemiLight.color.setHex(0xc4b8f0);
      this.hemiLight.groundColor.setHex(0x595772);
      this.hemiLight.intensity = 0.82;
    } else if (mood === 'twilight') {
      this.scene.background = new THREE.Color(0x6d84a8);
      this.scene.fog = new THREE.FogExp2(0x6d84a8, 0.0095);
      this.keyLight.color.setHex(0xffd29e);
      this.keyLight.intensity = 1.45;
      this.hemiLight.color.setHex(0x7aa4db);
      this.hemiLight.groundColor.setHex(0x364359);
      this.hemiLight.intensity = 0.82;
    } else {
      // blizzard
      this.scene.background = new THREE.Color(0xa9bdd6);
      this.scene.fog = new THREE.FogExp2(0xa9bdd6, 0.0115);
      this.keyLight.color.setHex(0xeaf2ff);
      this.keyLight.intensity = 1.55;
      this.hemiLight.color.setHex(0xbcd1eb);
      this.hemiLight.groundColor.setHex(0x4c5d75);
      this.hemiLight.intensity = 0.92;
    }
  }

  private loadBlock(blockNumber: number, keepProgressPhase = true): void {
    if (!this.scene) return;
    this.blockNumber = blockNumber;
    const cfg = getTownBlockConfig(blockNumber);
    this.currentConfig = cfg;
    this.clearLevelGroup();
    this.applyMoodLighting(cfg.lightingMood);

    const ws = cfg.worldSize;

    // 1. Town sidewalk / cobbled plaza plinth
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalkAlbedo,
      roughness: 0.86,
      metalness: 0.04,
      color: 0xc2cbd6,
    });
    const sidewalkMesh = new THREE.Mesh(
      new THREE.BoxGeometry(ws + 10, 0.24, ws + 10),
      sidewalkMat,
    );
    sidewalkMesh.position.y = -0.14;
    sidewalkMesh.receiveShadow = true;
    this.levelGroup.add(sidewalkMesh);

    // 2. Road rectangles with textured winter cobblestone/asphalt
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadAlbedo,
      roughnessMap: this.textures.roadRoughness,
      roughness: 0.72,
      metalness: 0.08,
      color: 0xffffff,
    });
    const curbTrimMat = new THREE.MeshStandardMaterial({
      color: 0x9aa6b5,
      roughness: 0.85,
    });
    const dashMat = new THREE.MeshStandardMaterial({
      color: 0xe6cfa0,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    for (let roadIdx = 0; roadIdx < cfg.roads.length; roadIdx++) {
      const r = cfg.roads[roadIdx];
      // Distinct micro Y-step prevents intersection Z-fighting between crossing roads
      const roadY = 0.014 + roadIdx * 0.0022;
      const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), roadMat);
      roadMesh.rotation.x = -Math.PI / 2;
      roadMesh.position.set(r.x, roadY, r.z);
      roadMesh.receiveShadow = true;
      this.levelGroup.add(roadMesh);

      // Subtle stone border strip tucked cleanly below all road decks
      const trim = new THREE.Mesh(new THREE.PlaneGeometry(r.w + 0.55, r.d + 0.55), curbTrimMat);
      trim.rotation.x = -Math.PI / 2;
      trim.position.set(r.x, -0.006 + roadIdx * 0.001, r.z);
      trim.receiveShadow = true;
      this.levelGroup.add(trim);

      // Dashed lane center markings above all road decks
      if (r.w > 18 && r.d < 10) {
        for (let lx = r.x - r.w / 2 + 2.5; lx <= r.x + r.w / 2 - 2.5; lx += 3.8) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.22), dashMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(lx, 0.036, r.z);
          this.levelGroup.add(dash);
        }
      } else if (r.d > 18 && r.w < 10) {
        for (let lz = r.z - r.d / 2 + 2.5; lz <= r.z + r.d / 2 - 2.5; lz += 3.8) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 1.7), dashMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(r.x, 0.036, lz);
          this.levelGroup.add(dash);
        }
      }
    }

    // 3. Shimmering Black-Ice Patches
    const iceMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.iceSurface,
      transparent: true,
      opacity: 0.78,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    for (const patch of cfg.icePatches) {
      const iceMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 20), iceMat);
      iceMesh.rotation.x = -Math.PI / 2;
      iceMesh.scale.set(patch.rx, patch.rz, 1);
      iceMesh.position.set(patch.x, 0.044, patch.z);
      this.levelGroup.add(iceMesh);
    }

    // 4. Dynamic Deforming 3D Snow Blanket Mesh
    const snowGeo = new THREE.PlaneGeometry(ws, ws, GRID_RES, GRID_RES);
    snowGeo.rotateX(-Math.PI / 2);
    const vertCount = (GRID_RES + 1) * (GRID_RES + 1);
    const colorArr = new Float32Array(vertCount * 3);
    snowGeo.setAttribute('color', new THREE.BufferAttribute(colorArr, 3));

    const posAttr = snowGeo.attributes.position as THREE.BufferAttribute;
    this.totalRoadCells = 0;
    this.clearedRoadCells = 0;

    for (let i = 0; i < vertCount; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);

      let onRoad = false;
      for (const r of cfg.roads) {
        if (
          Math.abs(vx - r.x) <= r.w / 2 - 0.25 &&
          Math.abs(vz - r.z) <= r.d / 2 - 0.25
        ) {
          onRoad = true;
          break;
        }
      }

      // Exclude snow right under parked cars or bollards so 100% clearance is fair & reachable
      if (onRoad) {
        for (const obs of cfg.obstacles) {
          if (obs.kind === 'snowman') continue;
          const pad = obs.kind === 'car' ? 2.35 : 1.25;
          if (Math.hypot(vx - obs.x, vz - obs.z) < pad) {
            onRoad = false;
            break;
          }
        }
      }

      this.isRoadCell[i] = onRoad ? 1 : 0;

      // Natural subtle snow mound wave
      const wave =
        Math.sin(vx * 0.28 + cfg.id) * Math.cos(vz * 0.25 - cfg.id) * 0.12 +
        Math.sin((vx + vz) * 0.45) * 0.06;

      if (onRoad) {
        let depth = Math.max(0.55, cfg.snowBaseDepth + wave);
        // Add extra-tall Deep Drift Piles
        for (const pile of cfg.driftPiles) {
          const dist = Math.hypot(vx - pile.x, vz - pile.z);
          if (dist < pile.radius) {
            const t = Math.cos((dist / pile.radius) * (Math.PI / 2));
            depth += pile.depth * t * t * 0.75;
          }
        }
        this.snowDepth[i] = depth;
        this.totalRoadCells++;
      } else {
        this.snowDepth[i] = 0.55 + Math.abs(wave);
      }
    }

    this.snowGeo = snowGeo;
    this.syncAllSnowVertices();
    snowGeo.computeVertexNormals();

    const snowMat = new THREE.MeshStandardMaterial({
      map: this.textures.snowAlbedo,
      roughnessMap: this.textures.snowRoughness,
      roughness: 0.82,
      metalness: 0.03,
      vertexColors: true,
    });
    this.snowMesh = new THREE.Mesh(snowGeo, snowMat);
    this.snowMesh.receiveShadow = true;
    this.levelGroup.add(this.snowMesh);

    // 5. Deep Drift Golden Frost Crystal Markers
    const crystalGeo = new THREE.OctahedronGeometry(0.42, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.45,
    });
    for (const pile of cfg.driftPiles) {
      const marker = new THREE.Mesh(crystalGeo, crystalMat);
      marker.position.set(pile.x, 1.35, pile.z);
      marker.castShadow = true;
      this.levelGroup.add(marker);
      this.driftZones.push({
        x: pile.x,
        z: pile.z,
        radius: pile.radius * 0.72,
        cleared: false,
        markerMesh: marker,
      });
    }

    // 6. Cozy Alpine Cottages + Chimney Smoke Anchors + Building Colliders
    for (const b of cfg.buildings) {
      const { group, chimneyTop } = createCottage(b, this.textures);
      this.levelGroup.add(group);
      this.chimneyTops.push(chimneyTop);

      // Accurate rotated axis-aligned bounding box for any building orientation
      const cosR = Math.abs(Math.cos(b.rotation));
      const sinR = Math.abs(Math.sin(b.rotation));
      const hw = (b.w * cosR + b.d * sinR) / 2 + 0.25;
      const hd = (b.w * sinR + b.d * cosR) / 2 + 0.25;
      this.colliders.push({
        minX: b.x - hw,
        maxX: b.x + hw,
        minZ: b.z - hd,
        maxZ: b.z + hd,
        kind: 'building',
      });
    }

    // Re-seed chimney smoke puffs across active chimneys
    for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
      const chim = this.chimneyTops[i % Math.max(1, this.chimneyTops.length)];
      if (chim) {
        const p = this.smokePool[i];
        p.originX = chim.x;
        p.originY = chim.y + 0.1;
        p.originZ = chim.z;
        p.life = Math.random() * p.maxLife;
      }
    }

    // 7. Cozy Street Obstacles (Parked Cars, Bollards, Snowmen)
    for (const obs of cfg.obstacles) {
      if (obs.kind === 'car') {
        const car = createParkedCar(obs.color ?? 0x3b6998);
        car.position.set(obs.x, 0.02, obs.z);
        car.rotation.y = obs.rotation;
        this.levelGroup.add(car);

        const rotated = Math.abs(Math.sin(obs.rotation)) > 0.7;
        const hw = rotated ? 1.58 : 0.86;
        const hd = rotated ? 0.86 : 1.58;
        this.colliders.push({
          minX: obs.x - hw,
          maxX: obs.x + hw,
          minZ: obs.z - hd,
          maxZ: obs.z + hd,
          kind: 'car',
          mesh: car,
        });
      } else if (obs.kind === 'snowman') {
        const sm = createSnowman();
        sm.position.set(obs.x, 0.05, obs.z);
        sm.rotation.y = obs.rotation;
        this.levelGroup.add(sm);
        this.colliders.push({
          minX: obs.x - 0.65,
          maxX: obs.x + 0.65,
          minZ: obs.z - 0.65,
          maxZ: obs.z + 0.65,
          kind: 'snowman',
          mesh: sm,
          broken: false,
        });
      } else {
        const bol = createBollard();
        bol.position.set(obs.x, 0.02, obs.z);
        this.levelGroup.add(bol);
        this.colliders.push({
          minX: obs.x - 0.36,
          maxX: obs.x + 0.36,
          minZ: obs.z - 0.36,
          maxZ: obs.z + 0.36,
          kind: 'bollard',
          mesh: bol,
        });
      }
    }

    // 8. Warm Glowing Streetlamps
    for (const [lx, lz] of cfg.lampCoords) {
      const lamp = createStreetLamp();
      lamp.position.set(lx, 0.02, lz);
      this.levelGroup.add(lamp);
    }

    // 9. Alpine Spruce / Pine Groves framing the town
    for (const [tx, tz, sc] of cfg.treeCoords) {
      const pine = createPineTree(sc);
      pine.position.set(tx, -0.05, tz);
      pine.rotation.y = (tx * 1.3 + tz * 0.7) % (Math.PI * 2);
      this.levelGroup.add(pine);
    }

    // Reset truck position & round counters
    this.truckX = cfg.spawnX;
    this.truckZ = cfg.spawnZ;
    this.truckYaw = cfg.spawnRot;
    this.vx = 0;
    this.vz = 0;
    this.steerAngle = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.boostCharge = 1.0;
    this.timeRemaining = cfg.timeLimit;
    this.targetMet = false;
    this.comboMultiplier = 1;
    this.comboCharge = 0;
    this.comboTimer = 0;
    this.peakCombo = 1;
    this.roundSnowCoins = 0;
    this.camTargetX = this.truckX;
    this.camTargetZ = this.truckZ;

    this.truck.applyUpgrades(this.upgrades);
    this.truck.root.position.set(this.truckX, 0, this.truckZ);
    this.truck.root.rotation.y = this.truckYaw;

    // Carve initial tiny clearance pocket right under the plow blade at spawn
    this.carveSnowAt(
      this.truckX + Math.sin(this.truckYaw) * 1.6,
      this.truckZ + Math.cos(this.truckYaw) * 1.6,
      1.6,
      true,
    );

    if (keepProgressPhase) {
      this.emitHud(true);
    }
  }

  private syncSnowVertex(i: number): void {
    if (!this.snowGeo) return;
    const pos = this.snowGeo.attributes.position as THREE.BufferAttribute;
    const col = this.snowGeo.attributes.color as THREE.BufferAttribute;
    const depth = this.snowDepth[i];
    const onRoad = this.isRoadCell[i] === 1;

    let y: number;
    if (onRoad) {
      y = depth <= 0.05 ? -0.09 : 0.04 + depth * 0.44;
    } else {
      y = 0.14 + depth * 0.38;
    }
    pos.setY(i, y);

    // Subtle color depth tinting: thin edges = cool ice blue, deep drifts = warm sunlit cream-white
    if (depth > 1.25) {
      col.setXYZ(i, 1.0, 0.99, 0.95);
    } else if (depth > 0.45) {
      col.setXYZ(i, 0.95, 0.975, 1.0);
    } else {
      col.setXYZ(i, 0.8, 0.89, 0.97);
    }
  }

  private syncAllSnowVertices(): void {
    const count = (GRID_RES + 1) * (GRID_RES + 1);
    for (let i = 0; i < count; i++) {
      this.syncSnowVertex(i);
    }
    if (this.snowGeo) {
      this.snowGeo.attributes.position.needsUpdate = true;
      this.snowGeo.attributes.color.needsUpdate = true;
    }
  }

  // --- Public Controls API for React Shell ---

  private blurFocusedElement(): void {
    const active = document.activeElement as HTMLElement | null;
    if (active && typeof active.blur === 'function') {
      active.blur();
    }
  }

  private snapCameraToTruck(): void {
    if (!this.camera) return;
    this.camTargetX = this.truckX;
    this.camTargetZ = this.truckZ;
    this.camera.position.set(this.camTargetX + 34, 32, this.camTargetZ + 34);
    this.camera.lookAt(this.camTargetX, 0.4, this.camTargetZ);
  }

  public startNewGame(): void {
    this.blurFocusedElement();
    this.audio.unlock();
    this.score = 0;
    this.coins = 0;
    this.upgrades = { blade: 0, engine: 0, tires: 0, salt: 0, boost: 0 };
    this.lastSummary = null;
    this.loadBlock(1, false);
    this.snapCameraToTruck();
    this.phase = 'playing';
    this.triggerCallout(`Clear ${this.currentConfig.targetPercent}% before dawn!`);
    this.emitHud(true);
  }

  public startNextBlock(): void {
    this.blurFocusedElement();
    this.audio.unlock();
    this.loadBlock(this.blockNumber + 1, false);
    this.snapCameraToTruck();
    this.phase = 'playing';
    this.triggerCallout(`${this.currentConfig.name} — Target ${this.currentConfig.targetPercent}%`);
    this.emitHud(true);
  }

  public retryCurrentBlock(): void {
    this.blurFocusedElement();
    this.audio.unlock();
    this.loadBlock(this.blockNumber, false);
    this.snapCameraToTruck();
    this.phase = 'playing';
    this.triggerCallout('Fresh snowfall — try again!');
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.heldKeys.clear();
      this.audio.updateContinuous(false, 0, 0, false);
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.blurFocusedElement();
      this.phase = 'playing';
      this.emitHud(true);
    }
  }

  public toggleMute(): void {
    this.blurFocusedElement();
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud(true);
  }

  public finishBlockEarly(): void {
    this.blurFocusedElement();
    if (this.phase !== 'playing' || !this.targetMet) return;
    this.completeRound(false);
  }

  public purchaseUpgrade(key: UpgradeKey): boolean {
    this.audio.unlock();
    const spec = UPGRADE_SPECS.find((u) => u.key === key);
    if (!spec) return false;
    const currentLevel = this.upgrades[key];
    if (currentLevel >= spec.maxLevel) return false;
    const cost = spec.costs[currentLevel];
    if (this.coins < cost) return false;

    this.coins -= cost;
    this.upgrades = { ...this.upgrades, [key]: currentLevel + 1 };
    this.truck.applyUpgrades(this.upgrades);
    this.audio.playUpgradeBuy();
    this.emitHud(true);
    return true;
  }

  public returnToTitle(): void {
    this.blurFocusedElement();
    this.heldKeys.clear();
    this.audio.updateContinuous(false, 0, 0, false);
    this.phase = 'title';
    this.loadBlock(1, false);
    this.emitHud(true);
  }

  private triggerCallout(text: string): void {
    this.calloutText = text;
    this.calloutId += 1;
  }

  private completeRound(perfectSweep: boolean): void {
    const clearedPercent = this.getClearedPercent();
    const timeBonus = Math.round(this.timeRemaining * 4.5);
    const comboBonus = Math.max(0, (this.peakCombo - 1) * 25);
    const perfectBonus = perfectSweep || clearedPercent >= 97 ? 140 : 0;
    const completionCoins = Math.round(clearedPercent * 1.4);
    const sweptCoins = Math.floor(this.roundSnowCoins);
    const clearBase = completionCoins + sweptCoins;
    const totalEarned = clearBase + timeBonus + comboBonus + perfectBonus;

    this.coins += completionCoins + timeBonus + comboBonus + perfectBonus;
    this.score += timeBonus * 25 + comboBonus * 30 + perfectBonus * 40;

    this.lastSummary = {
      blockNumber: this.blockNumber,
      blockName: this.currentConfig.name,
      clearedPercent,
      targetPercent: this.currentConfig.targetPercent,
      timeRemaining: Math.max(0, this.timeRemaining),
      peakCombo: this.peakCombo,
      snowCoinsEarned: clearBase,
      timeBonusCoins: timeBonus,
      comboBonusCoins: comboBonus,
      perfectBonusCoins: perfectBonus,
      totalEarned,
      perfectSweep: perfectSweep || clearedPercent >= 97,
    };

    this.phase = 'shop';
    this.heldKeys.clear();
    this.audio.updateContinuous(false, 0, 0, false);
    this.audio.playRoundComplete();
    this.emitHud(true);
  }

  private getClearedPercent(): number {
    if (this.totalRoadCells <= 0) return 0;
    return Math.min(100, (this.clearedRoadCells / this.totalRoadCells) * 100);
  }

  // --- Event Listeners ---

  private onKeyDown = (e: KeyboardEvent) => {
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
    ) {
      e.preventDefault();
    }

    if (e.code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if (e.code === 'Escape' && !e.repeat) {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
      this.startNewGame();
      return;
    }

    if (this.phase === 'shop' && e.code === 'Enter' && !e.repeat) {
      this.startNextBlock();
      return;
    }

    if (this.phase === 'gameover' && e.code === 'Enter' && !e.repeat) {
      this.retryCurrentBlock();
      return;
    }

    if (this.phase === 'playing' && e.code === 'KeyE' && !e.repeat && this.targetMet) {
      this.finishBlockEarly();
      return;
    }

    if (this.phase === 'playing') {
      this.audio.unlock();
      if (e.code === 'Space' && !this.heldKeys.has('Space')) {
        this.audio.playDriftKick();
      }
      this.heldKeys.add(e.code);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onBlur = () => {
    this.heldKeys.clear();
  };

  private onResize = () => {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.webglError = 'WebGL context was interrupted. Attempting recovery...';
    this.emitHud(true);
  };

  private onContextRestored = () => {
    this.webglError = null;
    this.emitHud(true);
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.heldKeys.clear();
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
    if (this.renderer?.domElement) {
      this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
      this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    }
  }

  // --- Simulation & Rendering Loop ---

  private scheduleNextFrame(): void {
    if (!this.running) return;
    if (this.isSoftwareGl && this.renderer) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || gl.isContextLost() || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (!this.running) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      if (gl.isContextLost()) {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 120);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (!this.running) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.elapsedTotal += dt;

    if (this.renderer && this.scene && this.camera) {
      this.updateAmbientEffects(dt);

      if (this.phase === 'playing') {
        if (this.hitstopTimer > 0) {
          this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        } else {
          this.stepGameplay(dt);
        }
      } else if (this.phase === 'title') {
        this.stepTitleCamera(dt);
      } else {
        // Gentle idle animations on pause / shop / gameover
        this.truck.beaconGroup.rotation.y += dt * 3.5;
        this.truck.beaconSecondary.rotation.y -= dt * 3.0;
        this.updateCameraFollow(dt);
      }

      // Sync deformed snow geometry to GPU
      if (this.snowVertsDirty && this.snowGeo) {
        this.snowGeo.attributes.position.needsUpdate = true;
        this.snowGeo.attributes.color.needsUpdate = true;
        this.normalRecomputeTick++;
        if (this.normalRecomputeTick >= 3) {
          this.snowGeo.computeVertexNormals();
          this.normalRecomputeTick = 0;
        }
        this.snowVertsDirty = false;
      }

      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }

    this.scheduleNextFrame();
  };

  private stepTitleCamera(dt: number): void {
    this.titleOrbitAngle += dt * 0.16;
    const radius = 38;
    const cx = Math.cos(this.titleOrbitAngle + 0.72) * radius;
    const cz = Math.sin(this.titleOrbitAngle + 0.72) * radius;
    this.camera.position.set(cx, 33, cz);
    this.camera.lookAt(0, 0.5, 0);
    this.truck.beaconGroup.rotation.y += dt * 4.2;
  }

  private stepGameplay(dt: number): void {
    // 1. Timer countdown
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 10 && this.timeRemaining > 0 && !this.targetMet) {
      this.audio.playClockTick();
    }
    if (this.timeRemaining <= 0) {
      if (this.targetMet) {
        this.completeRound(false);
      } else {
        this.phase = 'gameover';
        this.heldKeys.clear();
        this.audio.updateContinuous(false, 0, 0, false);
        this.audio.playShiftOver();
        this.emitHud(true);
      }
      return;
    }

    // 2. Read held controls
    const accelInput =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
    const steerInput =
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0) -
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0);
    const wantDrift = this.heldKeys.has('Space');

    // Upgrade-derived performance curves
    const maxSpeed = 12.2 + this.upgrades.engine * 2.1;
    const engineAccel = 22.0 + this.upgrades.engine * 4.2;
    const turnBase = 2.65 + this.upgrades.tires * 0.24;
    const comboMaxTime = 2.8 + this.upgrades.boost * 0.65;

    // Check if truck is currently over a black-ice patch
    let onIce = false;
    for (const patch of this.currentConfig.icePatches) {
      const nx = (this.truckX - patch.x) / patch.rx;
      const nz = (this.truckZ - patch.z) / patch.rz;
      if (nx * nx + nz * nz <= 1.0) {
        onIce = true;
        break;
      }
    }

    // Decompose velocity into truck local forward (+Z) & driver-left (+X)
    const fwdX = Math.sin(this.truckYaw);
    const fwdZ = Math.cos(this.truckYaw);
    const leftX = Math.cos(this.truckYaw);
    const leftZ = -Math.sin(this.truckYaw);

    let forwardSpeed = this.vx * fwdX + this.vz * fwdZ;
    let leftSpeed = this.vx * leftX + this.vz * leftZ;

    // Smooth steering response
    const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 3.2 + 0.35);
    const dirSign = forwardSpeed >= -0.4 ? 1 : -1;
    const driftTurnBoost = wantDrift && Math.abs(forwardSpeed) > 3.0 ? 1.28 : 1.0;
    this.truckYaw += steerInput * turnBase * speedFactor * driftTurnBoost * dirSign * dt;

    // Recompute basis after yaw update (+Z forward, +X driver-left, -X driver-right)
    const nfX = Math.sin(this.truckYaw);
    const nfZ = Math.cos(this.truckYaw);
    const nlX = Math.cos(this.truckYaw);
    const nlZ = -Math.sin(this.truckYaw);
    const nrX = -nlX;
    const nrZ = -nlZ;

    // Apply throttle / braking
    if (accelInput > 0) {
      forwardSpeed += engineAccel * dt;
    } else if (accelInput < 0) {
      forwardSpeed -= engineAccel * 0.82 * dt;
    } else {
      forwardSpeed = THREE.MathUtils.damp(forwardSpeed, 0, 3.6, dt);
    }

    // Drift boost surge when pressing Space while moving forward
    const isDriftingNow =
      wantDrift &&
      Math.abs(forwardSpeed) > 4.2 &&
      (Math.abs(steerInput) > 0 || Math.abs(leftSpeed) > 1.4);

    if (wantDrift && forwardSpeed > 3.5 && this.boostCharge > 0.08) {
      const surge = 10.5 + this.upgrades.boost * 3.8;
      forwardSpeed += surge * dt;
      this.boostCharge = Math.max(0, this.boostCharge - dt * 0.42);
    } else {
      this.boostCharge = Math.min(1, this.boostCharge + dt * (0.28 + this.upgrades.boost * 0.08));
    }

    // Clamp speeds
    const boostCap = wantDrift && this.boostCharge > 0.08 ? maxSpeed * 1.24 : maxSpeed;
    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -maxSpeed * 0.52, boostCap);

    // Lateral grip (drift & ice physics)
    let lateralGrip = 7.4 + this.upgrades.tires * 1.1;
    if (onIce) {
      lateralGrip = 1.25 + this.upgrades.tires * 0.95;
    }
    if (wantDrift) {
      lateralGrip = Math.min(lateralGrip, 2.35 + this.upgrades.tires * 0.25);
      // Kick tail outward smoothly when steering into a drift
      if (Math.abs(steerInput) > 0 && forwardSpeed > 4.0) {
        leftSpeed -= steerInput * (5.2 + this.upgrades.boost * 0.8) * dt;
      }
    }
    leftSpeed = THREE.MathUtils.damp(leftSpeed, 0, lateralGrip, dt);

    // Recombine world velocity
    this.vx = nfX * forwardSpeed + nlX * leftSpeed;
    this.vz = nfZ * forwardSpeed + nlZ * leftSpeed;

    // Move truck
    this.truckX += this.vx * dt;
    this.truckZ += this.vz * dt;

    // 3. Collisions with outer town bounds & buildings/cars/snowmen
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;
    this.resolveCollisions();

    // 4. Carve snow across plow blade width
    const bladeHalfWidth = (3.1 + this.upgrades.blade * 0.65) * 0.5 * (isDriftingNow ? 1.18 : 1.0);
    const bladeCenterX = this.truckX + nfX * 2.05;
    const bladeCenterZ = this.truckZ + nfZ * 2.05;

    let cellsClearedFrame = 0;
    const sampleCount = 7;
    for (let s = 0; s < sampleCount; s++) {
      const frac = (s / (sampleCount - 1)) * 2 - 1; // -1..+1
      const px = bladeCenterX + nlX * (frac * bladeHalfWidth);
      const pz = bladeCenterZ + nlZ * (frac * bladeHalfWidth);
      cellsClearedFrame += this.carveSnowAt(px, pz, 1.06, false);
    }

    // Subtle snow berm build-up along right wing edge
    if (cellsClearedFrame > 0) {
      const bermX = bladeCenterX + nrX * (bladeHalfWidth + 0.55);
      const bermZ = bladeCenterZ + nrZ * (bladeHalfWidth + 0.55);
      this.depositBermSnow(bermX, bermZ, 0.055);
    }

    // Heated Salt Spreader melts thin residual edges behind truck
    if (this.upgrades.salt > 0 && Math.abs(forwardSpeed) > 1.5) {
      const saltRadius = 1.3 + this.upgrades.salt * 0.48;
      const rearX = this.truckX - nfX * 1.9;
      const rearZ = this.truckZ - nfZ * 1.9;
      cellsClearedFrame += this.carveSnowAt(rearX, rearZ, saltRadius, false);
    }

    // Check Deep Drift bonus piles
    for (const dz of this.driftZones) {
      if (dz.cleared) continue;
      const dist = Math.hypot(bladeCenterX - dz.x, bladeCenterZ - dz.z);
      if (dist < dz.radius + 1.0) {
        dz.cleared = true;
        dz.markerMesh.visible = false;
        this.hitstopTimer = 0.038;
        this.camShake = Math.max(this.camShake, 0.55);
        this.bladeBounce = 0.25;
        this.squashImpulse = 0.14;

        const driftBonusPts = 180 * this.comboMultiplier;
        const driftCoins = 18 + this.comboMultiplier * 4;
        this.score += driftBonusPts;
        this.coins += driftCoins;
        this.roundSnowCoins += driftCoins;
        this.comboCharge += 18;
        this.comboTimer = comboMaxTime;
        this.audio.playDeepDriftPop();
        this.triggerCallout(`Deep Drift Cleared! +${driftBonusPts}`);
        this.spawnSnowSpray(dz.x, 0.6, dz.z, 26, true);
      }
    }

    // 5. Scoring, Coins & Clean-Drift Combo Multiplier
    const speedMag = Math.hypot(this.vx, this.vz);
    if (cellsClearedFrame > 0) {
      const driftMult = isDriftingNow ? 1.5 : 1.0;
      const saltCoinBonus = 1 + this.upgrades.salt * 0.15;
      const pts = Math.round(cellsClearedFrame * 14 * this.comboMultiplier * driftMult);
      this.score += pts;

      const coinGain = cellsClearedFrame * 0.42 * (1 + (this.comboMultiplier - 1) * 0.2) * saltCoinBonus;
      const prevWhole = Math.floor(this.roundSnowCoins);
      this.roundSnowCoins += coinGain;
      const addedWhole = Math.floor(this.roundSnowCoins) - prevWhole;
      if (addedWhole > 0) {
        this.coins += addedWhole;
      }

      // Build combo charge
      this.comboCharge += cellsClearedFrame * (isDriftingNow ? 2.15 : 1.0);
      this.comboTimer = comboMaxTime;

      const thresholds = [0, 26, 60, 105, 160, 225, 310];
      const tiers = [1, 2, 3, 4, 5, 6, 8];
      let nextMult = 1;
      for (let t = thresholds.length - 1; t >= 0; t--) {
        if (this.comboCharge >= thresholds[t]) {
          nextMult = tiers[t];
          break;
        }
      }
      if (nextMult > this.comboMultiplier) {
        this.comboMultiplier = nextMult;
        this.peakCombo = Math.max(this.peakCombo, nextMult);
        this.audio.playComboChime(
          tiers.indexOf(nextMult) + 1,
          isDriftingNow,
        );
        this.triggerCallout(
          isDriftingNow ? `Clean Drift x${nextMult}!` : `Sweep Chain x${nextMult}!`,
        );
      } else if (isDriftingNow) {
        this.driftTickAccum += dt;
        if (this.driftTickAccum >= 0.45) {
          this.driftTickAccum = 0;
          this.audio.playComboChime(Math.min(7, this.comboMultiplier), true);
        }
      }

      // Spawn snow spray plume off the blade throw side
      const sprayCount = Math.min(9, Math.max(2, Math.ceil(cellsClearedFrame * 0.85)));
      this.spawnSnowSpray(
        bladeCenterX + nrX * (bladeHalfWidth * 0.42),
        0.38,
        bladeCenterZ + nrZ * (bladeHalfWidth * 0.42),
        sprayCount,
        isDriftingNow,
        nrX * (3.4 + speedMag * 0.25) + nfX * (speedMag * 0.28),
        nrZ * (3.4 + speedMag * 0.25) + nfZ * (speedMag * 0.28),
      );
      this.bladeBounce = THREE.MathUtils.damp(this.bladeBounce, 0.08, 12, dt);
    } else {
      this.bladeBounce = THREE.MathUtils.damp(this.bladeBounce, 0, 10, dt);
      if (this.comboTimer > 0) {
        this.comboTimer = Math.max(0, this.comboTimer - dt);
        if (this.comboTimer <= 0) {
          this.comboMultiplier = 1;
          this.comboCharge = 0;
        }
      }
    }

    // 6. Check target cleared & perfect sweep!
    const pct = this.getClearedPercent();
    if (!this.targetMet && pct >= this.currentConfig.targetPercent) {
      this.targetMet = true;
      this.audio.playTargetReached();
      this.triggerCallout('Target Cleared! Press E to finish or sweep for 100%!');
    }
    if (pct >= 98.2) {
      this.completeRound(true);
      return;
    }

    // 7. Update truck visual kinematics (wheel spin, steering, tilt, squash-and-stretch)
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, steerInput * 0.45, 14, dt);
    this.wheelSpin += forwardSpeed * dt * 2.2;
    this.bodyRoll = THREE.MathUtils.damp(
      this.bodyRoll,
      THREE.MathUtils.clamp(leftSpeed * 0.042 + steerInput * 0.055, -0.22, 0.22),
      10,
      dt,
    );
    this.bodyPitch = THREE.MathUtils.damp(
      this.bodyPitch,
      -accelInput * 0.045,
      10,
      dt,
    );
    this.squashImpulse = THREE.MathUtils.damp(this.squashImpulse, 0, 12, dt);

    this.truck.root.position.set(this.truckX, 0, this.truckZ);
    this.truck.root.rotation.y = this.truckYaw;
    this.truck.bodyTiltGroup.rotation.z = this.bodyRoll;
    this.truck.bodyTiltGroup.rotation.x = this.bodyPitch;
    const sq = 1 + this.squashImpulse;
    this.truck.bodyTiltGroup.scale.set(sq, 1 - this.squashImpulse * 0.6, sq);
    this.truck.bladePivot.position.y = 0.44 + Math.sin(this.elapsedTotal * 32) * this.bladeBounce;
    this.truck.bladePivot.rotation.y = THREE.MathUtils.damp(
      this.truck.bladePivot.rotation.y,
      isDriftingNow ? -steerInput * 0.16 : 0.08,
      9,
      dt,
    );

    for (const fw of this.truck.frontWheels) {
      fw.rotation.y = this.steerAngle;
      if (fw.children[0]) fw.children[0].rotation.x = this.wheelSpin;
    }
    for (const rw of this.truck.rearWheels) {
      if (rw.children[0]) rw.children[0].rotation.x = this.wheelSpin;
    }

    this.truck.beaconGroup.rotation.y += dt * (isDriftingNow ? 10.5 : 5.5);
    this.truck.beaconSecondary.rotation.y -= dt * 7.5;
    if (this.upgrades.salt > 0) {
      this.truck.saltSpinner.rotation.y += dt * (8 + speedMag * 0.8);
    }

    // 8. Audio synthesis modulation
    const plowIntensity = Math.min(1, cellsClearedFrame / 4.5);
    this.audio.updateContinuous(true, speedMag / maxSpeed, plowIntensity, isDriftingNow);
    this.wasDrifting = isDriftingNow;

    // 9. Smooth isometric camera follow + velocity look-ahead
    this.updateCameraFollow(dt);
  }

  private resolveCollisions(): void {
    const halfBound = this.currentConfig.worldSize / 2 - 1.25;
    let hitHard = false;

    // Outer boundary clamp
    if (this.truckX < -halfBound) {
      this.truckX = -halfBound;
      if (this.vx < -4.5) hitHard = true;
      this.vx = Math.abs(this.vx) * 0.35;
    } else if (this.truckX > halfBound) {
      this.truckX = halfBound;
      if (this.vx > 4.5) hitHard = true;
      this.vx = -Math.abs(this.vx) * 0.35;
    }
    if (this.truckZ < -halfBound) {
      this.truckZ = -halfBound;
      if (this.vz < -4.5) hitHard = true;
      this.vz = Math.abs(this.vz) * 0.35;
    } else if (this.truckZ > halfBound) {
      this.truckZ = halfBound;
      if (this.vz > 4.5) hitHard = true;
      this.vz = -Math.abs(this.vz) * 0.35;
    }

    const truckRadius = 1.25;
    for (const box of this.colliders) {
      if (box.broken) continue;
      const closestX = THREE.MathUtils.clamp(this.truckX, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(this.truckZ, box.minZ, box.maxZ);
      const dx = this.truckX - closestX;
      const dz = this.truckZ - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < truckRadius * truckRadius) {
        // Snowman bursts joyfully instead of breaking combo!
        if (box.kind === 'snowman') {
          box.broken = true;
          if (box.mesh) box.mesh.visible = false;
          const cx = (box.minX + box.maxX) / 2;
          const cz = (box.minZ + box.maxZ) / 2;
          this.spawnSnowSpray(cx, 0.9, cz, 22, true);
          this.audio.playDeepDriftPop();
          const bonus = 75 * this.comboMultiplier;
          this.score += bonus;
          this.coins += 8;
          this.roundSnowCoins += 8;
          this.triggerCallout(`Snowman Poof! +${bonus}`);
          continue;
        }

        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = truckRadius - dist;
        const nx = dx / dist;
        const nz = dz / dist;

        this.truckX += nx * overlap;
        this.truckZ += nz * overlap;

        const impactSpeed = -(this.vx * nx + this.vz * nz);
        if (impactSpeed > 0) {
          this.vx += nx * impactSpeed * 1.32;
          this.vz += nz * impactSpeed * 1.32;
          this.vx *= 0.68;
          this.vz *= 0.68;
          if (impactSpeed > 3.2) hitHard = true;
        }
      }
    }

    if (hitHard && this.bumpCooldown <= 0) {
      this.bumpCooldown = 0.45;
      this.hitstopTimer = 0.045;
      this.camShake = Math.max(this.camShake, 0.72);
      this.squashImpulse = 0.2;
      this.audio.playBump();
      if (this.comboMultiplier > 1) {
        this.comboMultiplier = 1;
        this.comboCharge = 0;
        this.comboTimer = 0;
        this.triggerCallout('Bump — Combo Reset');
      }
    }
  }

  private carveSnowAt(
    worldX: number,
    worldZ: number,
    radius: number,
    silent: boolean,
  ): number {
    const ws = this.currentConfig.worldSize;
    const half = ws / 2;
    const cellSize = ws / GRID_RES;

    const cx = Math.round(((worldX + half) / ws) * GRID_RES);
    const cz = Math.round(((worldZ + half) / ws) * GRID_RES);
    const rCells = Math.ceil(radius / cellSize);
    const rSq = radius * radius;

    let clearedNow = 0;
    const stride = GRID_RES + 1;

    for (let dz = -rCells; dz <= rCells; dz++) {
      const gz = cz + dz;
      if (gz < 0 || gz > GRID_RES) continue;
      for (let dx = -rCells; dx <= rCells; dx++) {
        const gx = cx + dx;
        if (gx < 0 || gx > GRID_RES) continue;

        const vx = (gx / GRID_RES) * ws - half;
        const vz = (gz / GRID_RES) * ws - half;
        const dSq = (vx - worldX) * (vx - worldX) + (vz - worldZ) * (vz - worldZ);
        if (dSq > rSq) continue;

        const idx = gz * stride + gx;
        if (this.isRoadCell[idx] !== 1) continue;

        const prev = this.snowDepth[idx];
        if (prev > 0.04) {
          this.snowDepth[idx] = 0;
          this.clearedRoadCells++;
          this.syncSnowVertex(idx);
          this.snowVertsDirty = true;
          if (!silent) {
            clearedNow += 1;
          }
        }
      }
    }

    return clearedNow;
  }

  private depositBermSnow(worldX: number, worldZ: number, amount: number): void {
    const ws = this.currentConfig.worldSize;
    const half = ws / 2;
    const gx = Math.round(((worldX + half) / ws) * GRID_RES);
    const gz = Math.round(((worldZ + half) / ws) * GRID_RES);
    if (gx < 1 || gx >= GRID_RES || gz < 1 || gz >= GRID_RES) return;

    const idx = gz * (GRID_RES + 1) + gx;
    // Pile gently on off-road curbs or still-snowy edges (never re-dirty cleared road!)
    if (this.isRoadCell[idx] === 0 || this.snowDepth[idx] > 0.2) {
      this.snowDepth[idx] = Math.min(1.65, this.snowDepth[idx] + amount);
      this.syncSnowVertex(idx);
      this.snowVertsDirty = true;
    }
  }

  private spawnSnowSpray(
    x: number,
    y: number,
    z: number,
    count: number,
    golden: boolean,
    dirVx = 0,
    dirVz = 0,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.sprayPool[this.sprayCursor];
      this.sprayCursor = (this.sprayCursor + 1) % SPRAY_POOL_SIZE;

      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.7;
      p.y = y + Math.random() * 0.25;
      p.z = z + (Math.random() - 0.5) * 0.7;
      p.vx = dirVx + (Math.random() - 0.5) * 4.5;
      p.vy = 2.6 + Math.random() * 3.8;
      p.vz = dirVz + (Math.random() - 0.5) * 4.5;
      p.scale = 0.55 + Math.random() * 0.75;
      p.life = 0;
      p.maxLife = 0.42 + Math.random() * 0.34;
      p.golden = golden && Math.random() > 0.45;
    }
  }

  private updateCameraFollow(dt: number): void {
    const lookAheadX = this.vx * 0.28;
    const lookAheadZ = this.vz * 0.28;
    this.camTargetX = THREE.MathUtils.damp(this.camTargetX, this.truckX + lookAheadX, 5.2, dt);
    this.camTargetZ = THREE.MathUtils.damp(this.camTargetZ, this.truckZ + lookAheadZ, 5.2, dt);

    // Decaying impact shake
    let shakeX = 0;
    let shakeZ = 0;
    if (this.camShake > 0.005) {
      this.camShake = THREE.MathUtils.damp(this.camShake, 0, 14, dt);
      shakeX = (Math.random() - 0.5) * this.camShake;
      shakeZ = (Math.random() - 0.5) * this.camShake;
    } else {
      this.camShake = 0;
    }

    this.camera.position.set(
      this.camTargetX + 34 + shakeX,
      32,
      this.camTargetZ + 34 + shakeZ,
    );
    this.camera.lookAt(this.camTargetX + shakeX * 0.4, 0.4, this.camTargetZ + shakeZ * 0.4);
  }

  private updateAmbientEffects(dt: number): void {
    // 1. Update pooled snow spray chunks
    let sprayDirty = false;
    for (let i = 0; i < SPRAY_POOL_SIZE; i++) {
      const p = this.sprayPool[i];
      if (!p.active) continue;
      sprayDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife || p.y < -0.2) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.sprayMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      p.vy -= 13.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = 1 - p.life / p.maxLife;

      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 6, p.life * 4.5, 0);
      _dummy.scale.setScalar(p.scale * (0.35 + t * 0.75));
      _dummy.updateMatrix();
      this.sprayMesh.setMatrixAt(i, _dummy.matrix);
      _color.setHex(p.golden ? 0xffe49e : 0xf4f9ff);
      this.sprayMesh.setColorAt(i, _color);
    }
    if (sprayDirty) {
      this.sprayMesh.instanceMatrix.needsUpdate = true;
      if (this.sprayMesh.instanceColor) this.sprayMesh.instanceColor.needsUpdate = true;
    }

    // 2. Falling winter snowflakes
    const activeFlakes = Math.floor(SNOWFLAKE_COUNT * Math.max(0.35, this.currentConfig.snowfallRate));
    for (let i = 0; i < SNOWFLAKE_COUNT; i++) {
      const f = this.flakes[i];
      if (i >= activeFlakes) {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.flakeMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      f.y -= f.vy * dt;
      f.x += Math.sin(this.elapsedTotal * 1.1 + f.driftPhase) * 0.65 * dt;
      f.z += Math.cos(this.elapsedTotal * 0.9 + f.driftPhase) * 0.5 * dt;
      if (f.y < 0.1) {
        f.y = 22 + Math.random() * 5;
        f.x = this.camTargetX + (Math.random() - 0.5) * 68;
        f.z = this.camTargetZ + (Math.random() - 0.5) * 68;
      }
      _dummy.position.set(f.x, f.y, f.z);
      _dummy.rotation.set(0, this.elapsedTotal + f.driftPhase, 0);
      _dummy.scale.setScalar(f.scale);
      _dummy.updateMatrix();
      this.flakeMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.flakeMesh.instanceMatrix.needsUpdate = true;

    // 3. Cozy rising chimney smoke puffs
    if (this.chimneyTops.length > 0) {
      for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
        const s = this.smokePool[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.life = 0;
          const chim = this.chimneyTops[i % this.chimneyTops.length];
          s.originX = chim.x;
          s.originY = chim.y + 0.1;
          s.originZ = chim.z;
        }
        const t = s.life / s.maxLife;
        _vec3.set(
          s.originX + Math.sin(this.elapsedTotal * 0.8 + i) * 0.45 * t + t * 0.9,
          s.originY + t * 4.2,
          s.originZ + Math.cos(this.elapsedTotal * 0.7 + i) * 0.35 * t,
        );
        const sc = Math.sin(t * Math.PI) * (0.65 + t * 1.1);
        _dummy.position.copy(_vec3);
        _dummy.rotation.set(t * 2, t * 1.5, 0);
        _dummy.scale.setScalar(Math.max(0.01, sc));
        _dummy.updateMatrix();
        this.smokeMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.smokeMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Gently bob & spin golden Deep Drift frost crystals
    for (let i = 0; i < this.driftZones.length; i++) {
      const dz = this.driftZones[i];
      if (!dz.cleared) {
        dz.markerMesh.rotation.y = this.elapsedTotal * 1.8 + i;
        dz.markerMesh.position.y = 1.35 + Math.sin(this.elapsedTotal * 3.0 + i) * 0.16;
      }
    }
  }

  private emitHud(force: boolean): void {
    const comboMaxTime = 2.8 + this.upgrades.boost * 0.65;
    const speedKmh = Math.round(Math.hypot(this.vx, this.vz) * 3.2);
    if (!force && this.phase === 'title') return;

    this.onHudUpdate({
      phase: this.phase,
      blockNumber: this.blockNumber,
      blockName: this.currentConfig.name,
      blockSubtitle: this.currentConfig.subtitle,
      clearedPercent: this.getClearedPercent(),
      targetPercent: this.currentConfig.targetPercent,
      targetMet: this.targetMet,
      timeRemaining: this.timeRemaining,
      timeLimit: this.currentConfig.timeLimit,
      score: this.score,
      coins: this.coins,
      comboMultiplier: this.comboMultiplier,
      comboTimerNorm: comboMaxTime > 0 ? Math.min(1, this.comboTimer / comboMaxTime) : 0,
      isDrifting: this.wasDrifting,
      boostCharge: this.boostCharge,
      speedKmh,
      peakCombo: this.peakCombo,
      muted: this.audio.isMuted(),
      upgrades: this.upgrades,
      lastSummary: this.lastSummary,
      calloutText: this.calloutText,
      calloutId: this.calloutId,
      webglError: this.webglError,
    });
  }

  public dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    }

    this.clearLevelGroup();

    const disposablesGeo = new Set<THREE.BufferGeometry>();
    const disposablesMat = new Set<THREE.Material>();
    const collect = (rootObj?: THREE.Object3D | null) => {
      if (!rootObj) return;
      rootObj.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) disposablesGeo.add(mesh.geometry);
          const mat = mesh.material;
          if (Array.isArray(mat)) mat.forEach((m) => disposablesMat.add(m));
          else if (mat) disposablesMat.add(mat);
        }
      });
    };
    collect(this.truck?.root);
    collect(this.valleyFloor);
    collect(this.sprayMesh);
    collect(this.flakeMesh);
    collect(this.smokeMesh);
    disposablesGeo.forEach((g) => g.dispose());
    disposablesMat.forEach((m) => m.dispose());

    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.textures?.dispose();
    this.audio.dispose();

    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
    }
  }
}
