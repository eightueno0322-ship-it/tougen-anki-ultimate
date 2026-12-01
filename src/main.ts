import * as THREE from "three";
import { SceneController } from "./core/SceneController";

// ==========================================
// 1. キャラクター & 血蝕解放 & 暴走・炎鬼定義
// ==========================================
interface CharacterSpec {
  id: string;
  name: string;
  role: string;
  color: number;
  accentColor: number;
  emissiveColor: number;
  maxHp: number;
  speed: number;
  attackPower: number;
  bloodArtName: string;
  bloodArtDesc: string;
  rageArtName: string;
  rageArtDesc: string;
}

const CHARACTERS: CharacterSpec[] = [
  {
    id: "ichinose",
    name: "一ノ瀬 四季",
    role: "主人公・桃太郎機関適性者",
    color: 0xff3b5c,
    accentColor: 0xff9eb0,
    emissiveColor: 0x660818,
    maxHp: 135,
    speed: 9.2,
    attackPower: 18,
    bloodArtName: "紅蓮血刃・真紅連撃",
    bloodArtDesc: "血を高速刃化して前方の敵を連続斬撃し、高威力の血弾を放つ。",
    rageArtName: "暴走：紅鬼の逆鱗",
    rageArtDesc: "理性を削り攻撃速度・移動速度・斬撃威力が爆発的に上昇する。"
  },
  {
    id: "mudano",
    name: "無陀野 無人",
    role: "羅刹学園 教官",
    color: 0x3b82f6,
    accentColor: 0x93c5fd,
    emissiveColor: 0x0f2557,
    maxHp: 145,
    speed: 9.5,
    attackPower: 21,
    bloodArtName: "蒼穹血槍・貫穿絶閃",
    bloodArtDesc: "血を鋭利な槍穂に変え、直線上の敵を高速で貫く一撃を放つ。",
    rageArtName: "暴走：深淵の冷徹鬼",
    rageArtDesc: "会心率と機動力が極限まで高まり、残像を伴う連撃を繰り出す。"
  },
  {
    id: "jin",
    name: "皇后崎 迅",
    role: "鬼の力に目覚めた少年",
    color: 0xf97316,
    accentColor: 0xfdba74,
    emissiveColor: 0x5c2204,
    maxHp: 140,
    speed: 9.8,
    attackPower: 20,
    bloodArtName: "業火血渦・焦熱乱舞",
    bloodArtDesc: "燃える血の渦を纏って突進し、周囲の敵を焼き払う。",
    rageArtName: "暴走：劫火の鬼神",
    rageArtDesc: "炎鬼の灼熱が全身を包み、攻撃範囲と炎上ダメージが激増する。"
  },
  {
    id: "homare",
    name: "屏風ヶ浦 帆稀",
    role: "羅刹学園 生徒",
    color: 0xa855f7,
    accentColor: 0xd8b4fe,
    emissiveColor: 0x3b0d66,
    maxHp: 125,
    speed: 9.4,
    attackPower: 17,
    bloodArtName: "紫電血華・追尾斬撃",
    bloodArtDesc: "紫の血華を展開し、狙いを定めた敵へ複数の血刃を飛ばす。",
    rageArtName: "暴走：紫闇の鬼姫",
    rageArtDesc: "高速ステップと連続血刃で戦場を翻弄する狂気のモード。"
  }
];

// ==========================================
// 2. ストーリーエピソード（全4章）
// ==========================================
interface StoryEpisode {
  chapter: string;
  title: string;
  subtitle: string;
  stageTheme: "academy" | "crimson_forest" | "hellfire_ruins" | "oni_sanctum";
  playerCharId: string;
  enemyCharId: string;
  enemyNameOverride?: string;
  enemyScale?: number;
  enemyHpMultiplier?: number;
  introLines: string[];
  victoryLines: string[];
}

const STORY_EPISODES: StoryEpisode[] = [
  {
    chapter: "第1章",
    title: "羅刹学園の洗礼",
    subtitle: "血の力と誇りを問う最初の試練",
    stageTheme: "academy",
    playerCharId: "ichinose",
    enemyCharId: "mudano",
    enemyNameOverride: "無陀野 無人（教官試験）",
    enemyScale: 1.05,
    enemyHpMultiplier: 1.0,
    introLines: [
      "「血を操る覚悟があるなら、手加減はしない。」",
      "羅刹学園の中庭に緊張が走る。四季は紅い血の刃を握りしめた。"
    ],
    victoryLines: [
      "「……悪くない。だが、本当の戦いはここからだ。」",
      "試練を乗り越えた四季の胸に、新たな覚悟が灯る。"
    ]
  },
  {
    chapter: "第2章",
    title: "紅蓮の森の追撃者",
    subtitle: "闇に潜む鬼気と交錯する刃",
    stageTheme: "crimson_forest",
    playerCharId: "ichinose",
    enemyCharId: "homare",
    enemyNameOverride: "屏風ヶ浦 帆稀（紅林の影）",
    enemyScale: 1.05,
    enemyHpMultiplier: 1.15,
    introLines: [
      "「紫の血華が咲くとき、逃げ場なんてどこにもないわ。」",
      "紅く染まる森で、素早い斬撃と血刃が交差する。"
    ],
    victoryLines: [
      "「やるじゃない……その血の熱、本物みたいね。」",
      "森の霧が晴れ、次の戦場への道が開かれた。"
    ]
  },
  {
    chapter: "第3章",
    title: "劫火の炎鬼・覚醒",
    subtitle: "燃え盛る業火と暴走の衝動",
    stageTheme: "hellfire_ruins",
    playerCharId: "jin",
    enemyCharId: "ichinose",
    enemyNameOverride: "暴走・紅鬼の四季",
    enemyScale: 1.18,
    enemyHpMultiplier: 1.3,
    introLines: [
      "「抑えきれない衝動が、血を沸騰させる……！」",
      "灼熱の廃墟で、皇后崎 迅と暴走する鬼の力が激突する。"
    ],
    victoryLines: [
      "「炎も血も……俺がねじ伏せる！」",
      "業火の残響の中、迅は己の力を完全に掌握した。"
    ]
  },
  {
    chapter: "最終章",
    title: "鬼神降臨・血蝕の極致",
    subtitle: "すべてを超越する真紅の決戦",
    stageTheme: "oni_sanctum",
    playerCharId: "ichinose",
    enemyCharId: "jin",
    enemyNameOverride: "炎鬼・皇后崎 迅（完全覚醒）",
    enemyScale: 1.28,
    enemyHpMultiplier: 1.5,
    introLines: [
      "「来い、四季！お前の血蝕解放、その限界を見せてみろ！」",
      "聖域の玉座前で、二人の鬼が全力を解放する最終決戦が始まる。"
    ],
    victoryLines: [
      "「……見事だ。お前こそが、この血の運命を切り拓く者だ。」",
      "紅と炎が交わった果てに、新たな伝説が刻まれた。"
    ]
  }
];

// ==========================================
// 3. セーブデータ & キャリア実績
// ==========================================
const SAVE_STORAGE_KEY = "tougen_anki_ultimate_save_v1";

interface SaveData {
  version: number;
  selectedPlayerId: string;
  selectedEnemyId: string;
  selectedEpisodeIndex: number;
  selectedDifficulty: "normal" | "hard" | "oni";
  selectedRageVariant: "none" | "berserk" | "enki";
  wins: number;
  losses: number;
  totalDamageDealt: number;
  clearedEpisodes: number[];
  unlockedTitles: string[];
  updatedAt: string;
}

function createDefaultSave(): SaveData {
  return {
    version: 1,
    selectedPlayerId: "ichinose",
    selectedEnemyId: "mudano",
    selectedEpisodeIndex: 0,
    selectedDifficulty: "normal",
    selectedRageVariant: "none",
    wins: 0,
    losses: 0,
    totalDamageDealt: 0,
    clearedEpisodes: [],
    unlockedTitles: ["羅刹の門出"],
    updatedAt: new Date().toISOString()
  };
}

function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const def = createDefaultSave();
    return {
      ...def,
      ...parsed,
      clearedEpisodes: Array.isArray(parsed.clearedEpisodes) ? parsed.clearedEpisodes : [],
      unlockedTitles:
        Array.isArray(parsed.unlockedTitles) && parsed.unlockedTitles.length > 0
          ? parsed.unlockedTitles
          : def.unlockedTitles
    };
  } catch {
    return createDefaultSave();
  }
}

function persistSaveData(data: SaveData): void {
  data.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ストレージ制限時は無視
  }
}

let saveData: SaveData = loadSaveData();

