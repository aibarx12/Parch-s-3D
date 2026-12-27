import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as CANNON from 'cannon-es';
import {
  BOARD_BASE_HEIGHT,
  BOARD_FRAME_HALF,
  BOARD_PLAY_HALF,
  BOARD_TOP_Y,
  createParchisBoardTexture,
  getTokenWorldPos,
  TABLE_TOP_Y,
} from './boardLayout';
import {
  CompanionReactionType,
  CompanionsRig,
  createCompanions,
} from './companions';
import { createDiceCup, DiceCupRig } from './diceCups';
import { createEnvironment, EnvironmentRig } from './environments';
import { soundEngine } from './soundEngine';
import { createTokenModel, TokenModelRig } from './tokenModels';
import {
  CameraPreset,
  CupStyleId,
  EnvironmentId,
  PLAYER_COLORS_META,
  PlayerColor,
  PlayerConfig,
  TokenShapeId,
  TokenState,
  ValidMove,
} from './types';

interface TokenVisual {
  color: PlayerColor;
  id: number;
  rig: TokenModelRig;
  targetPos: THREE.Vector3;
  hopping: boolean;
}

interface HopAnimation {
  color: PlayerColor;
  tokenId: number;
  waypoints: THREE.Vector3[];
  currentSeg: number;
  segTime: number;
  segDuration: number;
  onComplete: () => void;
}

interface ParticleBurst {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  maxAge: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface DieFaceNormal {
  value: number;
  local: THREE.Vector3;
}

// +X -> 3, -X -> 4, +Y -> 1, -Y -> 6, +Z -> 2, -Z -> 5
const DIE_FACE_NORMALS: DieFaceNormal[] = [
  { value: 3, local: new THREE.Vector3(1, 0, 0) },
  { value: 4, local: new THREE.Vector3(-1, 0, 0) },
  { value: 1, local: new THREE.Vector3(0, 1, 0) },
  { value: 6, local: new THREE.Vector3(0, -1, 0) },
  { value: 2, local: new THREE.Vector3(0, 0, 1) },
  { value: 5, local: new THREE.Vector3(0, 0, -1) },
];

const DIE_SIZE = 1.06;
const DIE_HALF = DIE_SIZE / 2;

// Vectores y objetos reutilizables a nivel de módulo (cero GC en el bucle de render)
const _upVec = new THREE.Vector3(0, 1, 0);
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _rayNdc = new THREE.Vector2();

/** Genera textura de cara de dado clásico con puntos nítidos */
function createDieFaceTexture(value: number, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#faf5ea';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#dfd4be';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  const pips: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [
      [0.27, 0.27],
      [0.73, 0.73],
    ],
    3: [
      [0.27, 0.27],
      [0.5, 0.5],
      [0.73, 0.73],
    ],
    4: [
      [0.27, 0.27],
      [0.73, 0.27],
      [0.27, 0.73],
      [0.73, 0.73],
    ],
    5: [
      [0.27, 0.27],
      [0.73, 0.27],
      [0.5, 0.5],
      [0.27, 0.73],
      [0.73, 0.73],
    ],
    6: [
      [0.27, 0.23],
      [0.73, 0.23],
      [0.27, 0.5],
      [0.73, 0.5],
      [0.27, 0.77],
      [0.73, 0.77],
    ],
  };

  ctx.fillStyle = value === 1 || value === 6 ? '#b91c1c' : '#18181b';
  const radius = value === 1 ? 30 : 21;
  for (const [nx, ny] of pips[value]) {
    ctx.beginPath();
    ctx.arc(nx * size, ny * size, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Determina qué cara del dado apunta hacia +Y */
function readTopDieFace(quat: THREE.Quaternion): number {
  let bestVal = 1;
  let bestDot = -Infinity;
  for (const f of DIE_FACE_NORMALS) {
    _tmpVecA.copy(f.local).applyQuaternion(quat);
    const d = _tmpVecA.dot(_upVec);
    if (d > bestDot) {
      bestDot = d;
      bestVal = f.value;
    }
  }
  return bestVal;
}

/** Sombra suave de contacto bajo el marco del tablero */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.22,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(0,0,0,0.52)');
  grad.addColorStop(0.72, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface PhysicsWorldSetup {
  world: CANNON.World;
  diceMat: CANNON.Material;
  boardMat: CANNON.Material;
}

function createPhysicsWorldSetup(): PhysicsWorldSetup {
  const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, -34, 0),
  });
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.allowSleep = false;

  const boardMat = new CANNON.Material('board');
  const diceMat = new CANNON.Material('dice');

  world.addContactMaterial(
    new CANNON.ContactMaterial(boardMat, diceMat, {
      friction: 0.44,
      restitution: 0.38,
    }),
  );

  // Suelo físico exacto a la altura de la superficie jugable (y = BOARD_TOP_Y)
  const floorBody = new CANNON.Body({
    mass: 0,
    material: boardMat,
    shape: new CANNON.Plane(),
  });
  floorBody.position.set(0, BOARD_TOP_Y, 0);
  floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(floorBody);

  // Paredes invisibles en el marco para contener el dado sobre el tablero
  const wallDefs: { pos: [number, number, number]; rotY: number }[] = [
    { pos: [0, 4, -BOARD_PLAY_HALF + 0.5], rotY: 0 },
    { pos: [0, 4, BOARD_PLAY_HALF - 0.5], rotY: Math.PI },
    { pos: [-BOARD_PLAY_HALF + 0.5, 4, 0], rotY: Math.PI / 2 },
    { pos: [BOARD_PLAY_HALF - 0.5, 4, 0], rotY: -Math.PI / 2 },
  ];
  for (const w of wallDefs) {
    const wb = new CANNON.Body({
      mass: 0,
      material: boardMat,
      shape: new CANNON.Box(new CANNON.Vec3(BOARD_PLAY_HALF, 5, 0.5)),
    });
    wb.position.set(w.pos[0], w.pos[1], w.pos[2]);
    wb.quaternion.setFromEuler(0, w.rotY, 0);
    world.addBody(wb);
  }

  return { world, diceMat, boardMat };
}

/** Encuadre principal despejado para ver todo el tablero, las 4 casas y el entorno 360° */
function getOverviewCoords(seat: PlayerColor): [number, number, number] {
  switch (seat) {
    case 'yellow':
      return [0, 26.8, 30.8];
    case 'blue':
      return [30.8, 26.8, 0];
    case 'red':
      return [0, 26.8, -30.8];
    case 'green':
      return [-30.8, 26.8, 0];
  }
}

export interface ParchisSceneCallbacks {
  onTokenClick: (color: PlayerColor, tokenId: number) => void;
  onDiceResult: (value: number) => void;
  onDiceClick?: () => void;
}

export class ParchisSceneController {
  private container: HTMLElement;
  private callbacks: ParchisSceneCallbacks;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private maxAnisotropy: number;
  private isSoftwareGl: boolean;
  private envMapRT: THREE.WebGLRenderTarget | null = null;

  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private envRig: EnvironmentRig | null = null;
  private companionsRig: CompanionsRig;
  private diceCupRig: DiceCupRig | null = null;
  private cupRootGroup = new THREE.Group();
  private cupAnchor = new THREE.Vector3(0, 0.08, 12.6);
  private cupRestRotationY = Math.PI;

  private boardGroup = new THREE.Group();
  private boardDisposables = new Set<{ dispose: () => void }>();

  private physics: PhysicsWorldSetup;
  private dieBody!: CANNON.Body;
  private dieMesh!: THREE.Mesh;
  private dieDisposables = new Set<{ dispose: () => void }>();

  private tokensGroup = new THREE.Group();
  private tokenMap = new Map<string, TokenVisual>();
  private currentShape: TokenShapeId = 'classic';
  private activeHop: HopAnimation | null = null;