// ==========================================
// 4. Web Audio 効果音＆BGMシンセサイザー
// ==========================================
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  public audioEnabled = true;
  public bgmEnabled = true;

  public ensureContext(): AudioContext | null {
    if (!this.audioEnabled) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMasterMuted(muted: boolean): void {
    this.audioEnabled = !muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.audioEnabled ? 0.28 : 0, this.ctx.currentTime, 0.02);
    }
    if (!this.audioEnabled) {
      this.stopBgm();
    } else if (this.bgmEnabled) {
      this.startBgm();
    }
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (enabled && this.audioEnabled) {
      this.startBgm();
    } else {
      this.stopBgm();
    }
  }

  public playSlash(pitchMult = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.11);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1400 * pitchMult, now);
    filter.frequency.exponentialRampToValueAtTime(420 * pitchMult, now + 0.11);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  public playHit(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = heavy ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(heavy ? 160 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (heavy ? 0.22 : 0.12));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.5 : 0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.22 : 0.12));

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (heavy ? 0.23 : 0.13));
  }

  public playBloodArt(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const freqs = [220, 330, 440, 660];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(f, now + idx * 0.03);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.36);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, now + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.03);
      osc.stop(now + 0.4);
    });
  }

  public playRageRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = "sawtooth";
    osc2.type = "square";
    osc1.frequency.setValueAtTime(110, now);
    osc1.frequency.linearRampToValueAtTime(68, now + 0.55);
    osc2.frequency.setValueAtTime(114, now);
    osc2.frequency.linearRampToValueAtTime(64, now + 0.55);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.6);
    osc2.stop(now + 0.6);
  }

  public playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.09);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.24, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.35);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.36);
    });
  }

  public startBgm(): void {
    if (!this.bgmEnabled || !this.audioEnabled) return;
    if (this.bgmTimer !== null) return;

    const bassPattern = [110, 110, 130.81, 146.83, 164.81, 146.83, 130.81, 98];
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || !this.audioEnabled || !this.ctx || !this.masterGain) return;
      if (this.ctx.state !== "running") return;

      const now = this.ctx.currentTime;
      const freq = bassPattern[this.bgmStep % bassPattern.length];
      this.bgmStep++;

      const osc = this.ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.23);
    }, 260);
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

const soundEngine = new SoundEngine();

// ==========================================
// 5. Three.js シーン & ステージ構築
// ==========================================
const appRoot = document.body;
appRoot.style.margin = "0";
appRoot.style.padding = "0";
appRoot.style.overflow = "hidden";
appRoot.style.background = "#09060c";
appRoot.style.fontFamily = "'Hiragino Kaku Gothic ProN', 'Yu Gothic', 'Meiryo', sans-serif";
appRoot.style.userSelect = "none";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x120917);
scene.fog = new THREE.FogExp2(0x120917, 0.018);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 11.5, 16.5);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
appRoot.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xffb4c4, 0x1b1029, 0.9);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff0f5, 1.35);
dirLight.position.set(10, 20, 12);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 55;
const d = 18;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

const rimLight = new THREE.PointLight(0xff2a55, 2.2, 28);
rimLight.position.set(-8, 5, -8);
scene.add(rimLight);

const stageGroup = new THREE.Group();
scene.add(stageGroup);

const arenaRadius = 14.5;
let floorMesh: THREE.Mesh;
let ringMesh: THREE.Mesh;

function buildStage(theme: StoryEpisode["stageTheme"]): void {
  while (stageGroup.children.length > 0) {
    const child = stageGroup.children[0];
    stageGroup.remove(child);
  }

  let floorColor = 0x241933;
  let ringColor = 0xff3b5c;
  let bgColor = 0x120917;
  let pillarColor = 0x38254d;

  if (theme === "crimson_forest") {
    floorColor = 0x1a121e;
    ringColor = 0xd9264e;
    bgColor = 0x0d0710;
    pillarColor = 0x3b1525;
  } else if (theme === "hellfire_ruins") {
    floorColor = 0x291410;
    ringColor = 0xff6a1a;
    bgColor = 0x170906;
    pillarColor = 0x4a2014;
  } else if (theme === "oni_sanctum") {
    floorColor = 0x1e0d1c;
    ringColor = 0xff245e;
    bgColor = 0x11050f;
    pillarColor = 0x541838;
  }

  scene.background = new THREE.Color(bgColor);
  scene.fog = new THREE.FogExp2(bgColor, 0.017);

  const floorGeo = new THREE.CylinderGeometry(arenaRadius + 1.2, arenaRadius + 1.8, 1.2, 48);
  const floorMat = new THREE.MeshStandardMaterial({
    color: floorColor,
    roughness: 0.65,
    metalness: 0.25
  });
  floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.6;
  floorMesh.receiveShadow = true;
  stageGroup.add(floorMesh);

  const ringGeo = new THREE.RingGeometry(arenaRadius - 0.35, arenaRadius, 64);
  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    side: THREE.DoubleSide
  });
  ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.02;
  stageGroup.add(ringMesh);

  const pillarGeo = new THREE.BoxGeometry(1.1, 4.2, 1.1);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: pillarColor,
    roughness: 0.5,
    metalness: 0.3
  });
  const pillarCount = 8;
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(angle) * (arenaRadius + 0.8);
    const pz = Math.sin(angle) * (arenaRadius + 0.8);
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(px, 1.5, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    stageGroup.add(pillar);
  }
}

buildStage("academy");

// ==========================================
// 6. ファイターモデル & ステート管理
// ==========================================
interface Fighter {
  id: string;
  name: string;
  isPlayer: boolean;
  isAlly: boolean;
  spec: CharacterSpec;
  mesh: THREE.Group;
  bodyMesh: THREE.Mesh;
  headMesh: THREE.Mesh;
  hornLeft: THREE.Mesh;
  hornRight: THREE.Mesh;
  auraMesh: THREE.Mesh;
  weaponPivot: THREE.Group;
  hp: number;
  maxHp: number;
  bloodGauge: number;
  rageGauge: number;
  rageTimer: number;
  rageVariant: "none" | "berserk" | "enki";
  attackCooldown: number;
  dashCooldown: number;
  dashTimer: number;
  dashDir: THREE.Vector3;
  hurtTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  aiThinkTimer: number;
  aiMoveDir: THREE.Vector3;
  dead: boolean;
}

function createFighter(
  spec: CharacterSpec,
  isPlayer: boolean,
  isAlly: boolean,
  nameOverride?: string,
  scale = 1.0,
  hpMult = 1.0
): Fighter {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: spec.color,
    emissive: spec.emissiveColor,
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.2
  });
  const bodyMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.9, 8, 16), bodyMat);
  bodyMesh.position.y = 1.05;
  bodyMesh.castShadow = true;
  root.add(bodyMesh);

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffe0d6,
    roughness: 0.5
  });
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 16), headMat);
  headMesh.position.y = 2.02;
  headMesh.castShadow = true;
  root.add(headMesh);

  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0x990018,
    emissiveIntensity: 0.6
  });
  const hornGeo = new THREE.ConeGeometry(0.09, 0.36, 8);
  const hornLeft = new THREE.Mesh(hornGeo, hornMat);
  hornLeft.position.set(-0.18, 2.38, 0.05);
  hornLeft.rotation.z = 0.28;
  hornLeft.visible = false;
  root.add(hornLeft);

  const hornRight = new THREE.Mesh(hornGeo, hornMat);
  hornRight.position.set(0.18, 2.38, 0.05);
  hornRight.rotation.z = -0.28;
  hornRight.visible = false;
  root.add(hornRight);

  const auraGeo = new THREE.RingGeometry(0.65, 0.88, 32);
  const auraMat = new THREE.MeshBasicMaterial({
    color: spec.accentColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.35
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.rotation.x = -Math.PI / 2;
  auraMesh.position.y = 0.05;
  root.add(auraMesh);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.55, 1.25, 0.2);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    emissive: spec.color,
    emissiveIntensity: 0.6,
    metalness: 0.6,
    roughness: 0.2
  });
  const bladeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 1.35), bladeMat);
  bladeMesh.position.z = 0.65;
  bladeMesh.castShadow = true;
  weaponPivot.add(bladeMesh);
  root.add(weaponPivot);

  root.scale.setScalar(scale);
  scene.add(root);

  const maxHp = Math.round(spec.maxHp * hpMult);

  return {
    id: `${spec.id}_${Math.random().toString(36).slice(2, 7)}`,
    name: nameOverride || spec.name,
    isPlayer,
    isAlly,
    spec,
    mesh: root,
    bodyMesh,
    headMesh,
    hornLeft,
    hornRight,
    auraMesh,
    weaponPivot,
    hp: maxHp,
    maxHp,
    bloodGauge: 35,
    rageGauge: 25,
    rageTimer: 0,
    rageVariant: "none",
    attackCooldown: 0,
    dashCooldown: 0,
    dashTimer: 0,
    dashDir: new THREE.Vector3(),
    hurtTimer: 0,
    burnTimer: 0,
    burnTickTimer: 0,
    aiThinkTimer: 0,
    aiMoveDir: new THREE.Vector3(),
    dead: false
  };
}

// ==========================================
// 7. エフェクト（斬撃・血弾・パーティクル）
// ==========================================
interface Projectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  damage: number;
  fromPlayer: boolean;
  ownerId: string;
  life: number;
  burn: boolean;
}

interface SlashEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

const projectiles: Projectile[] = [];
const slashEffects: SlashEffect[] = [];
const particles: Particle[] = [];

function spawnParticles(origin: THREE.Vector3, color: number, count: number, speed = 6): void {
  const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(origin);
    m.position.y += 0.8 + Math.random() * 0.8;
    const angle = Math.random() * Math.PI * 2;
    const spd = (0.3 + Math.random() * 0.7) * speed;
    const vel = new THREE.Vector3(
      Math.cos(angle) * spd,
      2 + Math.random() * 4.5,
      Math.sin(angle) * spd
    );
    scene.add(m);
    particles.push({ mesh: m, vel, life: 0.45 + Math.random() * 0.25, maxLife: 0.7 });
  }
}

function spawnSlashArc(fighter: Fighter, scale = 1.0, color = 0xff3b5c): void {
  const geo = new THREE.RingGeometry(0.9 * scale, 1.85 * scale, 24, 1, -Math.PI * 0.45, Math.PI * 0.9);
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.copy(fighter.mesh.position);
  mesh.position.y = 1.15;
  mesh.rotation.z = -fighter.mesh.rotation.y + Math.PI / 2;
  scene.add(mesh);
  slashEffects.push({ mesh, life: 0.18, maxLife: 0.18 });
}

function spawnBloodProjectile(
  fighter: Fighter,
  dir: THREE.Vector3,
  damage: number,
  speed = 19,
  burn = false
): void {
  const geo = new THREE.SphereGeometry(burn ? 0.36 : 0.28, 12, 12);
  const mat = new THREE.MeshStandardMaterial({
    color: burn ? 0xff6a1a : fighter.spec.color,
    emissive: burn ? 0xff3300 : fighter.spec.emissiveColor,
    emissiveIntensity: 0.9
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(fighter.mesh.position);
  mesh.position.y = 1.25;
  mesh.position.addScaledVector(dir, 0.9);
  scene.add(mesh);

  const vel = dir.clone().normalize().multiplyScalar(speed);
  projectiles.push({
    mesh,
    vel,
    damage,
    fromPlayer: fighter.isPlayer,
    ownerId: fighter.id,
    life: 1.5,
    burn
  });
}

// ==========================================
// 8. ゲームモード & 対戦状態
// ==========================================
type GameMode = "story" | "versus" | "team3v3" | "online";

let currentMode: GameMode = "story";
let battleActive = false;
let matchResultShown = false;
let careerCommittedForMatch = false;
let matchDamageDealt = 0;

const matchStatsMap = new Map<string, { damage: number; hits: number }>();

let player!: Fighter;
let enemy!: Fighter;
let ally1: Fighter | null = null;
let ally2: Fighter | null = null;
let enemy2: Fighter | null = null;
let enemy3: Fighter | null = null;
let matchRoster: Fighter[] = [];

function clearAllFighters(): void {
  for (const f of matchRoster) {
    scene.remove(f.mesh);
  }
  matchRoster = [];
  ally1 = null;
  ally2 = null;
  enemy2 = null;
  enemy3 = null;
  matchStatsMap.clear();
  for (const p of projectiles) scene.remove(p.mesh);
  projectiles.length = 0;
  for (const s of slashEffects) scene.remove(s.mesh);
  slashEffects.length = 0;
  for (const pt of particles) scene.remove(pt.mesh);
  particles.length = 0;
}

function getDifficultyMultiplier(): { hp: number; atk: number; speed: number } {
  if (saveData.selectedDifficulty === "hard") {
    return { hp: 1.25, atk: 1.25, speed: 1.1 };
  }
  if (saveData.selectedDifficulty === "oni") {
    return { hp: 1.55, atk: 1.5, speed: 1.22 };
  }
  return { hp: 1.0, atk: 1.0, speed: 1.0 };
}

function findCharSpec(id: string): CharacterSpec {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}

// ==========================================
// 9. 通信対戦（BroadcastChannel + WebSocket ブリッジ）
// ==========================================
const localPeerId = "PEER_" + Math.random().toString(36).slice(2, 7).toUpperCase();
let currentRoomCode = "CRIMSON3V3";
let wsSocket: WebSocket | null = null;
let netChannel: BroadcastChannel | null = null;
let netConnected = false;

interface NetPacket {
  type: "hello" | "state" | "action" | "chat";
  peerId: string;
  roomCode: string;
  x?: number;
  z?: number;
  rotY?: number;
  hp?: number;
  actionName?: "slash" | "blood" | "rage" | "dash";
  text?: string;
}

let remoteGhostMesh: THREE.Group | null = null;

function ensureRemoteGhost(): THREE.Group {
  if (remoteGhostMesh) return remoteGhostMesh;
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.42, 0.85, 6, 12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
  );
  body.position.y = 1.0;
  g.add(body);
  scene.add(g);
  remoteGhostMesh = g;
  return g;
}

function broadcastNetPacket(pkt: Omit<NetPacket, "peerId" | "roomCode">): void {
  const full: NetPacket = {
    ...pkt,
    peerId: localPeerId,
    roomCode: currentRoomCode
  };
  if (netChannel) {
    netChannel.postMessage(full);
  }
  if (wsSocket && wsSocket.readyState === WebSocket.OPEN) {
    try {
      wsSocket.send(JSON.stringify(full));
    } catch {
      // 送信エラーは無視
    }
  }
}

function handleIncomingNetPacket(pkt: NetPacket): void {
  if (!pkt || pkt.peerId === localPeerId) return;
  if (pkt.roomCode && pkt.roomCode !== currentRoomCode) return;

  netConnected = true;
  updateNetStatusBadge();

  if (pkt.type === "state" && typeof pkt.x === "number" && typeof pkt.z === "number") {
    const ghost = ensureRemoteGhost();
    ghost.position.set(pkt.x, 0, pkt.z);
    if (typeof pkt.rotY === "number") {
      ghost.rotation.y = pkt.rotY;
    }
  } else if (pkt.type === "action" && pkt.actionName && enemy && !enemy.dead) {
    if (pkt.actionName === "slash") {
      performMeleeSlash(enemy);
    } else if (pkt.actionName === "blood") {
      performBloodArt(enemy);
    } else if (pkt.actionName === "rage") {
      activateRageMode(enemy, saveData.selectedRageVariant === "enki" ? "enki" : "berserk");
    } else if (pkt.actionName === "dash") {
      performDash(enemy);
    }
  } else if (pkt.type === "chat" && pkt.text) {
    pushBattleLog(`[通信:${pkt.peerId}] ${pkt.text}`);
  }
}

function setupBroadcastRoom(roomCode: string): void {
  if (netChannel) {
    netChannel.close();
    netChannel = null;
  }
  if (typeof BroadcastChannel !== "undefined") {
    netChannel = new BroadcastChannel(`tougen_room_${roomCode}`);
    netChannel.onmessage = (ev: MessageEvent<NetPacket>) => {
      handleIncomingNetPacket(ev.data);
    };
  }
  broadcastNetPacket({ type: "hello" });
}

function connectWebSocketRelay(url: string): void {
  if (wsSocket) {
    try {
      wsSocket.close();
    } catch {
      // 無視
    }
    wsSocket = null;
  }
  try {
    wsSocket = new WebSocket(url);
    wsSocket.onopen = () => {
      netConnected = true;
      updateNetStatusBadge();
      pushBattleLog(`WebSocket接続完了: ${url}`);
      broadcastNetPacket({ type: "hello" });
    };
    wsSocket.onmessage = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(String(ev.data)) as NetPacket;
        handleIncomingNetPacket(data);
      } catch {
        // JSON以外は無視
      }
    };
    wsSocket.onclose = () => {
      netConnected = false;
      updateNetStatusBadge();
    };
    wsSocket.onerror = () => {
      netConnected = false;
      updateNetStatusBadge();
    };
  } catch {
    pushBattleLog("WebSocket接続に失敗しました。");
  }
}

// ==========================================
// 10. UIオーバーレイ構築（コンパクトHUD & モード切替）
// ==========================================
const hudLayer = document.createElement("div");
hudLayer.style.cssText = `
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 10;
  color: #fff5f7;
`;
appRoot.appendChild(hudLayer);

// 上部コンパクトHUD
const topHud = document.createElement("div");
topHud.style.cssText = `
  position: absolute;
  top: 10px;
  left: 12px;
  right: 12px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  pointer-events: none;
`;
hudLayer.appendChild(topHud);