  private particleBursts: ParticleBurst[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private burstTex: THREE.CanvasTexture;

  private raycaster = new THREE.Raycaster();
  private pointerDownPos = { x: 0, y: 0 };

  // Estado del cubilete y lanzamiento físico
  private cupPhase: 'idle' | 'charging' | 'shaking' | 'released' = 'idle';
  private cupAnimTime = 0;
  private cupThrowTarget = new THREE.Vector3(0, 0, 0);
  private manualCharge = 0;
  private manualAuraHex = '#facc15';
  private chargeTickCooldown = 0;
  private cupPreferFive = false;

  private diceRolling = false;
  private diceElapsed = 0;
  private diceSettleTime = 0;
  private diceTimeScale = 1.0;
  private slowMoRemaining = 0;
  private slowMoScheduledTime = -1;
  private slowMoTriggered = false;
  private rollImpactSoundCooldown = 0;
  private currentTurnColor: PlayerColor = 'yellow';
  private seatColor: PlayerColor = 'yellow';

  // Transición suave de cámara
  private camLerpActive = false;
  private camTargetPos = new THREE.Vector3(0, 26.8, 30.8);
  private camTargetLook = new THREE.Vector3(0, 0, 0);

  private clock = new THREE.Clock();
  private frameId = 0;
  private softwareTimerId = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialPlayers: PlayerConfig[],
    initialEnv: EnvironmentId,
    initialCup: CupStyleId,
    initialShape: TokenShapeId,
    callbacks: ParchisSceneCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentShape = initialShape;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    // Detectar software WebGL desde el string de GPU (solo para costes de render)
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param) || '');
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.scene = new THREE.Scene();

    // Cámara panorámica con planos near/far calibrados para cero recortes en 360°
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 480);
    const [cx, cy, cz] = getOverviewCoords(this.seatColor);
    this.camera.position.set(cx, cy, cz);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    this.container.appendChild(canvas);

    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    // Mapa de reflejos de estudio procedural (RoomEnvironment) para metales y lacados PBR
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envMapRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envMapRT.texture;
    this.scene.environmentIntensity = 0.42;
    roomEnv.dispose();
    pmrem.dispose();

    // Controles orbitales restringidos solo al canvas (no interfieren con el scroll táctil de menús)
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 14;
    this.controls.maxDistance = 48;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.24;
    this.controls.target.set(0, 0, 0);
    this.controls.addEventListener('start', this.handleControlsStart);
    this.controls.update();

    this.setupLighting();
    this.buildBoard();
    this.scene.add(this.boardGroup);

    this.physics = createPhysicsWorldSetup();
    this.buildDiceAndPhysics();

    this.scene.add(this.tokensGroup);
    this.burstTex = this.createBurstTexture();

    this.companionsRig = createCompanions(initialPlayers);
    this.scene.add(this.companionsRig.group);

    this.scene.add(this.cupRootGroup);
    this.setEnvironment(initialEnv);
    this.setCupStyle(initialCup);
    this.updateCupSeatTransform('yellow');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('resize', this.handleResize);

    this.tick();
  }

  private handleControlsStart = () => {
    this.camLerpActive = false;
  };

  private setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xffeedd, 0x382820, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    this.keyLight.position.set(16, 32, 18);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 92;
    this.keyLight.shadow.camera.left = -26;
    this.keyLight.shadow.camera.right = 26;
    this.keyLight.shadow.camera.top = 26;
    this.keyLight.shadow.camera.bottom = -26;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x9dc2ff, 0.88);
    this.rimLight.position.set(-18, 18, -18);
    this.scene.add(this.rimLight);

    // Luz cenital cálida suave dedicada a garantizar la máxima legibilidad del tablero en todos los mundos
    const boardFillLight = new THREE.PointLight(0xfff4df, 36, 46, 1.35);
    boardFillLight.position.set(0, 14.5, 0);
    this.scene.add(boardFillLight);
  }

  private buildBoard() {
    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.boardDisposables.add(item);
      return item;
    };

    const boardTex = track(createParchisBoardTexture(this.maxAnisotropy));
    const shadowTex = track(createContactShadowTexture());

    // Sombra suave de contacto entre la base del tablero y la mesa (y = TABLE_TOP_Y + 0.012)
    const contactGeo = track(
      new THREE.PlaneGeometry(BOARD_FRAME_HALF * 2.28, BOARD_FRAME_HALF * 2.28),
    );
    const contactMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    const contactShadow = new THREE.Mesh(contactGeo, contactMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = TABLE_TOP_Y + 0.012;
    this.boardGroup.add(contactShadow);

    // Base sólida de madera noble apoyada desde TABLE_TOP_Y (-0.65) hasta y = 0.0
    const frameGeo = track(
      new THREE.BoxGeometry(
        BOARD_FRAME_HALF * 2,
        BOARD_BASE_HEIGHT,
        BOARD_FRAME_HALF * 2,
      ),
    );
    const frameMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x3b2213,
        roughness: 0.62,
        metalness: 0.08,
      }),
    );
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.y = TABLE_TOP_Y + BOARD_BASE_HEIGHT / 2; // centro en -0.325, cara superior en 0.0
    frame.castShadow = true;
    frame.receiveShadow = true;
    this.boardGroup.add(frame);

    // 4 Listones perimetrales de moldura dorada rodeando el tablero (SIN tapar nunca el centro)
    const trimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd4a446,
        metalness: 0.82,
        roughness: 0.26,
      }),
    );
    const stripThick = 0.24;
    const stripH = 0.1;
    const stripSpanLong = BOARD_PLAY_HALF * 2 + stripThick * 2;
    const stripNSGeo = track(new THREE.BoxGeometry(stripSpanLong, stripH, stripThick));
    const stripEWGeo = track(new THREE.BoxGeometry(stripThick, stripH, BOARD_PLAY_HALF * 2));
    const offsetEdge = BOARD_PLAY_HALF + stripThick / 2;

    const trimNorth = new THREE.Mesh(stripNSGeo, trimMat);
    trimNorth.position.set(0, stripH / 2, -offsetEdge);
    const trimSouth = new THREE.Mesh(stripNSGeo, trimMat);
    trimSouth.position.set(0, stripH / 2, offsetEdge);
    const trimEast = new THREE.Mesh(stripEWGeo, trimMat);
    trimEast.position.set(offsetEdge, stripH / 2, 0);
    const trimWest = new THREE.Mesh(stripEWGeo, trimMat);
    trimWest.position.set(-offsetEdge, stripH / 2, 0);
    this.boardGroup.add(trimNorth, trimSouth, trimEast, trimWest);

    // Superficie superior impresa del Parchís Español elevada claramente en BOARD_TOP_Y (0.04)
    const playGeo = track(new THREE.PlaneGeometry(BOARD_PLAY_HALF * 2, BOARD_PLAY_HALF * 2));
    const playMat = track(
      new THREE.MeshStandardMaterial({
        map: boardTex,
        roughness: 0.5,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const playMesh = new THREE.Mesh(playGeo, playMat);
    playMesh.rotation.x = -Math.PI / 2;
    playMesh.position.y = BOARD_TOP_Y;
    playMesh.receiveShadow = true;
    this.boardGroup.add(playMesh);
  }

  private buildDiceAndPhysics() {
    const faceValues = [3, 4, 1, 6, 2, 5];
    const dieGeo = new THREE.BoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE);
    this.dieDisposables.add(dieGeo);

    const dieMats = faceValues.map((val) => {
      const tex = createDieFaceTexture(val, this.maxAnisotropy);
      this.dieDisposables.add(tex);
      const m = new THREE.MeshPhysicalMaterial({
        map: tex,
        roughness: 0.22,
        metalness: 0.04,
        clearcoat: 0.75,
        clearcoatRoughness: 0.12,
      });
      this.dieDisposables.add(m);
      return m;
    });

    this.dieMesh = new THREE.Mesh(dieGeo, dieMats);
    this.dieMesh.castShadow = true;
    this.dieMesh.receiveShadow = true;
    this.dieMesh.position.set(0, BOARD_TOP_Y + DIE_HALF, 0);
    this.scene.add(this.dieMesh);

    this.dieBody = new CANNON.Body({
      mass: 1.25,
      material: this.physics.diceMat,
      shape: new CANNON.Box(new CANNON.Vec3(DIE_HALF, DIE_HALF, DIE_HALF)),
      linearDamping: 0.18,
      angularDamping: 0.18,
    });
    this.dieBody.position.set(0, BOARD_TOP_Y + DIE_HALF, 0);
    this.dieBody.addEventListener('collide', (ev: { contact: CANNON.ContactEquation }) => {
      if (this.disposed || !this.diceRolling) return;
      const impact = Math.abs(ev.contact.getImpactVelocityAlongNormal());
      if (impact > 1.2 && this.rollImpactSoundCooldown <= 0) {
        soundEngine.playDiceHit(Math.min(1, impact / 16));
        this.rollImpactSoundCooldown = 0.065;
      }
    });
    this.physics.world.addBody(this.dieBody);
  }

  private createBurstTexture(): THREE.CanvasTexture {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  public setEnvironment(envId: EnvironmentId) {
    if (this.envRig) {
      this.scene.remove(this.envRig.group);
      this.envRig.dispose();
      this.envRig = null;
    }
    this.envRig = createEnvironment(envId, this.maxAnisotropy, this.isSoftwareGl);
    this.scene.add(this.envRig.group);
    this.envRig.applyLighting(
      this.scene,
      this.keyLight,
      this.hemiLight,
      this.rimLight,
    );
  }

  public setCupStyle(cupStyle: CupStyleId) {
    if (this.diceCupRig) {
      this.cupRootGroup.remove(this.diceCupRig.group);
      this.diceCupRig.dispose();
      this.diceCupRig = null;
    }
    this.diceCupRig = createDiceCup(cupStyle, this.maxAnisotropy, this.isSoftwareGl);
    this.diceCupRig.setPlayerColor(this.currentTurnColor);
    this.cupRootGroup.add(this.diceCupRig.group);
  }

  public setPlayers(players: PlayerConfig[]) {
    this.companionsRig.setPlayers(players);
  }

  public setActiveTurnColor(color: PlayerColor) {
    this.currentTurnColor = color;
    this.companionsRig.setActiveTurnColor(color);
    this.diceCupRig?.setPlayerColor(color);
    if (this.cupPhase === 'idle' && !this.diceRolling) {
      this.updateCupSeatTransform(color);
    }
  }

  public setSeatColor(color: PlayerColor) {
    this.seatColor = color;
    this.setCameraPreset('overview');
  }

  private updateCupSeatTransform(color: PlayerColor) {
    const restY = TABLE_TOP_Y + 0.02;
    switch (color) {
      case 'yellow':
        this.cupAnchor.set(0, restY, 12.6);
        this.cupRestRotationY = Math.PI;
        break;
      case 'blue':
        this.cupAnchor.set(12.6, restY, 0);
        this.cupRestRotationY = -Math.PI / 2;
        break;
      case 'red':
        this.cupAnchor.set(0, restY, -12.6);
        this.cupRestRotationY = 0;
        break;
      case 'green':
        this.cupAnchor.set(-12.6, restY, 0);
        this.cupRestRotationY = Math.PI / 2;
        break;
    }
    this.cupRootGroup.position.copy(this.cupAnchor);
    this.cupRootGroup.rotation.set(0, this.cupRestRotationY, 0);
  }

  public setCameraPreset(preset: CameraPreset) {
    if (preset === 'overview') {
      const [x, y, z] = getOverviewCoords(this.seatColor);
      this.camTargetPos.set(x, y, z);
      this.camTargetLook.set(0, 0, 0);
    } else if (preset === 'top') {
      this.camTargetPos.set(0, 36, 3.6);
      this.camTargetLook.set(0, 0, 0);
    } else {
      this.camTargetPos.set(0, 12.5, 13.5);
      this.camTargetLook.set(0, 0.5, 0);
    }
    this.camLerpActive = true;
  }

  public setControlsEnabled(enabled: boolean) {
    this.controls.enabled = enabled;
  }

  public setTokenShape(shape: TokenShapeId) {
    if (this.currentShape === shape) return;
    this.currentShape = shape;
    const entries = Array.from(this.tokenMap.entries());
    for (const [key, vis] of entries) {
      this.tokensGroup.remove(vis.rig.group);
      for (const d of vis.rig.disposables) d.dispose();

      const newRig = createTokenModel(shape, vis.color, vis.id);
      newRig.group.position.copy(vis.rig.group.position);
      newRig.ring.visible = vis.rig.ring.visible;
      this.tokensGroup.add(newRig.group);

      this.tokenMap.set(key, {
        ...vis,
        rig: newRig,
      });
    }
  }

  public syncTokens(
    tokens: TokenState[],
    validMoves: ValidMove[],
    activeTokenId: number | null,
    getSlot: (t: TokenState) => { slotIndex: number; slotCount: number },
  ) {
    const seen = new Set<string>();
    const movableIds = new Set(validMoves.map((m) => m.tokenId));

    for (const tok of tokens) {
      const key = `${tok.color}:${tok.id}`;
      seen.add(key);
      const { slotIndex, slotCount } = getSlot(tok);
      const wp = getTokenWorldPos(tok.color, tok.id, tok.progress, slotIndex, slotCount);

      let vis = this.tokenMap.get(key);
      if (!vis) {
        const rig = createTokenModel(this.currentShape, tok.color, tok.id);
        rig.group.position.set(wp.x, BOARD_TOP_Y, wp.z);
        this.tokensGroup.add(rig.group);
        vis = {
          color: tok.color,
          id: tok.id,
          rig,
          targetPos: new THREE.Vector3(wp.x, BOARD_TOP_Y, wp.z),
          hopping: false,
        };
        this.tokenMap.set(key, vis);
      } else {
        vis.targetPos.set(wp.x, BOARD_TOP_Y, wp.z);
      }

      const isMovable =
        tok.color === this.currentTurnColor && movableIds.has(tok.id);
      vis.rig.ring.visible = isMovable;
      const ringMat = vis.rig.ring.material as THREE.MeshBasicMaterial;
      if (activeTokenId === tok.id && isMovable) {
        ringMat.opacity = 1.0;
        vis.rig.ring.scale.setScalar(1.18);
      } else {
        ringMat.opacity = 0.85;
        vis.rig.ring.scale.setScalar(1.0);
      }
    }

    for (const [key, vis] of this.tokenMap.entries()) {
      if (!seen.has(key)) {
        this.tokensGroup.remove(vis.rig.group);
        for (const d of vis.rig.disposables) d.dispose();
        this.tokenMap.delete(key);
      }
    }
  }

  public animateTokenPath(
    color: PlayerColor,
    tokenId: number,
    pathSteps: number[],
    slotsByStep: { slotIndex: number; slotCount: number }[],
    onComplete: () => void,
  ) {
    const key = `${color}:${tokenId}`;
    const vis = this.tokenMap.get(key);
    if (!vis || pathSteps.length === 0) {
      onComplete();
      return;
    }

    const waypoints: THREE.Vector3[] = [vis.rig.group.position.clone()];
    pathSteps.forEach((stepProgress, idx) => {
      const slot = slotsByStep[idx] ?? { slotIndex: 0, slotCount: 1 };
      const wp = getTokenWorldPos(
        color,
        tokenId,
        stepProgress,
        slot.slotIndex,
        slot.slotCount,
      );
      waypoints.push(new THREE.Vector3(wp.x, BOARD_TOP_Y, wp.z));
    });

    vis.hopping = true;
    const totalSteps = pathSteps.length;
    const segDuration = totalSteps > 12 ? 0.068 : totalSteps > 6 ? 0.092 : 0.12;

    this.activeHop = {
      color,
      tokenId,
      waypoints,
      currentSeg: 0,
      segTime: 0,
      segDuration,
      onComplete: () => {
        const v = this.tokenMap.get(key);
        if (v) v.hopping = false;
        onComplete();
      },
    };
    soundEngine.playTokenHop(0);
  }

  public triggerCaptureBurst(x: number, z: number, victimColor: PlayerColor) {
    soundEngine.playCapture();
    soundEngine.playCaptureReaction();
    const meta = PLAYER_COLORS_META[victimColor];
    this.spawnBurst(x, BOARD_TOP_Y + 0.55, z, meta.accentHex, 34, 6.2);
    this.spawnShockwave(x, BOARD_TOP_Y + 0.04, z, meta.accentHex, 3.8);
    this.companionsRig.triggerReaction('capture', this.currentTurnColor, victimColor);
    this.envRig?.triggerPulse('capture');
  }

  public triggerGoalBurst(x: number, z: number, color: PlayerColor) {
    soundEngine.playGoalReached();
    const meta = PLAYER_COLORS_META[color];
    this.spawnBurst(x, BOARD_TOP_Y + 0.7, z, meta.accentHex, 42, 7.5);
    this.spawnShockwave(x, BOARD_TOP_Y + 0.06, z, '#facc15', 4.4);
    this.companionsRig.triggerReaction('goal', color);
    this.envRig?.triggerPulse('goal');
  }

  public triggerCompanionReaction(
    type: CompanionReactionType,
    actorColor?: PlayerColor,
    victimColor?: PlayerColor,
  ) {
    this.companionsRig.triggerReaction(type, actorColor, victimColor);
    if (type === 'five' || type === 'six') {
      this.envRig?.triggerPulse(type);
    }
  }

  // ── Lanzamiento del cubilete (bots o clic directo) ──────────────────────
  public triggerDiceRoll(auraHex?: string, preferFive = false) {
    if (this.diceRolling || this.cupPhase !== 'idle') return;
    this.manualAuraHex = auraHex ?? PLAYER_COLORS_META[this.currentTurnColor].accentHex;
    this.cupPreferFive = preferFive;
    this.updateCupSeatTransform(this.currentTurnColor);

    this.cupPhase = 'shaking';
    this.cupAnimTime = 0;
    this.cupThrowTarget.set(
      (Math.random() - 0.5) * 2.4,
      0,
      (Math.random() - 0.5) * 2.4,
    );
    this.companionsRig.setThrowingState(this.currentTurnColor, 'shaking', 0.85);
    this.companionsRig.setLookTarget(0, 0.8, 0);
    this.diceCupRig?.setChargeIntensity(0.7, this.manualAuraHex);
    soundEngine.playCupShake();
  }

  // ── Carga manual manteniendo pulsado el botón o la barra espaciadora ─────
  public beginManualCharge(auraHex: string) {
    if (this.diceRolling || this.cupPhase !== 'idle') return;
    this.manualAuraHex = auraHex;
    this.manualCharge = 0.14;
    this.chargeTickCooldown = 0;
    this.updateCupSeatTransform(this.currentTurnColor);
    this.cupPhase = 'charging';
    this.cupAnimTime = 0;
    this.companionsRig.setThrowingState(this.currentTurnColor, 'charging', 0.25);
    this.diceCupRig?.setChargeIntensity(0.25, auraHex);
    soundEngine.playChargeTick(0.2);
  }

  public updateManualCharge(deltaY: number) {
    if (this.cupPhase !== 'charging') return;
    const boost = Math.max(0.015, Math.min(0.18, Math.abs(deltaY) * 0.0028));
    this.manualCharge = Math.min(1, this.manualCharge + boost);
    this.companionsRig.setThrowingState(
      this.currentTurnColor,
      'charging',
      this.manualCharge,
    );
    this.diceCupRig?.setChargeIntensity(this.manualCharge, this.manualAuraHex);
    if (this.chargeTickCooldown <= 0) {
      soundEngine.playChargeTick(this.manualCharge);
      this.chargeTickCooldown = 0.11;
    }
  }

  public releaseChargedRoll(preferFive = false) {
    if (this.cupPhase !== 'charging') return;
    const power = 0.45 + this.manualCharge * 0.65;
    this.cupPreferFive = preferFive;
    this.cupThrowTarget.set(
      (Math.random() - 0.5) * 2.2,
      0,
      (Math.random() - 0.5) * 2.2,
    );
    this.releaseDieFromCup(power, preferFive);
  }

  public cancelManualCharge() {
    if (this.cupPhase !== 'charging') return;
    this.cupPhase = 'idle';
    this.manualCharge = 0;
    this.diceCupRig?.setChargeIntensity(0, this.manualAuraHex);
    this.companionsRig.setThrowingState(this.currentTurnColor, 'idle', 0);
    this.updateCupSeatTransform(this.currentTurnColor);
  }

  /** Simulación previa en Cannon-es para leer cara final y momento del primer impacto */
  private predictRollTrajectory(
    initPos: CANNON.Vec3,
    initVel: CANNON.Vec3,
    initAngVel: CANNON.Vec3,
    initQuat: CANNON.Quaternion,
  ): { predictedRoll: number; firstImpactTime: number } {
    const sim = createPhysicsWorldSetup();
    const simDie = new CANNON.Body({
      mass: 1.25,
      material: sim.diceMat,
      shape: new CANNON.Box(new CANNON.Vec3(DIE_HALF, DIE_HALF, DIE_HALF)),
      linearDamping: 0.18,
      angularDamping: 0.18,
    });
    simDie.position.copy(initPos);
    simDie.velocity.copy(initVel);
    simDie.angularVelocity.copy(initAngVel);
    simDie.quaternion.copy(initQuat);

    let firstImpactTime = -1;
    const step = 1 / 120;
    const restY = BOARD_TOP_Y + DIE_HALF;
    for (let i = 0; i < 420; i++) {
      sim.world.step(step);
      const t = (i + 1) * step;
      if (firstImpactTime < 0 && simDie.position.y <= restY + 0.08) {
        firstImpactTime = t;
      }
      if (
        t > 0.45 &&
        simDie.velocity.length() < 0.08 &&
        simDie.angularVelocity.length() < 0.12 &&
        simDie.position.y < restY + 0.15
      ) {
        break;
      }
    }

    _tmpQuat.set(
      simDie.quaternion.x,
      simDie.quaternion.y,
      simDie.quaternion.z,
      simDie.quaternion.w,
    );
    return {
      predictedRoll: readTopDieFace(_tmpQuat),
      firstImpactTime,
    };
  }

  private releaseDieFromCup(power: number, preferFive = false) {
    this.cupPhase = 'released';
    this.cupAnimTime = 0;
    this.diceCupRig?.setChargeIntensity(0, this.manualAuraHex);
    this.companionsRig.setThrowingState(this.currentTurnColor, 'released', power);

    const startPos = new CANNON.Vec3(
      this.cupAnchor.x * 0.44,
      4.5 + power * 1.1,
      this.cupAnchor.z * 0.44,
    );
    _tmpVecB.set(
      this.cupThrowTarget.x - startPos.x,
      0,
      this.cupThrowTarget.z - startPos.z,
    );
    const dist = Math.max(2.0, _tmpVecB.length());
    _tmpVecB.normalize();

    const speed = Math.min(11.5, dist * (1.2 + power * 0.45));
    const initVel = new CANNON.Vec3(
      _tmpVecB.x * speed + (Math.random() - 0.5) * 1.8,
      2.2 + power * 2.2,
      _tmpVecB.z * speed + (Math.random() - 0.5) * 1.8,
    );
    const initAngVel = new CANNON.Vec3(
      (Math.random() - 0.5) * 26 + 9,
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 26 - 9,
    );

    const euler = new THREE.Euler(
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2,
    );
    const initQuatThree = new THREE.Quaternion().setFromEuler(euler);
    let initQuat = new CANNON.Quaternion(
      initQuatThree.x,
      initQuatThree.y,
      initQuatThree.z,
      initQuatThree.w,
    );

    let { predictedRoll, firstImpactTime } = this.predictRollTrajectory(
      startPos,
      initVel,
      initAngVel,
      initQuat,
    );

    if (preferFive && predictedRoll !== 5) {
      const winnerFace = DIE_FACE_NORMALS.find((f) => f.value === predictedRoll);
      const fiveFace = DIE_FACE_NORMALS.find((f) => f.value === 5);
      if (winnerFace && fiveFace) {
        const qFix = new THREE.Quaternion();
        if (predictedRoll === 2) {
          qFix.setFromAxisAngle(_upVec, Math.PI);
        } else {
          qFix.setFromUnitVectors(fiveFace.local, winnerFace.local);
        }
        initQuatThree.multiply(qFix);
        initQuat = new CANNON.Quaternion(
          initQuatThree.x,
          initQuatThree.y,
          initQuatThree.z,
          initQuatThree.w,
        );
        const rerun = this.predictRollTrajectory(
          startPos,
          initVel,
          initAngVel,
          initQuat,
        );
        predictedRoll = rerun.predictedRoll;
        firstImpactTime = rerun.firstImpactTime;
      }
    }

    this.dieBody.position.copy(startPos);
    this.dieBody.velocity.copy(initVel);
    this.dieBody.angularVelocity.copy(initAngVel);
    this.dieBody.quaternion.copy(initQuat);

    this.diceRolling = true;
    this.diceElapsed = 0;
    this.diceSettleTime = 0;
    this.diceTimeScale = 1.0;
    this.slowMoRemaining = 0;
    this.slowMoTriggered = false;
    this.slowMoScheduledTime =
      (predictedRoll === 5 || predictedRoll === 6) && firstImpactTime > 0.08
        ? Math.max(0.05, firstImpactTime - 0.05)
        : -1;
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    hexColor: string,
    count: number,
    speed: number,
  ) {
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2;
      const r = (0.3 + Math.random() * 0.7) * speed;
      vel[i * 3] = Math.cos(a) * r;
      vel[i * 3 + 1] = 2.6 + Math.random() * speed * 0.85;
      vel[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(hexColor),
      size: 0.42,
      map: this.burstTex,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.particleBursts.push({ points, velocities: vel, age: 0, maxAge: 0.85 });
  }

  private spawnShockwave(
    x: number,
    y: number,
    z: number,
    hexColor: string,
    maxScale: number,
  ) {
    const geo = new THREE.RingGeometry(0.45, 0.7, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hexColor),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, mat, age: 0, maxAge: 0.55, maxScale });
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 8) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayNdc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(_rayNdc, this.camera);

    const hitTargets: THREE.Object3D[] = [];
    for (const vis of this.tokenMap.values()) {
      hitTargets.push(vis.rig.hitMesh);
    }
    const tokenHits = this.raycaster.intersectObjects(hitTargets, false);
    if (tokenHits.length > 0) {
      const ud = tokenHits[0].object.userData as {
        tokenColor?: PlayerColor;
        tokenId?: number;
      };
      if (ud.tokenColor && typeof ud.tokenId === 'number') {
        this.callbacks.onTokenClick(ud.tokenColor, ud.tokenId);
        return;
      }
    }

    if (this.callbacks.onDiceClick) {
      const cupHits = this.raycaster.intersectObject(this.cupRootGroup, true);
      const dieHits = this.raycaster.intersectObject(this.dieMesh, false);
      if (cupHits.length > 0 || dieHits.length > 0) {
        this.callbacks.onDiceClick();
      }
    }
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.softwareTimerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.softwareTimerId = window.setTimeout(cb, 80);
      }
    };
    this.softwareTimerId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const rawDelta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.chargeTickCooldown > 0) {
      this.chargeTickCooldown -= rawDelta;
    }

    // 1. Transición suave de cámara cuando se cambia de preset o asiento
    if (this.camLerpActive) {
      const alpha = 1 - Math.exp(-5.5 * rawDelta);
      this.camera.position.lerp(this.camTargetPos, alpha);
      this.controls.target.lerp(this.camTargetLook, alpha);
      if (
        this.camera.position.distanceTo(this.camTargetPos) < 0.08 &&
        this.controls.target.distanceTo(this.camTargetLook) < 0.05
      ) {
        this.camLerpActive = false;
      }
    }
    this.controls.update();

    // 2. Animación del cubilete (carga manual, agitado de bots 0.88s y volcado)
    if (this.cupPhase === 'charging') {
      this.cupAnimTime += rawDelta;
      const shakeFreq = 18 + this.manualCharge * 22;
      const amp = 0.08 + this.manualCharge * 0.22;
      this.cupRootGroup.position.set(
        this.cupAnchor.x + Math.sin(this.cupAnimTime * shakeFreq) * amp,
        this.cupAnchor.y + 1.4 + Math.abs(Math.cos(this.cupAnimTime * shakeFreq * 0.8)) * 0.35,
        this.cupAnchor.z + Math.cos(this.cupAnimTime * shakeFreq * 0.9) * amp,
      );
      this.cupRootGroup.rotation.set(
        Math.sin(this.cupAnimTime * 14) * (0.14 + this.manualCharge * 0.22),
        this.cupRestRotationY,
        Math.cos(this.cupAnimTime * 16) * (0.14 + this.manualCharge * 0.22),
      );
    } else if (this.cupPhase === 'shaking') {
      this.cupAnimTime += rawDelta;
      const shakeDur = 0.88;
      const p = Math.min(1, this.cupAnimTime / shakeDur);
      const lift = Math.sin(p * Math.PI * 0.65) * 2.1;
      this.cupRootGroup.position.set(
        this.cupAnchor.x + Math.sin(this.cupAnimTime * 26) * 0.35,
        this.cupAnchor.y + 1.1 + lift,
        this.cupAnchor.z + Math.cos(this.cupAnimTime * 22) * 0.35,
      );
      this.cupRootGroup.rotation.set(
        Math.sin(this.cupAnimTime * 24) * 0.36,
        this.cupRestRotationY,
        Math.cos(this.cupAnimTime * 20) * 0.32,
      );
      if (p >= 1) {
        this.releaseDieFromCup(0.82, this.cupPreferFive);
      }
    } else if (this.cupPhase === 'released') {
      this.cupAnimTime += rawDelta;
      const t = Math.min(1, this.cupAnimTime / 0.55);
      if (t < 0.45) {
        const tilt = (t / 0.45) * 1.15;
        this.cupRootGroup.position.set(
          THREE.MathUtils.lerp(this.cupAnchor.x, this.cupAnchor.x * 0.58, t / 0.45),
          THREE.MathUtils.lerp(this.cupAnchor.y + 1.8, this.cupAnchor.y + 3.6, t / 0.45),
          THREE.MathUtils.lerp(this.cupAnchor.z, this.cupAnchor.z * 0.58, t / 0.45),
        );
        _tmpVecA.set(-this.cupAnchor.x, 0, -this.cupAnchor.z).normalize();
        this.cupRootGroup.rotation.x = _tmpVecA.z * tilt;
        this.cupRootGroup.rotation.z = -_tmpVecA.x * tilt;
      } else {
        const ret = (t - 0.45) / 0.55;
        this.cupRootGroup.position.lerp(this.cupAnchor, ret);
        this.cupRootGroup.rotation.x = THREE.MathUtils.lerp(this.cupRootGroup.rotation.x, 0, ret);
        this.cupRootGroup.rotation.z = THREE.MathUtils.lerp(this.cupRootGroup.rotation.z, 0, ret);
      }
      if (t >= 1) {
        this.cupPhase = 'idle';
        this.updateCupSeatTransform(this.currentTurnColor);
        this.companionsRig.setThrowingState(this.currentTurnColor, 'idle', 0);
      }
    }

    // 3. Física del dado en Cannon-es
    if (this.diceRolling) {
      if (this.rollImpactSoundCooldown > 0) {
        this.rollImpactSoundCooldown -= rawDelta;
      }

      this.diceElapsed += rawDelta;
      if (
        !this.slowMoTriggered &&
        this.slowMoScheduledTime >= 0 &&
        this.diceElapsed >= this.slowMoScheduledTime
      ) {
        this.slowMoTriggered = true;
        this.slowMoRemaining = 0.24;
        this.diceTimeScale = 0.36;
        soundEngine.playDramaticSlowMoImpact();
        this.spawnShockwave(
          this.dieBody.position.x,
          BOARD_TOP_Y + 0.04,
          this.dieBody.position.z,
          '#facc15',
          2.6,
        );
      }

      if (this.slowMoRemaining > 0) {
        this.slowMoRemaining -= rawDelta;
        if (this.slowMoRemaining <= 0) {
          this.diceTimeScale = 1.0;
        }
      }

      this.physics.world.step(1 / 120, rawDelta * this.diceTimeScale, 6);
      this.dieMesh.position.set(
        this.dieBody.position.x,
        this.dieBody.position.y,
        this.dieBody.position.z,
      );
      this.dieMesh.quaternion.set(
        this.dieBody.quaternion.x,
        this.dieBody.quaternion.y,
        this.dieBody.quaternion.z,
        this.dieBody.quaternion.w,
      );
      this.companionsRig.setLookTarget(
        this.dieMesh.position.x,
        this.dieMesh.position.y,
        this.dieMesh.position.z,
      );

      const linSpeed = this.dieBody.velocity.length();
      const angSpeed = this.dieBody.angularVelocity.length();
      const restY = BOARD_TOP_Y + DIE_HALF;
      if (
        this.diceElapsed > 0.55 &&
        linSpeed < 0.11 &&
        angSpeed < 0.16 &&
        this.dieBody.position.y < restY + 0.15
      ) {
        this.diceSettleTime += rawDelta;
      } else {
        this.diceSettleTime = 0;
      }

      if (this.diceSettleTime > 0.16 || this.diceElapsed > 3.6) {
        this.diceRolling = false;
        this.diceTimeScale = 1.0;
        const result = readTopDieFace(this.dieMesh.quaternion);
        this.callbacks.onDiceResult(result);
      }
    }

    // 4. Animación de saltos de ficha casilla por casilla
    if (this.activeHop) {
      const hop = this.activeHop;
      const vis = this.tokenMap.get(`${hop.color}:${hop.tokenId}`);
      if (!vis) {
        const done = hop.onComplete;
        this.activeHop = null;
        done();
      } else {
        hop.segTime += rawDelta;
        const t = Math.min(1, hop.segTime / hop.segDuration);
        const p0 = hop.waypoints[hop.currentSeg];
        const p1 = hop.waypoints[hop.currentSeg + 1];

        vis.rig.group.position.x = THREE.MathUtils.lerp(p0.x, p1.x, t);
        vis.rig.group.position.z = THREE.MathUtils.lerp(p0.z, p1.z, t);
        vis.rig.group.position.y = BOARD_TOP_Y + Math.sin(t * Math.PI) * 0.72;

        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        if (Math.hypot(dx, dz) > 0.05) {
          vis.rig.bodyTiltGroup.rotation.y = Math.atan2(dx, dz);
        }

        if (vis.rig.wingL && vis.rig.wingR) {
          const flap = Math.sin(elapsed * 22) * 0.42;
          vis.rig.wingL.rotation.z = -0.35 + flap;
          vis.rig.wingR.rotation.z = 0.35 - flap;
        }

        this.companionsRig.setLookTarget(
          vis.rig.group.position.x,
          0.6,
          vis.rig.group.position.z,
        );

        if (t >= 1) {
          hop.currentSeg++;
          hop.segTime = 0;
          if (hop.currentSeg >= hop.waypoints.length - 1) {
            vis.rig.group.position.y = BOARD_TOP_Y;
            const done = hop.onComplete;
            this.activeHop = null;
            done();
          } else {
            soundEngine.playTokenHop(hop.currentSeg);
          }
        }
      }
    }

    // 5. Suavizado posicional de las fichas restantes
    for (const vis of this.tokenMap.values()) {
      if (!vis.hopping) {
        vis.rig.group.position.x = THREE.MathUtils.damp(
          vis.rig.group.position.x,
          vis.targetPos.x,
          10,
          rawDelta,
        );
        vis.rig.group.position.z = THREE.MathUtils.damp(
          vis.rig.group.position.z,
          vis.targetPos.z,
          10,
          rawDelta,
        );
        vis.rig.group.position.y = THREE.MathUtils.damp(
          vis.rig.group.position.y,
          BOARD_TOP_Y,
          10,
          rawDelta,
        );
      }
      if (vis.rig.ring.visible) {
        const pulse = 1 + Math.sin(elapsed * 6.5) * 0.08;
        vis.rig.ring.scale.setScalar(pulse);
      }
      if (!vis.hopping && vis.rig.wingL && vis.rig.wingR) {
        const idleFlap = Math.sin(elapsed * 2.8 + vis.id) * 0.08;
        vis.rig.wingL.rotation.z = -0.34 + idleFlap;
        vis.rig.wingR.rotation.z = 0.34 - idleFlap;
      }
    }

    // 6. Partículas de captura / meta y ondas expansivas
    for (let i = this.particleBursts.length - 1; i >= 0; i--) {
      const b = this.particleBursts[i];
      b.age += rawDelta;
      if (b.age >= b.maxAge) {
        this.scene.remove(b.points);
        b.points.geometry.dispose();
        (b.points.material as THREE.Material).dispose();
        this.particleBursts.splice(i, 1);
        continue;
      }
      const attr = b.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let j = 0; j < attr.count; j++) {
        b.velocities[j * 3 + 1] -= 14 * rawDelta;
        attr.setXYZ(
          j,
          attr.getX(j) + b.velocities[j * 3] * rawDelta,
          Math.max(BOARD_TOP_Y + 0.04, attr.getY(j) + b.velocities[j * 3 + 1] * rawDelta),
          attr.getZ(j) + b.velocities[j * 3 + 2] * rawDelta,
        );
      }
      attr.needsUpdate = true;
      (b.points.material as THREE.PointsMaterial).opacity = 1 - b.age / b.maxAge;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.age += rawDelta;
      const p = s.age / s.maxAge;
      if (p >= 1) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mat.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      s.mesh.scale.setScalar(1 + p * s.maxScale);
      s.mat.opacity = 0.9 * (1 - p);
    }

    // 7. Entorno 360° y personajes humanos en mesa
    this.envRig?.update(elapsed, rawDelta);
    this.companionsRig.update(elapsed, rawDelta);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.softwareTimerId);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('resize', this.handleResize);
    this.controls.removeEventListener('start', this.handleControlsStart);

    this.envRig?.dispose();
    this.companionsRig.dispose();
    this.diceCupRig?.dispose();

    for (const d of this.boardDisposables) d.dispose();
    this.boardDisposables.clear();
    for (const d of this.dieDisposables) d.dispose();
    this.dieDisposables.clear();
    for (const vis of this.tokenMap.values()) {
      for (const d of vis.rig.disposables) d.dispose();
    }
    this.tokenMap.clear();
    this.burstTex.dispose();

    for (const b of this.particleBursts) {
      b.points.geometry.dispose();
      (b.points.material as THREE.Material).dispose();
    }
    this.particleBursts = [];
    for (const s of this.shockwaves) {
      s.mesh.geometry.dispose();
      s.mat.dispose();
    }
    this.shockwaves = [];

    if (this.envMapRT) {
      this.scene.environment = null;
      this.envMapRT.dispose();
      this.envMapRT = null;
    }

    this.controls.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