function createStatusCard(align: "left" | "right"): {
  card: HTMLDivElement;
  titleEl: HTMLDivElement;
  hpBar: HTMLDivElement;
  hpText: HTMLSpanElement;
  bloodBar: HTMLDivElement;
  rageBar: HTMLDivElement;
} {
  const card = document.createElement("div");
  card.style.cssText = `
    background: rgba(16, 8, 24, 0.78);
    border: 1px solid rgba(255, 75, 110, 0.35);
    border-radius: 8px;
    padding: 6px 10px;
    min-width: 175px;
    max-width: 240px;
    backdrop-filter: blur(6px);
    text-align: ${align};
  `;

  const titleEl = document.createElement("div");
  titleEl.style.cssText = `
    font-size: 12px;
    font-weight: 700;
    margin-bottom: 4px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  `;
  titleEl.textContent = "ファイター";
  card.appendChild(titleEl);

  const hpWrap = document.createElement("div");
  hpWrap.style.cssText = `
    position: relative;
    height: 10px;
    background: rgba(255, 255, 255, 0.12);
    border-radius: 5px;
    overflow: hidden;
    margin-bottom: 4px;
  `;
  const hpBar = document.createElement("div");
  hpBar.style.cssText = `
    height: 100%;
    width: 100%;
    background: linear-gradient(90deg, #ff2a55, #ff758f);
    transition: width 0.12s ease;
  `;
  const hpText = document.createElement("span");
  hpText.style.cssText = `
    position: absolute;
    inset: 0;
    font-size: 9px;
    line-height: 10px;
    text-align: center;
    font-weight: 700;
    text-shadow: 0 1px 2px #000;
  `;
  hpWrap.appendChild(hpBar);
  hpWrap.appendChild(hpText);
  card.appendChild(hpWrap);

  const gaugesRow = document.createElement("div");
  gaugesRow.style.cssText = `display: flex; gap: 5px; height: 5px;`;

  const bloodBg = document.createElement("div");
  bloodBg.style.cssText = `flex: 1; background: rgba(255,255,255,0.1); border-radius: 3px; overflow: hidden;`;
  const bloodBar = document.createElement("div");
  bloodBar.style.cssText = `height: 100%; width: 35%; background: #ff477e;`;
  bloodBg.appendChild(bloodBar);

  const rageBg = document.createElement("div");
  rageBg.style.cssText = `flex: 1; background: rgba(255,255,255,0.1); border-radius: 3px; overflow: hidden;`;
  const rageBar = document.createElement("div");
  rageBar.style.cssText = `height: 100%; width: 25%; background: #ff9e00;`;
  rageBg.appendChild(rageBar);

  gaugesRow.appendChild(bloodBg);
  gaugesRow.appendChild(rageBg);
  card.appendChild(gaugesRow);

  return { card, titleEl, hpBar, hpText, bloodBar, rageBar };
}

const playerHud = createStatusCard("left");
const enemyHud = createStatusCard("right");
topHud.appendChild(playerHud.card);

// 中央ステータス＆メニューボタン群
const centerBar = document.createElement("div");
centerBar.style.cssText = `
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  pointer-events: auto;
`;
topHud.appendChild(centerBar);
topHud.appendChild(enemyHud.card);

const modeBadge = document.createElement("div");
modeBadge.style.cssText = `
  background: rgba(24, 10, 36, 0.85);
  border: 1px solid rgba(255, 110, 140, 0.45);
  border-radius: 999px;
  padding: 3px 11px;
  font-size: 11px;
  font-weight: 700;
`;
modeBadge.textContent = "ストーリーモード";
centerBar.appendChild(modeBadge);

const btnRow = document.createElement("div");
btnRow.style.cssText = `display: flex; gap: 5px; flex-wrap: wrap; justify-content: center;`;
centerBar.appendChild(btnRow);

function makeMiniBtn(label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.textContent = label;
  b.style.cssText = `
    background: rgba(34, 15, 50, 0.88);
    color: #ffe4ea;
    border: 1px solid rgba(255, 90, 125, 0.45);
    border-radius: 6px;
    padding: 4px 8px;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
  `;
  b.onclick = () => {
    soundEngine.ensureContext();
    onClick();
  };
  return b;
}

const sfxMuteBtn = makeMiniBtn("SFX: ON", () => {
  const nextMuted = soundEngine.audioEnabled;
  soundEngine.setMasterMuted(nextMuted);
  sfxMuteBtn.textContent = soundEngine.audioEnabled ? "SFX: ON" : "SFX: OFF";
});

const bgmToggleBtn = makeMiniBtn("BGM: ON", () => {
  const nextBgm = !soundEngine.bgmEnabled;
  soundEngine.setBgmEnabled(nextBgm);
  bgmToggleBtn.textContent = soundEngine.bgmEnabled ? "BGM: ON" : "BGM: OFF";
});

const menuToggleBtn = makeMiniBtn("編成/モード", () => {
  toggleDrawer();
});

const restartMatchBtn = makeMiniBtn("再戦", () => {
  startCurrentModeBattle();
});

btnRow.appendChild(menuToggleBtn);
btnRow.appendChild(restartMatchBtn);
btnRow.appendChild(sfxMuteBtn);
btnRow.appendChild(bgmToggleBtn);

// バトルログ（左下・コンパクト）
const logBox = document.createElement("div");
logBox.style.cssText = `
  position: absolute;
  bottom: 12px;
  left: 12px;
  max-width: 340px;
  background: rgba(12, 6, 18, 0.72);
  border-left: 3px solid #ff3b5c;
  border-radius: 4px;
  padding: 6px 9px;
  font-size: 11px;
  line-height: 1.45;
  pointer-events: none;
`;
hudLayer.appendChild(logBox);

const battleLogs: string[] = [];
function pushBattleLog(msg: string): void {
  battleLogs.unshift(msg);
  if (battleLogs.length > 4) battleLogs.pop();
  logBox.innerHTML = battleLogs.map((m) => `<div>${escapeHtml(m)}</div>`).join("");
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// 通信ステータスバッジ
const netStatusBadge = document.createElement("div");
netStatusBadge.style.cssText = `
  position: absolute;
  top: 76px;
  right: 12px;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid rgba(56, 189, 248, 0.45);
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 10px;
  color: #bae6fd;
  display: none;
`;
hudLayer.appendChild(netStatusBadge);

function updateNetStatusBadge(): void {
  if (currentMode !== "online") {
    netStatusBadge.style.display = "none";
    return;
  }
  netStatusBadge.style.display = "block";
  netStatusBadge.textContent = `ROOM:${currentRoomCode} | ${netConnected ? "接続中" : "待機中"} (${localPeerId})`;
}

// ==========================================
// 11. 編成・モード・通信ドロワーパネル
// ==========================================
const drawer = document.createElement("div");
drawer.style.cssText = `
  position: fixed;
  top: 68px;
  left: 50%;
  transform: translateX(-50%);
  width: min(92vw, 560px);
  max-height: 78vh;
  overflow-y: auto;
  background: rgba(18, 8, 28, 0.95);
  border: 1px solid rgba(255, 75, 110, 0.55);
  border-radius: 12px;
  padding: 14px 16px;
  color: #fff5f7;
  z-index: 25;
  display: none;
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.7);
`;
appRoot.appendChild(drawer);

function toggleDrawer(forceOpen?: boolean): void {
  const next = typeof forceOpen === "boolean" ? forceOpen : drawer.style.display === "none";
  drawer.style.display = next ? "block" : "none";
  if (next) renderDrawer();
}

function renderDrawer(): void {
  drawer.innerHTML = "";

  const heading = document.createElement("div");
  heading.style.cssText = `display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;`;
  heading.innerHTML = `<strong style="font-size:14px;">血蝕解放・出撃設定</strong>`;
  const closeBtn = makeMiniBtn("閉じる", () => toggleDrawer(false));
  heading.appendChild(closeBtn);
  drawer.appendChild(heading);

  // モード選択
  const modeSection = document.createElement("div");
  modeSection.style.cssText = `margin-bottom:10px;`;
  modeSection.innerHTML = `<div style="font-size:11px; color:#fda4af; margin-bottom:4px;">モード選択</div>`;
  const modeBtns = document.createElement("div");
  modeBtns.style.cssText = `display:flex; gap:6px; flex-wrap:wrap;`;
  const modes: Array<{ id: GameMode; label: string }> = [
    { id: "story", label: "ストーリー" },
    { id: "versus", label: "1v1対戦" },
    { id: "team3v3", label: "3v3団体戦" },
    { id: "online", label: "通信対戦" }
  ];
  modes.forEach((m) => {
    const b = makeMiniBtn(m.label, () => {
      currentMode = m.id;
      updateNetStatusBadge();
      startCurrentModeBattle();
      renderDrawer();
    });
    if (currentMode === m.id) {
      b.style.background = "#e11d48";
      b.style.borderColor = "#fda4af";
    }
    modeBtns.appendChild(b);
  });
  modeSection.appendChild(modeBtns);
  drawer.appendChild(modeSection);

  // ストーリー章選択（ストーリーモード時）
  if (currentMode === "story") {
    const epSec = document.createElement("div");
    epSec.style.cssText = `margin-bottom:10px;`;
    epSec.innerHTML = `<div style="font-size:11px; color:#fda4af; margin-bottom:4px;">ストーリーエピソード</div>`;
    const epRow = document.createElement("div");
    epRow.style.cssText = `display:flex; flex-direction:column; gap:5px;`;
    STORY_EPISODES.forEach((ep, idx) => {
      const cleared = saveData.clearedEpisodes.includes(idx);
      const b = makeMiniBtn(
        `${ep.chapter}: ${ep.title} ${cleared ? "[クリア済]" : ""}`,
        () => {
          saveData.selectedEpisodeIndex = idx;
          persistSaveData(saveData);
          startStoryEpisode(idx);
          toggleDrawer(false);
        }
      );
      b.style.textAlign = "left";
      if (saveData.selectedEpisodeIndex === idx) {
        b.style.borderColor = "#fb7185";
      }
      epRow.appendChild(b);
    });
    epSec.appendChild(epRow);
    drawer.appendChild(epSec);
  }

  // 自機＆相手キャラ選択
  const charSec = document.createElement("div");
  charSec.style.cssText = `margin-bottom:10px;`;
  charSec.innerHTML = `<div style="font-size:11px; color:#fda4af; margin-bottom:4px;">自機キャラクター</div>`;
  const pRow = document.createElement("div");
  pRow.style.cssText = `display:flex; gap:5px; flex-wrap:wrap; margin-bottom:8px;`;
  CHARACTERS.forEach((c) => {
    const b = makeMiniBtn(c.name, () => {
      saveData.selectedPlayerId = c.id;
      persistSaveData(saveData);
      renderDrawer();
    });
    if (saveData.selectedPlayerId === c.id) {
      b.style.background = "#be123c";
    }
    pRow.appendChild(b);
  });
  charSec.appendChild(pRow);

  charSec.insertAdjacentHTML(
    "beforeend",
    `<div style="font-size:11px; color:#fda4af; margin-bottom:4px;">対戦相手キャラクター</div>`
  );
  const eRow = document.createElement("div");
  eRow.style.cssText = `display:flex; gap:5px; flex-wrap:wrap;`;
  CHARACTERS.forEach((c) => {
    const b = makeMiniBtn(c.name, () => {
      saveData.selectedEnemyId = c.id;
      persistSaveData(saveData);
      renderDrawer();
    });
    if (saveData.selectedEnemyId === c.id) {
      b.style.background = "#9d174d";
    }
    eRow.appendChild(b);
  });
  charSec.appendChild(eRow);
  drawer.appendChild(charSec);

  // 難易度 & 暴走バリエーション
  const optSec = document.createElement("div");
  optSec.style.cssText = `margin-bottom:10px; display:flex; gap:12px; flex-wrap:wrap;`;

  const diffBox = document.createElement("div");
  diffBox.innerHTML = `<div style="font-size:11px; color:#fda4af; margin-bottom:4px;">難易度</div>`;
  const diffRow = document.createElement("div");
  diffRow.style.cssText = `display:flex; gap:4px;`;
  (["normal", "hard", "oni"] as const).forEach((dKey) => {
    const labels = { normal: "通常", hard: "鬼難", oni: "羅刹極" };
    const b = makeMiniBtn(labels[dKey], () => {
      saveData.selectedDifficulty = dKey;
      persistSaveData(saveData);
      renderDrawer();
    });
    if (saveData.selectedDifficulty === dKey) b.style.background = "#e11d48";
    diffRow.appendChild(b);
  });
  diffBox.appendChild(diffRow);
  optSec.appendChild(diffBox);

  const rageBox = document.createElement("div");
  rageBox.innerHTML = `<div style="font-size:11px; color:#fda4af; margin-bottom:4px;">暴走スタイル</div>`;
  const rageRow = document.createElement("div");
  rageRow.style.cssText = `display:flex; gap:4px;`;
  (["none", "berserk", "enki"] as const).forEach((rKey) => {
    const labels = { none: "標準", berserk: "暴走", enki: "炎鬼" };
    const b = makeMiniBtn(labels[rKey], () => {
      saveData.selectedRageVariant = rKey;
      persistSaveData(saveData);
      renderDrawer();
    });
    if (saveData.selectedRageVariant === rKey) b.style.background = "#d97706";
    rageRow.appendChild(b);
  });
  rageBox.appendChild(rageRow);
  optSec.appendChild(rageBox);
  drawer.appendChild(optSec);

  // 通信ルーム設定
  const netSec = document.createElement("div");
  netSec.style.cssText = `
    background: rgba(15, 23, 42, 0.75);
    border: 1px solid rgba(56, 189, 248, 0.35);
    border-radius: 8px;
    padding: 8px 10px;
    margin-bottom: 10px;
  `;
  netSec.innerHTML = `<div style="font-size:11px; color:#7dd3fc; margin-bottom:5px;">通信ルーム / WebSocketリレー</div>`;

  const roomRow = document.createElement("div");
  roomRow.style.cssText = `display:flex; gap:6px; flex-wrap:wrap; align-items:center; margin-bottom:6px;`;

  const roomCodeInput = document.createElement("input");
  roomCodeInput.type = "text";
  roomCodeInput.value = currentRoomCode;
  roomCodeInput.maxLength = 16;
  roomCodeInput.style.cssText = `
    width: 120px;
    padding: 4px 7px;
    border-radius: 5px;
    border: 1px solid #38bdf8;
    background: #0f172a;
    color: #fff;
    font-size: 11px;
  `;
  roomCodeInput.onchange = () => {
    currentRoomCode = (roomCodeInput.value.trim() || "CRIMSON3V3").toUpperCase();
    roomCodeInput.value = currentRoomCode;
    setupBroadcastRoom(currentRoomCode);
    updateNetStatusBadge();
  };

  const wsInput = document.createElement("input");
  wsInput.type = "text";
  wsInput.placeholder = "wss://example.com/ws";
  wsInput.style.cssText = `
    flex: 1;
    min-width: 140px;
    padding: 4px 7px;
    border-radius: 5px;
    border: 1px solid #475569;
    background: #0f172a;
    color: #fff;
    font-size: 11px;
  `;

  const wsConnectBtn = makeMiniBtn("WS接続", () => {
    const url = wsInput.value.trim();
    if (url) connectWebSocketRelay(url);
  });

  roomRow.appendChild(roomCodeInput);
  roomRow.appendChild(wsInput);
  roomRow.appendChild(wsConnectBtn);
  netSec.appendChild(roomRow);
  drawer.appendChild(netSec);

  // キャリア戦績表示
  const careerBox = document.createElement("div");
  careerBox.style.cssText = `font-size:11px; color:#e2e8f0; border-top:1px solid rgba(255,255,255,0.12); padding-top:8px;`;
  careerBox.innerHTML = `
    戦績: <strong>${saveData.wins}勝 ${saveData.losses}敗</strong> ／
    累計与ダメ: <strong>${saveData.totalDamageDealt}</strong> ／
    称号: <strong>${saveData.unlockedTitles.join("・")}</strong>
  `;
  drawer.appendChild(careerBox);
}

// ==========================================
// 12. 勝敗モーダル（リザルト）
// ==========================================
const resultOverlay = document.createElement("div");
resultOverlay.style.cssText = `
  position: fixed;
  inset: 0;
  background: rgba(8, 3, 14, 0.72);
  display: none;
  align-items: center;
  justify-content: center;
  z-index: 30;
`;
appRoot.appendChild(resultOverlay);

const resultCard = document.createElement("div");
resultCard.style.cssText = `
  background: rgba(22, 9, 34, 0.96);
  border: 2px solid #ff3b5c;
  border-radius: 14px;
  padding: 20px 24px;
  width: min(90vw, 420px);
  text-align: center;
  color: #fff5f7;
`;
resultOverlay.appendChild(resultCard);

const sceneController = new SceneController({
  onPhaseChange(nextPhase) {
    battleActive = nextPhase === "PLAYING";
    if (nextPhase !== "RESULT") {
      resultOverlay.style.display = "none";
    }
  },
  onStartEpisode(episodeIndex) {
    applyStoryEpisodeSetup(episodeIndex);
  },
  onRetryMatch() {
    startCurrentModeBattle();
  },
  onAdvanceEpisode(nextEpisodeIndex) {
    applyStoryEpisodeSetup(nextEpisodeIndex);
  },
});

function showMatchResult(playerWon: boolean): void {
  if (matchResultShown) return;
  matchResultShown = true;
  battleActive = false;
  sceneController.setMode(currentMode === "story" ? "story" : currentMode === "online" ? "online" : "versus");
  sceneController.finishMatch(playerWon);

  if (!careerCommittedForMatch) {
    careerCommittedForMatch = true;
    if (playerWon) {
      saveData.wins += 1;
      soundEngine.playVictory();
    } else {
      saveData.losses += 1;
    }
    saveData.totalDamageDealt += Math.round(matchDamageDealt);

    if (currentMode === "story") {
      const epIdx = saveData.selectedEpisodeIndex;
      if (playerWon && !saveData.clearedEpisodes.includes(epIdx)) {
        saveData.clearedEpisodes.push(epIdx);
      }
      if (saveData.clearedEpisodes.length >= 1 && !saveData.unlockedTitles.includes("血蝕の継承者")) {
        saveData.unlockedTitles.push("血蝕の継承者");
      }
      if (saveData.clearedEpisodes.length >= STORY_EPISODES.length && !saveData.unlockedTitles.includes("鬼神を統べる者")) {
        saveData.unlockedTitles.push("鬼神を統べる者");
      }
    }
    persistSaveData(saveData);
  }

  const ep = STORY_EPISODES[saveData.selectedEpisodeIndex] || STORY_EPISODES[0];
  const extraLine =
    currentMode === "story" && playerWon ? `<p style="font-size:12px; color:#fda4af;">${escapeHtml(ep.victoryLines[0] || "")}</p>` : "";

  resultCard.innerHTML = `
    <h2 style="margin:0 0 8px; font-size:22px; color:${playerWon ? "#fb7185" : "#94a3b8"};">
      ${playerWon ? "勝利 — 血蝕の凱歌" : "敗北 — 鬼気散る"}
    </h2>
    <p style="margin:0 0 10px; font-size:12px;">
      今回の与ダメージ: <strong>${Math.round(matchDamageDealt)}</strong> ／ 通算: <strong>${saveData.wins}勝 ${saveData.losses}敗</strong>
    </p>
    ${extraLine}
  `;

  const actionWrap = document.createElement("div");
  actionWrap.style.cssText = `display:flex; gap:8px; justify-content:center; margin-top:14px; flex-wrap:wrap;`;

  const retryBtn = makeMiniBtn("もう一度戦う", () => {
    resultOverlay.style.display = "none";
    sceneController.retryMatch();
  });

  if (currentMode === "story" && playerWon && saveData.selectedEpisodeIndex + 1 < STORY_EPISODES.length) {
    const nextEpBtn = makeMiniBtn("次の章へ", () => {
      resultOverlay.style.display = "none";
      saveData.selectedEpisodeIndex += 1;
      persistSaveData(saveData);
      sceneController.setEpisodeIndex(saveData.selectedEpisodeIndex);
      startStoryEpisode(saveData.selectedEpisodeIndex);
    });
    actionWrap.appendChild(nextEpBtn);
  }

  const settingBtn = makeMiniBtn("編成・モード", () => {
    resultOverlay.style.display = "none";
    toggleDrawer(true);
  });

  actionWrap.appendChild(retryBtn);
  actionWrap.appendChild(settingBtn);
  resultCard.appendChild(actionWrap);
  resultOverlay.style.display = "flex";
}

// ==========================================
// 13. バトル開始（ストーリー / 1v1 / 3v3 / 通信）
// ==========================================
function resetMatchCounters(): void {
  resultOverlay.style.display = "none";
  matchResultShown = false;
  careerCommittedForMatch = false;
  matchDamageDealt = 0;
  battleActive = true;
  sceneController.setPhase("PLAYING");
}

function applyStoryEpisodeSetup(safeIdx: number): void {
  const ep = STORY_EPISODES[safeIdx];
  buildStage(ep.stageTheme);
  clearAllFighters();
  resetMatchCounters();

  const diff = getDifficultyMultiplier();
  const pSpec = findCharSpec(ep.playerCharId);
  const eSpec = findCharSpec(ep.enemyCharId);

  player = createFighter(pSpec, true, false, pSpec.name, 1.0, 1.0);
  player.mesh.position.set(-5.5, 0, 0);

  enemy = createFighter(
    eSpec,
    false,
    false,
    ep.enemyNameOverride || eSpec.name,
    ep.enemyScale || 1.0,
    (ep.enemyHpMultiplier || 1.0) * diff.hp
  );
  enemy.mesh.position.set(5.5, 0, 0);

  matchRoster = [player, enemy];
  modeBadge.textContent = `${ep.chapter}：${ep.title}`;
  pushBattleLog(`${ep.chapter}「${ep.title}」開始！`);
  if (ep.introLines[0]) pushBattleLog(ep.introLines[0]);
}

function startStoryEpisode(index: number): void {
  const safeIdx = Math.max(0, Math.min(STORY_EPISODES.length - 1, index));
  saveData.selectedEpisodeIndex = safeIdx;
  persistSaveData(saveData);
  sceneController.setMode("story");
  sceneController.startEpisode(safeIdx, "story");
}

function startVersusBattle(isOnline = false): void {
  buildStage(isOnline ? "oni_sanctum" : "academy");
  clearAllFighters();
  resetMatchCounters();

  const diff = getDifficultyMultiplier();
  const pSpec = findCharSpec(saveData.selectedPlayerId);
  const eSpec = findCharSpec(saveData.selectedEnemyId);

  player = createFighter(pSpec, true, false, pSpec.name, 1.0, 1.0);
  player.mesh.position.set(-5.5, 0, 0);

  enemy = createFighter(eSpec, false, false, isOnline ? `${eSpec.name} (通信)` : eSpec.name, 1.0, diff.hp);
  enemy.mesh.position.set(5.5, 0, 0);

  matchRoster = [player, enemy];
  modeBadge.textContent = isOnline ? `通信対戦 [${currentRoomCode}]` : "1v1 血蝕対戦";
  pushBattleLog(isOnline ? `通信ルーム「${currentRoomCode}」で対戦開始！` : "1v1 対戦開始！");
}

function start3v3Battle(): void {
  buildStage("hellfire_ruins");
  clearAllFighters();
  resetMatchCounters();

  const diff = getDifficultyMultiplier();
  const pSpec = findCharSpec(saveData.selectedPlayerId);
  const eSpec = findCharSpec(saveData.selectedEnemyId);

  const others = CHARACTERS.filter((c) => c.id !== pSpec.id);
  const a1Spec = others[0] || CHARACTERS[1];
  const a2Spec = others[1] || CHARACTERS[2];

  const eOthers = CHARACTERS.filter((c) => c.id !== eSpec.id);
  const e2Spec = eOthers[0] || CHARACTERS[0];
  const e3Spec = eOthers[1] || CHARACTERS[3];

  player = createFighter(pSpec, true, false, pSpec.name, 1.0, 1.0);
  player.mesh.position.set(-6.5, 0, 0);

  ally1 = createFighter(a1Spec, false, true, `${a1Spec.name}(味方)`, 0.95, 0.85);
  ally1.mesh.position.set(-8.5, 0, -4.5);

  ally2 = createFighter(a2Spec, false, true, `${a2Spec.name}(味方)`, 0.95, 0.85);
  ally2.mesh.position.set(-8.5, 0, 4.5);

  enemy = createFighter(eSpec, false, false, eSpec.name, 1.0, diff.hp);
  enemy.mesh.position.set(6.5, 0, 0);

  enemy2 = createFighter(e2Spec, false, false, `${e2Spec.name}(敵)`, 0.95, 0.85 * diff.hp);
  enemy2.mesh.position.set(8.5, 0, -4.5);

  enemy3 = createFighter(e3Spec, false, false, `${e3Spec.name}(敵)`, 0.95, 0.85 * diff.hp);
  enemy3.mesh.position.set(8.5, 0, 4.5);

  matchRoster = [player, ally1, ally2, enemy, enemy2, enemy3];
  modeBadge.textContent = "3v3 羅刹団体戦";
  pushBattleLog("3v3 団体戦開始！味方と連携して敵チームを撃破せよ！");
}

function startCurrentModeBattle(): void {
  updateNetStatusBadge();
  if (currentMode === "story") {
    startStoryEpisode(saveData.selectedEpisodeIndex);
  } else if (currentMode === "team3v3") {
    start3v3Battle();
  } else if (currentMode === "online") {
    setupBroadcastRoom(currentRoomCode);
    startVersusBattle(true);
  } else {
    startVersusBattle(false);
  }
}

// ==========================================
// 14. 戦闘アクション（斬撃・血蝕解放・暴走・ダッシュ）
// ==========================================
function isHostileTarget(attacker: Fighter, candidate: Fighter): boolean {
  if (candidate.dead || candidate.id === attacker.id) return false;
  // 暴走・炎鬼状態は理性を失い周囲すべてに攻撃判定が広がる
  if (attacker.rageTimer > 0 && attacker.rageVariant !== "none") {
    return true;
  }
  const attackerOnPlayerSide = attacker.isPlayer || attacker.isAlly;
  const candidateOnPlayerSide = candidate.isPlayer || candidate.isAlly;
  return attackerOnPlayerSide !== candidateOnPlayerSide;
}

function applyDamage(attacker: Fighter, target: Fighter, amount: number, burn = false): void {
  if (target.dead) return;
  const finalDmg = Math.max(1, Math.round(amount));
  target.hp = Math.max(0, target.hp - finalDmg);
  target.hurtTimer = 0.16;

  if (burn) {
    target.burnTimer = 3.0;
    target.burnTickTimer = 0.6;
  }

  // ゲージ上昇
  attacker.bloodGauge = Math.min(100, attacker.bloodGauge + 12);
  attacker.rageGauge = Math.min(100, attacker.rageGauge + 8);
  target.rageGauge = Math.min(100, target.rageGauge + 10);

  if (attacker.isPlayer) {
    matchDamageDealt += finalDmg;
  }
  const st = matchStatsMap.get(attacker.id) || { damage: 0, hits: 0 };
  st.damage += finalDmg;
  st.hits += 1;
  matchStatsMap.set(attacker.id, st);

  spawnParticles(target.mesh.position, burn ? 0xff6a1a : 0xff2a55, burn ? 10 : 7, 6.5);
  soundEngine.playHit(finalDmg >= 26);

  if (target.hp <= 0 && !target.dead) {
    target.dead = true;
    target.mesh.rotation.z = Math.PI / 2;
    target.mesh.position.y = 0.45;
    pushBattleLog(`${target.name} が戦闘不能になった！`);
  }
}

function performMeleeSlash(fighter: Fighter): void {
  if (fighter.dead || fighter.attackCooldown > 0) return;

  const isEnraged = fighter.rageTimer > 0;
  fighter.attackCooldown = isEnraged ? 0.28 : 0.44;
  fighter.weaponPivot.rotation.x = -1.1;

  const mult = isEnraged ? 1.45 : 1.0;
  const dmg = fighter.spec.attackPower * mult * (fighter.isPlayer ? 1.0 : getDifficultyMultiplier().atk);

  spawnSlashArc(fighter, isEnraged ? 1.25 : 1.0, isEnraged ? 0xff9e00 : fighter.spec.color);
  soundEngine.playSlash(isEnraged ? 1.2 : 1.0);

  const forward = new THREE.Vector3(Math.sin(fighter.mesh.rotation.y), 0, Math.cos(fighter.mesh.rotation.y));
  const hitOrigin = fighter.mesh.position.clone().addScaledVector(forward, 1.35);
  const hitRadius = isEnraged ? 2.55 : 2.1;

  for (const cand of matchRoster) {
    if (!isHostileTarget(fighter, cand)) continue;
    const dist = cand.mesh.position.distanceTo(hitOrigin);
    if (dist <= hitRadius) {
      applyDamage(fighter, cand, dmg, fighter.rageVariant === "enki");
    }
  }

  if (fighter.isPlayer && currentMode === "online") {
    broadcastNetPacket({ type: "action", actionName: "slash" });
  }
}

function performBloodArt(fighter: Fighter): void {
  if (fighter.dead || fighter.bloodGauge < 50 || fighter.attackCooldown > 0) return;

  fighter.bloodGauge = Math.max(0, fighter.bloodGauge - 50);
  fighter.attackCooldown = 0.55;
  soundEngine.playBloodArt();

  const forward = new THREE.Vector3(Math.sin(fighter.mesh.rotation.y), 0, Math.cos(fighter.mesh.rotation.y));
  const dmg = fighter.spec.attackPower * 1.75;
  const isEnki = fighter.rageVariant === "enki" || fighter.spec.id === "jin";

  spawnSlashArc(fighter, 1.45, 0xff2a55);
  spawnBloodProjectile(fighter, forward, dmg, 21, isEnki);

  // 扇状追加血刃
  const leftDir = forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.24);
  const rightDir = forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.24);
  spawnBloodProjectile(fighter, leftDir, dmg * 0.72, 20, isEnki);
  spawnBloodProjectile(fighter, rightDir, dmg * 0.72, 20, isEnki);

  pushBattleLog(`${fighter.name} の血蝕解放「${fighter.spec.bloodArtName}」！`);

  if (fighter.isPlayer && currentMode === "online") {
    broadcastNetPacket({ type: "action", actionName: "blood" });
  }
}

function activateRageMode(fighter: Fighter, forcedVariant?: "berserk" | "enki"): void {
  if (fighter.dead || fighter.rageGauge < 50) return;

  fighter.rageGauge = 0;
  fighter.rageTimer = 7.5;
  const chosen =
    forcedVariant ||
    (saveData.selectedRageVariant !== "none"
      ? saveData.selectedRageVariant
      : fighter.spec.id === "jin"
      ? "enki"
      : "berserk");
  fighter.rageVariant = chosen;
  fighter.hornLeft.visible = true;
  fighter.hornRight.visible = true;

  soundEngine.playRageRoar();
  spawnParticles(fighter.mesh.position, chosen === "enki" ? 0xff6a1a : 0xff1e42, 18, 8);
  pushBattleLog(`${fighter.name} が「${chosen === "enki" ? "炎鬼" : "暴走"}」覚醒！`);

  if (fighter.isPlayer && currentMode === "online") {
    broadcastNetPacket({ type: "action", actionName: "rage" });
  }
}

function performDash(fighter: Fighter): void {
  if (fighter.dead || fighter.dashCooldown > 0) return;
  fighter.dashCooldown = 1.1;
  fighter.dashTimer = 0.16;
  fighter.dashDir.set(Math.sin(fighter.mesh.rotation.y), 0, Math.cos(fighter.mesh.rotation.y)).normalize();
  soundEngine.playDash();
  spawnParticles(fighter.mesh.position, 0xffffff, 5, 4);

  if (fighter.isPlayer && currentMode === "online") {
    broadcastNetPacket({ type: "action", actionName: "dash" });
  }
}

// ==========================================
// 15. 入力（キーボード & モバイルタッチ）
// ==========================================
const keysDown = new Set<string>();

window.addEventListener("keydown", (e) => {
  soundEngine.ensureContext();
  const code = e.code;
  keysDown.add(code);

  if (!battleActive || !player || player.dead) return;
  if (code === "KeyJ" || code === "KeyZ") {
    performMeleeSlash(player);
  } else if (code === "KeyK" || code === "KeyX") {
    performBloodArt(player);
  } else if (code === "KeyL" || code === "KeyC") {
    activateRageMode(player);
  } else if (code === "Space" || code === "ShiftLeft") {
    e.preventDefault();
    performDash(player);
  }
});

window.addEventListener("keyup", (e) => {
  keysDown.delete(e.code);
});

// タッチ操作ボタン群（右下コンパクト配置）
const touchControlsRoot = document.createElement("div");
touchControlsRoot.style.cssText = `
  position: fixed;
  bottom: 14px;
  right: 14px;
  display: flex;
  gap: 8px;
  z-index: 15;
  pointer-events: auto;
`;
appRoot.appendChild(touchControlsRoot);

function makeActionPadBtn(label: string, bg: string, onTrigger: () => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.textContent = label;
  b.style.cssText = `
    width: 52px;
    height: 52px;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.35);
    background: ${bg};
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
  `;
  b.onpointerdown = (ev) => {
    ev.preventDefault();
    soundEngine.ensureContext();
    onTrigger();
  };
  return b;
}

touchControlsRoot.appendChild(
  makeActionPadBtn("斬撃", "rgba(225, 29, 72, 0.85)", () => {
    if (battleActive && player && !player.dead) performMeleeSlash(player);
  })
);
touchControlsRoot.appendChild(
  makeActionPadBtn("血蝕", "rgba(190, 24, 93, 0.85)", () => {
    if (battleActive && player && !player.dead) performBloodArt(player);
  })
);
touchControlsRoot.appendChild(
  makeActionPadBtn("暴走", "rgba(217, 119, 6, 0.88)", () => {
    if (battleActive && player && !player.dead) activateRageMode(player);
  })
);
touchControlsRoot.appendChild(
  makeActionPadBtn("回避", "rgba(37, 99, 235, 0.82)", () => {
    if (battleActive && player && !player.dead) performDash(player);
  })
);

// ==========================================
// 16. AI & 更新ループ
// ==========================================
function findNearestHostile(actor: Fighter): Fighter | null {
  let best: Fighter | null = null;
  let bestDist = Infinity;
  for (const cand of matchRoster) {
    if (!isHostileTarget(actor, cand)) continue;
    const d = actor.mesh.position.distanceTo(cand.mesh.position);
    if (d < bestDist) {
      bestDist = d;
      best = cand;
    }
  }
  return best;
}

function updateAiFighter(fighter: Fighter, dt: number): void {
  if (fighter.dead) return;
  const target = findNearestHostile(fighter);
  if (!target) return;

  const toTarget = new THREE.Vector3().subVectors(target.mesh.position, fighter.mesh.position);
  toTarget.y = 0;
  const dist = toTarget.length();
  if (dist > 0.001) {
    toTarget.normalize();
    fighter.mesh.rotation.y = Math.atan2(toTarget.x, toTarget.z);
  }

  fighter.aiThinkTimer -= dt;
  if (fighter.aiThinkTimer <= 0) {
    fighter.aiThinkTimer = 0.35 + Math.random() * 0.35;
    const strafe = new THREE.Vector3(-toTarget.z, 0, toTarget.x).multiplyScalar(
      Math.random() < 0.5 ? 0.55 : -0.55
    );
    fighter.aiMoveDir.copy(toTarget).add(strafe).normalize();
  }

  const diffSpd = fighter.isAlly ? 0.95 : getDifficultyMultiplier().speed;
  const rageSpd = fighter.rageTimer > 0 ? 1.32 : 1.0;
  const moveSpeed = fighter.spec.speed * diffSpd * rageSpd * 0.78;

  if (fighter.dashTimer > 0) {
    fighter.mesh.position.addScaledVector(fighter.dashDir, moveSpeed * 2.3 * dt);
  } else if (dist > 1.65) {
    fighter.mesh.position.addScaledVector(fighter.aiMoveDir, moveSpeed * dt);
  }

  if (fighter.rageGauge >= 75 && fighter.rageTimer <= 0) {
    activateRageMode(fighter);
  } else if (fighter.bloodGauge >= 60 && dist > 3.2 && dist < 12.5) {
    performBloodArt(fighter);
  } else if (dist <= 2.15 && fighter.attackCooldown <= 0) {
    performMeleeSlash(fighter);
  } else if (dist > 8.5 && fighter.dashCooldown <= 0 && Math.random() < 0.03) {
    performDash(fighter);
  }
}

function updatePlayerFighter(dt: number): void {
  if (!player || player.dead) return;

  let moveX = 0;
  let moveZ = 0;
  if (keysDown.has("KeyW") || keysDown.has("ArrowUp")) moveZ -= 1;
  if (keysDown.has("KeyS") || keysDown.has("ArrowDown")) moveZ += 1;
  if (keysDown.has("KeyA") || keysDown.has("ArrowLeft")) moveX -= 1;
  if (keysDown.has("KeyD") || keysDown.has("ArrowRight")) moveX += 1;

  const moveVec = new THREE.Vector3(moveX, 0, moveZ);
  if (moveVec.lengthSq() > 0) {
    moveVec.normalize();
    player.mesh.rotation.y = Math.atan2(moveVec.x, moveVec.z);
  }

  const rageMult = player.rageTimer > 0 ? 1.35 : 1.0;
  const speed = player.spec.speed * rageMult;

  if (player.dashTimer > 0) {
    player.mesh.position.addScaledVector(player.dashDir, speed * 2.35 * dt);
  } else if (moveVec.lengthSq() > 0) {
    player.mesh.position.addScaledVector(moveVec, speed * dt);
  }

  if (currentMode === "online") {
    broadcastNetPacket({
      type: "state",
      x: player.mesh.position.x,
      z: player.mesh.position.z,
      rotY: player.mesh.rotation.y,
      hp: player.hp
    });
  }
}

function updateFightersCommon(dt: number): void {
  for (const f of matchRoster) {
    if (f.dead) continue;

    f.attackCooldown = Math.max(0, f.attackCooldown - dt);
    f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    f.dashTimer = Math.max(0, f.dashTimer - dt);
    f.hurtTimer = Math.max(0, f.hurtTimer - dt);

    // 武器角度の復帰
    f.weaponPivot.rotation.x = THREE.MathUtils.lerp(f.weaponPivot.rotation.x, 0, dt * 14);

    // 炎上ダメージ
    if (f.burnTimer > 0) {
      f.burnTimer = Math.max(0, f.burnTimer - dt);
      f.burnTickTimer -= dt;
      if (f.burnTickTimer <= 0) {
        f.burnTickTimer = 0.6;
        f.hp = Math.max(0, f.hp - 4);
        spawnParticles(f.mesh.position, 0xff6a1a, 4, 4);
        if (f.hp <= 0 && !f.dead) {
          f.dead = true;
          f.mesh.rotation.z = Math.PI / 2;
          f.mesh.position.y = 0.45;
          pushBattleLog(`${f.name} が炎上に倒れた！`);
        }
      }
    }

    // 暴走・炎鬼タイマー
    if (f.rageTimer > 0) {
      f.rageTimer = Math.max(0, f.rageTimer - dt);
      f.auraMesh.rotation.z += dt * 6;
      f.auraMesh.scale.setScalar(1.35 + Math.sin(performance.now() * 0.015) * 0.12);
      if (f.rageTimer === 0) {
        f.rageVariant = "none";
        f.hornLeft.visible = false;
        f.hornRight.visible = false;
        f.auraMesh.scale.setScalar(1.0);
      }
    } else {
      f.auraMesh.rotation.z += dt * 1.4;
    }

    // 被弾フラッシュ
    const bodyMat = f.bodyMesh.material as THREE.MeshStandardMaterial;
    bodyMat.emissiveIntensity = f.hurtTimer > 0 ? 1.2 : f.rageTimer > 0 ? 0.85 : 0.35;

    // アリーナ境界クランプ
    const r = Math.hypot(f.mesh.position.x, f.mesh.position.z);
    const maxR = arenaRadius - 0.7;
    if (r > maxR) {
      const scale = maxR / r;
      f.mesh.position.x *= scale;
      f.mesh.position.z *= scale;
    }
  }
}

function updateProjectilesAndEffects(dt: number): void {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.mesh.position.addScaledVector(p.vel, dt);

    let hit = false;
    for (const cand of matchRoster) {
      if (cand.dead || cand.id === p.ownerId) continue;
      const owner = matchRoster.find((m) => m.id === p.ownerId);
      const canHit = owner ? isHostileTarget(owner, cand) : p.fromPlayer !== (cand.isPlayer || cand.isAlly);
      if (!canHit) continue;

      const dist = p.mesh.position.distanceTo(
        new THREE.Vector3(cand.mesh.position.x, 1.15, cand.mesh.position.z)
      );
      if (dist <= 1.05) {
        if (owner) {
          applyDamage(owner, cand, p.damage, p.burn);
        } else {
          cand.hp = Math.max(0, cand.hp - Math.round(p.damage));
        }
        hit = true;
        break;
      }
    }

    if (hit || p.life <= 0) {
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
    }
  }

  for (let i = slashEffects.length - 1; i >= 0; i--) {
    const s = slashEffects[i];
    s.life -= dt;
    const mat = s.mesh.material as THREE.MeshBasicMaterial;
    mat.opacity = Math.max(0, (s.life / s.maxLife) * 0.85);
    s.mesh.scale.multiplyScalar(1 + dt * 2.2);
    if (s.life <= 0) {
      scene.remove(s.mesh);
      slashEffects.splice(i, 1);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.life -= dt;
    pt.vel.y -= 14 * dt;
    pt.mesh.position.addScaledVector(pt.vel, dt);
    if (pt.mesh.position.y < 0.08) {
      pt.mesh.position.y = 0.08;
      pt.vel.y *= -0.4;
    }
    if (pt.life <= 0) {
      scene.remove(pt.mesh);
      particles.splice(i, 1);
    }
  }
}

function checkWinCondition(): void {
  if (!battleActive || matchResultShown) return;

  const playerSideAlive = matchRoster.filter((f) => (f.isPlayer || f.isAlly) && !f.dead).length;
  const enemySideAlive = matchRoster.filter((f) => !f.isPlayer && !f.isAlly && !f.dead).length;

  if (enemySideAlive === 0) {
    showMatchResult(true);
  } else if (playerSideAlive === 0) {
    showMatchResult(false);
  }
}

function updateHudCards(): void {
  if (player) {
    playerHud.titleEl.textContent =
      player.name + (player.rageTimer > 0 ? ` [${player.rageVariant === "enki" ? "炎鬼" : "暴走"}]` : "");
    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    playerHud.hpBar.style.width = `${hpPct}%`;
    playerHud.hpText.textContent = `${player.hp}/${player.maxHp}`;
    playerHud.bloodBar.style.width = `${player.bloodGauge}%`;
    playerHud.rageBar.style.width = `${player.rageGauge}%`;
  }

  if (enemy) {
    enemyHud.titleEl.textContent =
      enemy.name + (enemy.rageTimer > 0 ? ` [${enemy.rageVariant === "enki" ? "炎鬼" : "暴走"}]` : "");
    const hpPct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
    enemyHud.hpBar.style.width = `${hpPct}%`;
    enemyHud.hpText.textContent = `${enemy.hp}/${enemy.maxHp}`;
    enemyHud.bloodBar.style.width = `${enemy.bloodGauge}%`;
    enemyHud.rageBar.style.width = `${enemy.rageGauge}%`;
  }
}

function updateCamera(dt: number): void {
  if (!player) return;
  const focus = enemy && !enemy.dead
    ? player.mesh.position.clone().lerp(enemy.mesh.position, 0.35)
    : player.mesh.position.clone();

  const desiredPos = new THREE.Vector3(focus.x * 0.75, 11.5, focus.z * 0.75 + 15.5);
  camera.position.lerp(desiredPos, Math.min(1, dt * 5.5));
  camera.lookAt(focus.x, 1.0, focus.z);
}

let lastTime = performance.now();
function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (battleActive) {
    updatePlayerFighter(dt);
    for (const f of matchRoster) {
      if (!f.isPlayer && !f.dead) {
        updateAiFighter(f, dt);
      }
    }
    updateFightersCommon(dt);
    updateProjectilesAndEffects(dt);
    checkWinCondition();
  } else {
    updateProjectilesAndEffects(dt);
  }

  updateHudCards();
  updateCamera(dt);
  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 初期起動
setupBroadcastRoom(currentRoomCode);
startCurrentModeBattle();
requestAnimationFrame(animate);
