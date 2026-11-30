import * as THREE from "three";
import { HumanoidRig, type CharacterSpec, type ActionState } from "./entities/HumanoidRig";
import { mountMobileControls } from './mobileControls';
import type { VirtualStickState } from './mobileControls';
let __mobileStickState: VirtualStickState = { x: 0, y: 0, active: false };
const __mobileControls = typeof window !== 'undefined' ? mountMobileControls({ onMoveChange: (vec) => { __mobileStickState = vec; } }) : null;
(window as any).__tougenSetBattleActive = (active: boolean) => __mobileControls?.setBattleActive(active);
(window as any).__tougenSyncBattleMobile = (inBattle: boolean) => __mobileControls?.setBattleActive(Boolean(inBattle));
(window as any).__tougenMobileStick = () => __mobileStickState;
export interface InputSnapshot {
  moveX: number;
  moveZ: number;
  lookDeltaX: number;
  lookDeltaY: number;
  jumpPressed: boolean;
  dodgePressed: boolean;
  sprintHeld: boolean;
  lightAttackPressed: boolean;
  heavyAttackPressed: boolean;
  specialPressed: boolean;
  awakenPressed: boolean;
  sniperPressed: boolean;
  guardHeld: boolean;
}

type CharacterKey = "shiki" | "mudano" | "jin" | "homare";

interface SaveData {
  km: number;
  attackLevel: number;
  unlockedSkills: string[];
  skillSlots: number;
  clearedChapters: number[];
}

interface RampageFiendVisual {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  mouthMuzzlesGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  backWeaponsGroup: THREE.Group;
  turretGuns: THREE.Group[];
  turretBasePositions: THREE.Vector3[];
}

interface SniperRigVisual {
  group: THREE.Group;
  bloodCore: THREE.Mesh;
  bloodVeinsGroup: THREE.Group;
  receiverGroup: THREE.Group;
  stockGroup: THREE.Group;
  barrelGroup: THREE.Group;
  muzzleGroup: THREE.Group;
  magazineGroup: THREE.Group;
  bipodGroup: THREE.Group;
  scopeGroup: THREE.Group;
  lensGlow: THREE.Mesh;
}

interface Combatant {
  spec: CharacterSpec;
  isPlayer: boolean;
  rig: HumanoidRig;
  fiendVisual: RampageFiendVisual;
  sniperVisual: SniperRigVisual;
  bloodRifleGroup: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  bankRoll: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  bloodGauge: number;
  rageGauge: number;
  team: "A" | "B";
  enkiGauge: number;
  rampageGauge: number;
  bloodReleaseActive: boolean;
  isEnki: boolean;
  isRampage: boolean;
  state: ActionState;
  stateTime: number;
  comboStep: number;
  comboWindow: number;
  firedProjectileInSwing: boolean;
  rapidFireTimer: number;
  turretIndex: number;
  hitFlashTimer: number;
  invulnTimer: number;
  aiDecisionTimer: number;
  aiDesiredMove: THREE.Vector3;
  aiActionCooldown: number;
  auraLight: THREE.PointLight;
}

interface Projectile {
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fromPlayer: boolean;
  damage: number;
  radius: number;
  life: number;
  color: number;
  isFinish: boolean;
  isTracer: boolean;
  isRapidOrSpecial: boolean;
  isSniperRound?: boolean;
  isBloodRifle?: boolean;
  willHitTarget?: boolean;
}

interface Shockwave {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface BloodParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  initialScale: number;
  attractTarget?: THREE.Vector3;
}

interface FinishFxItem {
  mesh: THREE.Object3D;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  kind: "core" | "spark" | "pillar" | "tendril" | "ring";
}

interface EpisodeDef {
  ep: number;
  title: string;
  desc: string;
  enemy: CharacterKey;
  stage: number;
  reward: number;
}

const ACTIVATION_THRESHOLD = 75;

// --- Brutal / Dark / Industrial Web Audio Sound Engine ---
class BrutalSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  public audioEnabled = true;
  public bgmEnabled = true;

  public unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmEnabled ? 0.24 : 0;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.audioEnabled ? 0.85 : 0;
      this.sfxGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.startBgmLoop();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMasterMuted(muted: boolean): void {
    this.audioEnabled = !muted;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.audioEnabled ? 0.85 : 0, this.ctx.currentTime, 0.02);
    }
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(
        this.audioEnabled && this.bgmEnabled ? 0.24 : 0,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public toggleBgm(): boolean {
    this.bgmEnabled = !this.bgmEnabled;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(
        this.audioEnabled && this.bgmEnabled ? 0.24 : 0,
        this.ctx.currentTime,
        0.03
      );
    }
    return this.bgmEnabled;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private makeDistortionCurve(amount = 140): Float32Array<ArrayBuffer> {
    const samples = 256;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  private startBgmLoop(): void {
    if (this.bgmTimer !== null) return;
    const bassNotes = [41.2, 41.2, 43.65, 41.2, 38.89, 38.89, 46.25, 36.71];
    const droneNotes = [82.41, 87.31];
    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || !this.bgmGain || !this.audioEnabled || !this.bgmEnabled) return;
      if (this.ctx.state !== "running") return;

      const t = this.ctx.currentTime;
      const step = this.bgmStep % 16;
      const bassFreq = bassNotes[step % bassNotes.length];

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc1.type = "sawtooth";
      osc1.frequency.setValueAtTime(bassFreq, t);
      osc2.type = "square";
      osc2.frequency.setValueAtTime(bassFreq * (step % 4 === 2 ? 1.414 : 0.5), t);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(step % 4 === 0 ? 340 : 190, t);
      filter.frequency.exponentialRampToValueAtTime(75, t + 0.22);
      filter.Q.value = 5.5;

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.28, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(this.bgmGain);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.25);
      osc2.stop(t + 0.25);

      if (step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = "sine";
        kick.frequency.setValueAtTime(115, t);
        kick.frequency.exponentialRampToValueAtTime(28, t + 0.18);
        kGain.gain.setValueAtTime(0.45, t);
        kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        kick.connect(kGain);
        kGain.connect(this.bgmGain);
        kick.start(t);
        kick.stop(t + 0.21);
      }

      if (this.noiseBuffer && step % 2 === 0) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = "bandpass";
        hp.frequency.setValueAtTime(step % 4 === 2 ? 1800 : 4200, t);
        hp.Q.value = 3.2;
        const nGain = this.ctx.createGain();
        const peak = step % 4 === 2 ? 0.16 : 0.07;
        nGain.gain.setValueAtTime(peak, t);
        nGain.gain.exponentialRampToValueAtTime(0.001, t + (step % 4 === 2 ? 0.12 : 0.05));
        noise.connect(hp);
        hp.connect(nGain);
        nGain.connect(this.bgmGain);
        noise.start(t);
        noise.stop(t + 0.13);
      }

      if (step % 8 === 0) {
        const drone = this.ctx.createOscillator();
        const dGain = this.ctx.createGain();
        drone.type = "sawtooth";
        drone.frequency.setValueAtTime(droneNotes[(step / 8) % droneNotes.length], t);
        const dFilter = this.ctx.createBiquadFilter();
        dFilter.type = "lowpass";
        dFilter.frequency.setValueAtTime(150, t);
        dGain.gain.setValueAtTime(0.001, t);
        dGain.gain.linearRampToValueAtTime(0.14, t + 0.4);
        dGain.gain.exponentialRampToValueAtTime(0.001, t + 1.85);
        drone.connect(dFilter);
        dFilter.connect(dGain);
        dGain.connect(this.bgmGain);
        drone.start(t);
        drone.stop(t + 1.9);
      }

      this.bgmStep += 1;
    }, 230);
  }

  public playSniperStart(): void {
    if (!this.ctx || !this.sfxGain || !this.audioEnabled) return;
    const t = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = "sawtooth";
    sub.frequency.setValueAtTime(65, t);
    sub.frequency.exponentialRampToValueAtTime(32, t + 0.65);
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    sub.connect(g);
    g.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.72);
  }

  public playPartAssemble(milestoneIndex: number): void {
    if (!this.ctx || !this.sfxGain || !this.audioEnabled) return;
    const t = this.ctx.currentTime;
    const pitchBoost = 1 + milestoneIndex * 0.08;

    const osc = this.ctx.createOscillator();
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.makeDistortionCurve(220);
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140 * pitchBoost, t);
    osc.frequency.exponentialRampToValueAtTime(42 * pitchBoost, t + 0.28);

    gain.gain.setValueAtTime(0.55, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

    osc.connect(shaper);
    shaper.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.32);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(950 + milestoneIndex * 280, t);
      bp.Q.value = 2.4;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.35, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      n.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxGain);
      n.start(t);
      n.stop(t + 0.19);
    }
  }

  public playSniperReady(): void {
    if (!this.ctx || !this.sfxGain || !this.audioEnabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.14);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.45);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  public playSniperShot(slowMo = false): void {
    if (!this.ctx || !this.sfxGain || !this.audioEnabled) return;
    const t = this.ctx.currentTime;
    const scale = slowMo ? 0.55 : 1.0;

    const boom = this.ctx.createOscillator();
    const dist = this.ctx.createWaveShaper();
    dist.curve = this.makeDistortionCurve(360);
    const bGain = this.ctx.createGain();
    boom.type = "sawtooth";
    boom.frequency.setValueAtTime(180 * scale, t);
    boom.frequency.exponentialRampToValueAtTime(24 * scale, t + 0.75 * scale);
    bGain.gain.setValueAtTime(0.9, t);
    bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.8 * scale);
    boom.connect(dist);
    dist.connect(bGain);
    bGain.connect(this.sfxGain);
    boom.start(t);
    boom.stop(t + 0.82 * scale);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(3400 * scale, t);
      lp.frequency.exponentialRampToValueAtTime(180, t + 0.65 * scale);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.75, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.68 * scale);
      n.connect(lp);
      lp.connect(nGain);
      nGain.connect(this.sfxGain);
      n.start(t);
      n.stop(t + 0.7 * scale);
    }
  }

  public playBackGunVolley(): void {
    if (!this.ctx || !this.sfxGain || !this.audioEnabled) return;
    const t = this.ctx.currentTime;

    const thump = this.ctx.createOscillator();
    const dist = this.ctx.createWaveShaper();
    dist.curve = this.makeDistortionCurve(340);
    const gain = this.ctx.createGain();
    thump.type = "sawtooth";
    thump.frequency.setValueAtTime(145, t);
    thump.frequency.exponentialRampToValueAtTime(28, t + 0.16);
    gain.gain.setValueAtTime(0.68, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    thump.connect(dist);
    dist.connect(gain);
    gain.connect(this.sfxGain);
    thump.start(t);
    thump.stop(t + 0.18);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1250, t);
      bp.Q.value = 1.4;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.55, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      n.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxGain);
      n.start(t);
      n.stop(t + 0.15);
    }
  }

  public playMouthMuzzleVolley(): void {
    if (!this.ctx || !this.sfxGain || !this.audioEnabled) return;
    const t = this.ctx.currentTime;

    const roar = this.ctx.createOscillator();
    const dist = this.ctx.createWaveShaper();
    dist.curve = this.makeDistortionCurve(420);
    const gain = this.ctx.createGain();
    roar.type = "square";
    roar.frequency.setValueAtTime(190, t);
    roar.frequency.exponentialRampToValueAtTime(34, t + 0.19);
    gain.gain.setValueAtTime(0.72, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    roar.connect(dist);
    dist.connect(gain);
    gain.connect(this.sfxGain);
    roar.start(t);
    roar.stop(t + 0.21);

    if (this.noiseBuffer) {
      const tear = this.ctx.createBufferSource();
      tear.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.setValueAtTime(2100, t);
      hp.Q.value = 1.1;
      const tGain = this.ctx.createGain();
      tGain.gain.setValueAtTime(0.62, t);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      tear.connect(hp);
      hp.connect(tGain);
      tGain.connect(this.sfxGain);
      tear.start(t);
      tear.stop(t + 0.17);
    }
  }

  public playAttackSwing(heavy = false, isRapid = false): void {
    if (!this.ctx || !this.sfxGain || !this.audioEnabled) return;
    const t = this.ctx.currentTime;
    const dur = isRapid ? 0.08 : heavy ? 0.28 : 0.16;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = heavy ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(heavy ? 165 : isRapid ? 260 : 220, t);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 36 : 58, t + dur);
    gain.gain.setValueAtTime(isRapid ? 0.25 : heavy ? 0.55 : 0.36, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  public playBrutalHit(guarded = false, heavy = false): void {
    if (!this.ctx || !this.sfxGain || !this.audioEnabled) return;
    const t = this.ctx.currentTime;

    if (guarded) {
      const metal = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      metal.type = "square";
      metal.frequency.setValueAtTime(540, t);
      metal.frequency.exponentialRampToValueAtTime(140, t + 0.14);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      metal.connect(g);
      g.connect(this.sfxGain);
      metal.start(t);
      metal.stop(t + 0.16);
      return;
    }

    const punch = this.ctx.createOscillator();
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.makeDistortionCurve(280);
    const pGain = this.ctx.createGain();
    punch.type = "sawtooth";
    punch.frequency.setValueAtTime(heavy ? 135 : 105, t);
    punch.frequency.exponentialRampToValueAtTime(26, t + (heavy ? 0.36 : 0.22));
    pGain.gain.setValueAtTime(heavy ? 0.72 : 0.48, t);
    pGain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.38 : 0.24));
    punch.connect(shaper);
    shaper.connect(pGain);
    pGain.connect(this.sfxGain);
    punch.start(t);
    punch.stop(t + (heavy ? 0.4 : 0.26));

    if (this.noiseBuffer) {
      const tear = this.ctx.createBufferSource();
      tear.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(720, t);
      bp.frequency.linearRampToValueAtTime(260, t + 0.24);
      bp.Q.value = 1.6;
      const tGain = this.ctx.createGain();
      tGain.gain.setValueAtTime(heavy ? 0.52 : 0.34, t);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      tear.connect(bp);
      bp.connect(tGain);
      tGain.connect(this.sfxGain);
      tear.start(t);
      tear.stop(t + 0.26);
    }
  }

  public playTransformationRoar(intense = true): void {
    if (!this.ctx || !this.sfxGain || !this.audioEnabled) return;
    const t = this.ctx.currentTime;
    const dur = intense ? 0.95 : 0.55;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const dist = this.ctx.createWaveShaper();
    dist.curve = this.makeDistortionCurve(320);
    const gain = this.ctx.createGain();

    osc1.type = "sawtooth";
    osc2.type = "square";
    osc1.frequency.setValueAtTime(intense ? 92 : 78, t);
    osc1.frequency.exponentialRampToValueAtTime(28, t + dur);
    osc2.frequency.setValueAtTime(intense ? 130 : 110, t);
    osc2.frequency.exponentialRampToValueAtTime(34, t + dur);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(intense ? 0.78 : 0.5, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc1.connect(dist);
    osc2.connect(dist);
    dist.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.03);
    osc2.stop(t + dur + 0.03);
  }

  public playMassiveExplosion(): void {
    if (!this.ctx || !this.sfxGain || !this.audioEnabled) return;
    const t = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(95, t);
    sub.frequency.exponentialRampToValueAtTime(20, t + 1.15);
    gain.gain.setValueAtTime(0.95, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    sub.connect(gain);
    gain.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 1.22);

    if (this.noiseBuffer) {
      const blast = this.ctx.createBufferSource();
      blast.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2200, t);
      lp.frequency.exponentialRampToValueAtTime(110, t + 1.1);
      const bGain = this.ctx.createGain();
      bGain.gain.setValueAtTime(0.85, t);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 1.12);
      blast.connect(lp);
      lp.connect(bGain);
      bGain.connect(this.sfxGain);
      blast.start(t);
      blast.stop(t + 1.15);
    }
  }
}

const soundEngine = new BrutalSoundEngine();

// --- 第1章（全8話）＆ 第2章（全9話）エピソード ---
const CHAPTER_1_EPISODES: EpisodeDef[] = [
  { ep: 1, title: "第1章 Ep.1：羅刹学園の朝", desc: "屏風ヶ浦帆稀との基礎模擬戦。血蝕解放の感覚を掴もう。", enemy: "homare", stage: 1, reward: 220 },
  { ep: 2, title: "第1章 Ep.2：冷徹なる教官", desc: "無陀野無人の鋭い牽制を突破せよ。", enemy: "mudano", stage: 1, reward: 260 },
  { ep: 3, title: "第1章 Ep.3：双刃の疾風", desc: "皇后崎迅の高速連撃に対抗せよ。", enemy: "jin", stage: 2, reward: 300 },
  { ep: 4, title: "第1章 Ep.4：血気の逆流", desc: "血蝕解放から暴走の兆しへ迫る激戦。", enemy: "homare", stage: 2, reward: 340 },
  { ep: 5, title: "第1章 Ep.5：重火器テスト・羅刹", desc: "暴走時の背中銃弾幕とガード連携を実践せよ。", enemy: "jin", stage: 1, reward: 380 },
  { ep: 6, title: "第1章 Ep.6：自我の臨界点", desc: "HP減少と暴走の狭間で突き進む高難度戦。", enemy: "mudano", stage: 2, reward: 420 },
  { ep: 7, title: "第1章 Ep.7：紅蓮の共鳴", desc: "血蝕技と連射弾幕で敵陣を粉砕せよ。", enemy: "homare", stage: 3, reward: 470 },
  { ep: 8, title: "第1章 Ep.8：暴走・十二銃陣", desc: "第1章最終話！重火器陣を展開し暴走を制せ。", enemy: "mudano", stage: 3, reward: 560 },
];

const CHAPTER_2_EPISODES: EpisodeDef[] = [
  { ep: 1, title: "第2章 Ep.1：炎鬼の胎動", desc: "Zキーで5秒集中し腕から血蝕スナイパー形成→スコープ狙撃！", enemy: "jin", stage: 2, reward: 280 },
  { ep: 2, title: "第2章 Ep.2：紅蓮の業火", desc: "スナイパー狙撃と炎鬼の紅蓮弾で敵陣を焼き払え。", enemy: "homare", stage: 2, reward: 320 },
  { ep: 3, title: "第2章 Ep.3：黒雨を薙ぐ炎", desc: "無陀野無人の黒血弾をスナイパー＆機動で切り抜けろ。", enemy: "mudano", stage: 3, reward: 360 },
  { ep: 4, title: "第2章 Ep.4：鬼血の共鳴", desc: "極限の攻防の中で血蝕スナイパーと炎鬼を極めよ。", enemy: "homare", stage: 3, reward: 400 },
  { ep: 5, title: "第2章 Ep.5：双刃との宿命戦", desc: "皇后崎迅との死闘。スロー演出の狙撃を叩き込め。", enemy: "jin", stage: 3, reward: 450 },
  { ep: 6, title: "第2章 Ep.6：血の嵐と業火", desc: "広大なアリーナで遠距離狙撃と近接連撃を切り替えろ。", enemy: "mudano", stage: 2, reward: 490 },
  { ep: 7, title: "第2章 Ep.7：鋼鉄の剛槌", desc: "屏風ヶ浦帆稀の重撃をかわし急所を撃ち抜け。", enemy: "homare", stage: 2, reward: 530 },
  { ep: 8, title: "第2章 Ep.8：紅蓮の修羅道", desc: "炎鬼覚醒と12秒フィニッシュで圧倒的決着をつけろ。", enemy: "jin", stage: 3, reward: 580 },
  { ep: 9, title: "第2章 Ep.9：炎鬼・紅蓮終焉", desc: "第2章最終話！血蝕解放スナイパーと炎鬼のすべてを解き放て。", enemy: "mudano", stage: 3, reward: 700 },
];

const CHARACTERS: Record<CharacterKey, CharacterSpec> = {
  shiki: {
    id: "shiki",
    name: "一ノ瀬 四季",
    roleTitle: "羅刹学園・鬼の血を引く少年",
    bloodArtName: "血蝕解放・凶暴重火乱舞",
    specialName: "紅蓮血閃・零式",
    styleSummary: "紅蓮の血銃と怒涛の連撃で圧倒する主人公",
    maxHp: 2600,
    moveSpeed: 9.4,
    lightDamage: 125,
    heavyDamage: 220,
    specialDamage: 310,
    scale: 1.0,
    awakenedScale: 1.08,
    palette: {
      jacket: 0x161922,
      pants: 0x1e2533,
      skin: 0xf7cbb0,
      hair: 0x2563eb,
      accent: 0xff1e42,
      weapon: 0xdbeafe,
      aura: 0xff1e42,
    },
    weaponKind: "gun_burst",
  },
  mudano: {
    id: "mudano",
    name: "無陀野 無人",
    roleTitle: "羅刹学園・冷徹なる教官",
    bloodArtName: "血蝕解放・黒雨血傘",
    specialName: "黒閃血雨・断界",
    styleSummary: "血傘から放つ無数の黒血弾と精密カウンター",
    maxHp: 2800,
    moveSpeed: 9.9,
    lightDamage: 132,
    heavyDamage: 230,
    specialDamage: 325,
    scale: 1.04,
    awakenedScale: 1.1,
    palette: {
      jacket: 0x121620,
      pants: 0x1b2230,
      skin: 0xf2c5a8,
      hair: 0x1e293b,
      accent: 0xe11d48,
      weapon: 0x94a3b8,
      aura: 0xdc2626,
    },
    weaponKind: "umbrella_rain",
  },
  jin: {
    id: "jin",
    name: "皇后崎 迅",
    roleTitle: "羅刹学園・双刃の鬼戦士",
    bloodArtName: "血蝕解放・双刃血風",
    specialName: "紅蓮双刃・裂空",
    styleSummary: "電光石火の斬撃と血刃の連閃で切り裂く",
    maxHp: 2550,
    moveSpeed: 10.6,
    lightDamage: 128,
    heavyDamage: 218,
    specialDamage: 305,
    scale: 1.0,
    awakenedScale: 1.08,
    palette: {
      jacket: 0x1e1b4b,
      pants: 0x172033,
      skin: 0xf5c7aa,
      hair: 0x3b82f6,
      accent: 0xf43f5e,
      weapon: 0xe2e8f0,
      aura: 0xf43f5e,
    },
    weaponKind: "cutter_blades",
  },
  homare: {
    id: "homare",
    name: "屏風ヶ浦 帆稀",
    roleTitle: "羅刹学園・剛毅なる血槌使い",
    bloodArtName: "血蝕解放・業火巨槌",
    specialName: "紅蓮破砕・剛撃",
    styleSummary: "巨大な血槌による圧倒的破壊力と衝撃波",
    maxHp: 2700,
    moveSpeed: 9.6,
    lightDamage: 130,
    heavyDamage: 240,
    specialDamage: 330,
    scale: 0.98,
    awakenedScale: 1.06,
    palette: {
      jacket: 0x3b0764,
      pants: 0x2e1065,
      skin: 0xf8d2b8,
      hair: 0xdb2777,
      accent: 0xf472b6,
      weapon: 0xfbcfe8,
      aura: 0xe879f9,
    },
    weaponKind: "colossus_maul",
  },
};

const FINISH_QUOTES: Record<CharacterKey, string> = {
  shiki: "『凶暴と自我の崩壊――口も銃陣も、血の果てまで撃ち抜く!!』",
  mudano: "『無駄だ。黒雨と血の渦に沈め。』",
  jin: "『瞬きする間に粉々に切り刻んでやる!!』",
  homare: "『全力全開！木っ端微塵に砕く!!』",
};

const SHOP_SKILLS = [
  { id: "blood_surge", name: "血気高揚", desc: "攻撃時の血蝕ゲージ獲得量を少し強化", cost: 300 },
  { id: "enki_drive", name: "炎鬼導火", desc: "炎鬼ゲージの獲得量を少し強化", cost: 500 },
  { id: "rampage_core", name: "暴走炉心", desc: "暴走ゲージの蓄積速度をわずかに底上げ", cost: 800 },
  { id: "crimson_edge", name: "紅蓮刃強化", desc: "強攻撃・血蝕スキルダメージ +20%", cost: 450 },
];

const SAVE_KEY = "tougen_anki_ultimate_save_v1";

function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        km: typeof parsed.km === "number" ? parsed.km : 1200,
        attackLevel: typeof parsed.attackLevel === "number" ? parsed.attackLevel : 1,
        unlockedSkills: Array.isArray(parsed.unlockedSkills) ? parsed.unlockedSkills : ["blood_surge"],
        skillSlots: typeof parsed.skillSlots === "number" ? parsed.skillSlots : 2,
        clearedChapters: Array.isArray(parsed.clearedChapters) ? parsed.clearedChapters : [],
      };
    }
  } catch {
    // ignore
  }
  return {
    km: 1200,
    attackLevel: 1,
    unlockedSkills: ["blood_surge"],
    skillSlots: 2,
    clearedChapters: [],
  };
}

function persistSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

// --- Crimson Inferno Style Three.js Scene ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x13070d);
scene.fog = new THREE.FogExp2(0x13070d, 0.0085);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 280);
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
document.body.style.margin = "0";
document.body.style.overflow = "hidden";
document.body.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xfff1f2, 0x261522, 1.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5eb, 2.95);
sunLight.position.set(18, 34, 22);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 115;
sunLight.shadow.bias = -0.0005;
const dShadow = 38;
sunLight.shadow.camera.left = -dShadow;
sunLight.shadow.camera.right = dShadow;
sunLight.shadow.camera.top = dShadow;
sunLight.shadow.camera.bottom = -dShadow;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0xff4d6d, 1.35);
rimLight.position.set(-22, 16, -24);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.95);
fillLight.position.set(0, 12, -28);
scene.add(fillLight);

const arenaGroup = new THREE.Group();
scene.add(arenaGroup);

const floorMat = new THREE.MeshStandardMaterial({
  color: 0x1e1624,
  roughness: 0.36,
  metalness: 0.45,
});
const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(46, 72), floorMat);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.receiveShadow = true;
arenaGroup.add(floorMesh);

const innerBloodCircle = new THREE.Mesh(
  new THREE.RingGeometry(11.8, 12.2, 64),
  new THREE.MeshBasicMaterial({ color: 0x991b1b, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
);
innerBloodCircle.rotation.x = -Math.PI / 2;
innerBloodCircle.position.y = 0.02;
arenaGroup.add(innerBloodCircle);

const gridHelper = new THREE.PolarGridHelper(41.5, 16, 8, 64, 0x4c1d2f, 0x261729);
gridHelper.position.y = 0.015;
arenaGroup.add(gridHelper);

const outerRing = new THREE.Mesh(
  new THREE.RingGeometry(41.5, 43.4, 72),
  new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0x99001f,
    emissiveIntensity: 0.85,
    roughness: 0.28,
    metalness: 0.65,
    side: THREE.DoubleSide,
  })
);
outerRing.rotation.x = -Math.PI / 2;
outerRing.position.y = 0.03;
arenaGroup.add(outerRing);

// --- 血蝕スナイパー準備中に敵の足元・周囲へ出現する赤い時間停止リング ---
const enemyTimeStopGroup = new THREE.Group();
enemyTimeStopGroup.visible = false;
scene.add(enemyTimeStopGroup);

const stopOuterRing = new THREE.Mesh(
  new THREE.RingGeometry(1.75, 2.25, 48),
  new THREE.MeshBasicMaterial({
    color: 0xff0033,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  })
);
stopOuterRing.rotation.x = -Math.PI / 2;
stopOuterRing.position.y = 0.09;

const stopInnerRing = new THREE.Mesh(
  new THREE.RingGeometry(0.85, 1.15, 36),
  new THREE.MeshBasicMaterial({
    color: 0xff4d6d,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  })
);
stopInnerRing.rotation.x = -Math.PI / 2;
stopInnerRing.position.y = 0.14;

const stopHaloRing = new THREE.Mesh(
  new THREE.TorusGeometry(1.55, 0.045, 10, 40),
  new THREE.MeshBasicMaterial({
    color: 0xff1e42,
    transparent: true,
    opacity: 0.85,
  })
);
stopHaloRing.rotation.x = Math.PI / 2;
stopHaloRing.position.y = 1.15;

enemyTimeStopGroup.add(stopOuterRing, stopInnerRing, stopHaloRing);

const stagePropsGroup = new THREE.Group();
arenaGroup.add(stagePropsGroup);

const ambientEmbers: { mesh: THREE.Mesh; speedY: number; phase: number; radius: number; angle: number }[] = [];
const emberGroup = new THREE.Group();
scene.add(emberGroup);
for (let i = 0; i < 65; i++) {
  const isCrimson = i % 3 !== 0;
  const ember = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.08 + Math.random() * 0.09, 0),
    new THREE.MeshBasicMaterial({
      color: isCrimson ? 0xff1e42 : 0xfbbf24,
      transparent: true,
      opacity: 0.72,
    })
  );
  const angle = Math.random() * Math.PI * 2;
  const radius = 3 + Math.random() * 34;
  ember.position.set(Math.cos(angle) * radius, Math.random() * 14, Math.sin(angle) * radius);
  emberGroup.add(ember);
  ambientEmbers.push({
    mesh: ember,
    speedY: 0.8 + Math.random() * 1.6,
    phase: Math.random() * Math.PI * 2,
    radius,
    angle,
  });
}

function applyStageTheme(stageId: number): void {
  stagePropsGroup.clear();
  if (stageId === 1) {
    scene.background = new THREE.Color(0x160912);
    (scene.fog as THREE.FogExp2).color.setHex(0x160912);
    floorMat.color.setHex(0x211829);
    sunLight.color.setHex(0xfff5eb);
    sunLight.intensity = 2.95;
    (outerRing.material as THREE.MeshStandardMaterial).color.setHex(0xff1e42);
    (outerRing.material as THREE.MeshStandardMaterial).emissive.setHex(0x881337);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x292033, roughness: 0.36, metalness: 0.62 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xff1e42,
      emissive: 0x99001f,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 15, 2.4), pillarMat);
      pillar.position.set(Math.cos(ang) * 34, 7.5, Math.sin(ang) * 34);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      const rune = new THREE.Mesh(new THREE.BoxGeometry(0.32, 12, 2.55), trimMat);
      rune.position.set(Math.cos(ang) * 34, 7.5, Math.sin(ang) * 34);
      stagePropsGroup.add(pillar, rune);
    }
  } else if (stageId === 2) {
    scene.background = new THREE.Color(0x0d1224);
    (scene.fog as THREE.FogExp2).color.setHex(0x0d1224);
    floorMat.color.setHex(0x182036);
    sunLight.color.setHex(0xe2e8f0);
    sunLight.intensity = 2.85;
    (outerRing.material as THREE.MeshStandardMaterial).color.setHex(0xf43f5e);
    (outerRing.material as THREE.MeshStandardMaterial).emissive.setHex(0x9f1239);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.26, metalness: 0.85 });
    const neonMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xe11d48,
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const spire = new THREE.Mesh(new THREE.BoxGeometry(3.2, 22, 3.2), steelMat);
      spire.position.set(Math.cos(ang) * 36, 11, Math.sin(ang) * 36);
      spire.castShadow = true;
      spire.receiveShadow = true;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 19, 3.35), neonMat);
      strip.position.set(Math.cos(ang) * 36, 11, Math.sin(ang) * 36);
      stagePropsGroup.add(spire, strip);
    }
  } else {
    scene.background = new THREE.Color(0x22060e);
    (scene.fog as THREE.FogExp2).color.setHex(0x22060e);
    floorMat.color.setHex(0x240b14);
    sunLight.color.setHex(0xffd6cc);
    sunLight.intensity = 3.05;
    (outerRing.material as THREE.MeshStandardMaterial).color.setHex(0xff0033);
    (outerRing.material as THREE.MeshStandardMaterial).emissive.setHex(0xb91c1c);
    const altarMat = new THREE.MeshStandardMaterial({ color: 0x2b0b16, roughness: 0.34, metalness: 0.7 });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0xff1e42,
      emissive: 0xff0033,
      emissiveIntensity: 1.4,
      roughness: 0.18,
    });
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const obelisk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 19, 2.6), altarMat);
      obelisk.position.set(Math.cos(ang) * 35, 9.5, Math.sin(ang) * 35);
      obelisk.castShadow = true;
      obelisk.receiveShadow = true;
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.48, 15, 2.8), crimsonMat);
      core.position.set(Math.cos(ang) * 35, 9.5, Math.sin(ang) * 35);
      stagePropsGroup.add(obelisk, core);
    }
  }
}

applyStageTheme(1);

// --- 腕から血が流れ出し、5秒かけて精密に組み上がる血蝕スナイパーライフル ---
function createSniperRigVisual(): SniperRigVisual {
  const group = new THREE.Group();
  group.position.set(0.42, 1.32, 0.34);
  group.visible = false;

  const bloodCoreMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xff0033,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.35,
    transparent: true,
    opacity: 0.95,
  });
  const bloodVeinMat = new THREE.MeshBasicMaterial({
    color: 0xff1e42,
    transparent: true,
    opacity: 0.95,
  });
  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    emissive: 0x3b0712,
    emissiveIntensity: 0.42,
    metalness: 0.88,
    roughness: 0.22,
    transparent: true,
    opacity: 1,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x0d1117,
    emissive: 0x450a0a,
    emissiveIntensity: 0.5,
    metalness: 0.92,
    roughness: 0.18,
    transparent: true,
    opacity: 1,
  });
  const crimsonTrimMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xdc2626,
    emissiveIntensity: 0.85,
    metalness: 0.65,
    roughness: 0.24,
    transparent: true,
    opacity: 1,
  });
  const lensGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff2a4b,
    transparent: true,
    opacity: 0.95,
  });

  const bloodCore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 1.35, 12), bloodCoreMat);
  bloodCore.rotation.x = Math.PI / 2;
  bloodCore.position.set(0, 0.01, 0.42);
  group.add(bloodCore);

  const bloodVeinsGroup = new THREE.Group();
  const veinPaths = [
    [
      new THREE.Vector3(0, -0.05, -0.18),
      new THREE.Vector3(0.06, 0.02, 0.25),
      new THREE.Vector3(0.05, 0.06, 0.85),
      new THREE.Vector3(0.02, 0.06, 1.85),
    ],
    [
      new THREE.Vector3(0, -0.05, -0.18),
      new THREE.Vector3(-0.06, 0.03, 0.28),
      new THREE.Vector3(-0.05, 0.06, 0.92),
      new THREE.Vector3(-0.02, 0.06, 1.85),
    ],
    [
      new THREE.Vector3(0, 0.03, 0.05),
      new THREE.Vector3(0.04, 0.14, 0.25),
      new THREE.Vector3(0, 0.17, 0.56),
    ],
  ];
  for (const pts of veinPaths) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.014, 6, false), bloodVeinMat);
    bloodVeinsGroup.add(tube);
  }
  group.add(bloodVeinsGroup);

  const receiverGroup = new THREE.Group();
  const upperReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.78), gunMetalMat);
  upperReceiver.position.set(0, 0.03, 0.22);
  const lowerReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.09, 0.62), darkSteelMat);
  lowerReceiver.position.set(0, -0.04, 0.2);
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.024, 0.84), darkSteelMat);
  topRail.position.set(0, 0.105, 0.26);
  const bloodInlay = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.024, 0.64), crimsonTrimMat);
  bloodInlay.position.set(0, 0.04, 0.24);
  const pistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.24, 0.12), darkSteelMat);
  pistolGrip.position.set(0, -0.15, -0.02);
  pistolGrip.rotation.x = 0.34;
  const boltHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 8), crimsonTrimMat);
  boltHandle.rotation.z = Math.PI / 2.6;
  boltHandle.position.set(0.075, 0.05, 0.08);
  receiverGroup.add(upperReceiver, lowerReceiver, topRail, bloodInlay, pistolGrip, boltHandle);
  group.add(receiverGroup);

  const stockGroup = new THREE.Group();
  const stockBeamTop = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.56), gunMetalMat);
  stockBeamTop.position.set(0, 0.02, -0.44);
  const stockBeamBot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.52), darkSteelMat);
  stockBeamBot.position.set(0, -0.09, -0.42);
  stockBeamBot.rotation.x = -0.14;
  const cheekPad = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.05, 0.26), crimsonTrimMat);
  cheekPad.position.set(0, 0.065, -0.42);
  const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.22, 0.05), darkSteelMat);
  buttPlate.position.set(0, -0.03, -0.71);
  stockGroup.add(stockBeamTop, stockBeamBot, cheekPad, buttPlate);
  group.add(stockGroup);

  const barrelGroup = new THREE.Group();
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.105, 0.68), gunMetalMat);
  handguard.position.set(0, 0.045, 0.88);
  for (let v = 0; v < 5; v++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.025, 0.065), crimsonTrimMat);
    vent.position.set(0, 0.05, 0.64 + v * 0.12);
    barrelGroup.add(vent);
  }
  const mainBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 1.38, 12), darkSteelMat);
  mainBarrel.rotation.x = Math.PI / 2;
  mainBarrel.position.set(0, 0.055, 1.42);
  const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 8), crimsonTrimMat);
  gasTube.rotation.x = Math.PI / 2;
  gasTube.position.set(0, 0.088, 1.05);
  barrelGroup.add(handguard, mainBarrel, gasTube);
  group.add(barrelGroup);

  const muzzleGroup = new THREE.Group();
  const brakeBody = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.068, 0.24), darkSteelMat);
  brakeBody.position.set(0, 0.055, 2.18);
  const brakeCore = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.022, 0.18), crimsonTrimMat);
  brakeCore.position.set(0, 0.055, 2.18);
  muzzleGroup.add(brakeBody, brakeCore);
  group.add(muzzleGroup);

  const magazineGroup = new THREE.Group();
  const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.25, 0.18), darkSteelMat);
  magBody.position.set(0, -0.17, 0.34);
  magBody.rotation.x = -0.15;
  const magStripe = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.18, 0.04), crimsonTrimMat);
  magStripe.position.set(0, -0.17, 0.34);
  magStripe.rotation.x = -0.15;
  magazineGroup.add(magBody, magStripe);
  group.add(magazineGroup);

  const bipodGroup = new THREE.Group();
  const bipodMount = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.09), darkSteelMat);
  bipodMount.position.set(0, -0.01, 1.16);
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.34, 8), gunMetalMat);
  legL.position.set(-0.11, -0.15, 1.18);
  legL.rotation.z = -0.38;
  legL.rotation.x = 0.18;
  const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.34, 8), gunMetalMat);
  legR.position.set(0.11, -0.15, 1.18);
  legR.rotation.z = 0.38;
  legR.rotation.x = 0.18;
  bipodGroup.add(bipodMount, legL, legR);
  group.add(bipodGroup);

  const scopeGroup = new THREE.Group();
  const ringFront = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 12), crimsonTrimMat);
  ringFront.rotation.x = Math.PI / 2;
  ringFront.position.set(0, 0.15, 0.44);
  const ringRear = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 12), crimsonTrimMat);
  ringRear.rotation.x = Math.PI / 2;
  ringRear.position.set(0, 0.15, 0.16);
  const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.58, 14), darkSteelMat);
  scopeTube.rotation.x = Math.PI / 2;
  scopeTube.position.set(0, 0.185, 0.28);
  const objectiveBell = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.038, 0.18, 14), gunMetalMat);
  objectiveBell.rotation.x = Math.PI / 2;
  objectiveBell.position.set(0, 0.185, 0.62);
  const ocularBell = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.14, 14), gunMetalMat);
  ocularBell.rotation.x = Math.PI / 2;
  ocularBell.position.set(0, 0.185, -0.04);
  const turretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.045, 10), crimsonTrimMat);
  turretTop.position.set(0, 0.23, 0.3);
  const lensGlow = new THREE.Mesh(new THREE.CircleGeometry(0.048, 16), lensGlowMat);
  lensGlow.position.set(0, 0.185, 0.712);
  scopeGroup.add(ringFront, ringRear, scopeTube, objectiveBell, ocularBell, turretTop, lensGlow);
  group.add(scopeGroup);

  return {
    group,
    bloodCore,
    bloodVeinsGroup,
    receiverGroup,
    stockGroup,
    barrelGroup,
    muzzleGroup,
    magazineGroup,
    bipodGroup,
    scopeGroup,
    lensGlow,
  };
}

function buildHeavyWeaponMesh(
  variant: number,
  gunMetalMat: THREE.Material,
  darkIronMat: THREE.Material,
  muzzleGlowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const kind = variant % 4;

  if (kind === 0) {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.4, 12), gunMetalMat);
    housing.rotation.x = Math.PI / 2;
    housing.position.z = 0.16;
    g.add(housing);
    for (let b = 0; b < 6; b++) {
      const ba = (b / 6) * Math.PI * 2;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.85, 8), darkIronMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(Math.cos(ba) * 0.12, Math.sin(ba) * 0.12, 0.6);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.1, 8), muzzleGlowMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(Math.cos(ba) * 0.12, Math.sin(ba) * 0.12, 1.04);
      g.add(barrel, tip);
    }
  } else if (kind === 1) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.46), gunMetalMat);
    frame.position.set(0, 0.04, 0.15);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 10), darkIronMat);
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(0, 0.05, 0.2);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.58, 8), gunMetalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.08, 0.56);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.15), darkIronMat);
    grip.position.set(0, -0.11, -0.05);
    grip.rotation.x = 0.35;
    g.add(frame, cyl, barrel, grip);
  } else if (kind === 2) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.19, 0.72), gunMetalMat);
    body.position.set(0, 0.04, 0.14);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.17, 0.36), darkIronMat);
    stock.position.set(0, -0.02, -0.34);
    stock.rotation.x = 0.15;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.15), darkIronMat);
    mag.position.set(0, -0.15, 0.2);
    mag.rotation.x = -0.22;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.64, 8), gunMetalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.74);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.14), muzzleGlowMat);
    muzzle.position.set(0, 0.06, 1.08);
    g.add(body, stock, mag, barrel, muzzle);
  } else {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.02, 12), gunMetalMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.05, 0.22);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 12), muzzleGlowMat);
    warhead.rotation.x = Math.PI / 2;
    warhead.position.set(0, 0.05, 0.88);
    g.add(tube, warhead);
  }

  return g;
}

function createRampageFiendVisual(): RampageFiendVisual {
  const root = new THREE.Group();
  root.visible = false;

  const crimsonFleshMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0x5c0412,
    emissiveIntensity: 0.9,
    roughness: 0.3,
    metalness: 0.2,
  });

  const rimEdgeMat = new THREE.MeshBasicMaterial({
    color: 0xffb3c6,
    transparent: true,
    opacity: 0.48,
    side: THREE.BackSide,
  });

  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xfff8fa,
    emissive: 0xffccd5,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });

  const blackHornMat = new THREE.MeshStandardMaterial({
    color: 0x090508,
    emissive: 0x1a050a,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.5,
  });

  const redTendrilMat = new THREE.MeshStandardMaterial({
    color: 0x9f1239,
    emissive: 0xff002b,
    emissiveIntensity: 1.05,
    roughness: 0.28,
    metalness: 0.2,
  });

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 1.05, 0);
  root.add(bodyGroup);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.56, 8, 16), crimsonFleshMat);
  torso.position.set(0, 0.25, 0);
  torso.rotation.x = 0.28;
  torso.castShadow = true;
  const torsoRim = new THREE.Mesh(new THREE.CapsuleGeometry(0.305, 0.58, 8, 16), rimEdgeMat);
  torsoRim.position.copy(torso.position);
  torsoRim.rotation.copy(torso.rotation);

  const chestPecL = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), crimsonFleshMat);
  chestPecL.position.set(-0.14, 0.46, 0.2);
  const chestPecR = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), crimsonFleshMat);
  chestPecR.position.set(0.14, 0.46, 0.2);
  bodyGroup.add(torso, torsoRim, chestPecL, chestPecR);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.86, 0.16);
  bodyGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 16), crimsonFleshMat);
  cranium.scale.set(0.95, 1.06, 1.15);
  cranium.castShadow = true;
  const craniumRim = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 16), rimEdgeMat);
  craniumRim.scale.copy(cranium.scale);
  headGroup.add(cranium, craniumRim);

  const hornCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.07, 0.2, 0.08),
    new THREE.Vector3(-0.26, 0.48, 0.02),
    new THREE.Vector3(-0.36, 0.75, -0.22),
    new THREE.Vector3(-0.22, 0.96, -0.46),
  ]);
  const hornL = new THREE.Mesh(new THREE.TubeGeometry(hornCurveL, 16, 0.072, 8, false), blackHornMat);
  hornL.castShadow = true;

  const hornCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.07, 0.2, 0.08),
    new THREE.Vector3(0.26, 0.48, 0.02),
    new THREE.Vector3(0.36, 0.75, -0.22),
    new THREE.Vector3(0.22, 0.96, -0.46),
  ]);
  const hornR = new THREE.Mesh(new THREE.TubeGeometry(hornCurveR, 16, 0.072, 8, false), blackHornMat);
  hornR.castShadow = true;
  headGroup.add(hornL, hornR);

  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.09, 0.12);
  headGroup.add(jawGroup);

  for (let i = -4; i <= 4; i++) {
    const tTop = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.095, 5), fangMat);
    tTop.position.set(i * 0.036, 0.03, 0.16);
    tTop.rotation.x = Math.PI;
    headGroup.add(tTop);

    const tBot = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 5), fangMat);
    tBot.position.set(i * 0.034, -0.02, 0.15);
    jawGroup.add(tBot);
  }

  const mouthMuzzlesGroup = new THREE.Group();
  mouthMuzzlesGroup.position.set(0, -0.02, 0.34);
  mouthMuzzlesGroup.visible = false;
  headGroup.add(mouthMuzzlesGroup);

  const muzzlePipeMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0xff0033,
    emissiveIntensity: 1.25,
    metalness: 0.75,
    roughness: 0.2,
  });
  const muzzleTipMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b });
  const muzzleCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  for (let m = 0; m < 12; m++) {
    const ang = (m / 12) * Math.PI * 2;
    const rad = m < 3 ? 0.08 : 0.22 + (m % 2) * 0.09;
    const pipeG = new THREE.Group();
    pipeG.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.9, 0.16 + (m % 3) * 0.1);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.68, 8), muzzlePipeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.z = 0.34;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.12), muzzleTipMat);
    tip.position.z = 0.7;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), muzzleCoreMat);
    core.position.z = 0.77;
    pipeG.add(pipe, tip, core);
    mouthMuzzlesGroup.add(pipeG);
  }

  const makeArm = (side: number) => {
    const armG = new THREE.Group();
    armG.position.set(side * 0.36, 0.52, 0.04);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.34, 6, 12), crimsonFleshMat);
    upper.position.set(side * 0.08, -0.2, 0.08);
    upper.rotation.z = -side * 0.25;
    upper.rotation.x = -0.35;
    upper.castShadow = true;

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.32, 6, 12), crimsonFleshMat);
    forearm.position.set(side * 0.14, -0.46, 0.24);
    forearm.rotation.x = -0.75;
    forearm.castShadow = true;

    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), crimsonFleshMat);
    fist.position.set(side * 0.15, -0.62, 0.38);
    armG.add(upper, forearm, fist);
    return armG;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyGroup.add(leftArm, rightArm);

  const makeLeg = (side: number) => {
    const legG = new THREE.Group();
    legG.position.set(side * 0.18, -0.05, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.38, 6, 12), crimsonFleshMat);
    thigh.position.set(0, -0.22, 0.05);
    thigh.rotation.x = -0.25;
    thigh.castShadow = true;

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.4, 6, 12), crimsonFleshMat);
    shin.position.set(0, -0.58, -0.04);
    shin.rotation.x = 0.22;
    shin.castShadow = true;

    legG.add(thigh, shin);
    return legG;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  const backWeaponsGroup = new THREE.Group();
  backWeaponsGroup.position.set(0, 1.35, -0.22);
  root.add(backWeaponsGroup);

  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0x450a0a,
    emissiveIntensity: 0.55,
    metalness: 0.85,
    roughness: 0.24,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x2a050c,
    emissiveIntensity: 0.4,
    metalness: 0.8,
    roughness: 0.32,
  });
  const muzzleGlowMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b });

  const turretGuns: THREE.Group[] = [];
  const turretBasePositions: THREE.Vector3[] = [];
  const gunCount = 8;
  for (let i = 0; i < gunCount; i++) {
    const tNorm = gunCount > 1 ? i / (gunCount - 1) : 0.5;
    const spreadAng = (tNorm - 0.5) * Math.PI * 1.15;
    const gunY = -0.45 + (i % 3) * 0.48;
    const gunX = Math.sin(spreadAng) * 1.65;
    const gunZ = -0.35 - Math.cos(spreadAng) * 0.55;

    const tendrilCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.1, 0.05),
      new THREE.Vector3(gunX * 0.42, gunY * 0.45 + 0.18, gunZ * 0.45 - 0.25),
      new THREE.Vector3(gunX * 0.78, gunY * 0.82, gunZ * 0.82),
      new THREE.Vector3(gunX, gunY, gunZ),
    ]);
    const tendrilMesh = new THREE.Mesh(
      new THREE.TubeGeometry(tendrilCurve, 14, 0.055, 8, false),
      redTendrilMat
    );
    backWeaponsGroup.add(tendrilMesh);

    const gunGroup = buildHeavyWeaponMesh(i, gunMetalMat, darkIronMat, muzzleGlowMat);
    const basePos = new THREE.Vector3(gunX, gunY, gunZ);
    gunGroup.position.copy(basePos);
    gunGroup.rotation.set(0, 0, 0);
    backWeaponsGroup.add(gunGroup);
    turretGuns.push(gunGroup);
    turretBasePositions.push(basePos);
  }

  return {
    root,
    bodyGroup,
    headGroup,
    jawGroup,
    mouthMuzzlesGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    backWeaponsGroup,
    turretGuns,
    turretBasePositions,
  };
}

// --- Crimson Inferno UI Overlay ---
const uiRoot = document.createElement("div");
uiRoot.style.cssText = `
  position: fixed; inset: 0; pointer-events: none;
  font-family: "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif; color: #fff;
`;
document.body.appendChild(uiRoot);

const letterboxTop = document.createElement("div");
const letterboxBottom = document.createElement("div");
letterboxTop.style.cssText =
  "position:fixed;left:0;right:0;top:0;height:0;background:#000;transition:height 0.25s ease;z-index:25;";
letterboxBottom.style.cssText =
  "position:fixed;left:0;right:0;bottom:0;height:0;background:#000;transition:height 0.25s ease;z-index:25;";
uiRoot.appendChild(letterboxTop);
uiRoot.appendChild(letterboxBottom);

const flashOverlay = document.createElement("div");
flashOverlay.style.cssText = "position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:24;";
uiRoot.appendChild(flashOverlay);

// オーディオ切替ボタン（右上常設）
const audioToggleBar = document.createElement("div");
audioToggleBar.style.cssText = `
  position: fixed; top: 14px; right: 16px; display: flex; gap: 6px; z-index: 35; pointer-events: auto;
`;
const sfxMuteBtn = document.createElement("button");
sfxMuteBtn.type = "button";
sfxMuteBtn.textContent = "SFX: ON";
sfxMuteBtn.style.cssText = `
  padding: 5px 10px; border-radius: 6px; border: 1px solid rgba(255,42,75,0.6);
  background: rgba(20,6,12,0.88); color: #fda4af; font-size: 11px; font-weight: 800; cursor: pointer;
`;
const bgmToggleBtn = document.createElement("button");
bgmToggleBtn.type = "button";
bgmToggleBtn.textContent = "BGM: ON";
bgmToggleBtn.style.cssText = `
  padding: 5px 10px; border-radius: 6px; border: 1px solid rgba(255,42,75,0.6);
  background: rgba(20,6,12,0.88); color: #fde047; font-size: 11px; font-weight: 800; cursor: pointer;
`;
sfxMuteBtn.onclick = () => {
  soundEngine.unlock();
  const nextMuted = soundEngine.audioEnabled;
  soundEngine.setMasterMuted(nextMuted);
  sfxMuteBtn.textContent = nextMuted ? "SFX: OFF" : "SFX: ON";
  sfxMuteBtn.style.color = nextMuted ? "#94a3b8" : "#fda4af";
};
bgmToggleBtn.onclick = () => {
  soundEngine.unlock();
  const on = soundEngine.toggleBgm();
  bgmToggleBtn.textContent = on ? "BGM: ON" : "BGM: OFF";
  bgmToggleBtn.style.color = on ? "#fde047" : "#94a3b8";
};
audioToggleBar.append(sfxMuteBtn, bgmToggleBtn);
uiRoot.appendChild(audioToggleBar);

// コンボ数・ヒット統計・与ダメージHUD（右側に常時表示）
const combatStatsHud = document.createElement("div");
combatStatsHud.style.cssText = `
  position: fixed; top: 84px; right: 16px; width: 214px;
  display: none; flex-direction: column; align-items: flex-end; gap: 6px;
  z-index: 23; pointer-events: none;
`;
combatStatsHud.innerHTML = `
  <div id="combo-badge-box" style="
    width: 100%; background: linear-gradient(135deg, rgba(127,29,29,0.88), rgba(24,8,16,0.9));
    border: 1px solid rgba(255,42,75,0.65); border-radius: 10px; padding: 8px 12px;
    box-shadow: 0 0 18px rgba(255,0,51,0.35); text-align: right;
  ">
    <div style="display:flex; justify-content:space-between; align-items:baseline;">
      <span style="font-size:10px; font-weight:800; color:#fda4af; letter-spacing:0.12em;">COMBO</span>
      <span id="last-hit-dmg" style="font-size:12px; font-weight:900; color:#fde047;">LAST 0</span>
    </div>
    <div id="combo-count-value" style="font-size:26px; font-weight:900; line-height:1.1; color:#fff; text-shadow:0 0 14px #ff0033;">
      0 <span style="font-size:12px; color:#fda4af;">HITS</span>
    </div>
    <div style="width:100%; height:4px; background:rgba(255,255,255,0.14); border-radius:999px; overflow:hidden; margin-top:5px;">
      <div id="combo-timer-bar" style="width:0%; height:100%; background:linear-gradient(90deg,#f97316,#ff1e42,#fde047);"></div>
    </div>
  </div>
  <div style="
    width: 100%; background: rgba(16, 8, 15, 0.85);
    border: 1px solid rgba(255,255,255,0.16); border-radius: 10px; padding: 8px 12px;
    font-size: 11px; line-height: 1.5; color: #e2e8f0; text-align: right;
  ">
    <div style="display:flex; justify-content:space-between;">
      <span style="color:#94a3b8;">TOTAL HITS</span>
      <strong id="stat-total-hits" style="color:#fda4af; font-variant-numeric:tabular-nums;">0</strong>
    </div>
    <div style="display:flex; justify-content:space-between;">
      <span style="color:#94a3b8;">MAX COMBO</span>
      <strong id="stat-max-combo" style="color:#fde047; font-variant-numeric:tabular-nums;">0</strong>
    </div>
    <div style="display:flex; justify-content:space-between;">
      <span style="color:#94a3b8;">TOTAL DMG</span>
      <strong id="stat-total-dmg" style="color:#fb7185; font-variant-numeric:tabular-nums;">0</strong>
    </div>
  </div>
`;
uiRoot.appendChild(combatStatsHud);

const compactHudStyle = document.createElement("style");
compactHudStyle.id = "tougen-compact-hud-style";
compactHudStyle.textContent = `
  #combo-badge-box {
    padding: 5px 9px !important;
    border-radius: 8px !important;
  }
  #combo-count-value {
    font-size: 20px !important;
  }
  [data-tougen-compact="1"],
  .tougen-name-plate,
  .tougen-rage-meter {
    transform-origin: top left;
  }
`;
document.head.appendChild(compactHudStyle);


const pcHideTouchStyle = document.createElement("style");
pcHideTouchStyle.id = "tougen-pc-hide-touch-ui";
pcHideTouchStyle.textContent = `
  html:not(.tougen-is-mobile) #tougen-virtual-stick-root,
  html:not(.tougen-is-mobile) #touch-controls,
  html:not(.tougen-is-mobile) #toggle-touch-btn,
  html:not(.tougen-is-mobile) [id^="btn-"].touch-btn,
  html:not(.tougen-is-mobile) .touch-controls,
  html:not(.tougen-is-mobile) .virtual-pad {
    display: none !important;
    pointer-events: none !important;
  }
`;
document.head.appendChild(pcHideTouchStyle);


const comboCountValueEl = combatStatsHud.querySelector("#combo-count-value") as HTMLDivElement;
const comboTimerBarEl = combatStatsHud.querySelector("#combo-timer-bar") as HTMLDivElement;
const lastHitDmgEl = combatStatsHud.querySelector("#last-hit-dmg") as HTMLSpanElement;
const statTotalHitsEl = combatStatsHud.querySelector("#stat-total-hits") as HTMLElement;
const statMaxComboEl = combatStatsHud.querySelector("#stat-max-combo") as HTMLElement;
const statTotalDmgEl = combatStatsHud.querySelector("#stat-total-dmg") as HTMLElement;

// 5秒間の血蝕スナイパー形成・集中オーバーレイ
const sniperFocusOverlay = document.createElement("div");
sniperFocusOverlay.style.cssText = `
  position: fixed; inset: 0; pointer-events: none; display: none; z-index: 23;
  background: radial-gradient(circle at center, transparent 30%, rgba(153, 27, 27, 0.38) 68%, rgba(6, 0, 2, 0.88) 100%);
  box-shadow: inset 0 0 110px rgba(255, 0, 51, 0.68);
`;
sniperFocusOverlay.innerHTML = `
  <div style="position:absolute;bottom:148px;left:50%;transform:translateX(-50%);width:300px;max-width:80vw;text-align:center;">
    <div id="sniper-focus-step" style="font-size:12px;font-weight:900;color:#fda4af;letter-spacing:0.12em;text-shadow:0 2px 8px #000;margin-bottom:5px;">
      血蝕解放・銃身練成中…
    </div>
    <div style="width:100%;height:8px;background:rgba(0,0,0,0.75);border:1px solid #ff2a4b;border-radius:999px;overflow:hidden;">
      <div id="sniper-focus-bar" style="width:0%;height:100%;background:linear-gradient(90deg,#991b1b,#ff1e42,#fde047);"></div>
    </div>
  </div>
`;
uiRoot.appendChild(sniperFocusOverlay);
const sniperFocusStepEl = sniperFocusOverlay.querySelector("#sniper-focus-step") as HTMLDivElement;
const sniperFocusBarEl = sniperFocusOverlay.querySelector("#sniper-focus-bar") as HTMLDivElement;

// 本格スナイパースコープ十字レティクル
const sniperScopeOverlay = document.createElement("div");
sniperScopeOverlay.style.cssText = `
  position: fixed; inset: 0; pointer-events: none; display: none; z-index: 23;
  background: radial-gradient(circle at center, transparent 20%, rgba(12, 2, 6, 0.28) 52%, rgba(2, 0, 1, 0.82) 88%);
`;
sniperScopeOverlay.innerHTML = `
  <div style="position:absolute;top:50%;left:0;right:0;height:1px;background:rgba(255,30,66,0.72);"></div>
  <div style="position:absolute;left:50%;top:0;bottom:0;width:1px;background:rgba(255,30,66,0.72);"></div>
  <div style="position:absolute;top:50%;left:50%;width:190px;height:190px;margin:-95px 0 0 -95px;border:1px dashed rgba(255,42,75,0.55);border-radius:50%;"></div>
  <div style="position:absolute;top:50%;left:50%;width:92px;height:92px;margin:-46px 0 0 -46px;border:2px solid rgba(255,42,75,0.92);border-radius:50%;box-shadow:0 0 20px rgba(255,0,51,0.55);"></div>
  <div style="position:absolute;top:50%;left:50%;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:#ff1e42;box-shadow:0 0 12px #ff0033, 0 0 4px #fff;"></div>
  <div style="position:absolute;top:50%;left:calc(50% - 76px);width:4px;height:12px;margin-top:-6px;background:rgba(255,42,75,0.85);"></div>
  <div style="position:absolute;top:50%;left:calc(50% - 48px);width:3px;height:8px;margin-top:-4px;background:rgba(255,42,75,0.75);"></div>
  <div style="position:absolute;top:50%;left:calc(50% + 45px);width:3px;height:8px;margin-top:-4px;background:rgba(255,42,75,0.75);"></div>
  <div style="position:absolute;top:50%;left:calc(50% + 72px);width:4px;height:12px;margin-top:-6px;background:rgba(255,42,75,0.85);"></div>
  <div style="position:absolute;left:50%;top:calc(50% - 76px);width:12px;height:4px;margin-left:-6px;background:rgba(255,42,75,0.85);"></div>
  <div style="position:absolute;left:50%;top:calc(50% + 72px);width:12px;height:4px;margin-left:-6px;background:rgba(255,42,75,0.85);"></div>
  <div id="scope-range-readout" style="position:absolute;top:calc(50% + 56px);left:50%;transform:translateX(-50%);font-size:11px;font-weight:900;color:#fda4af;letter-spacing:0.12em;text-shadow:0 1px 6px #000;">
    RNG --.-m // MAG 8.0x
  </div>
  <div style="position:absolute;bottom:145px;left:50%;transform:translateX(-50%);padding:6px 16px;border-radius:999px;background:rgba(20,5,10,0.85);border:1px solid #ff2a4b;font-size:13px;font-weight:800;color:#fda4af;">
    SCOPE VIEW // 自機透明・移動低下中（タップ/クリックで狙撃）
  </div>
`;
uiRoot.appendChild(sniperScopeOverlay);
const scopeRangeReadoutEl = sniperScopeOverlay.querySelector("#scope-range-readout") as HTMLDivElement;


const hitBoxHelpers = new Map<string, THREE.Box3Helper>();
function triggerHitBoxFlash(target: any): void {
  if (!target || !target.rig || !target.rig.root || typeof scene === "undefined") return;
  const key = String(target.id ?? target.name ?? target.rig.root.uuid);
  let helper = hitBoxHelpers.get(key);
  if (!helper) {
    const box = new THREE.Box3().setFromObject(target.rig.root);
    helper = new THREE.Box3Helper(box, new THREE.Color(0xff2a55));
    helper.visible = false;
    scene.add(helper);
    hitBoxHelpers.set(key, helper);
  }
  helper.box.setFromObject(target.rig.root);
  helper.visible = true;
}
function updateHitBoxHelpers(fighters: any[]): void {
  const activeIds = new Set<string>();
  for (const c of fighters || []) {
    if (!c || !c.rig || !c.rig.root) continue;
    const key = String(c.id ?? c.name ?? c.rig.root.uuid);
    const helper = hitBoxHelpers.get(key);
    if (!helper) continue;
    if ((c.hitFlashTimer ?? 0) > 0) {
      activeIds.add(key);
      helper.box.setFromObject(c.rig.root);
      helper.visible = true;
    } else {
      helper.visible = false;
    }
  }
  for (const [key, helper] of hitBoxHelpers.entries()) {
    if (!activeIds.has(key)) {
      helper.visible = false;
    }
  }
}

const matchBar = document.createElement("div");
matchBar.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;justify-content:center;align-items:center;padding:10px 14px;border-radius:10px;border:1px solid rgba(255,255,255,0.18);background:rgba(15,18,28,0.86);max-width:820px;pointer-events:auto;";
const makeMatchBtn = (text: string, bg: string, onClick: () => void) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.style.cssText = `padding:6px 11px;border-radius:7px;border:1px solid rgba(255,255,255,0.24);background:${bg};color:#fff;font-weight:800;cursor:pointer;font-size:11px;`;
  b.addEventListener("click", () => {
    soundEngine.unlock();
    onClick();
  });
  return b;
};
matchBar.appendChild(makeMatchBtn("3v3 ボットマッチ", "#7f1d1d", () => start3v3Battle("bot_3v3")));
matchBar.appendChild(makeMatchBtn("3v3 オンラインマッチ", "#1e3a8a", () => joinOnline3v3Queue()));
matchBar.appendChild(makeMatchBtn("全員スキップ開始", "#0f766e", () => voteSkipOnlineQueue()));
matchBar.appendChild(makeMatchBtn("戦績集計を表示", "#4c1d95", () => renderMatchResultModal(true)));

const roomCodeInput = document.createElement("input");
roomCodeInput.type = "text";
roomCodeInput.value = "CRIMSON3V3";
roomCodeInput.placeholder = "ルームコード";
roomCodeInput.style.cssText = "width:105px;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.25);background:rgba(15,23,42,0.9);color:#fff;font-size:11px;font-weight:700;";
roomCodeInput.addEventListener("change", () => {
  currentRoomCode = (roomCodeInput.value.trim() || "CRIMSON3V3").toUpperCase();
  roomCodeInput.value = "CRIMSON3V3";
  recreateRoomChannel();
  if (wsRelayUrl) connectRelayWebSocket(wsRelayUrl);
  showCallout(`ルームコードを「${currentRoomCode}」に切替`, "#93c5fd", 1.6);
});
matchBar.appendChild(roomCodeInput);

const wsUrlInput = document.createElement("input");
wsUrlInput.type = "text";
wsUrlInput.placeholder = "ws:// リレーURL(任意)";
wsUrlInput.style.cssText = "width:140px;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.25);background:rgba(15,23,42,0.9);color:#fff;font-size:11px;";
wsUrlInput.addEventListener("change", () => {
  connectRelayWebSocket(wsUrlInput.value);
});
matchBar.appendChild(wsUrlInput);
uiRoot.appendChild(matchBar);

const matchStatsModal = document.createElement("div");
matchStatsModal.style.cssText = "position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(5,6,10,0.84);backdrop-filter:blur(4px);padding:20px;";
document.body.appendChild(matchStatsModal);

function renderMatchResultModal(forceOpen = false): void {
  if (matchStatsMap.size === 0) return;
  if (!forceOpen && matchResultShown) return;
  matchResultShown = true;

  const teamAHp = matchRoster.filter((m) => m.team === "A").reduce((sum, m) => sum + Math.max(0, m.hp), 0);
  const teamBHp = matchRoster.filter((m) => m.team === "B").reduce((sum, m) => sum + Math.max(0, m.hp), 0);
  const outcome: "win" | "loss" | "draw" = teamAHp > teamBHp ? "win" : teamBHp > teamAHp ? "loss" : "draw";
  const winnerText = outcome === "win" ? "TEAM A 勝利" : outcome === "loss" ? "TEAM B 勝利" : "引き分け";

  const rows = Array.from(matchStatsMap.values())
    .map((s) => ({ ...s, mvp: computeMvpScore(s) }))
    .sort((a, b) => b.mvp - a.mvp);

  const mvpRow = rows[0];
  const mvpName = mvpRow?.name ?? "-";
  const playerRow = rows.find((r) => r.id === localPeerId);
  const playerIsMvp = Boolean(mvpRow && mvpRow.id === localPeerId);

  if (!careerCommittedForMatch) {
    careerCommittedForMatch = true;
    const career = loadCareerRecord();
    career.matchesPlayed += 1;
    if (outcome === "win") career.wins += 1;
    else if (outcome === "loss") career.losses += 1;
    else career.draws += 1;
    if (playerIsMvp) career.mvpCount += 1;
    if (playerRow) {
      career.totalDamageDealt += playerRow.damageDealt;
      career.totalKills += playerRow.kills;
    }
    saveCareerRecord(career);
  }

  const latestCareer = loadCareerRecord();
  const winRate = latestCareer.matchesPlayed > 0
    ? ((latestCareer.wins / latestCareer.matchesPlayed) * 100).toFixed(1)
    : "0.0";

  const trHtml = rows
    .map(
      (r, idx) => `
      <tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
        <td style="padding:8px;">#${idx + 1} ${r.name}</td>
        <td style="padding:8px;color:${r.team === "A" ? "#60a5fa" : "#f87171"};font-weight:700;">TEAM ${r.team}</td>
        <td style="padding:8px;text-align:right;">${r.damageDealt.toLocaleString()}</td>
        <td style="padding:8px;text-align:right;">${r.damageTaken.toLocaleString()}</td>
        <td style="padding:8px;text-align:right;">${r.kills}</td>
        <td style="padding:8px;text-align:right;">${r.assists}</td>
        <td style="padding:8px;text-align:right;color:#fbbf24;">${r.friendlyFireDamage.toLocaleString()}</td>
        <td style="padding:8px;text-align:right;font-weight:800;color:#4ade80;">${r.mvp}</td>
      </tr>`
    )
    .join("");

  matchStatsModal.innerHTML = `
    <div style="background:#11131a;border:1px solid rgba(255,255,255,0.18);border-radius:14px;padding:22px;max-width:820px;width:100%;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,0.65);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div>
          <div style="font-size:12px;color:#94a3b8;">${currentMatchMode.toUpperCase()} [ROOM: ${currentRoomCode}] — 戦績集計＆通算レコード</div>
          <h2 style="margin:4px 0 0;font-size:22px;">${winnerText} ／ MVP: <span style="color:#fbbf24;">${mvpName}</span></h2>
          <div style="margin-top:6px;font-size:12px;color:#93c5fd;">
            通算戦績: ${latestCareer.wins}勝 ${latestCareer.losses}敗 ${latestCareer.draws}分（勝率 ${winRate}%）｜ 通算MVP: ${latestCareer.mvpCount}回 ｜ 累計与ダメ: ${latestCareer.totalDamageDealt.toLocaleString()}
          </div>
        </div>
        <button id="closeMatchStatsBtn" type="button" style="padding:8px 14px;border-radius:8px;border:none;background:#e11d48;color:#fff;font-weight:700;cursor:pointer;">閉じる</button>
      </div>
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="border-bottom:1px solid rgba(255,255,255,0.2);color:#cbd5e1;">
              <th style="padding:8px;text-align:left;">プレイヤー</th>
              <th style="padding:8px;text-align:left;">陣営</th>
              <th style="padding:8px;text-align:right;">与ダメ</th>
              <th style="padding:8px;text-align:right;">被ダメ</th>
              <th style="padding:8px;text-align:right;">撃破</th>
              <th style="padding:8px;text-align:right;">アシスト</th>
              <th style="padding:8px;text-align:right;">誤射</th>
              <th style="padding:8px;text-align:right;">MVPpt</th>
            </tr>
          </thead>
          <tbody>${trHtml}</tbody>
        </table>
      </div>
    </div>
  `;
  matchStatsModal.style.display = "flex";
  const closeBtn = document.getElementById("closeMatchStatsBtn");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      matchStatsModal.style.display = "none";
    });
  }
}

const rageHud = document.createElement("div");
rageHud.style.cssText = "position:fixed;bottom:64px;left:12px;z-index:24;background:rgba(15,15,20,0.84);border:1px solid rgba(255,42,75,0.48);border-radius:7px;padding:5px 8px;color:#fff;font-size:10px;line-height:1.35;min-width:168px;max-width:210px;display:none;";
uiRoot.appendChild(rageHud);

const topHud = document.createElement("div");
topHud.style.cssText = `
  position: absolute; top: 8px; left: 12px; right: 150px;
  display: none; justify-content: space-between; gap: 8px; z-index: 22;

  transform: scale(0.82); transform-origin: top left;`;
uiRoot.appendChild(topHud);

function createStatusCard(title: string, alignRight = false): {
  root: HTMLDivElement;
  hpBar: HTMLDivElement;
  hpText: HTMLSpanElement;
  bloodBar: HTMLDivElement;
  enkiBar: HTMLDivElement;
  rampageBar: HTMLDivElement;
  stateBadge: HTMLDivElement;
} {
  const root = document.createElement("div");
  root.style.cssText = `
    width: 340px; max-width: 42vw; background: linear-gradient(135deg, rgba(20, 8, 16, 0.86), rgba(10, 12, 22, 0.82));
    border: 1px solid rgba(255, 42, 75, 0.45); border-radius: 10px;
    box-shadow: 0 0 20px rgba(225, 29, 72, 0.22);
    padding: 10px 12px; backdrop-filter: blur(8px);
    text-align: ${alignRight ? "right" : "left"};
  `;
  const header = document.createElement("div");
  header.style.cssText = `display:flex; justify-content:space-between; align-items:center; margin-bottom:5px; gap:8px;`;
  const nameEl = document.createElement("strong");
  nameEl.textContent = title;
  nameEl.style.cssText = "font-size:14px; letter-spacing:0.04em; color:#ffe4e6;";
  const hpText = document.createElement("span");
  hpText.style.cssText = "font-size:11px; color:#fda4af; font-variant-numeric:tabular-nums; font-weight:700;";
  header.append(nameEl, hpText);

  const makeBar = (color: string, h = "10px") => {
    const track = document.createElement("div");
    track.style.cssText = `width:100%; height:${h}; background:rgba(255,255,255,0.12); border-radius:999px; overflow:hidden; margin-top:4px;`;
    const fill = document.createElement("div");
    fill.style.cssText = `width:100%; height:100%; background:${color}; transition:width 0.08s linear;`;
    track.appendChild(fill);
    return { track, fill };
  };

  const hp = makeBar("linear-gradient(90deg, #e11d48, #fb7185)", "11px");
  const blood = makeBar("linear-gradient(90deg, #b91c1c, #f97316)", "6px");
  const enki = makeBar("linear-gradient(90deg, #ea580c, #facc15)", "6px");
  const rampage = makeBar("linear-gradient(90deg, #881337, #ff0040)", "6px");

  const stateBadge = document.createElement("div");
  stateBadge.style.cssText = `margin-top:5px; font-size:11px; font-weight:700; color:#fde047; letter-spacing:0.04em; min-height:15px;`;

  root.append(header, hp.track, blood.track, enki.track, rampage.track, stateBadge);
  return {
    root,
    hpBar: hp.fill,
    hpText,
    bloodBar: blood.fill,
    enkiBar: enki.fill,
    rampageBar: rampage.fill,
    stateBadge,
  };
}

const playerHud = createStatusCard("PLAYER", false);
const enemyHud = createStatusCard("ENEMY", true);
topHud.append(playerHud.root, enemyHud.root);

const centerBanner = document.createElement("div");
centerBanner.style.cssText = `
  position: absolute; top: 24%; left: 50%; transform: translate(-50%, -50%);
  text-align: center; pointer-events: none; display: none; z-index: 26;
`;
const cutinTitle = document.createElement("div");
cutinTitle.style.cssText = `font-size:28px; font-weight:900; color:#fff; text-shadow:0 0 22px #ff0033, 0 0 8px #000; letter-spacing:0.1em;`;
const cutinSub = document.createElement("div");
cutinSub.style.cssText = `font-size:15px; color:#fde047; margin-top:4px; font-weight:800; text-shadow:0 2px 8px #000;`;
const cutinQuote = document.createElement("div");
cutinQuote.style.cssText = `font-size:16px; color:#fff; margin-top:8px; background:linear-gradient(90deg, transparent, rgba(153,27,27,0.88), transparent); padding:7px 22px; border-top:1px solid #fb7185; border-bottom:1px solid #fb7185;`;
centerBanner.append(cutinTitle, cutinSub, cutinQuote);
uiRoot.appendChild(centerBanner);

const calloutBox = document.createElement("div");
calloutBox.style.cssText = `
  position: absolute; bottom: 165px; left: 50%; transform: translateX(-50%);
  font-size: 14px; font-weight: 800; padding: 7px 18px; border-radius: 999px;
  background: rgba(24, 8, 16, 0.9); border: 1px solid rgba(255, 42, 75, 0.55);
  box-shadow: 0 0 16px rgba(255, 30, 66, 0.35);
  display: none; z-index: 26; white-space: nowrap;
`;
uiRoot.appendChild(calloutBox);

const controlsHelp = document.createElement("div");
controlsHelp.style.cssText = `
  position: absolute; bottom: 14px; left: 16px; font-size: 11px;
  background: rgba(18, 8, 14, 0.78); border: 1px solid rgba(255, 42, 75, 0.3);
  padding: 6px 10px; border-radius: 8px;
  line-height: 1.45; display: none; z-index: 22; max-width: 48vw;
`;
controlsHelp.textContent =
  "WASD/矢印: 移動 | J/クリック: 連撃 | Z(2章): 血蝕スナイパー | R: 解放/暴走/炎鬼 | E: 血蝕技 | F: 連射 | Q: ガード | Esc: ホーム";
uiRoot.appendChild(controlsHelp);

// --- Mobile / Touch Controls Overlay ---
const touchControlsRoot = document.createElement("div");
touchControlsRoot.style.cssText = `
  position: fixed; inset: 0; pointer-events: none; display: none; z-index: 27;
  user-select: none; -webkit-user-select: none; touch-action: none;

  -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent;
`;
uiRoot.appendChild(touchControlsRoot);

const iosCalloutStyle = document.createElement("style");
iosCalloutStyle.id = "tougen-ios-no-callout";
iosCalloutStyle.textContent = `
  html, body, canvas, button, input {
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  input {
    -webkit-user-select: text;
    user-select: text;
  }
`;
document.head.appendChild(iosCalloutStyle);
document.addEventListener("contextmenu", (e) => {
  if ((e.target as HTMLElement | null)?.closest("#tougen-virtual-stick-root") || (typeof touchControlsRoot !== "undefined" && touchControlsRoot.contains(e.target as Node))) {
    e.preventDefault();
  }
}, { passive: false });


const touchMoveState = { x: 0, z: 0 };
let touchLightAttackPressed = false;
let touchHeavyAttackPressed = false;
let touchSpecialPressed = false;
let touchAwakenPressed = false;
let touchSniperPressed = false;
let touchJumpPressed = false;
let touchRapidHeld = false;
let touchGuardHeld = false;

let activeLookPointerId: number | null = null;
let lastLookTouchX = 0;
let lastLookTouchY = 0;
let lookTouchMoved = false;

window.addEventListener("pointerdown", (e) => {
  soundEngine.unlock();
  if (homeVisible || finishSequenceActive || battleEnded) return;
  if (e.pointerType === "touch") {
    const target = e.target as HTMLElement | null;
    if (target && target.closest("button")) return;
    if (activeLookPointerId === null) {
      activeLookPointerId = e.pointerId;
      lastLookTouchX = e.clientX;
      lastLookTouchY = e.clientY;
      lookTouchMoved = false;
    }
    return;
  }
  if (e.button === 0) {
    clickPressedInFrame = true;
    justPressed.add("MouseLeft");
  }
});

window.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch" && e.pointerId === activeLookPointerId) {
    const dx = e.clientX - lastLookTouchX;
    const dy = e.clientY - lastLookTouchY;
    lastLookTouchX = e.clientX;
    lastLookTouchY = e.clientY;
    if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) {
      lookTouchMoved = true;
      lookDeltaXAccum += dx * 0.0075;
      lookDeltaYAccum += dy * 0.0062;
    }
  }
});

const releaseLookTouch = (e: PointerEvent) => {
  if (e.pointerId === activeLookPointerId) {
    if (!lookTouchMoved && sniperScopedActive && !homeVisible) {
      touchLightAttackPressed = true;
      clickPressedInFrame = true;
      justPressed.add("MouseLeft");
    }
    activeLookPointerId = null;
    lookTouchMoved = false;
  }
};
window.addEventListener("pointerup", releaseLookTouch);
window.addEventListener("pointercancel", releaseLookTouch);

function makeTouchBtn(
  label: string,
  bg: string,
  w = 60,
  h = 60,
  fontSize = 13
): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.textContent = label;
  btn.type = "button";
  btn.style.cssText = `
    width: ${w}px; height: ${h}px; border-radius: 14px;
    border: 1px solid rgba(255, 255, 255, 0.28);
    background: ${bg}; color: #fff; font-weight: 900; font-size: ${fontSize}px;
    box-shadow: 0 6px 16px rgba(0,0,0,0.45);
    pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none;
    display: flex; align-items: center; justify-content: center;
  `;
  return btn;
}

const dpadWrap = document.createElement("div");
dpadWrap.style.cssText = `
  position: fixed; left: 18px; bottom: 20px;
  display: grid; grid-template-columns: 54px 54px 54px; grid-template-rows: 54px 54px 54px; gap: 6px;
  pointer-events: none;
`;
const btnUp = makeTouchBtn("▲", "rgba(30, 41, 59, 0.85)", 54, 54, 16);
const btnDown = makeTouchBtn("▼", "rgba(30, 41, 59, 0.85)", 54, 54, 16);
const btnLeft = makeTouchBtn("◀", "rgba(30, 41, 59, 0.85)", 54, 54, 16);
const btnRight = makeTouchBtn("▶", "rgba(30, 41, 59, 0.85)", 54, 54, 16);
const emptyCell1 = document.createElement("div");
const emptyCell2 = document.createElement("div");
const emptyCell3 = document.createElement("div");
const emptyCell4 = document.createElement("div");
const centerDot = document.createElement("div");
centerDot.style.cssText =
  "width:54px;height:54px;border-radius:50%;background:rgba(255,30,66,0.22);border:1px solid rgba(255,42,75,0.45);";

dpadWrap.append(emptyCell1, btnUp, emptyCell2, btnLeft, centerDot, btnRight, emptyCell3, btnDown, emptyCell4);
touchControlsRoot.appendChild(dpadWrap);

function bindHoldMove(btn: HTMLButtonElement, dx: number, dz: number): void {
  const onStart = (e: Event) => {
    e.preventDefault();
    soundEngine.unlock();
    touchMoveState.x += dx;
    touchMoveState.z += dz;
  };
  const onEnd = (e: Event) => {
    e.preventDefault();
    touchMoveState.x -= dx;
    touchMoveState.z -= dz;
  };
  btn.addEventListener("pointerdown", onStart);
  btn.addEventListener("pointerup", onEnd);
  btn.addEventListener("pointercancel", onEnd);
  btn.addEventListener("pointerleave", onEnd);
}

bindHoldMove(btnUp, 0, 1);
bindHoldMove(btnDown, 0, -1);
bindHoldMove(btnLeft, -1, 0);
bindHoldMove(btnRight, 1, 0);

const actionPadWrap = document.createElement("div");
actionPadWrap.style.cssText = `
  position: fixed; right: 18px; bottom: 20px;
  display: flex; flex-direction: column; align-items: flex-end; gap: 8px;
  pointer-events: none;
`;

const topSkillRow = document.createElement("div");
topSkillRow.style.cssText = "display:flex; gap:8px;";
const btnZ = makeTouchBtn("Z 狙撃", "linear-gradient(135deg, #be123c, #7f1d1d)", 68, 48, 12);
const btnR = makeTouchBtn("R 解放", "linear-gradient(135deg, #ea580c, #991b1b)", 68, 48, 12);
const btnE = makeTouchBtn("E 血蝕", "linear-gradient(135deg, #9333ea, #6b21a8)", 62, 48, 12);
topSkillRow.append(btnZ, btnR, btnE);

const mainAtkRow = document.createElement("div");
mainAtkRow.style.cssText = "display:flex; gap:8px; align-items:center;";
const btnQ = makeTouchBtn("Q ガード", "rgba(51, 65, 85, 0.88)", 62, 58, 11);
const btnF = makeTouchBtn("F 連射", "rgba(185, 28, 28, 0.88)", 62, 58, 12);
const btnAtk = makeTouchBtn("攻撃\n(J)", "linear-gradient(135deg, #ff1e42, #be123c)", 76, 76, 14);
const btnJump = makeTouchBtn("跳躍", "rgba(15, 118, 110, 0.88)", 56, 56, 12);
mainAtkRow.append(btnJump, btnQ, btnF, btnAtk);

actionPadWrap.append(topSkillRow, mainAtkRow);
touchControlsRoot.appendChild(actionPadWrap);

btnZ.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  soundEngine.unlock();
  touchSniperPressed = true;
});
btnR.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  soundEngine.unlock();
  touchAwakenPressed = true;
});
btnE.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  soundEngine.unlock();
  touchSpecialPressed = true;
});
btnAtk.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  soundEngine.unlock();
  touchLightAttackPressed = true;
  clickPressedInFrame = true;
  justPressed.add("MouseLeft");
});
btnJump.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  soundEngine.unlock();
  touchJumpPressed = true;
});

btnF.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  soundEngine.unlock();
  touchRapidHeld = true;
});
btnF.addEventListener("pointerup", (e) => {
  e.preventDefault();
  touchRapidHeld = false;
});
btnF.addEventListener("pointercancel", () => {
  touchRapidHeld = false;
});
btnF.addEventListener("pointerleave", () => {
  touchRapidHeld = false;
});

btnQ.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  soundEngine.unlock();
  touchGuardHeld = true;
});
btnQ.addEventListener("pointerup", (e) => {
  e.preventDefault();
  touchGuardHeld = false;
});
btnQ.addEventListener("pointercancel", () => {
  touchGuardHeld = false;
});
btnQ.addEventListener("pointerleave", () => {
  touchGuardHeld = false;
});

function refreshTouchVisibility(): void {
  const isMobile = typeof (window as any).__tougenIsMobile === "function"
    ? Boolean((window as any).__tougenIsMobile())
    : (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
  touchControlsRoot.style.display = !homeVisible && isMobile ? "block" : "none";
}

// --- Home Screen ---
const homeOverlay = document.createElement("div");
homeOverlay.style.cssText = `
  position: fixed; inset: 0; pointer-events: auto;
  background: radial-gradient(circle at top, rgba(190,18,60,0.42), rgba(10,5,10,0.93));
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 20px; gap: 14px; z-index: 30; overflow-y: auto;
`;
uiRoot.appendChild(homeOverlay);

let saveData = loadSave();
let homeVisible = true;
  (window as any).__tougenSetBattleActive?.(false);
let activePanel: "menu" | "story" | "training" | "shop" | "free" = "menu";
let storyTabChapter: 1 | 2 = 1;
let trainingChapterMode: 1 | 2 = 2;
let selectedPlayerId: CharacterKey = "shiki";

function setLetterbox(active: boolean): void {
  const h = active ? "72px" : "0px";
  letterboxTop.style.height = h;
  letterboxBottom.style.height = h;
}

let impactFlashAlpha = 0;
function triggerImpactFlash(strength = 0.78): void {
  impactFlashAlpha = Math.max(impactFlashAlpha, strength);
  flashOverlay.style.opacity = String(impactFlashAlpha);
}

function primaryBtnStyle(bg: string): string {
  return `
    padding: 10px 14px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.2); background: ${bg};
    color: #fff; font-weight: 800; cursor: pointer; font-size: 13px;
    box-shadow: 0 4px 14px rgba(0,0,0,0.4);
  `;
}

function renderHomeOverlay(): void {
  homeOverlay.innerHTML = "";
  homeOverlay.appendChild(matchBar);

  const headerRow = document.createElement("div");
  headerRow.style.cssText = "text-align:center; max-width:820px;";
  const subLogo = document.createElement("div");
  subLogo.textContent = "血蝕解放 3D バトルアクション";
  subLogo.style.cssText = "font-size:12px; letter-spacing:0.22em; color:#fda4af; font-weight:800; margin-bottom:4px;";
  const title = document.createElement("h1");
  title.textContent = "TOUGEN ANKI : CRIMSON INFERNO";
  title.style.cssText =
    "margin:0; font-size:28px; font-weight:900; letter-spacing:0.06em; color:#ff2a4b; text-shadow:0 0 28px rgba(255,30,66,0.75);";
  const kmBadge = document.createElement("div");
  kmBadge.textContent = `所持 KM: ${saveData.km.toLocaleString()} KM  |  攻撃Lv.${saveData.attackLevel}  |  スキル枠:${saveData.skillSlots}`;
  kmBadge.style.cssText = "margin-top:6px; font-size:13px; color:#fde047; font-weight:700;";
  headerRow.append(subLogo, title, kmBadge);
  homeOverlay.appendChild(headerRow);

  const navRow = document.createElement("div");
  navRow.style.cssText = "display:flex; flex-wrap:wrap; gap:8px; justify-content:center;";
  const makeNavBtn = (label: string, panel: "menu" | "story" | "training" | "shop" | "free") => {
    const btn = document.createElement("button");
    btn.textContent = label;
    const active = activePanel === panel;
    btn.style.cssText = `
      padding: 9px 14px; border-radius: 8px; border: 1px solid ${active ? "#ff2a4b" : "rgba(255,255,255,0.25)"};
      background: ${active ? "linear-gradient(135deg, #be123c, #881337)" : "rgba(22,12,20,0.85)"};
      color: #fff; font-weight: 800; cursor: pointer; font-size: 13px;
    `;
    btn.onclick = () => {
      soundEngine.unlock();
      activePanel = panel;
      renderHomeOverlay();
    };
    return btn;
  };
  navRow.append(
    makeNavBtn("メインメニュー", "menu"),
    makeNavBtn("Story (1章8話/2章9話)", "story"),
    makeNavBtn("練習場 (無敵・不動)", "training"),
    makeNavBtn("KM Shop", "shop"),
    makeNavBtn("Random VS", "free")
  );
  homeOverlay.appendChild(navRow);

  const charRow = document.createElement("div");
  charRow.style.cssText = "display:flex; flex-wrap:wrap; gap:6px; justify-content:center;";
  (Object.keys(CHARACTERS) as CharacterKey[]).forEach((id) => {
    const spec = CHARACTERS[id];
    const btn = document.createElement("button");
    const sel = selectedPlayerId === id;
    btn.textContent = `${spec.name}`;
    btn.style.cssText = `
      padding: 7px 12px; border-radius: 8px; font-size: 12px; cursor: pointer; font-weight: 700;
      border: 1px solid ${sel ? "#facc15" : "rgba(255,255,255,0.2)"};
      background: ${sel ? "linear-gradient(135deg, #b91c1c, #ea580c)" : "rgba(20,14,24,0.85)"};
      color: #fff;
    `;
    btn.onclick = () => {
      soundEngine.unlock();
      selectedPlayerId = id;
      renderHomeOverlay();
    };
    charRow.appendChild(btn);
  });
  homeOverlay.appendChild(charRow);

  const card = document.createElement("div");
  card.style.cssText = `
    width: 100%; max-width: 820px; max-height: 52vh; overflow-y: auto;
    background: rgba(18, 10, 18, 0.92); border: 1px solid rgba(255,42,75,0.35);
    border-radius: 14px; padding: 16px; box-shadow: 0 12px 32px rgba(0,0,0,0.6);
  `;

  if (activePanel === "menu") {
    card.innerHTML = `
      <h2 style="margin:0 0 8px; font-size:18px; color:#fda4af;">出陣モード選択</h2>
      <p style="margin:0 0 14px; font-size:13px; color:#e2e8f0; line-height:1.55;">
        <strong>第1章（全8話）</strong>ではRキー/ボタンで暴走、<strong>第2章（全9話）</strong>では<strong>炎鬼</strong>＆<strong>Z血蝕スナイパー</strong>が発動。<br>
        <strong>練習場</strong>では動かない無敵の標的を相手に、コンボ・12秒フィニッシュ・Zスナイパー・スマホ視点操作を自由に試せます。
      </p>
    `;
    const actions = document.createElement("div");
    actions.style.cssText = "display:flex; flex-wrap:wrap; gap:10px;";
    const b1 = document.createElement("button");
    b1.textContent = "第1章（全8話）へ";
    b1.style.cssText = primaryBtnStyle("linear-gradient(135deg, #e11d48, #9f1239)");
    b1.onclick = () => {
      soundEngine.unlock();
      activePanel = "story";
      storyTabChapter = 1;
      renderHomeOverlay();
    };

    const b2 = document.createElement("button");
    b2.textContent = "第2章（全9話・炎鬼＆スナイパー編）へ";
    b2.style.cssText = primaryBtnStyle("linear-gradient(135deg, #ea580c, #b91c1c)");
    b2.onclick = () => {
      soundEngine.unlock();
      activePanel = "story";
      storyTabChapter = 2;
      renderHomeOverlay();
    };

    const bTrain = document.createElement("button");
    bTrain.textContent = "練習場（無敵・不動の標的）へ";
    bTrain.style.cssText = primaryBtnStyle("linear-gradient(135deg, #0d9488, #115e59)");
    bTrain.onclick = () => {
      soundEngine.unlock();
      activePanel = "training";
      renderHomeOverlay();
    };

    const b3 = document.createElement("button");
    b3.textContent = "Random VS Battle";
    b3.style.cssText = primaryBtnStyle("linear-gradient(135deg, #7c3aed, #be123c)");
    b3.onclick = () => {
      soundEngine.unlock();
      startRandomBattle();
    };

    actions.append(b1, b2, bTrain, b3);
    card.appendChild(actions);
  } else if (activePanel === "training") {
    card.innerHTML = `
      <h2 style="margin:0 0 8px; font-size:18px; color:#5eead4;">練習場アリーナ（動かない無敵の標的）</h2>
      <p style="margin:0 0 12px; font-size:13px; color:#e2e8f0; line-height:1.55;">
        標的キャラクターはその場に立ち尽くし、HPが減らない<strong>完全無敵状態</strong>になります。<br>
        練習場ではゲージが素早く溜まり、いつでも血蝕解放・暴走/炎鬼・Zスナイパー・12秒フィニッシュを確認できます（<code>Esc</code>で帰還）。
      </p>
    `;

    const chRow = document.createElement("div");
    chRow.style.cssText = "display:flex; gap:8px; margin-bottom:12px;";
    const cBtn1 = document.createElement("button");
    cBtn1.textContent = "第1章ルール（暴走モード）";
    cBtn1.style.cssText = primaryBtnStyle(trainingChapterMode === 1 ? "#e11d48" : "#334155");
    cBtn1.onclick = () => {
      soundEngine.unlock();
      trainingChapterMode = 1;
      renderHomeOverlay();
    };
    const cBtn2 = document.createElement("button");
    cBtn2.textContent = "第2章ルール（炎鬼＆Zスナイパー）";
    cBtn2.style.cssText = primaryBtnStyle(trainingChapterMode === 2 ? "#ea580c" : "#334155");
    cBtn2.onclick = () => {
      soundEngine.unlock();
      trainingChapterMode = 2;
      renderHomeOverlay();
    };
    chRow.append(cBtn1, cBtn2);
    card.appendChild(chRow);

    const dummyGrid = document.createElement("div");
    dummyGrid.style.cssText = "display:grid; grid-template-columns:repeat(auto-fit, minmax(160px, 1fr)); gap:8px;";
    (Object.keys(CHARACTERS) as CharacterKey[]).forEach((dummyId) => {
      const dSpec = CHARACTERS[dummyId];
      const dBtn = document.createElement("button");
      dBtn.textContent = `標的: ${dSpec.name}\n（出撃）`;
      dBtn.style.cssText =
        primaryBtnStyle("linear-gradient(135deg, #0f766e, #1e293b)") + "white-space:pre-line;line-height:1.35;";
      dBtn.onclick = () => {
        soundEngine.unlock();
        startBattle({
          mode: "training",
          chapter: trainingChapterMode,
          enemyId: dummyId,
          stageId: trainingChapterMode === 2 ? 2 : 1,
        });
      };
      dummyGrid.appendChild(dBtn);
    });
    card.appendChild(dummyGrid);
  } else if (activePanel === "story") {
    const tabBar = document.createElement("div");
    tabBar.style.cssText = "display:flex; flex-wrap:wrap; gap:8px; margin-bottom:12px;";
    const t1 = document.createElement("button");
    t1.textContent = "第1章（全8話）";
    t1.style.cssText = primaryBtnStyle(storyTabChapter === 1 ? "#e11d48" : "#334155");
    t1.onclick = () => {
      soundEngine.unlock();
      storyTabChapter = 1;
      renderHomeOverlay();
    };

    const t2 = document.createElement("button");
    t2.textContent = "第2章（全9話・Zスナイパー）";
    t2.style.cssText = primaryBtnStyle(storyTabChapter === 2 ? "#ea580c" : "#334155");
    t2.onclick = () => {
      soundEngine.unlock();
      storyTabChapter = 2;
      renderHomeOverlay();
    };
    tabBar.append(t1, t2);
    card.appendChild(tabBar);

    const eps = storyTabChapter === 1 ? CHAPTER_1_EPISODES : CHAPTER_2_EPISODES;
    eps.forEach((epItem) => {
      const row = document.createElement("div");
      row.style.cssText =
        "display:flex; justify-content:space-between; align-items:center; gap:10px; padding:9px 0; border-bottom:1px solid rgba(255,255,255,0.1);";
      row.innerHTML = `<div><strong style="font-size:13px; color:#fde047;">${epItem.title}</strong><div style="font-size:11px; color:#cbd5e1; margin-top:2px;">${epItem.desc}（+${epItem.reward} KM）</div></div>`;
      const goBtn = document.createElement("button");
      goBtn.textContent = "出撃";
      goBtn.style.cssText = primaryBtnStyle("#e11d48");
      goBtn.onclick = () => {
        soundEngine.unlock();
        startBattle({
          mode: "story",
          chapter: storyTabChapter,
          episode: epItem.ep,
          enemyId: epItem.enemy,
          stageId: epItem.stage,
        });
      };
      row.appendChild(goBtn);
      card.appendChild(row);
    });
  } else if (activePanel === "shop") {
    card.innerHTML = `<h2 style="margin:0 0 10px; font-size:18px; color:#fde047;">KM Shop</h2>`;

    const atkRow = document.createElement("div");
    atkRow.style.cssText =
      "display:flex; justify-content:space-between; align-items:center; padding:9px 0; border-bottom:1px solid rgba(255,255,255,0.1);";
    const atkCost = saveData.attackLevel * 250;
    atkRow.innerHTML = `<div><strong style="font-size:13px;">攻撃力強化 (Lv.${saveData.attackLevel} → Lv.${saveData.attackLevel + 1})</strong><div style="font-size:11px; color:#cbd5e1;">全攻撃の威力が上昇</div></div>`;
    const atkBtn = document.createElement("button");
    atkBtn.textContent = `${atkCost} KM`;
    atkBtn.style.cssText = primaryBtnStyle("#d97706");
    atkBtn.onclick = () => {
      soundEngine.unlock();
      if (saveData.km >= atkCost) {
        saveData.km -= atkCost;
        saveData.attackLevel += 1;
        persistSave(saveData);
        renderHomeOverlay();
      }
    };
    atkRow.appendChild(atkBtn);
    card.appendChild(atkRow);

    const slotRow = document.createElement("div");
    slotRow.style.cssText =
      "display:flex; justify-content:space-between; align-items:center; padding:9px 0; border-bottom:1px solid rgba(255,255,255,0.1);";
    const slotCost = saveData.skillSlots * 400;
    slotRow.innerHTML = `<div><strong style="font-size:13px;">スキル枠拡張 (${saveData.skillSlots} 枠)</strong><div style="font-size:11px; color:#cbd5e1;">装備枠を増やす</div></div>`;
    const slotBtn = document.createElement("button");
    slotBtn.textContent = saveData.skillSlots >= 4 ? "MAX" : `${slotCost} KM`;
    slotBtn.style.cssText = primaryBtnStyle("#0284c7");
    slotBtn.onclick = () => {
      soundEngine.unlock();
      if (saveData.skillSlots < 4 && saveData.km >= slotCost) {
        saveData.km -= slotCost;
        saveData.skillSlots += 1;
        persistSave(saveData);
        renderHomeOverlay();
      }
    };
    slotRow.appendChild(slotBtn);
    card.appendChild(slotRow);

    SHOP_SKILLS.forEach((sk) => {
      const owned = saveData.unlockedSkills.includes(sk.id);
      const row = document.createElement("div");
      row.style.cssText =
        "display:flex; justify-content:space-between; align-items:center; padding:9px 0; border-bottom:1px solid rgba(255,255,255,0.08);";
      row.innerHTML = `<div><strong style="font-size:13px;">${sk.name}</strong><div style="font-size:11px; color:#cbd5e1;">${sk.desc}</div></div>`;
      const btn = document.createElement("button");
      btn.textContent = owned ? "習得済み" : `${sk.cost} KM`;
      btn.disabled = owned;
      btn.style.cssText = primaryBtnStyle(owned ? "#475569" : "#be123c");
      btn.onclick = () => {
        soundEngine.unlock();
        if (!owned && saveData.km >= sk.cost) {
          saveData.km -= sk.cost;
          saveData.unlockedSkills.push(sk.id);
          persistSave(saveData);
          renderHomeOverlay();
        }
      };
      row.appendChild(btn);
      card.appendChild(row);
    });
  } else {
    card.innerHTML = `
      <h2 style="margin:0 0 8px; font-size:18px; color:#c4b5fd;">Random VS Battle</h2>
      <p style="margin:0 0 14px; font-size:13px; color:#cbd5e1;">ランダム対戦を開始します（勝利報酬: 450 KM）。</p>
    `;
    const btn = document.createElement("button");
    btn.textContent = "ランダム対戦スタート";
    btn.style.cssText = primaryBtnStyle("#7c3aed");
    btn.onclick = () => {
      soundEngine.unlock();
      startRandomBattle();
    };
    card.appendChild(btn);
  }

  homeOverlay.appendChild(card);
}

renderHomeOverlay();
refreshTouchVisibility();

// --- Input Manager ---
const keysDown = new Set<string>();
const justPressed = new Set<string>();
let clickPressedInFrame = false;
let lookDeltaXAccum = 0;
let lookDeltaYAccum = 0;

window.addEventListener("keydown", (e) => {
  soundEngine.unlock();
  if (!keysDown.has(e.code)) {
    justPressed.add(e.code);
  }
  keysDown.add(e.code);

  if (e.code === "Escape" && !homeVisible) {
    enterHome();
  }
});

window.addEventListener("keyup", (e) => {
  keysDown.delete(e.code);
});

window.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement === renderer.domElement) {
    lookDeltaXAccum += e.movementX * 0.003;
    lookDeltaYAccum += e.movementY * 0.0025;
  }
});

renderer.domElement.addEventListener("click", () => {
  soundEngine.unlock();
  if (!homeVisible && document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock?.();
  }
});

function consumeInput(): InputSnapshot {
  const keyForward =
    (keysDown.has("KeyW") || keysDown.has("ArrowUp") ? 1 : 0) -
    (keysDown.has("KeyS") || keysDown.has("ArrowDown") ? 1 : 0);
  const keyRight =
    (keysDown.has("KeyD") || keysDown.has("ArrowRight") ? 1 : 0) -
    (keysDown.has("KeyA") || keysDown.has("ArrowLeft") ? 1 : 0);

  const moveX = THREE.MathUtils.clamp(keyRight + touchMoveState.x + (__mobileStickState.active ? __mobileStickState.x : 0), -1, 1);
  const moveZ = THREE.MathUtils.clamp(keyForward + touchMoveState.z + (__mobileStickState.active ? -__mobileStickState.y : 0), -1, 1);

  const mouseLeftJustPressed = clickPressedInFrame || justPressed.has("MouseLeft");
  const lightAttackPressed =
    justPressed.has("KeyJ") || mouseLeftJustPressed || touchLightAttackPressed;
  const heavyAttackPressed =
    justPressed.has("KeyK") || justPressed.has("KeyX") || touchHeavyAttackPressed;
  const specialPressed = justPressed.has("KeyE") || touchSpecialPressed;
  const awakenPressed = justPressed.has("KeyR") || touchAwakenPressed;
  const sniperPressed = justPressed.has("KeyZ") || touchSniperPressed;
  const jumpPressed = justPressed.has("Space") || touchJumpPressed;
  const guardHeld = keysDown.has("KeyQ") || keysDown.has("KeyC") || touchGuardHeld;

  const snap: InputSnapshot = {
    moveX,
    moveZ,
    lookDeltaX: lookDeltaXAccum,
    lookDeltaY: lookDeltaYAccum,
    jumpPressed,
    dodgePressed: justPressed.has("ShiftLeft") || justPressed.has("ShiftRight"),
    sprintHeld: keysDown.has("ShiftLeft") || keysDown.has("ShiftRight"),
    lightAttackPressed,
    heavyAttackPressed,
    specialPressed,
    awakenPressed,
    sniperPressed,
    guardHeld,
  };

  touchLightAttackPressed = false;
  touchHeavyAttackPressed = false;
  touchSpecialPressed = false;
  touchAwakenPressed = false;
  touchSniperPressed = false;
  touchJumpPressed = false;
  clickPressedInFrame = false;
  justPressed.clear();
  lookDeltaXAccum = 0;
  lookDeltaYAccum = 0;
  return snap;
}

function isRapidFireActive(): boolean {
  return keysDown.has("KeyF") || touchRapidHeld;
}

// --- Combat & Chapter-2 Sniper State ---
interface BattleConfig {
  mode: "story" | "free" | "training";
  chapter?: number;
  episode?: number;
  enemyId: CharacterKey;
  stageId: number;
}

let currentBattleConfig: BattleConfig | null = null;
let player: Combatant | null = null;
let enemy: Combatant | null = null;
let projectiles: Projectile[] = [];
let shockwaves: Shockwave[] = [];
const bloodParticles: BloodParticle[] = [];
const finishFxList: FinishFxItem[] = [];

// コンボ＆ヒット統計状態
const COMBO_RESET_DURATION = 2.6;
let currentCombo = 0;
let maxCombo = 0;
let totalHits = 0;
let totalDamageDealt = 0;
let lastHitDamage = 0;
let comboDecayTimer = 0;
let sniperTimeStopAfterimageTimer = 0;

let sniperFormingTimer = 0;
let sniperFormingActive = false;
let sniperScopedActive = false;
let sniperMissResetTimer = -1;
let sniperSlowMoActive = false;
let sniperCloseCamActive = false;
let sniperLastStageMilestone = 0;

let battleEnded = false;
type MatchModeType = "solo" | "bot_3v3" | "online_3v3";
let currentMatchMode: MatchModeType = "solo";
let matchRoster: Combatant[] = [];
let onlineQueueCount = 0;
let onlineSkipVotes = 0;
let onlineMatchActive = false;

type RemoteCombatantSnapshot = {
  peerId: string;
  name: string;
  team: "A" | "B";
  room: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  bloodReleaseActive: boolean;
  isRampage: boolean;
  updatedAt: number;
};

const remoteCombatantsMap = new Map<string, { snap: RemoteCombatantSnapshot; rig: HumanoidRig }>();
let lastCombatSyncSentAt = 0;

function upsertRemoteCombatant(snap: RemoteCombatantSnapshot): void {
  if (snap.peerId === localPeerId || snap.room !== currentRoomCode) return;
  let existing = remoteCombatantsMap.get(snap.peerId);
  if (!existing) {
    const rig = new HumanoidRig(CHARACTERS.jin);
    rig.root.position.set(snap.x, snap.y, snap.z);
    rig.root.rotation.y = snap.yaw;
    scene.add(rig.root);
    existing = { snap, rig };
    remoteCombatantsMap.set(snap.peerId, existing);
  } else {
    existing.snap = snap;
  }
}

function clearRemoteCombatants(): void {
  for (const [, entry] of remoteCombatantsMap.entries()) {
    scene.remove(entry.rig.root);
  }
  remoteCombatantsMap.clear();
}

function syncRemotePlayerVisuals(dt: number): void {
  if (currentMatchMode !== "online_3v3" || !player) return;

  const now = performance.now();
  if (now - lastCombatSyncSentAt >= 65) {
    lastCombatSyncSentAt = now;
    const mySnap: RemoteCombatantSnapshot = {
      peerId: localPeerId,
      name: `Player-${localPeerId.slice(-4)}`,
      team: player.team,
      room: currentRoomCode,
      x: player.pos.x,
      y: player.pos.y,
      z: player.pos.z,
      yaw: player.yaw,
      hp: player.hp,
      maxHp: player.maxHp,
      bloodReleaseActive: player.bloodReleaseActive,
      isRampage: player.isRampage,
      updatedAt: Date.now(),
    };
    const msg = { type: "combat_state", room: currentRoomCode, from: localPeerId, combatant: mySnap };
    if (typeof onlineChannel !== "undefined" && onlineChannel) onlineChannel.postMessage(msg);
    if (typeof relaySocket !== "undefined" && relaySocket && relaySocket.readyState === WebSocket.OPEN) {
      relaySocket.send(JSON.stringify(msg));
    }
    try {
      localStorage.setItem(
        `tougen_anki_combat_${currentRoomCode}_${localPeerId}`,
        JSON.stringify(mySnap)
      );
    } catch {
      // ignore storage quota
    }
  }

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(`tougen_anki_combat_${currentRoomCode}_`)) continue;
      const pid = k.slice(`tougen_anki_combat_${currentRoomCode}_`.length);
      if (!pid || pid === localPeerId) continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as RemoteCombatantSnapshot;
      if (!parsed.updatedAt || Date.now() - parsed.updatedAt > 4000) continue;
      upsertRemoteCombatant(parsed);
    }
  } catch {
    // ignore storage read error
  }

  const nowMs = Date.now();
  for (const [pid, entry] of Array.from(remoteCombatantsMap.entries())) {
    if (nowMs - entry.snap.updatedAt > 4500) {
      scene.remove(entry.rig.root);
      remoteCombatantsMap.delete(pid);
      continue;
    }
    const targetPos = new THREE.Vector3(entry.snap.x, entry.snap.y, entry.snap.z);
    entry.rig.root.position.lerp(targetPos, Math.min(1, dt * 14));
    entry.rig.root.rotation.y = entry.snap.yaw;
    entry.rig.root.visible = entry.snap.hp > 0;
  }
}

function handleIncomingRoomMessage(
  ev: MessageEvent<{
    type?: string;
    room?: string;
    peers?: OnlinePeerEntry[];
    from?: string;
    combatant?: RemoteCombatantSnapshot;
  }>
): void {
  const msg = ev.data;
  if (!msg) return;
  if (msg.room && msg.room !== currentRoomCode) return;

  if (msg.type === "combat_state" && msg.combatant) {
    upsertRemoteCombatant(msg.combatant);
    return;
  }

  if (Array.isArray(msg.peers) && typeof syncPeersToHudState === "function") {
    syncPeersToHudState(msg.peers);
  }

  if (msg.type === "start" && msg.from !== localPeerId) {
    onlineMatchActive = false;
    currentMatchMode = "online_3v3";
    showCallout(`ルーム[${currentRoomCode}]同期：全員開始！オンライン3v3へ接続！`, "#4ade80", 2.2);
    start3v3Battle("online_3v3");
  }
}

type OnlinePeerEntry = {
  peerId: string;
  name: string;
  team: "A" | "B";
  ready: boolean;
  skipped: boolean;
  joinedAt: number;
};

type MatchPlayerStat = {
  id: string;
  name: string;
  team: "A" | "B";
  isBot: boolean;
  damageDealt: number;
  damageTaken: number;
  kills: number;
  assists: number;
  friendlyFireDamage: number;
};

type CareerRecordData = {
  matchesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  mvpCount: number;
  totalDamageDealt: number;
  totalKills: number;
};

const CAREER_STORAGE_KEY = "tougen_anki_career_record_v1";
const localPeerId = "peer_" + Math.random().toString(36).slice(2, 9);
let currentRoomCode = "CRIMSON3V3";
let wsRelayUrl = "";
let relaySocket: WebSocket | null = null;
let onlineChannel: BroadcastChannel | null = null;
let onlinePeers: OnlinePeerEntry[] = [];
let matchStatsMap = new Map<string, MatchPlayerStat>();
let matchResultShown = false;
let careerCommittedForMatch = false;

function getRoomStorageKey(): string {
  return `tougen_anki_online_3v3_room_${currentRoomCode || "DEFAULT"}`;
}

function recreateRoomChannel(): void {
  if (onlineChannel) {
    onlineChannel.close();
    onlineChannel = null;
  }
  if (typeof BroadcastChannel !== "undefined") {
    onlineChannel = new BroadcastChannel(`tougen_anki_3v3_${currentRoomCode || "DEFAULT"}`);
    onlineChannel.onmessage = handleIncomingRoomMessage;
  }
}

function connectRelayWebSocket(url: string): void {
  const trimmed = url.trim();
  wsRelayUrl = trimmed;
  if (relaySocket) {
    try {
      relaySocket.close();
    } catch {
      // ignore close error
    }
    relaySocket = null;
  }
  if (!trimmed || (!trimmed.startsWith("ws://") && !trimmed.startsWith("wss://"))) {
    return;
  }
  try {
    const sock = new WebSocket(trimmed);
    sock.addEventListener("open", () => {
      sock.send(JSON.stringify({ type: "hello", room: currentRoomCode, peerId: localPeerId }));
      showCallout(`WebSocketリレー接続完了（ルーム: ${currentRoomCode}）`, "#38bdf8", 1.8);
    });
    sock.addEventListener("message", (ev) => {
      try {
        const data = JSON.parse(String(ev.data)) as {
          type?: string;
          room?: string;
          peers?: OnlinePeerEntry[];
          from?: string;
        };
        if (data.room && data.room !== currentRoomCode) return;
        handleIncomingRoomMessage({ data } as MessageEvent);
      } catch {
        // ignore malformed relay packet
      }
    });
    relaySocket = sock;
  } catch {
    showCallout("WebSocket接続に失敗しました。ローカル同期で続行します。", "#fbbf24", 2.0);
  }
}

function loadCareerRecord(): CareerRecordData {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) {
      return { matchesPlayed: 0, wins: 0, losses: 0, draws: 0, mvpCount: 0, totalDamageDealt: 0, totalKills: 0 };
    }
    const p = JSON.parse(raw) as Partial<CareerRecordData>;
    return {
      matchesPlayed: Number(p.matchesPlayed ?? 0),
      wins: Number(p.wins ?? 0),
      losses: Number(p.losses ?? 0),
      draws: Number(p.draws ?? 0),
      mvpCount: Number(p.mvpCount ?? 0),
      totalDamageDealt: Number(p.totalDamageDealt ?? 0),
      totalKills: Number(p.totalKills ?? 0),
    };
  } catch {
    return { matchesPlayed: 0, wins: 0, losses: 0, draws: 0, mvpCount: 0, totalDamageDealt: 0, totalKills: 0 };
  }
}

function saveCareerRecord(rec: CareerRecordData): void {
  try {
    localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(rec));
  } catch {
    // ignore storage quota
  }
}

function registerCombatantStat(c: Combatant, id: string, label: string, isBot: boolean): void {
  (c as Combatant & { statId?: string }).statId = id;
  if (!matchStatsMap.has(id)) {
    matchStatsMap.set(id, {
      id,
      name: label,
      team: c.team,
      isBot,
      damageDealt: 0,
      damageTaken: 0,
      kills: 0,
      assists: 0,
      friendlyFireDamage: 0,
    });
  }
}

function resetMatchStatsFor3v3(mode: "bot_3v3" | "online_3v3", members: Combatant[]): void {
  matchStatsMap.clear();
  matchResultShown = false;
  careerCommittedForMatch = false;
  const labels = ["YOU", "ALLY-BOT-1", "ALLY-BOT-2", "ENEMY-BOT-1", "ENEMY-BOT-2", "ENEMY-BOT-3"];
  members.forEach((m, idx) => {
    const id = m.isPlayer ? localPeerId : `bot_${mode}_${idx}`;
    const name = m.isPlayer ? `${labels[idx]} (${localPeerId.slice(-4)})` : labels[idx];
    registerCombatantStat(m, id, name, !m.isPlayer);
  });
}

function recordDamageStat(
  attacker: Combatant | null | undefined,
  defender: Combatant,
  amount: number,
  isFriendlyFire: boolean
): void {
  const defId = (defender as Combatant & { statId?: string }).statId;
  if (defId && matchStatsMap.has(defId)) {
    matchStatsMap.get(defId)!.damageTaken += Math.round(amount);
  }
  if (attacker) {
    const atkId = (attacker as Combatant & { statId?: string }).statId;
    if (atkId && matchStatsMap.has(atkId)) {
      const st = matchStatsMap.get(atkId)!;
      st.damageDealt += Math.round(amount);
      if (isFriendlyFire) {
        st.friendlyFireDamage += Math.round(amount);
      }
    }
  }
  if (defender.hp <= 0 && attacker) {
    const atkId = (attacker as Combatant & { statId?: string }).statId;
    if (atkId && matchStatsMap.has(atkId)) {
      matchStatsMap.get(atkId)!.kills += 1;
    }
    for (const m of matchRoster) {
      if (m === attacker || m === defender || m.team !== attacker.team || m.hp <= 0) continue;
      const assistId = (m as Combatant & { statId?: string }).statId;
      if (assistId && matchStatsMap.has(assistId)) {
        matchStatsMap.get(assistId)!.assists += 1;
      }
    }
  }
}

function computeMvpScore(s: MatchPlayerStat): number {
  return Math.round(s.damageDealt * 0.1 + s.kills * 250 + s.assists * 120 - s.friendlyFireDamage * 0.15);
}

function saveOnlineRoomState(peers: OnlinePeerEntry[], started: boolean): void {
  try {
    localStorage.setItem(
      getRoomStorageKey(),
      JSON.stringify({ peers, started, updatedAt: Date.now() })
    );
  } catch {
    // ignore storage quota
  }
}

function loadOnlineRoomState(): { peers: OnlinePeerEntry[]; started: boolean } {
  try {
    const raw = localStorage.getItem(getRoomStorageKey());
    if (!raw) return { peers: [], started: false };
    const parsed = JSON.parse(raw) as { peers?: OnlinePeerEntry[]; started?: boolean; updatedAt?: number };
    if (!parsed.updatedAt || Date.now() - parsed.updatedAt > 1000 * 60 * 30) {
      return { peers: [], started: false };
    }
    return { peers: Array.isArray(parsed.peers) ? parsed.peers : [], started: Boolean(parsed.started) };
  } catch {
    return { peers: [], started: false };
  }
}

recreateRoomChannel();

// 3v3 ボットAIの連携・援護・血蝕解放強化
function stepEnhanced3v3Bot(bot: Combatant, dt: number, nowSec: number): void {
  const rivals = matchRoster.filter((m) => m.team !== bot.team && m.hp > 0);
  if (rivals.length === 0) return;

  // ターゲット集中：最もHPが低い敵を優先し、同HPなら距離が近い敵を選択
  const focusTarget = rivals.reduce((best, cur) => {
    const bestRatio = best.hp / Math.max(1, best.maxHp);
    const curRatio = cur.hp / Math.max(1, cur.maxHp);
    if (curRatio + 0.12 < bestRatio) return cur;
    if (Math.abs(curRatio - bestRatio) <= 0.12) {
      return cur.pos.distanceToSquared(bot.pos) < best.pos.distanceToSquared(bot.pos) ? cur : best;
    }
    return best;
  });

  // 血蝕ゲージ75%以上で血蝕解放＆血蝕技を積極的に発動
  if (bot.bloodGauge >= 75) {
    if (!bot.bloodReleaseActive) {
      bot.bloodReleaseActive = true;
      spawnBloodMagicCircle(bot.pos, 0xff1e42, 3.2, 0.5);
    }
    if (bot.state !== "special_attack" && Math.random() < dt * 1.4) {
      bot.bloodGauge = Math.max(0, bot.bloodGauge - 75);
      setState(bot, "special_attack");
    }
  }

  // 瀕死の味方が近くにいる場合は前線へ出て援護射撃・牽制を行う
  const endangeredAlly = matchRoster.find(
    (m) => m !== bot && m.team === bot.team && m.hp > 0 && m.hp / Math.max(1, m.maxHp) < 0.35
  );
  const targetForAction = endangeredAlly ? focusTarget : focusTarget;

  updateCombatant(bot, targetForAction, dt, nowSec);
}
let rageControlLockTimer = 0;
let rageActionCooldown = 0;
let rageCurrentVariant: "none" | "full_rampage" | "half_rampage" = "none";
let rageSpaceMashCount = 0;

function getRageGainMultiplier(c: Combatant): number {
  const hpRatio = c.maxHp > 0 ? Math.max(0, c.hp / c.maxHp) : 1;
  return 1 + Math.pow(1 - hpRatio, 1.45) * 2.6;
}

const HALF_RAMPAGE_CONFIG = {
  redRatio: 0.5,
  redColorHex: 0xd90429,
  redEmissiveHex: 0x9b111e,
  redEmissiveIntensity: 0.55,
  effectCircleRadius: 2.6,
  effectCircleDuration: 0.42,
  effectBurstCount: 5,
  effectBurstIntensity: 0.55,
  attackVolleyCount: 3,
  attackBurstCount: 6,
  attackBurstIntensity: 0.6,
  attackDamage: 180,
};

type SavedMaterialColor = {
  mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
  color: THREE.Color;
  emissive?: THREE.Color;
  emissiveIntensity?: number;
};

const savedHalfRedMaterials = new WeakMap<Combatant, SavedMaterialColor[]>();

function applyHalfRedAppearance(c: Combatant, active: boolean): void {
  c.rig.root.scale.set(1, 1, 1);
  c.rig.root.updateMatrixWorld(true);

  if (active) {
    const meshes: THREE.Mesh[] = [];
    c.rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes.push(obj as THREE.Mesh);
      }
    });

    let minX = Infinity;
    let maxX = -Infinity;
    const meshLocalX = new Map<THREE.Mesh, number>();
    for (const mesh of meshes) {
      const worldPos = new THREE.Vector3();
      mesh.getWorldPosition(worldPos);
      const localToRoot = c.rig.root.worldToLocal(worldPos.clone());
      meshLocalX.set(mesh, localToRoot.x);
      if (localToRoot.x < minX) minX = localToRoot.x;
      if (localToRoot.x > maxX) maxX = localToRoot.x;
    }

    const spanX = maxX - minX;
    const clampedRatio = Math.max(0, Math.min(1, HALF_RAMPAGE_CONFIG.redRatio));
    const cutoffX = spanX > 0.0001 ? minX + spanX * clampedRatio : 0;
    const fallbackRedCount = Math.floor(meshes.length * clampedRatio);
    const snapshots: SavedMaterialColor[] = [];

    meshes.forEach((mesh, idx) => {
      const lx = meshLocalX.get(mesh) ?? 0;
      const shouldTurnRed = spanX > 0.0001 ? lx <= cutoffX : idx < fallbackRedCount;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

      mats.forEach((m, mIdx) => {
        if (!m || !("color" in m)) return;
        const stdOrBasic = m as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
        const cloned = stdOrBasic.clone();
        snapshots.push({
          mat: cloned,
          color: stdOrBasic.color.clone(),
          emissive: "emissive" in stdOrBasic && stdOrBasic.emissive ? stdOrBasic.emissive.clone() : undefined,
          emissiveIntensity: "emissiveIntensity" in stdOrBasic ? stdOrBasic.emissiveIntensity : undefined,
        });
        if (shouldTurnRed) {
          cloned.color.setHex(HALF_RAMPAGE_CONFIG.redColorHex);
          if ("emissive" in cloned && cloned.emissive) {
            cloned.emissive.setHex(HALF_RAMPAGE_CONFIG.redEmissiveHex);
            cloned.emissiveIntensity = HALF_RAMPAGE_CONFIG.redEmissiveIntensity;
          }
        }
        if (Array.isArray(mesh.material)) {
          mesh.material[mIdx] = cloned;
        } else {
          mesh.material = cloned;
        }
      });
    });

    savedHalfRedMaterials.set(c, snapshots);
    spawnBloodMagicCircle(
      c.pos,
      HALF_RAMPAGE_CONFIG.redColorHex,
      HALF_RAMPAGE_CONFIG.effectCircleRadius,
      HALF_RAMPAGE_CONFIG.effectCircleDuration
    );
    spawnBloodBurst(
      c.pos,
      HALF_RAMPAGE_CONFIG.effectBurstCount,
      HALF_RAMPAGE_CONFIG.redColorHex,
      HALF_RAMPAGE_CONFIG.effectBurstIntensity,
      false
    );
  } else {
    const snapshots = savedHalfRedMaterials.get(c);
    if (!snapshots || snapshots.length === 0) return;

    const meshes: THREE.Mesh[] = [];
    c.rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes.push(obj as THREE.Mesh);
      }
    });

    let snapIdx = 0;
    for (const mesh of meshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (let i = 0; i < mats.length; i++) {
        const snap = snapshots[snapIdx];
        if (!snap) break;
        const curMat = mats[i] as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
        if (curMat && "color" in curMat) {
          curMat.color.copy(snap.color);
          if ("emissive" in curMat && curMat.emissive && snap.emissive) {
            curMat.emissive.copy(snap.emissive);
          }
          if ("emissiveIntensity" in curMat && typeof snap.emissiveIntensity === "number") {
            curMat.emissiveIntensity = snap.emissiveIntensity;
          }
        }
        snapIdx += 1;
      }
    }
    savedHalfRedMaterials.delete(c);
  }
}

function addRageFromStruggle(c: Combatant, baseGain: number): void {
  if (!c.isPlayer || rageCurrentVariant !== "none") return;
  const gain = baseGain * getRageGainMultiplier(c);
  c.rageGauge = Math.min(100, c.rageGauge + gain);
  if (c.rageGauge >= 100) {
    c.rageGauge = 100;
    rageCurrentVariant = Math.random() < 0.5 ? "full_rampage" : "half_rampage";
    rageSpaceMashCount = 0;
    rageActionCooldown = 0.25;
    c.bloodReleaseActive = true;
    if (rageCurrentVariant === "full_rampage") {
      c.isRampage = true;
      applyHalfRedAppearance(c, false);
      c.rig.root.scale.set(1.14, 1.14, 1.14);
      showCallout(
        "怒り100%【ガチの暴走状態】！60%で操作不能＆味方誤射！SPACE連打で0%解除！",
        "#ff0033",
        2.8
      );
      spawnBloodMagicCircle(c.pos, 0xff0033, 5.5, 0.85);
      shakeIntensity = Math.max(shakeIntensity, 1.35);
    } else {
      // 半分暴走：ガチの暴走状態を半分、通常の見た目を半分
      c.isRampage = false;
      applyHalfRedAppearance(c, true);
      showCallout(
        "怒り100%【半分暴走状態（ガチ暴走50%＋通常見た目50%）】！60%で操作不能＆味方誤射！SPACE連打で0%解除！",
        "#fb7185",
        2.8
      );
    }
  }
}

function clearRageBySpaceMash(c: Combatant): void {
  if (!c.isPlayer || rageCurrentVariant === "none") return;
  rageSpaceMashCount += 1;
  c.rageGauge = Math.max(0, c.rageGauge - 18);
  spawnBloodBurst(c.pos, 6, 0x38bdf8, 0.7, false);
  if (c.rageGauge <= 0) {
    c.rageGauge = 0;
    rageCurrentVariant = "none";
    rageControlLockTimer = 0;
    c.isRampage = false;
    c.bloodReleaseActive = false;
    applyHalfRedAppearance(c, false);
    showCallout("スペース連打成功！怒りメーター0% — 暴走状態を解除しました", "#4ade80", 2.0);
  }
}
let finishSequenceActive = false;
let finishExplosionPending = false;
let finishElapsedTimer = 0;
let finishJumpStartPos = new THREE.Vector3();
let finishJumpTargetPos = new THREE.Vector3();
let finishJumpLanded = false;
let finishSecondBurstDone = false;
let finishWave3Done = false;
let finishBonusEarned = false;

let hitstopTimer = 0;
let cutinTimer = 0;
let calloutTimer = 0;
let shakeIntensity = 0;
let camYaw = 0;
let camPitch = 0.24;
let camRollAngle = 0;
let motionCamPhase = 0;

function resetCombatStats(): void {
  currentCombo = 0;
  maxCombo = 0;
  totalHits = 0;
  totalDamageDealt = 0;
  lastHitDamage = 0;
  comboDecayTimer = 0;
  sniperTimeStopAfterimageTimer = 0;
  enemyTimeStopGroup.visible = false;
}

function setPlayerStealthTransparency(c: Combatant | null, transparentStealth: boolean): void {
  if (!c) return;
  const targets: THREE.Object3D[] = [c.rig.root, c.fiendVisual.root, c.sniperVisual.group, c.bloodRifleGroup];
  targets.forEach((grp) => {
    grp.traverse((o: THREE.Object3D) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m || !("opacity" in m)) return;
        const std = m as THREE.MeshStandardMaterial;
        if (!std.userData.stealthOrigCaptured) {
          std.userData.stealthOrigTransparent = std.transparent;
          std.userData.stealthOrigOpacity = std.opacity;
          std.userData.stealthOrigCaptured = true;
        }
        if (transparentStealth) {
          std.transparent = true;
          std.opacity = 0.14;
          std.needsUpdate = true;
        } else {
          std.transparent = Boolean(std.userData.stealthOrigTransparent);
          std.opacity = typeof std.userData.stealthOrigOpacity === "number" ? std.userData.stealthOrigOpacity : 1.0;
          std.needsUpdate = true;
        }
      });
    });
  });
}

function resetSniperState(): void {
  sniperFormingTimer = 0;
  sniperFormingActive = false;
  sniperScopedActive = false;
  sniperMissResetTimer = -1;
  sniperSlowMoActive = false;
  sniperCloseCamActive = false;
  sniperLastStageMilestone = 0;
  enemyTimeStopGroup.visible = false;
  sniperFocusOverlay.style.display = "none";
  sniperScopeOverlay.style.display = "none";
  setPlayerStealthTransparency(player, false);
  if (player) {
    player.sniperVisual.group.visible = false;
  }
}

function showCutin(title: string, sub: string, quote: string, duration = 0.85): void {
  cutinTitle.textContent = title;
  cutinSub.textContent = sub;
  cutinQuote.textContent = quote;
  cutinTimer = duration;
  centerBanner.style.display = "block";
}

function hideCutin(): void {
  cutinTimer = 0;
  centerBanner.style.display = "none";
}

function showCallout(text: string, color = "#fde047", duration = 1.6): void {
  calloutBox.textContent = text;
  calloutBox.style.color = color;
  calloutTimer = duration;
  calloutBox.style.display = "block";
}

function spawnShockwave(origin: THREE.Vector3, color: number, maxScale: number, duration: number): void {
  const geom = new THREE.RingGeometry(0.35, 0.85, 40);
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(origin.x, 0.08, origin.z);
  scene.add(mesh);
  shockwaves.push({ mesh, life: duration, maxLife: duration, maxScale });
}

function spawnBloodBurst(
  origin: THREE.Vector3,
  count: number,
  mainColor: number,
  speedScale = 1,
  includeDarkBlood = true
): void {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = (3.2 + Math.random() * 9.5) * speedScale;
    const up = (2.6 + Math.random() * 8.5) * speedScale;
    const isDark = includeDarkBlood && i % 2 === 0;
    const isGold = !isDark && i % 6 === 0;
    const col = isDark ? 0x160106 : isGold ? 0xffbe0b : mainColor;
    const size = (0.1 + Math.random() * 0.16) * Math.min(1.6, speedScale);

    const geom =
      i % 2 === 0 ? new THREE.OctahedronGeometry(size, 0) : new THREE.ConeGeometry(size * 0.75, size * 2.4, 5);
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.96,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(
      origin.x + (Math.random() - 0.5) * 0.6,
      origin.y + 1.15 + (Math.random() - 0.5) * 0.6,
      origin.z + (Math.random() - 0.5) * 0.6
    );
    scene.add(mesh);

    const maxLife = 0.45 + Math.random() * 0.42;
    bloodParticles.push({
      mesh,
      vel: new THREE.Vector3(Math.cos(ang) * spd, up, Math.sin(ang) * spd),
      rotVel: new THREE.Vector3(Math.random() * 14, Math.random() * 14, Math.random() * 14),
      life: maxLife,
      maxLife,
      gravity: 16,
      initialScale: 1,
    });
  }
}

function spawnSniperEnemyTimeStopEffects(targetEnemy: Combatant, nowSec: number): void {
  enemyTimeStopGroup.visible = true;
  enemyTimeStopGroup.position.set(targetEnemy.pos.x, targetEnemy.pos.y, targetEnemy.pos.z);
  enemyTimeStopGroup.rotation.y = targetEnemy.yaw;

  stopOuterRing.rotation.z = nowSec * 2.2;
  stopInnerRing.rotation.z = -nowSec * 3.4;
  stopHaloRing.scale.setScalar(1 + Math.sin(nowSec * 12) * 0.08);

  sniperTimeStopAfterimageTimer -= 0.016;
  if (sniperTimeStopAfterimageTimer <= 0) {
    sniperTimeStopAfterimageTimer = 0.22;

    // 敵周囲に赤く浮かぶ時間凍結リング＆残像フラグメント
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.15 + Math.random() * 0.45, 0.045, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0xff0033,
        transparent: true,
        opacity: 0.85,
      })
    );
    const ang = Math.random() * Math.PI * 2;
    ring.position.set(
      targetEnemy.pos.x + Math.cos(ang) * 0.85,
      targetEnemy.pos.y + 0.8 + Math.random() * 1.1,
      targetEnemy.pos.z + Math.sin(ang) * 0.85
    );
    ring.lookAt(camera.position);
    scene.add(ring);
    finishFxList.push({
      mesh: ring,
      vel: new THREE.Vector3(0, 0.35, 0),
      rotVel: new THREE.Vector3(1.5, 2.2, 1.8),
      life: 0.45,
      maxLife: 0.45,
      kind: "ring",
    });

    // 敵シルエットの赤残像（タイムストップ残像）
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0xff1e42,
      transparent: true,
      opacity: 0.48,
      wireframe: true,
    });
    const ghostGroup = new THREE.Group();
    const gBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.85, 6, 12), ghostMat);
    gBody.position.y = 1.15;
    const gHead = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 10), ghostMat);
    gHead.position.y = 1.85;
    ghostGroup.add(gBody, gHead);
    const offsetAng = Math.random() * Math.PI * 2;
    ghostGroup.position.set(
      targetEnemy.pos.x + Math.cos(offsetAng) * 0.55,
      targetEnemy.pos.y,
      targetEnemy.pos.z + Math.sin(offsetAng) * 0.55
    );
    ghostGroup.rotation.y = targetEnemy.yaw;
    scene.add(ghostGroup);
    finishFxList.push({
      mesh: ghostGroup,
      vel: new THREE.Vector3(0, 0.15, 0),
      rotVel: new THREE.Vector3(0, 0.8, 0),
      life: 0.38,
      maxLife: 0.38,
      kind: "spark",
    });
  }
}

function spawnPartAssemblyShockAndLight(
  partWorldPos: THREE.Vector3,
  playerBasePos: THREE.Vector3,
  milestoneIndex: number
): void {
  const power = 1 + milestoneIndex * 0.35;
  spawnShockwave(new THREE.Vector3(partWorldPos.x, 0.12, partWorldPos.z), 0xff0033, 5.2 * power, 0.55);
  spawnShockwave(new THREE.Vector3(partWorldPos.x, 0.22, partWorldPos.z), 0xffffff, 3.6 * power, 0.38);
  spawnShockwave(new THREE.Vector3(playerBasePos.x, 0.14, playerBasePos.z), 0xff1e42, 4.4 * power, 0.48);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * power, 0.55 * power, 12, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: milestoneIndex % 2 === 0 ? 0xff1e42 : 0xffbe0b,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    })
  );
  pillar.position.set(partWorldPos.x, partWorldPos.y + 5.2, partWorldPos.z);
  scene.add(pillar);
  finishFxList.push({
    mesh: pillar,
    vel: new THREE.Vector3(0, 1.2, 0),
    rotVel: new THREE.Vector3(0, 9.5, 0),
    life: 0.45,
    maxLife: 0.45,
    kind: "pillar",
  });

  const flashSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.45 * power, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 })
  );
  flashSphere.position.copy(partWorldPos);
  scene.add(flashSphere);
  finishFxList.push({
    mesh: flashSphere,
    vel: new THREE.Vector3(0, 0.2, 0),
    rotVel: new THREE.Vector3(3, 3, 3),
    life: 0.28,
    maxLife: 0.28,
    kind: "core",
  });
}

function spawnSniperBloodCondensation(targetWorldPos: THREE.Vector3, armWorldPos: THREE.Vector3, count: number): void {
  for (let i = 0; i < count; i++) {
    const fromArm = i % 2 === 0;
    const startPos = fromArm
      ? armWorldPos
          .clone()
          .add(
            new THREE.Vector3(
              (Math.random() - 0.5) * 0.22,
              (Math.random() - 0.5) * 0.22,
              (Math.random() - 0.5) * 0.22
            )
          )
      : targetWorldPos.clone().add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 1.45,
            (Math.random() - 0.35) * 1.15,
            (Math.random() - 0.5) * 1.45
          )
        );
    const toTarget = new THREE.Vector3().subVectors(targetWorldPos, startPos);
    const maxLife = 0.24 + Math.random() * 0.16;
    const size = 0.045 + Math.random() * 0.055;
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(size, 0),
      new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0x7f1d1d : 0xff0033,
        transparent: true,
        opacity: 0.96,
      })
    );
    mesh.position.copy(startPos);
    scene.add(mesh);

    bloodParticles.push({
      mesh,
      vel: toTarget.multiplyScalar(1 / maxLife),
      rotVel: new THREE.Vector3(12, 14, 10),
      life: maxLife,
      maxLife,
      gravity: 0,
      initialScale: 1.15,
      attractTarget: targetWorldPos.clone(),
    });
  }
}

function spawnBloodMagicCircle(origin: THREE.Vector3, color: number, radius = 2.6, duration = 0.75): void {
  spawnShockwave(origin, color, radius * 2.1, duration);
  spawnShockwave(new THREE.Vector3(origin.x, origin.y + 0.12, origin.z), 0xffbe0b, radius * 1.45, duration * 0.85);
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function updateSniperFormationVisual(c: Combatant, progress01: number, nowSec = 0): void {
  const sv = c.sniperVisual;
  sv.group.visible = true;
  const p = THREE.MathUtils.clamp(progress01, 0, 1);

  const coreStretch = THREE.MathUtils.clamp(p / 0.65, 0.08, 1);
  sv.bloodCore.scale.set(1 + Math.sin(nowSec * 24) * 0.08, 1 + Math.cos(nowSec * 24) * 0.08, coreStretch);
  sv.bloodCore.visible = p < 0.98;
  sv.bloodVeinsGroup.visible = true;
  sv.bloodVeinsGroup.scale.set(1, 1, THREE.MathUtils.clamp(p / 0.82, 0.05, 1));

  const pRec = THREE.MathUtils.clamp((p - 0.05) / 0.27, 0, 1);
  sv.receiverGroup.visible = pRec > 0;
  sv.receiverGroup.scale.setScalar(pRec > 0 ? easeOutBack(pRec) : 0.01);

  const pStock = THREE.MathUtils.clamp((p - 0.2) / 0.24, 0, 1);
  sv.stockGroup.visible = pStock > 0;
  sv.stockGroup.scale.set(1, 1, pStock > 0 ? easeOutBack(pStock) : 0.01);

  const pBarrel = THREE.MathUtils.clamp((p - 0.34) / 0.32, 0, 1);
  sv.barrelGroup.visible = pBarrel > 0;
  sv.barrelGroup.scale.set(1, 1, pBarrel > 0 ? easeOutBack(pBarrel) : 0.01);

  const pMuzzle = THREE.MathUtils.clamp((p - 0.56) / 0.18, 0, 1);
  sv.muzzleGroup.visible = pMuzzle > 0;
  sv.muzzleGroup.scale.setScalar(pMuzzle > 0 ? easeOutBack(pMuzzle) : 0.01);

  const pMag = THREE.MathUtils.clamp((p - 0.64) / 0.18, 0, 1);
  sv.magazineGroup.visible = pMag > 0;
  sv.magazineGroup.scale.setScalar(pMag > 0 ? easeOutBack(pMag) : 0.01);
  sv.magazineGroup.position.y = (1 - pMag) * -0.18;

  const pBipod = THREE.MathUtils.clamp((p - 0.72) / 0.18, 0, 1);
  sv.bipodGroup.visible = pBipod > 0;
  sv.bipodGroup.scale.setScalar(pBipod > 0 ? easeOutBack(pBipod) : 0.01);

  const pScope = THREE.MathUtils.clamp((p - 0.8) / 0.2, 0, 1);
  sv.scopeGroup.visible = pScope > 0;
  sv.scopeGroup.scale.setScalar(pScope > 0 ? easeOutBack(pScope) : 0.01);
  sv.scopeGroup.position.y = (1 - pScope) * 0.14;
  (sv.lensGlow.material as THREE.MeshBasicMaterial).opacity = p >= 1 ? 0.85 + Math.sin(nowSec * 16) * 0.15 : pScope;
}

function updateRampageFiendPose(fv: RampageFiendVisual, c: Combatant, nowSec: number): void {
  const isJumpingInFinish = c.state === "finish_anim" && finishSequenceActive && finishElapsedTimer < 2.0;
  const isGuardingInRampage = c.state === "guard" && Boolean(c.isRampage);
  const stride = isJumpingInFinish ? 0.65 : Math.sin(nowSec * (c.state === "sprint" ? 18 : 13));
  const crouch = isGuardingInRampage
    ? 0.34
    : isJumpingInFinish
    ? -0.25
    : c.state === "move" || c.state === "sprint"
    ? 0.3
    : 0.18;
  const lunge =
    c.state === "light_attack" || c.state === "heavy_attack" || c.state === "special_attack"
      ? 0.46
      : 0;

  let backArch = 0;
  let mouthOpen = false;
  if (c.state === "finish_anim" && finishSequenceActive) {
    if (finishElapsedTimer >= 4.2 && finishElapsedTimer < 9.6) {
      backArch = -0.68;
      mouthOpen = true;
    }
  }

  fv.mouthMuzzlesGroup.visible = mouthOpen;
  fv.bodyGroup.position.y = 1.02 - crouch * 0.25;
  fv.bodyGroup.rotation.x = crouch + lunge + backArch + Math.sin(nowSec * 10) * 0.05;
  fv.bodyGroup.rotation.y = isGuardingInRampage ? 0 : stride * 0.16;

  fv.headGroup.rotation.x = -crouch * 0.65 - lunge * 0.25 - backArch * 0.75 + Math.sin(nowSec * 8) * 0.06;
  fv.headGroup.rotation.z = isGuardingInRampage ? 0 : Math.sin(nowSec * 7) * 0.08;
  fv.jawGroup.rotation.x = mouthOpen ? 0.82 : 0.22 + Math.abs(Math.sin(nowSec * 13)) * 0.18;

  if (isGuardingInRampage) {
    fv.leftArm.rotation.set(-1.25, -0.58, -0.35);
    fv.rightArm.rotation.set(-1.25, 0.58, 0.35);
  } else {
    fv.leftArm.rotation.set(
      isJumpingInFinish ? -1.1 : -stride * 0.85 - lunge * 0.9 + backArch * 0.4,
      0,
      0
    );
    fv.rightArm.rotation.set(
      isJumpingInFinish ? -1.1 : stride * 0.85 - lunge * 1.1 + backArch * 0.4,
      0,
      0
    );
  }

  fv.leftLeg.rotation.x = isJumpingInFinish ? 0.85 : stride * 0.85 - lunge * 0.35;
  fv.rightLeg.rotation.x = isJumpingInFinish ? -0.55 : -stride * 0.85 + lunge * 0.35;

  if (isGuardingInRampage) {
    fv.backWeaponsGroup.position.set(0, 1.32, 0.56);
    fv.backWeaponsGroup.rotation.set(0, 0, 0);
    const total = fv.turretGuns.length;
    for (let i = 0; i < total; i++) {
      const gun = fv.turretGuns[i];
      const norm = total > 1 ? (i / (total - 1)) * 2 - 1 : 0;
      const row = i % 2 === 0 ? 0.24 : -0.18;
      const crossX = -norm * 0.58;
      const crossY = row + Math.abs(norm) * 0.16;
      const crossZ = 0.26 + (i % 3) * 0.08;
      gun.position.lerp(new THREE.Vector3(crossX, crossY, crossZ), 0.35);
      gun.rotation.set(0.06, -norm * 0.42, norm * 0.22);
    }
  } else {
    fv.backWeaponsGroup.position.set(0, 1.35, -0.22);
    fv.backWeaponsGroup.rotation.set(0, 0, 0);
    for (let i = 0; i < fv.turretGuns.length; i++) {
      const gun = fv.turretGuns[i];
      gun.position.lerp(fv.turretBasePositions[i], 0.35);
      gun.rotation.set(0, 0, 0);
    }
  }
}

function syncRigVisuals(c: Combatant, dt: number, nowSec = 0): void {
  const isRampageActive = Boolean(c.isRampage);

  c.rig.root.position.copy(c.pos);
  c.rig.root.rotation.y = c.yaw;
  c.rig.root.rotation.z = c.bankRoll;

  c.fiendVisual.root.position.copy(c.pos);
  c.fiendVisual.root.rotation.y = c.yaw;
  c.fiendVisual.root.rotation.z = c.bankRoll;

  const isForming = c.isPlayer && sniperFormingActive;
  const sniperYOffset = isForming ? 1.24 + Math.sin(nowSec * 14) * 0.015 : 1.32;
  c.sniperVisual.group.position.set(
    c.pos.x + Math.sin(c.yaw) * 0.36 + Math.cos(c.yaw) * 0.34,
    c.pos.y + sniperYOffset,
    c.pos.z + Math.cos(c.yaw) * 0.36 - Math.sin(c.yaw) * 0.34
  );
  c.sniperVisual.group.rotation.y = c.yaw;
  c.sniperVisual.group.rotation.x = isForming ? -0.05 : 0;

  if (isRampageActive) {
    c.rig.root.visible = false;
    c.fiendVisual.root.visible = true;
    c.fiendVisual.root.scale.setScalar(c.spec.scale * 1.12);
    updateRampageFiendPose(c.fiendVisual, c, nowSec);
    if (Math.random() < 0.95) {
      spawnBloodBurst(c.pos, 2, 0xff002b, 0.75, true);
    }
  } else {
    c.fiendVisual.root.visible = false;
    c.rig.root.visible = true;
    const poseState: ActionState = isForming ? "guard" : c.state;
    c.rig.updatePose(poseState, dt, c.stateTime, c.bloodReleaseActive, c.comboStep || 1, c.isEnki, false);

    if ((c.bloodReleaseActive || c.isEnki) && Math.random() < 0.38) {
      spawnBloodBurst(c.pos, 1, c.isEnki ? 0xff5500 : c.spec.palette.aura, 0.45, false);
    }
  }

  if (typeof updateHitBoxHelpers === "function") updateHitBoxHelpers([c]);
  const flashFactor = c.hitFlashTimer > 0 ? Math.min(1, c.hitFlashTimer / 0.12) : 0;
  c.rig.root.traverse((o: THREE.Object3D) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      const std = m as THREE.MeshStandardMaterial;
      if (!std || !("emissive" in std)) return;
      if (!std.userData.origEmissiveHexCaptured) {
        std.userData.origEmissiveHex = std.emissive.getHex();
        std.userData.origEmissiveIntensity = std.emissiveIntensity;
        std.userData.origEmissiveHexCaptured = true;
      }
      if (flashFactor > 0) {
        std.emissive.setHex(0xffccd5);
        std.emissiveIntensity = 0.65 * flashFactor;
      } else {
        std.emissive.setHex(std.userData.origEmissiveHex ?? 0x000000);
        std.emissiveIntensity = std.userData.origEmissiveIntensity ?? 0;
      }
    });
  });

  const showRoughRifle =
    !isRampageActive &&
    !sniperFormingActive &&
    !sniperScopedActive &&
    c.bloodReleaseActive &&
    c.state === "special_attack";
  c.bloodRifleGroup.visible = showRoughRifle;
  if (showRoughRifle) {
    const rightX = Math.cos(c.yaw) * 0.44;
    const rightZ = -Math.sin(c.yaw) * 0.44;
    const fwdX = Math.sin(c.yaw) * 0.45;
    const fwdZ = Math.cos(c.yaw) * 0.45;
    c.bloodRifleGroup.position.set(c.pos.x + rightX + fwdX, c.pos.y + 1.24, c.pos.z + rightZ + fwdZ);
    c.bloodRifleGroup.rotation.set(-0.04, c.yaw, 0);
  }

  if (c.isPlayer && sniperScopedActive) {
    setPlayerStealthTransparency(c, true);
  }

  c.auraLight.color.setHex(
    isForming ? 0xff0033 : isRampageActive ? 0xff002b : c.isEnki ? 0xff5500 : c.spec.palette.aura
  );
  c.auraLight.intensity = isForming
    ? 3.1 + Math.sin(nowSec * 18) * 0.7
    : isRampageActive
    ? 4.2
    : c.isEnki
    ? 2.6
    : c.bloodReleaseActive
    ? 1.4
    : 0;
}

function createRoughBloodRifleGroup(): THREE.Group {
  const g = new THREE.Group();
  g.visible = false;
  const roughIronMat = new THREE.MeshStandardMaterial({
    color: 0x3b1219,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.75,
    roughness: 0.58,
    metalness: 0.45,
  });
  const crudeBloodMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xff1e42,
    emissiveIntensity: 1.15,
    roughness: 0.35,
    metalness: 0.25,
  });

  // 大雑把な角ばったレシーバー＆ストック
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.95), roughIronMat);
  receiver.position.set(0, 0.04, 0.25);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.55), roughIronMat);
  stock.position.set(0, -0.02, -0.42);
  stock.rotation.x = -0.14;

  // 雑に太く突き出たバレル＆荒々しいマズル
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 1.55, 7), crudeBloodMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.06, 1.25);

  const muzzleShroud = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.34), roughIronMat);
  muzzleShroud.position.set(0, 0.06, 1.96);

  const jaggedFinL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 5), crudeBloodMat);
  jaggedFinL.rotation.x = Math.PI / 2;
  jaggedFinL.position.set(-0.14, 0.08, 1.45);

  const jaggedFinR = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 5), crudeBloodMat);
  jaggedFinR.rotation.x = Math.PI / 2;
  jaggedFinR.position.set(0.14, 0.08, 1.45);

  g.add(receiver, stock, barrel, muzzleShroud, jaggedFinL, jaggedFinR);
  return g;
}

function createCombatant(spec: CharacterSpec, isPlayer: boolean, startPos: THREE.Vector3, yaw: number): Combatant {
  const rig = new HumanoidRig(spec);
  rig.root.position.copy(startPos);
  rig.root.rotation.y = yaw;
  scene.add(rig.root);

  const fiendVisual = createRampageFiendVisual();
  fiendVisual.root.position.copy(startPos);
  fiendVisual.root.rotation.y = yaw;
  scene.add(fiendVisual.root);

  const sniperVisual = createSniperRigVisual();
  scene.add(sniperVisual.group);
  const bloodRifleGroup = createRoughBloodRifleGroup();
  scene.add(bloodRifleGroup);

  const auraLight = new THREE.PointLight(spec.palette.aura, 0, 8.0);
  auraLight.position.set(0, 1.6, 0);
  rig.root.add(auraLight);

  const maxHp = Math.round(spec.maxHp * 4);

  const combatant: Combatant = {
    spec,
    isPlayer,
    rig,
    fiendVisual,
    sniperVisual,
    bloodRifleGroup,
    pos: startPos.clone(),
    vel: new THREE.Vector3(),
    yaw,
    bankRoll: 0,
    hp: maxHp,
    maxHp,
    stamina: 100,
    maxStamina: 100,
    bloodGauge: 0,
    rageGauge: 0,
    team: isPlayer ? "A" : "B",
    enkiGauge: 0,
    rampageGauge: 0,
    bloodReleaseActive: false,
    isEnki: false,
    isRampage: false,
    state: "idle",
    stateTime: 0,
    comboStep: 0,
    comboWindow: 0,
    firedProjectileInSwing: false,
    rapidFireTimer: 0,
    turretIndex: 0,
    hitFlashTimer: 0,
    invulnTimer: 0,
    aiDecisionTimer: 0.3,
    aiDesiredMove: new THREE.Vector3(),
    aiActionCooldown: 0.6,
    auraLight,
  };

  syncRigVisuals(combatant, 0.016, 0);
  return combatant;
}

function clearBattleEntities(): void {
  resetSniperState();
  resetCombatStats();
  if (player) {
    scene.remove(player.rig.root);
    scene.remove(player.fiendVisual.root);
    scene.remove(player.sniperVisual.group);
    scene.remove(player.bloodRifleGroup);
    player = null;
  }
  if (matchRoster.length > 0) {
    for (const m of matchRoster) {
      if (m === player || m === enemy) continue;
      scene.remove(m.rig.root, m.fiendVisual.root, m.sniperVisual.group, m.bloodRifleGroup);
    }
    matchRoster = [];
  }
  if (enemy) {
    scene.remove(enemy.rig.root);
    scene.remove(enemy.fiendVisual.root);
    scene.remove(enemy.sniperVisual.group);
    scene.remove(enemy.bloodRifleGroup);
    enemy = null;
  }
  projectiles.forEach((p) => scene.remove(p.mesh));
  projectiles = [];
  shockwaves.forEach((s) => scene.remove(s.mesh));
  shockwaves = [];
  for (const bp of bloodParticles) scene.remove(bp.mesh);
  bloodParticles.length = 0;
  for (const fx of finishFxList) scene.remove(fx.mesh);
  finishFxList.length = 0;
}

function enterHome(): void {
  clearBattleEntities();
  battleEnded = false;
  finishSequenceActive = false;
  finishExplosionPending = false;
  finishElapsedTimer = 0;
  finishJumpLanded = false;
  finishSecondBurstDone = false;
  finishWave3Done = false;
  finishBonusEarned = false;
  hitstopTimer = 0;
  setLetterbox(false);
  hideCutin();
  calloutBox.style.display = "none";
  topHud.style.display = "none";
  combatStatsHud.style.display = "none";
  controlsHelp.style.display = "none";
  rageHud.style.display = "none";
  homeVisible = true;
  (window as any).__tougenSetBattleActive?.(false);
  homeOverlay.style.display = "flex";
  refreshTouchVisibility();
  if (document.pointerLockElement === renderer.domElement) {
    document.exitPointerLock?.();
  }
  renderHomeOverlay();
}

function syncPeersToHudState(peers: OnlinePeerEntry[]): void {
  onlinePeers = peers.slice(0, 6);
  onlineQueueCount = onlinePeers.length;
  onlineSkipVotes = onlinePeers.filter((p) => p.skipped).length;
}

function broadcastRoomEvent(type: "join" | "skip" | "start", peers: OnlinePeerEntry[]): void {
  saveOnlineRoomState(peers, type === "start");
  const payload = { type, room: currentRoomCode, peers, from: localPeerId, at: Date.now() };
  if (onlineChannel) {
    onlineChannel.postMessage(payload);
  }
  if (relaySocket && relaySocket.readyState === WebSocket.OPEN) {
    relaySocket.send(JSON.stringify(payload));
  }
}

function joinOnline3v3Queue(): void {
  currentMatchMode = "online_3v3";
  onlineMatchActive = true;
  const current = loadOnlineRoomState();
  const basePeers = current.started ? [] : [...current.peers];
  const existingIdx = basePeers.findIndex((p) => p.peerId === localPeerId);
  const myEntry: OnlinePeerEntry = {
    peerId: localPeerId,
    name: `Player-${localPeerId.slice(-4)}`,
    team: basePeers.length % 2 === 0 ? "A" : "B",
    ready: true,
    skipped: false,
    joinedAt: Date.now(),
  };
  if (existingIdx >= 0) {
    basePeers[existingIdx] = myEntry;
  } else if (basePeers.length < 6) {
    basePeers.push(myEntry);
  }
  syncPeersToHudState(basePeers);
  broadcastRoomEvent("join", basePeers);

  if (basePeers.length >= 6) {
    broadcastRoomEvent("start", basePeers);
    showCallout(`ルーム[${currentRoomCode}]：6人集まりました！同期マッチング開始！`, "#4ade80", 2.0);
    start3v3Battle("online_3v3");
  } else {
    showCallout(
      `ルーム[${currentRoomCode}]待機中（${basePeers.length}/6人）— 別タブ参加または全員スキップで開始`,
      "#fbbf24",
      2.6
    );
  }
}

function voteSkipOnlineQueue(): void {
  if (!onlineMatchActive) {
    start3v3Battle("online_3v3");
    return;
  }
  const current = loadOnlineRoomState();
  const peers = current.peers.length > 0 ? [...current.peers] : [...onlinePeers];
  if (peers.length === 0) {
    peers.push({
      peerId: localPeerId,
      name: `Player-${localPeerId.slice(-4)}`,
      team: "A",
      ready: true,
      skipped: true,
      joinedAt: Date.now(),
    });
  } else {
    const idx = peers.findIndex((p) => p.peerId === localPeerId);
    if (idx >= 0) {
      peers[idx] = { ...peers[idx], skipped: true };
    } else {
      peers.push({
        peerId: localPeerId,
        name: `Player-${localPeerId.slice(-4)}`,
        team: peers.length % 2 === 0 ? "A" : "B",
        ready: true,
        skipped: true,
        joinedAt: Date.now(),
      });
    }
  }
  syncPeersToHudState(peers);
  const skipCount = peers.filter((p) => p.skipped).length;
  if (skipCount >= peers.length) {
    onlineMatchActive = false;
    broadcastRoomEvent("start", peers);
    showCallout(`ルーム[${currentRoomCode}]：全員スキップ成立！3v3バトル開始！`, "#38bdf8", 2.0);
    start3v3Battle("online_3v3");
  } else {
    broadcastRoomEvent("skip", peers);
    showCallout(
      `スキップ投票 ${skipCount}/${peers.length} 人（全員スキップで即開始）`,
      "#fde047",
      1.8
    );
  }
}

function start3v3Battle(mode: "bot_3v3" | "online_3v3"): void {
  (window as any).__tougenSetBattleActive?.(true);
  clearBattleEntities();
  clearRemoteCombatants();
  currentMatchMode = mode;
  onlineMatchActive = false;
  currentBattleConfig = {
    mode: "free",
    chapter: 1,
    enemyId: "mudano",
    stageId: 2,
  };
  applyStageTheme(2);
  battleEnded = false;
  finishSequenceActive = false;
  finishExplosionPending = false;
  finishElapsedTimer = 0;
  finishJumpLanded = false;
  finishSecondBurstDone = false;
  finishWave3Done = false;
  finishBonusEarned = false;
  rageCurrentVariant = "none";
  rageControlLockTimer = 0;
  rageActionCooldown = 0;
  rageSpaceMashCount = 0;
  hitstopTimer = 0;
  setLetterbox(false);
  hideCutin();

  const pSpec = CHARACTERS[selectedPlayerId];
  player = createCombatant(pSpec, true, new THREE.Vector3(0, 0, -10), 0);
  player.team = "A";

  const ally1 = createCombatant(CHARACTERS.jin, false, new THREE.Vector3(-4.5, 0, -11.5), 0);
  ally1.team = "A";
  const ally2 = createCombatant(CHARACTERS.homare, false, new THREE.Vector3(4.5, 0, -11.5), 0);
  ally2.team = "A";
  scene.add(ally1.rig.root, ally1.fiendVisual.root, ally1.sniperVisual.group, ally1.bloodRifleGroup);
  scene.add(ally2.rig.root, ally2.fiendVisual.root, ally2.sniperVisual.group, ally2.bloodRifleGroup);

  const e1 = createCombatant(CHARACTERS.mudano, false, new THREE.Vector3(0, 0, 10), Math.PI);
  e1.team = "B";
  const e2 = createCombatant(CHARACTERS.jin, false, new THREE.Vector3(-5.0, 0, 11.5), Math.PI);
  e2.team = "B";
  const e3 = createCombatant(CHARACTERS.homare, false, new THREE.Vector3(5.0, 0, 11.5), Math.PI);
  e3.team = "B";
  scene.add(e2.rig.root, e2.fiendVisual.root, e2.sniperVisual.group, e2.bloodRifleGroup);
  scene.add(e3.rig.root, e3.fiendVisual.root, e3.sniperVisual.group, e3.bloodRifleGroup);

  enemy = e1;
  matchRoster = [player, ally1, ally2, e1, e2, e3];
  resetMatchStatsFor3v3(mode, matchRoster);

  homeVisible = false;
  if (typeof window !== "undefined") { (window as any).__tougenSyncBattleMobile?.(!homeVisible && !battleEnded); }
  homeOverlay.style.display = "none";
  topHud.style.display = "flex";
  combatStatsHud.style.display = "flex";
  controlsHelp.style.display = "block";
  refreshTouchVisibility();
  soundEngine.playTransformationRoar(false);
  showCallout(
    mode === "online_3v3"
      ? "3v3 オンラインマッチ開始！（自分＋味方2 vs 敵3）"
      : "3v3 ボットマッチ開始！（自分＋味方ボット2 vs 敵ボット3）",
    "#ff1e42",
    2.4
  );
}

function startBattle(cfg: BattleConfig): void {
  (window as any).__tougenSetBattleActive?.(true);
  currentMatchMode = "solo";
  matchRoster = [];
  clearBattleEntities();
  currentBattleConfig = cfg;
  applyStageTheme(cfg.stageId);
  battleEnded = false;
  finishSequenceActive = false;
  finishExplosionPending = false;
  finishElapsedTimer = 0;
  finishJumpLanded = false;
  finishSecondBurstDone = false;
  finishWave3Done = false;
  finishBonusEarned = false;
  hitstopTimer = 0;
  camRollAngle = 0;
  motionCamPhase = 0;
  setLetterbox(false);
  hideCutin();

  player = createCombatant(CHARACTERS[selectedPlayerId], true, new THREE.Vector3(0, 0, -9), 0);
  enemy = createCombatant(CHARACTERS[cfg.enemyId], false, new THREE.Vector3(0, 0, 9), Math.PI);

  if (cfg.mode === "training") {
    player.bloodGauge = 100;
    player.enkiGauge = 100;
    player.rampageGauge = 100;
  }

  camYaw = 0;
  camPitch = 0.24;

  homeVisible = false;
  homeOverlay.style.display = "none";
  topHud.style.display = "flex";
  combatStatsHud.style.display = "flex";
  controlsHelp.style.display = "block";
  refreshTouchVisibility();
  soundEngine.playTransformationRoar(false);

  if (cfg.mode === "training") {
    showCallout("【練習場】標的は動かず完全無敵！コンボ＆各種技を自由検証（Escで戻る）", "#5eead4", 4.0);
  } else if ((cfg.chapter ?? 1) >= 2) {
    showCallout("第2章：Zキー/ボタンで血蝕スナイパー（5秒集中形成→スコープ狙撃）！", "#fb923c", 3.5);
  } else {
    showCallout("第1章：全ゲージ0スタート・75%以上で発動可能", "#fde047", 3.4);
  }
}

function startRandomBattle(): void {
  (window as any).__tougenSetBattleActive?.(true);
  const ids = Object.keys(CHARACTERS) as CharacterKey[];
  const candidates = ids.filter((id) => id !== selectedPlayerId);
  const enemyId = candidates[Math.floor(Math.random() * candidates.length)];
  const stageId = 1 + Math.floor(Math.random() * 3);
  startBattle({ mode: "free", chapter: 1, enemyId, stageId });
}

function setState(c: Combatant, next: ActionState): void {
  c.state = next;
  c.stateTime = 0;
  c.firedProjectileInSwing = false;
}

function spawnHyperExplosionWave(origin: THREE.Vector3, auraColor: number, waveIndex: number): void {
  soundEngine.playMassiveExplosion();
  const mainCol = waveIndex % 2 === 0 ? 0xff1e42 : auraColor || 0xff5500;
  const subCol = waveIndex % 2 === 0 ? 0xffbe0b : 0xff0033;

  for (let r = 0; r < 4; r++) {
    spawnShockwave(
      new THREE.Vector3(origin.x, origin.y + 0.3 + r * 0.45, origin.z),
      r === 0 ? 0xffffff : r === 1 ? mainCol : subCol,
      18 + r * 8 + waveIndex * 4,
      1.05 + r * 0.2
    );
  }

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5 + waveIndex * 0.22, 1.6 + waveIndex * 0.35, 22, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: mainCol, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  pillar.position.set(origin.x, origin.y + 10.5, origin.z);
  scene.add(pillar);
  finishFxList.push({
    mesh: pillar,
    vel: new THREE.Vector3(0, 1.5, 0),
    rotVel: new THREE.Vector3(0, 7.5, 0),
    life: 0.95,
    maxLife: 0.95,
    kind: "pillar",
  });

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff5f5, transparent: true, opacity: 0.98 })
  );
  core.position.set(origin.x, origin.y + 1.35, origin.z);
  scene.add(core);
  finishFxList.push({
    mesh: core,
    vel: new THREE.Vector3(0, 0.8, 0),
    rotVel: new THREE.Vector3(2, 2, 2),
    life: 0.62,
    maxLife: 0.62,
    kind: "core",
  });

  const tendrilMat = new THREE.MeshStandardMaterial({
    color: 0x090407,
    emissive: 0xb91c1c,
    emissiveIntensity: 1.0,
    roughness: 0.22,
    metalness: 0.35,
  });
  for (let t = 0; t < 20; t++) {
    const phi = Math.acos(1 - (2 * (t + 0.5)) / 20);
    const theta = Math.PI * (1 + Math.sqrt(5)) * t;
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.abs(Math.cos(phi)) * 0.85 + 0.25,
      Math.sin(phi) * Math.sin(theta)
    ).normalize();
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.6, 7), tendrilMat);
    spike.position.set(origin.x, origin.y + 1.25, origin.z);
    spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    scene.add(spike);
    finishFxList.push({
      mesh: spike,
      vel: dir.clone().multiplyScalar(13.5 + Math.random() * 10),
      rotVel: new THREE.Vector3(Math.random() * 7, Math.random() * 7, Math.random() * 7),
      life: 1.05 + Math.random() * 0.35,
      maxLife: 1.4,
      kind: "tendril",
    });
  }

  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2 + Math.random() * 0.25;
    const spd = 7.0 + Math.random() * 21;
    const up = 5.0 + Math.random() * 17;
    const isGold = i % 3 === 0;
    const isWhite = i % 7 === 0;
    const sparkGeom =
      i % 2 === 0
        ? new THREE.OctahedronGeometry(0.24 + Math.random() * 0.3, 0)
        : new THREE.SphereGeometry(0.2 + Math.random() * 0.25, 8, 8);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: isWhite ? 0xffffff : isGold ? 0xffd166 : 0xff1e42,
      transparent: true,
      opacity: 1,
    });
    const spark = new THREE.Mesh(sparkGeom, sparkMat);
    spark.position.set(origin.x, origin.y + 1.25, origin.z);
    scene.add(spark);
    finishFxList.push({
      mesh: spark,
      vel: new THREE.Vector3(Math.cos(ang) * spd, up, Math.sin(ang) * spd),
      rotVel: new THREE.Vector3(9, 11, 7),
      life: 0.78 + Math.random() * 0.55,
      maxLife: 1.35,
      kind: "spark",
    });
  }
}

function spawnChargeAuraRing(targetPos: THREE.Vector3, colorHex: number): void {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.4 + Math.random() * 1.4, 0.08, 8, 28),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 })
  );
  ring.position.set(targetPos.x, targetPos.y + 1.3, targetPos.z);
  ring.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
  scene.add(ring);
  finishFxList.push({
    mesh: ring,
    vel: new THREE.Vector3(0, 0.4, 0),
    rotVel: new THREE.Vector3(3.5, 4.5, 2.5),
    life: 0.55,
    maxLife: 0.55,
    kind: "ring",
  });
}

function createBulletMesh(color: number, dir: THREE.Vector3, isSniper = false): THREE.Group {
  const bulletGroup = new THREE.Group();
  const scale = isSniper ? 2.2 : 1.0;

  const casing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06 * scale, 0.06 * scale, 0.96 * scale, 8),
    new THREE.MeshBasicMaterial({ color })
  );
  casing.rotateX(Math.PI / 2);

  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.07 * scale, 0.28 * scale, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  tip.rotateX(Math.PI / 2);
  tip.position.z = 0.6 * scale;

  bulletGroup.add(casing, tip);
  const forwardAxis = new THREE.Vector3(0, 0, 1);
  const targetDir = dir.clone().setY(0).normalize();
  if (targetDir.lengthSq() > 0.0001) {
    bulletGroup.quaternion.setFromUnitVectors(forwardAxis, targetDir);
  }
  return bulletGroup;
}

function spawnProjectile(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  color: number,
  fromPlayer: boolean,
  damage: number,
  isFinish: boolean,
  yOffset = 1.25,
  isTracer = false,
  isRapidOrSpecial = false,
  isSniperRound = false,
  willHitTarget = false,
  isBloodRifle = false
): void {
  const normDir = dir.clone().setY(0);
  if (normDir.lengthSq() < 0.0001) normDir.set(0, 0, 1);
  normDir.normalize();

  let mesh: THREE.Object3D;
  let speed: number;
  let radius: number;
  let life: number;

  const startPos = new THREE.Vector3(
    origin.x + normDir.x * 0.9,
    yOffset,
    origin.z + normDir.z * 0.9
  );

  if (isFinish) {
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.25, 1),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(1.65, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xff1e42, transparent: true, opacity: 0.65 })
    );
    group.add(core, shell);
    mesh = group;
    speed = 35;
    radius = 2.5;
    life = 2.2;
  } else if (isBloodRifle) {
    const grp = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.65, 2.6, 8),
      new THREE.MeshBasicMaterial({ color: 0xff1e42 })
    );
    core.rotateX(Math.PI / 2);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xffbe0b, transparent: true, opacity: 0.55 })
    );
    grp.add(core, halo);
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normDir);
    mesh = grp;
    speed = 38;
    radius = 3.4;
    life = 2.0;
  } else if (isSniperRound) {
    mesh = createBulletMesh(0xff0033, normDir, true);
    speed = 54;
    radius = 1.2;
    life = 2.5;
  } else if (isTracer) {
    mesh = createBulletMesh(color, normDir, false);
    speed = 48;
    radius = 0.75;
    life = 1.2;
  } else {
    const group = new THREE.Group();
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    crystal.scale.set(0.85, 0.85, 2.1);
    const aura = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 1.5, 10),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78 })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.z = -0.35;
    group.add(crystal, aura);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normDir);
    mesh = group;
    speed = 26;
    radius = 1.2;
    life = 1.65;
  }

  mesh.position.copy(startPos);
  scene.add(mesh);
  projectiles.push({
    mesh,
    pos: mesh.position.clone(),
    vel: normDir.multiplyScalar(speed),
    fromPlayer,
    damage,
    radius,
    life,
    color,
    isFinish,
    isTracer,
    isRapidOrSpecial,
    isSniperRound,
    willHitTarget,
    isBloodRifle,
  });
}

function fireSniperRoundFromScope(p: Combatant, target: Combatant): void {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

  const aimPoint = new THREE.Vector3();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(target.pos.y + 1.25));
  const hitPlane = raycaster.ray.intersectPlane(groundPlane, aimPoint);
  if (!hitPlane) {
    raycaster.ray.at(35, aimPoint);
  }

  const shotDir = new THREE.Vector3().subVectors(aimPoint, p.pos).setY(0);
  if (shotDir.lengthSq() < 0.0001) {
    shotDir.set(Math.sin(p.yaw), 0, Math.cos(p.yaw));
  }
  shotDir.normalize();
  p.yaw = Math.atan2(shotDir.x, shotDir.z);

  const toEnemy = new THREE.Vector3().subVectors(target.pos, p.pos).setY(0);
  const projLen = toEnemy.dot(shotDir);
  const closestPt = p.pos.clone().setY(0).addScaledVector(shotDir, Math.max(0, projLen));
  const perpDist = closestPt.distanceTo(new THREE.Vector3(target.pos.x, 0, target.pos.z));
  const willHit = projLen > 0.5 && perpDist <= 2.4;

  sniperScopedActive = false;
  sniperScopeOverlay.style.display = "none";
  enemyTimeStopGroup.visible = false;

  spawnProjectile(
    p.pos,
    shotDir,
    0xff0033,
    true,
    p.spec.heavyDamage * 1.65,
    false,
    p.pos.y + 1.35,
    true,
    true,
    true,
    willHit
  );
  spawnBloodBurst(p.pos, 10, 0xff0033, 1.1, true);
  shakeIntensity = Math.max(shakeIntensity, 0.5);

  if (willHit) {
    sniperSlowMoActive = true;
    sniperCloseCamActive = Math.random() < 0.55;
    sniperMissResetTimer = -1;
    soundEngine.playSniperShot(true);
    showCallout(
      sniperCloseCamActive ? "命中軌道!! スロー＆カメラ接近！" : "命中軌道!! スローモーション突入！",
      "#ff2a4b",
      1.6
    );
  } else {
    sniperSlowMoActive = false;
    sniperCloseCamActive = false;
    sniperMissResetTimer = 0.2;
    soundEngine.playSniperShot(false);
    showCallout("狙撃外れ… 0.2秒後に元へ復帰", "#cbd5e1", 0.9);
  }
}

function fireFromBackGuns(c: Combatant, target: Combatant, damage: number, spreadAngle = 0): void {
  const guns = c.fiendVisual.turretGuns;
  if (!guns.length) return;
  const gun = guns[c.turretIndex % guns.length];
  c.turretIndex += 1;

  const worldPos = new THREE.Vector3();
  gun.getWorldPosition(worldPos);

  const aimDir = new THREE.Vector3().subVectors(target.pos, worldPos).setY(0);
  if (aimDir.lengthSq() < 0.001) {
    aimDir.set(Math.sin(c.yaw), 0, Math.cos(c.yaw));
  } else {
    aimDir.normalize();
  }
  if (spreadAngle !== 0) {
    aimDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), spreadAngle).normalize();
  }

  spawnProjectile(worldPos, aimDir, 0xff1e42, c.isPlayer, damage, false, worldPos.y, true, true);
}

function fireVolleyFromBackGuns(
  c: Combatant,
  target: Combatant,
  count: number,
  damagePerBullet: number,
  maxSpreadRad = 0.36,
  isFinishVolley = false
): void {
  const guns = c.fiendVisual.turretGuns;
  if (!guns.length || count <= 0) return;
  if (isFinishVolley) {
    soundEngine.playBackGunVolley();
  } else {
    soundEngine.playAttackSwing(true, true);
  }
  for (let i = 0; i < count; i++) {
    const tNorm = count > 1 ? i / (count - 1) - 0.5 : 0;
    const spread = tNorm * maxSpreadRad * 2;
    fireFromBackGuns(c, target, damagePerBullet, spread);
  }
}

function fireFromMouthMuzzles(c: Combatant, target: Combatant, damage: number, isFinishVolley = false): void {
  const headPos = new THREE.Vector3();
  c.fiendVisual.headGroup.getWorldPosition(headPos);

  const baseDir = new THREE.Vector3().subVectors(target.pos, headPos).setY(0);
  if (baseDir.lengthSq() < 0.001) {
    baseDir.set(Math.sin(c.yaw), 0, Math.cos(c.yaw));
  } else {
    baseDir.normalize();
  }

  if (isFinishVolley) {
    soundEngine.playMouthMuzzleVolley();
  } else {
    soundEngine.playAttackSwing(true, true);
  }
  for (let k = 0; k < 3; k++) {
    const spread = (k - 1) * 0.12;
    const shotDir = baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
    spawnProjectile(headPos, shotDir, 0xff2a4b, c.isPlayer, damage, false, headPos.y, true, true);
  }
}

function getAttackMultiplier(c: Combatant): number {
  let mult = 1;
  if (c.isPlayer) {
    mult += (saveData.attackLevel - 1) * 0.12;
    if (saveData.unlockedSkills.includes("crimson_edge")) mult += 0.2;
  }
  if (c.bloodReleaseActive) mult *= 1.2;
  if (c.isEnki) mult *= 1.55;
  if (c.isRampage) mult *= 1.95;
  return mult;
}

function startFinishSequence(attacker: Combatant, defender: Combatant): void {
  if (finishSequenceActive || battleEnded) return;
  resetSniperState();
  finishSequenceActive = true;
  finishExplosionPending = true;
  finishElapsedTimer = 0;
  finishJumpLanded = false;
  finishSecondBurstDone = false;
  finishWave3Done = false;
  finishBonusEarned = Boolean(attacker.isPlayer);
  defender.hp = 0;

  finishJumpStartPos.copy(attacker.pos);
  const toAttacker = new THREE.Vector3().subVectors(attacker.pos, defender.pos).setY(0);
  if (toAttacker.lengthSq() < 0.001) toAttacker.set(0, 0, -1);
  toAttacker.normalize();
  finishJumpTargetPos.copy(defender.pos).addScaledVector(toAttacker, 2.5);

  const toDef = new THREE.Vector3().subVectors(defender.pos, finishJumpTargetPos).setY(0);
  if (toDef.lengthSq() > 0.001) {
    attacker.yaw = Math.atan2(toDef.x, toDef.z);
  }

  setLetterbox(true);
  triggerImpactFlash(0.95);
  soundEngine.playTransformationRoar(true);

  attacker.state = "finish_anim";
  attacker.stateTime = 0;
  attacker.firedProjectileInSwing = false;

  const quote = FINISH_QUOTES[attacker.spec.id] || "『血蝕解放――ここで終わらせる!!』";
  showCutin(
    `BRUTAL CLIMAX (12s) // ${attacker.spec.name}`,
    "▲ 残虐跳躍 → 血の溜め → 背中銃乱射 → 口銃口掃射！",
    quote,
    3.5
  );
  showCallout("【BRUTAL FINISH】跳躍→血の溜め→背中銃乱射→口銃口掃射→大爆散！", "#ff2a4b", 4.5);
  spawnBloodMagicCircle(attacker.pos, attacker.spec.palette.aura, 4.5, 1.1);
  spawnShockwave(attacker.pos, 0xff1e42, 9.0, 0.65);
  spawnBloodBurst(defender.pos, 24, 0xff002b, 1.5, true);
  shakeIntensity = Math.max(shakeIntensity, 1.05);
}

function updateFinishSequence(rawDt: number): void {
  if (!finishSequenceActive || battleEnded || !player || !enemy) return;
  finishElapsedTimer += rawDt;

  const finisher = player.hp > 0 ? player : enemy;
  const victim = finisher === player ? enemy : player;

  if (finishElapsedTimer < 2.0) {
    const tJump = Math.min(1, finishElapsedTimer / 2.0);
    const smoothT = tJump * tJump * (3 - 2 * tJump);
    finisher.pos.x = THREE.MathUtils.lerp(finishJumpStartPos.x, finishJumpTargetPos.x, smoothT);
    finisher.pos.z = THREE.MathUtils.lerp(finishJumpStartPos.z, finishJumpTargetPos.z, smoothT);
    finisher.pos.y = Math.sin(tJump * Math.PI) * 4.8;

    if (Math.floor((finishElapsedTimer - rawDt) * 16) !== Math.floor(finishElapsedTimer * 16)) {
      spawnBloodBurst(finisher.pos, 6, finisher.spec.palette.aura, 1.05, true);
    }
  } else {
    if (!finishJumpLanded) {
      finishJumpLanded = true;
      finisher.pos.y = 0;
      soundEngine.playBrutalHit(false, true);
      spawnShockwave(finisher.pos, 0xff1e42, 12.0, 0.75);
      spawnBloodBurst(finisher.pos, 24, 0xff002b, 1.4, true);
      shakeIntensity = Math.max(shakeIntensity, 0.95);
    } else {
      finisher.pos.y = 0;
    }
    const toDef = new THREE.Vector3().subVectors(victim.pos, finisher.pos).setY(0);
    if (toDef.lengthSq() > 0.001) {
      finisher.yaw = Math.atan2(toDef.x, toDef.z);
    }
  }

  if (finishElapsedTimer >= 2.0 && finishElapsedTimer < 4.2) {
    if (!finisher.firedProjectileInSwing) {
      finisher.firedProjectileInSwing = true;
      triggerImpactFlash(0.6);
      soundEngine.playPartAssemble(2);
    }
    if (Math.floor((finishElapsedTimer - rawDt) * 10) !== Math.floor(finishElapsedTimer * 10)) {
      spawnChargeAuraRing(finisher.pos, 0xff1e42);
      spawnBloodBurst(victim.pos, 5, 0xff002b, 0.95, true);
      shakeIntensity = Math.max(shakeIntensity, 0.45);
    }
  }

  if (finishElapsedTimer >= 4.2 && finishElapsedTimer < 6.8) {
    if (Math.floor((finishElapsedTimer - rawDt) * 9) !== Math.floor(finishElapsedTimer * 9)) {
      if (finisher.isRampage) {
        fireVolleyFromBackGuns(finisher, victim, 3, finisher.spec.lightDamage * 0.42, 0.25, true);
      } else {
        soundEngine.playBackGunVolley();
        const dir = new THREE.Vector3().subVectors(victim.pos, finisher.pos).setY(0).normalize();
        const ang = (finishElapsedTimer * 7) % (Math.PI * 2);
        const sideOrigin = new THREE.Vector3(
          finisher.pos.x + Math.cos(ang) * 2.0,
          finisher.pos.y,
          finisher.pos.z + Math.sin(ang) * 2.0
        );
        spawnProjectile(
          sideOrigin,
          dir,
          0xff1e42,
          finisher.isPlayer,
          finisher.spec.lightDamage * 0.4,
          false,
          1.4,
          true,
          true
        );
      }
      spawnBloodBurst(victim.pos, 6, 0xff002b, 1.1, true);
      shakeIntensity = Math.max(shakeIntensity, 0.55);
    }
  }

  if (finishElapsedTimer >= 6.8 && finishElapsedTimer < 9.6) {
    if (Math.floor((finishElapsedTimer - rawDt) * 9) !== Math.floor(finishElapsedTimer * 9)) {
      fireFromMouthMuzzles(finisher, victim, finisher.spec.heavyDamage * 0.38, true);
      if (finisher.isRampage) {
        fireFromBackGuns(finisher, victim, finisher.spec.lightDamage * 0.35);
      }
      spawnBloodBurst(victim.pos, 7, 0xff002b, 1.2, true);
      shakeIntensity = Math.max(shakeIntensity, 0.65);
    }
  }

  if (finishElapsedTimer >= 9.6 && finishExplosionPending) {
    finishExplosionPending = false;
    triggerImpactFlash(0.95);
    spawnHyperExplosionWave(victim.pos, finisher.spec.palette.aura, 1);
    spawnBloodBurst(victim.pos, 26, 0xff002b, 1.65, true);
    shakeIntensity = Math.max(shakeIntensity, 1.85);
  }

  if (finishElapsedTimer >= 10.6 && !finishSecondBurstDone) {
    finishSecondBurstDone = true;
    triggerImpactFlash(0.95);
    spawnHyperExplosionWave(victim.pos, 0xffbe0b, 2);
    spawnBloodBurst(victim.pos, 24, 0xff002b, 1.65, true);
    shakeIntensity = Math.max(shakeIntensity, 1.9);
  }

  if (finishElapsedTimer >= 11.4 && !finishWave3Done) {
    finishWave3Done = true;
    triggerImpactFlash(0.88);
    soundEngine.playMassiveExplosion();
    spawnShockwave(victim.pos, 0xff1e42, 32, 1.1);
    spawnChargeAuraRing(victim.pos, 0xffffff);
    shakeIntensity = Math.max(shakeIntensity, 1.5);
  }

  if (finishElapsedTimer >= 12.0) {
    finishWave3Done = false;
    finishBattle(Boolean(player && player.hp > 0));
  }
}

function applyDamage(
  attacker: Combatant,
  defender: Combatant,
  rawDamage: number,
  isRapidOrSpecialFinish = false
): void {
  if (battleEnded || defender.invulnTimer > 0) return;

  const isTrainingDummy = !defender.isPlayer && currentBattleConfig?.mode === "training";
  const isGuarding = !isTrainingDummy && defender.state === "guard";
  const finalDmg = Math.max(
    1,
    Math.round(rawDamage * getAttackMultiplier(attacker) * (isGuarding ? 0.25 : 1))
  );

  defender.hp = isTrainingDummy ? defender.maxHp : Math.max(0, defender.hp - finalDmg);
  if (!isTrainingDummy && matchStatsMap.size > 0) {
    const isFF = Boolean(attacker && attacker.team === defender.team && attacker !== defender);
    recordDamageStat(attacker, defender, finalDmg, isFF);
  }
  if (!isTrainingDummy && defender.isPlayer) {
    addRageFromStruggle(defender, Math.min(24, finalDmg * 0.032));
  }
  defender.hitFlashTimer = 0.11;
  triggerHitBoxFlash(defender);
  soundEngine.playBrutalHit(isGuarding, rawDamage >= 170);

  if (attacker.isPlayer) {
    currentCombo += 1;
    if (currentCombo > maxCombo) maxCombo = currentCombo;
    totalHits += 1;
    totalDamageDealt += finalDmg;
    lastHitDamage = finalDmg;
    comboDecayTimer = COMBO_RESET_DURATION;
  }

  const brutalMult = attacker.isRampage ? 1.55 : 1.15;
  spawnBloodBurst(
    defender.pos,
    isGuarding ? 7 : attacker.isRampage ? 20 : 12,
    attacker.spec.palette.aura,
    (isGuarding ? 0.65 : 1.2) * brutalMult,
    !isGuarding
  );

  if (!isGuarding && !isTrainingDummy) {
    hitstopTimer = Math.max(hitstopTimer, 0.036);
    shakeIntensity = Math.max(shakeIntensity, attacker.isRampage ? 0.38 : 0.24);
    setState(defender, "hitstun");
    const push = new THREE.Vector3().subVectors(defender.pos, attacker.pos).setY(0);
    if (push.lengthSq() > 0.001) {
      defender.vel.addScaledVector(push.normalize(), attacker.isRampage ? 8.5 : 6.8);
    }
  } else if (isTrainingDummy) {
    shakeIntensity = Math.max(shakeIntensity, attacker.isRampage ? 0.28 : 0.16);
  } else {
    spawnShockwave(defender.pos, defender.spec.palette.accent, 2.8, 0.28);
  }

  const gaugeBoost = isTrainingDummy ? 2.2 : 1.0;
  const bloodGain =
    (attacker.isPlayer && saveData.unlockedSkills.includes("blood_surge") ? 11 : 8) * gaugeBoost;
  attacker.bloodGauge = Math.min(100, attacker.bloodGauge + bloodGain);

  if (attacker.isPlayer) {
    const enkiGain = (saveData.unlockedSkills.includes("enki_drive") ? 12 : 9) * gaugeBoost;
    attacker.enkiGauge = Math.min(100, attacker.enkiGauge + enkiGain);
    const rampGain = (saveData.unlockedSkills.includes("rampage_core") ? 8 : 5) * gaugeBoost;
    attacker.rampageGauge = Math.min(100, attacker.rampageGauge + rampGain);
  }

  if (!isTrainingDummy && defender.hp <= 0 && !finishSequenceActive) {
    if (!defender.isPlayer && isRapidOrSpecialFinish) {
      startFinishSequence(attacker, defender);
    } else {
      finishBattle(attacker.isPlayer);
    }
  }
}

function triggerChapter2Sniper(p: Combatant): void {
  if (!p.isPlayer || p.state === "finish_anim") return;
  const chapterNum = currentBattleConfig?.chapter ?? 1;
  if (chapterNum < 2) {
    showCallout("血蝕スナイパー（Zキー）は第2章で使用できます！", "#fda4af", 1.5);
    return;
  }
  if (sniperFormingActive || sniperScopedActive) return;

  sniperFormingActive = true;
  sniperFormingTimer = 0;
  sniperLastStageMilestone = 0;
  sniperTimeStopAfterimageTimer = 0;
  sniperMissResetTimer = -1;
  sniperSlowMoActive = false;
  sniperCloseCamActive = false;
  setPlayerStealthTransparency(p, false);
  updateSniperFormationVisual(p, 0, performance.now() * 0.001);
  sniperFocusOverlay.style.display = "block";
  sniperFocusBarEl.style.width = "0%";
  sniperFocusStepEl.textContent = "集中練成 [0%]：右腕から血が溢れ出し機関部を形成…";

  if (enemy) {
    spawnSniperEnemyTimeStopEffects(enemy, performance.now() * 0.001);
  }

  soundEngine.playSniperStart();
  triggerImpactFlash(0.55);
  spawnBloodMagicCircle(p.pos, 0xff0033, 3.8, 0.8);
  spawnBloodBurst(p.pos, 20, 0xff0033, 1.25, true);
  shakeIntensity = Math.max(shakeIntensity, 0.5);
  showCallout("【集中・血蝕練成】5秒間精神を集中し、敵を時間凍結して銃を形成…", "#ff2a4b", 2.4);
}

function triggerPlayerTransformation(p: Combatant): void {
  if (!p.isPlayer || p.state === "finish_anim") return;

  if (!p.bloodReleaseActive && !p.isRampage && !p.isEnki) {
    if (p.bloodGauge < ACTIVATION_THRESHOLD) {
      showCallout(
        `血蝕ゲージ ${ACTIVATION_THRESHOLD}% 以上で血蝕解放が可能（現在 ${Math.floor(p.bloodGauge)}%）`,
        "#fda4af",
        1.5
      );
      return;
    }
    p.bloodGauge = Math.max(0, p.bloodGauge - ACTIVATION_THRESHOLD);
    p.bloodReleaseActive = true;
    setState(p, "awaken_anim");
    soundEngine.playTransformationRoar(false);
    spawnBloodMagicCircle(p.pos, p.spec.palette.aura, 3.2, 0.6);
    spawnBloodBurst(p.pos, 12, p.spec.palette.aura, 0.95, false);
    showCutin("血蝕解放", "攻撃力が少し上昇！（75%以上で次段階へ）", "『血蝕解放!!』", 0.75);
    shakeIntensity = 0.4;
    return;
  }

  const chapterNum = currentBattleConfig?.chapter ?? 1;
  if (chapterNum >= 2) {
    if (!p.isEnki) {
      if (p.enkiGauge < ACTIVATION_THRESHOLD) {
        showCallout(
          `炎鬼ゲージ ${ACTIVATION_THRESHOLD}% 以上で炎鬼が発動可能（現在 ${Math.floor(p.enkiGauge)}%）`,
          "#fb923c",
          1.5
        );
        return;
      }
      p.enkiGauge = Math.max(0, p.enkiGauge - ACTIVATION_THRESHOLD);
      p.isEnki = true;
      p.isRampage = false;
      setState(p, "awaken_anim");
      soundEngine.playTransformationRoar(true);
      triggerImpactFlash(0.68);
      spawnBloodMagicCircle(p.pos, 0xff5500, 4.8, 0.85);
      spawnBloodBurst(p.pos, 22, 0xff5500, 1.35, true);
      showCutin("炎鬼 // ENKI", "紅蓮の炎鬼覚醒！（第2章以降の力）", "『炎鬼――すべてを焼き尽くす!!』", 1.0);
      shakeIntensity = 0.85;
    }
  } else {
    if (!p.isRampage) {
      if (p.rampageGauge < ACTIVATION_THRESHOLD) {
        showCallout(
          `暴走ゲージ ${ACTIVATION_THRESHOLD}% 以上で暴走が発動可能（現在 ${Math.floor(p.rampageGauge)}%）`,
          "#ff2a4b",
          1.5
        );
        return;
      }
      p.rampageGauge = Math.max(0, p.rampageGauge - ACTIVATION_THRESHOLD);
      p.isRampage = true;
      p.isEnki = false;
      setState(p, "awaken_anim");
      soundEngine.playTransformationRoar(true);
      triggerImpactFlash(0.78);
      spawnBloodMagicCircle(p.pos, 0xff002b, 5.8, 0.95);
      spawnBloodBurst(p.pos, 34, 0xff002b, 1.65, true);
      showCutin("暴走状態 // 残虐重火弾幕解放", "通常攻撃＆F連射で背中の銃から大量同時発射！", "『暴走解放――血に染まる凶暴の幕開けだ!!』", 1.05);
      shakeIntensity = 1.0;
    }
  }
}

function updateCombatant(c: Combatant, target: Combatant, dt: number, nowSec: number, snap?: InputSnapshot): void {
  c.stateTime += dt;
  if (c.rapidFireTimer > 0) c.rapidFireTimer = Math.max(0, c.rapidFireTimer - dt);
  if (c.hitFlashTimer > 0) c.hitFlashTimer = Math.max(0, c.hitFlashTimer - dt);
  if (c.invulnTimer > 0) c.invulnTimer = Math.max(0, c.invulnTimer - dt);
  if (c.comboWindow > 0) {
    c.comboWindow = Math.max(0, c.comboWindow - dt);
    if (c.comboWindow === 0) c.comboStep = 0;
  }

  const isTrainingMode = currentBattleConfig?.mode === "training";
  const isFrozenBySniper = !c.isPlayer && (sniperFormingActive || sniperScopedActive);
  const isTrainingDummy = (!c.isPlayer && isTrainingMode) || isFrozenBySniper;

  if (isTrainingMode && c.isPlayer) {
    c.bloodGauge = Math.min(100, c.bloodGauge + 12 * dt);
    c.enkiGauge = Math.min(100, c.enkiGauge + 12 * dt);
    c.rampageGauge = Math.min(100, c.rampageGauge + 12 * dt);
  }

  if (c.isPlayer && !c.isRampage && !battleEnded && !isTrainingMode) {
    const slowRate = saveData.unlockedSkills.includes("rampage_core") ? 2.4 : 1.6;
    c.rampageGauge = Math.min(100, c.rampageGauge + slowRate * dt);
  }

  if (c.isRampage && !battleEnded && !finishSequenceActive && !isTrainingMode) {
    const drainPerSec = c.maxHp * 0.025;
    c.hp = Math.max(0, c.hp - drainPerSec * dt);
    if (c.hp <= 0) {
      finishBattle(!c.isPlayer);
      return;
    }
  }

  let targetBank = 0;

  if (isTrainingDummy) {
    c.vel.set(0, 0, 0);
    if (isTrainingMode) c.hp = c.maxHp;
    c.state = "idle";
  } else if (c.isPlayer && sniperFormingActive) {
    c.vel.x *= Math.pow(0.001, dt);
    c.vel.z *= Math.pow(0.001, dt);
    const toTarget = new THREE.Vector3().subVectors(target.pos, c.pos).setY(0);
    if (toTarget.lengthSq() > 0.001) {
      const desiredYaw = Math.atan2(toTarget.x, toTarget.z);
      const yawDiff = Math.atan2(Math.sin(desiredYaw - c.yaw), Math.cos(desiredYaw - c.yaw));
      c.yaw += yawDiff * Math.min(1, dt * 6);
    }
  } else if (c.state === "finish_anim") {
    if (c.stateTime >= 12.0) {
      setState(c, "idle");
    }
  } else if (c.state === "awaken_anim") {
    if (c.stateTime >= 0.68) {
      setState(c, "idle");
    }
  } else if (c.state === "hitstun") {
    if (c.stateTime >= 0.24) {
      setState(c, "idle");
    }
  } else if (c.state === "light_attack") {
    if (c.stateTime >= 0.13 && !c.firedProjectileInSwing) {
      c.firedProjectileInSwing = true;
      const forward = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
      spawnBloodBurst(c.pos, c.isRampage ? 14 : 7, c.spec.palette.accent, c.isRampage ? 1.2 : 0.85, true);

      if (c.isRampage) {
        c.vel.addScaledVector(forward, 3.2);
        const volleyCount = 7 + Math.min(3, c.comboStep || 1);
        fireVolleyFromBackGuns(c, target, volleyCount, c.spec.lightDamage * 0.45, 0.42);
        shakeIntensity = Math.max(shakeIntensity, 0.35);
      } else {
        soundEngine.playAttackSwing(false, false);
        c.vel.addScaledVector(forward, 7.5);
        const dist = c.pos.distanceTo(target.pos);
        if (dist <= 3.8) {
          applyDamage(c, target, c.spec.lightDamage * (0.88 + c.comboStep * 0.14), false);
        } else {
          spawnProjectile(
            c.pos,
            forward,
            c.spec.palette.accent,
            c.isPlayer,
            c.spec.lightDamage * 0.82,
            false,
            1.25,
            false,
            false
          );
        }
      }
    }
    if (c.stateTime >= 0.34) {
      setState(c, "idle");
    }
  } else if (c.state === "heavy_attack") {
    if (c.stateTime >= 0.21 && !c.firedProjectileInSwing) {
      c.firedProjectileInSwing = true;
      const forward = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
      if (c.isRampage) {
        fireVolleyFromBackGuns(c, target, 8, c.spec.heavyDamage * 0.4, 0.48);
        shakeIntensity = Math.max(shakeIntensity, 0.48);
      } else {
        soundEngine.playAttackSwing(true, false);
        c.vel.addScaledVector(forward, 9.0);
        spawnProjectile(
          c.pos,
          forward,
          c.spec.palette.aura,
          c.isPlayer,
          c.spec.heavyDamage,
          false,
          c.pos.y + 1.2,
          false,
          false
        );
      }
      spawnBloodMagicCircle(c.pos, c.spec.palette.aura, 2.4, 0.42);
      spawnBloodBurst(c.pos, c.isRampage ? 16 : 9, c.spec.palette.aura, 1.15, true);
    }
    if (c.stateTime >= 0.48) {
      setState(c, "idle");
    }
  } else if (c.state === "special_attack") {
    const isBloodReleaseRoughRifle = Boolean(c.isPlayer && c.bloodReleaseActive && !c.isRampage && !c.isEnki);
    if (c.stateTime >= 0.19 && !c.firedProjectileInSwing) {
      c.firedProjectileInSwing = true;
      const forward = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
      if (c.isRampage) {
        fireVolleyFromBackGuns(c, target, 10, c.spec.specialDamage * 0.35, 0.62);
        shakeIntensity = Math.max(shakeIntensity, 0.62);
      } else if (isBloodReleaseRoughRifle) {
        soundEngine.playSniperShot(false);
        const rightX = Math.cos(c.yaw) * 0.44;
        const rightZ = -Math.sin(c.yaw) * 0.44;
        const muzzleOrigin = new THREE.Vector3(c.pos.x + rightX + forward.x * 1.4, c.pos.y, c.pos.z + rightZ + forward.z * 1.4);
        spawnProjectile(
          muzzleOrigin,
          forward,
          0xff1e42,
          true,
          1650,
          false,
          c.pos.y + 1.3,
          false,
          true,
          false,
          false,
          true
        );
        shakeIntensity = Math.max(shakeIntensity, 0.95);
      } else {
        soundEngine.playAttackSwing(true, true);
        for (const spread of [-0.16, 0, 0.16]) {
          const dir = forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          spawnProjectile(
            c.pos,
            dir,
            0xff1e42,
            c.isPlayer,
            c.spec.specialDamage * 0.65,
            false,
            c.pos.y + 1.3,
            false,
            true
          );
        }
      }
      spawnBloodMagicCircle(c.pos, 0xff1e42, isBloodReleaseRoughRifle ? 4.5 : 3.5, 0.55);
      spawnBloodBurst(c.pos, c.isRampage || isBloodReleaseRoughRifle ? 22 : 15, 0xff1e42, 1.35, true);
    }
    if (c.stateTime >= (isBloodReleaseRoughRifle ? 0.65 : 0.56)) {
      setState(c, "idle");
    }
  } else if (c.isPlayer && snap && !finishSequenceActive && !battleEnded) {
    if (sniperScopedActive && snap.lightAttackPressed) {
      fireSniperRoundFromScope(c, target);
    } else if (snap.awakenPressed) {
      triggerPlayerTransformation(c);
    } else if (snap.sniperPressed) {
      triggerChapter2Sniper(c);
    } else if (isRapidFireActive() && c.rapidFireTimer <= 0) {
      if (c.isRampage) {
        c.rapidFireTimer = 0.075;
        fireVolleyFromBackGuns(c, target, 8, c.spec.lightDamage * 0.38, 0.38);
      } else {
        c.rapidFireTimer = 0.12;
        soundEngine.playAttackSwing(false, true);
        const selfCenter = new THREE.Vector3(c.pos.x, c.pos.y, c.pos.z);
        const facingDir = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw)).normalize();
        spawnProjectile(
          selfCenter,
          facingDir,
          c.isEnki ? 0xff5500 : 0xff1e42,
          true,
          c.spec.lightDamage * 0.52,
          false,
          c.pos.y + 1.32,
          true,
          true
        );
      }
    } else if (snap.specialPressed) {
      const inNormalBloodRelease = Boolean(c.bloodReleaseActive && !c.isRampage && !c.isEnki);
      if (inNormalBloodRelease) {
        const selfCost = 2500;
        if (isTrainingMode) {
          c.hp = Math.max(1, c.hp - selfCost);
        } else {
          c.hp = Math.max(0, c.hp - selfCost);
        }
        c.hitFlashTimer = 0.14;
        spawnBloodBurst(c.pos, 16, 0xff0033, 1.2, true);
        showCallout("【血蝕解放・粗大ライフル】自分のHPを2500消費して高火力広範囲弾を発射！", "#ff2a4b", 1.8);
        setState(c, "special_attack");
        if (!isTrainingMode && c.hp <= 0) {
          finishBattle(false);
        }
      } else if (c.bloodGauge >= ACTIVATION_THRESHOLD) {
        c.bloodGauge = Math.max(0, c.bloodGauge - ACTIVATION_THRESHOLD);
        setState(c, "special_attack");
      } else {
        showCallout(
          `血蝕ゲージ ${ACTIVATION_THRESHOLD}% 以上で血蝕技が発動可能（現在 ${Math.floor(c.bloodGauge)}%）`,
          "#fda4af",
          1.5
        );
      }
    } else if (snap.heavyAttackPressed) {
      setState(c, "heavy_attack");
    } else if (snap.lightAttackPressed && !sniperScopedActive) {
      c.comboStep = (c.comboStep % 3) + 1;
      c.comboWindow = 0.85;
      setState(c, "light_attack");
    } else if (snap.dodgePressed && c.stamina >= 20) {
      c.stamina -= 20;
      c.invulnTimer = 0.36;
      soundEngine.playAttackSwing(false, false);
      setState(c, "dodge");
      const dir = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
      c.vel.addScaledVector(dir, 17);
      spawnBloodBurst(c.pos, 7, c.spec.palette.accent, 0.8, true);
    } else if (snap.jumpPressed && c.pos.y <= 0.01) {
      c.vel.y = 10.8;
      soundEngine.playAttackSwing(false, false);
      setState(c, "jump");
      spawnShockwave(c.pos, c.spec.palette.accent, 2.2, 0.3);
    } else if (snap.guardHeld) {
      setState(c, "guard");
    } else {
      const moveInput = new THREE.Vector3(snap.moveX, 0, snap.moveZ);
      if (moveInput.lengthSq() > 0.001) {
        moveInput.normalize();
        const forwardCam = new THREE.Vector3();
        camera.getWorldDirection(forwardCam);
        forwardCam.y = 0;
        if (forwardCam.lengthSq() < 0.0001) forwardCam.set(0, 0, 1);
        forwardCam.normalize();
        const rightCam = new THREE.Vector3().crossVectors(forwardCam, new THREE.Vector3(0, 1, 0)).normalize();

        const worldMove = new THREE.Vector3()
          .addScaledVector(forwardCam, moveInput.z)
          .addScaledVector(rightCam, moveInput.x)
          .normalize();

        const scopeSpeedMult = sniperScopedActive ? 0.32 : 1.0;
        const spd =
          c.spec.moveSpeed *
          scopeSpeedMult *
          (snap.sprintHeld && !sniperScopedActive ? 1.48 : 1.0) *
          (c.isRampage || c.isEnki ? 1.2 : 1.0);
        c.vel.x = worldMove.x * spd;
        c.vel.z = worldMove.z * spd;
        const desiredYaw = Math.atan2(worldMove.x, worldMove.z);
        const yawDiff = Math.atan2(Math.sin(desiredYaw - c.yaw), Math.cos(desiredYaw - c.yaw));
        c.yaw += yawDiff * Math.min(1, dt * (sniperScopedActive ? 8 : 16));
        targetBank = THREE.MathUtils.clamp(-yawDiff * 0.28, -0.18, 0.18);

        if (c.pos.y <= 0.01) {
          setState(c, snap.sprintHeld && !sniperScopedActive ? "sprint" : "move");
        }
      } else {
        c.vel.x *= Math.pow(0.001, dt);
        c.vel.z *= Math.pow(0.001, dt);
        if (c.pos.y <= 0.01 && c.state !== "guard") {
          setState(c, "idle");
        }
      }
    }
  } else if (!c.isPlayer && !finishSequenceActive && !battleEnded) {
    c.aiDecisionTimer -= dt;
    c.aiActionCooldown = Math.max(0, c.aiActionCooldown - dt);
    const toPlayer = new THREE.Vector3().subVectors(target.pos, c.pos).setY(0);
    const dist = toPlayer.length();
    if (dist > 0.001) {
      toPlayer.normalize();
      const desiredYaw = Math.atan2(toPlayer.x, toPlayer.z);
      const yawDiff = Math.atan2(Math.sin(desiredYaw - c.yaw), Math.cos(desiredYaw - c.yaw));
      c.yaw += yawDiff * Math.min(1, dt * 12);
    }

    if (c.aiDecisionTimer <= 0) {
      c.aiDecisionTimer = 0.45 + Math.random() * 0.4;
      if (dist > 5.5) {
        c.aiDesiredMove.copy(toPlayer);
      } else if (dist < 2.2) {
        c.aiDesiredMove.copy(toPlayer).multiplyScalar(-0.7);
      } else {
        c.aiDesiredMove.set(-toPlayer.z, 0, toPlayer.x);
      }
    }

    c.vel.x = c.aiDesiredMove.x * c.spec.moveSpeed * 0.78;
    c.vel.z = c.aiDesiredMove.z * c.spec.moveSpeed * 0.78;
    if (c.pos.y <= 0.01 && c.state === "idle" && c.aiDesiredMove.lengthSq() > 0.1) {
      setState(c, "move");
    }

    if (c.aiActionCooldown <= 0 && dist < 12) {
      c.aiActionCooldown = 1.25 + Math.random() * 0.9;
      if (dist < 3.4) {
        setState(c, "light_attack");
      } else {
        setState(c, "heavy_attack");
      }
    }
  }

  c.bankRoll += (targetBank - c.bankRoll) * Math.min(1, dt * 12);
  c.stamina = Math.min(c.maxStamina, c.stamina + 18 * dt);
  c.vel.y -= 26 * dt;
  c.pos.addScaledVector(c.vel, dt);

  if (c.pos.y <= 0) {
    c.pos.y = 0;
    c.vel.y = 0;
    if (c.state === "jump") setState(c, "idle");
  }

  const radiusLimit = 40.5;
  const rDist = Math.hypot(c.pos.x, c.pos.z);
  if (rDist > radiusLimit) {
    c.pos.x = (c.pos.x / rDist) * radiusLimit;
    c.pos.z = (c.pos.z / rDist) * radiusLimit;
  }

  syncRigVisuals(c, dt, nowSec);
}

function updateHud(): void {
  if (!player || !enemy) return;

  // コンボ＆ヒット統計HUD更新
  comboCountValueEl.innerHTML = `${currentCombo} <span style="font-size:12px; color:#fda4af;">HITS</span>`;
  lastHitDmgEl.textContent = `LAST ${lastHitDamage}`;
  statTotalHitsEl.textContent = String(totalHits);
  statMaxComboEl.textContent = String(maxCombo);
  statTotalDmgEl.textContent = totalDamageDealt.toLocaleString();
  const comboRatio = currentCombo > 0 ? Math.max(0, Math.min(100, (comboDecayTimer / COMBO_RESET_DURATION) * 100)) : 0;
  comboTimerBarEl.style.width = `${comboRatio}%`;

  if (sniperScopedActive) {
    const distMeters = player.pos.distanceTo(enemy.pos);
    scopeRangeReadoutEl.textContent = `RNG ${distMeters.toFixed(1)}m // MAG 8.0x // BRUTAL-LOCK`;
  }

  const isTraining = currentBattleConfig?.mode === "training";
  const epLabel = isTraining
    ? " [練習場・無敵標的]"
    : currentBattleConfig?.mode === "story"
    ? ` [第${currentBattleConfig.chapter ?? 1}章 Ep.${currentBattleConfig.episode ?? 1}]`
    : "";

  const updateCard = (c: Combatant, card: typeof playerHud, prefix: string) => {
    card.root.querySelector("strong")!.textContent = `${prefix}: ${c.spec.name}${c.isPlayer ? epLabel : ""}`;
    card.hpText.textContent = !c.isPlayer && isTraining ? "INVINCIBLE" : `${Math.ceil(c.hp)} / ${c.maxHp}`;
    card.hpBar.style.width = `${Math.max(0, (c.hp / c.maxHp) * 100)}%`;
    card.bloodBar.style.width = `${c.bloodGauge}%`;
    card.enkiBar.style.width = `${c.enkiGauge}%`;
    card.rampageBar.style.width = `${c.rampageGauge}%`;

    if (!c.isPlayer && (sniperFormingActive || sniperScopedActive)) {
      card.stateBadge.textContent = `TIME FROZEN（血蝕スナイパー準備中・赤リング展開）`;
    } else if (!c.isPlayer && isTraining) {
      card.stateBadge.textContent = `不動・完全無敵モード（コンボ＆フィニッシュ検証用）`;
    } else if (c.isPlayer && sniperFormingActive) {
      const pct = Math.min(100, Math.floor((sniperFormingTimer / 5.0) * 100));
      card.stateBadge.textContent = `血蝕スナイパー集中練成中: ${pct}%（細部を血で形成中）`;
    } else if (c.isPlayer && sniperScopedActive) {
      card.stateBadge.textContent = `スコープ覗き中（自機透明・移動低下・クリックで狙撃）`;
    } else if (c.isRampage) {
      card.stateBadge.textContent = `暴走状態（残虐背中銃一斉弾幕 / Q＝クロス銃＆腕ガード）`;
    } else if (c.isEnki) {
      card.stateBadge.textContent = `炎鬼状態（第2章以降・紅蓮の炎鬼覚醒）`;
    } else if (c.bloodReleaseActive) {
      card.stateBadge.textContent = `血蝕解放中（攻撃力少しUP / 75%以上で次段階へ）`;
    } else {
      card.stateBadge.textContent = `通常状態 [75%+] 血:${Math.floor(c.bloodGauge)}% 炎:${Math.floor(c.enkiGauge)}% 暴:${Math.floor(c.rampageGauge)}%`;
    }
  };

  rageHud.style.display = "block";
  const rageVariantLabel = rageCurrentVariant === "full_rampage"
    ? "ガチの暴走(50%)"
    : rageCurrentVariant === "half_rampage"
    ? "半分暴走・半分通常(50%)"
    : "通常";
  const lockBadge = rageControlLockTimer > 0 ? " | ⚠60%暴走中(操作不能)!" : "";
  const mashBadge = rageCurrentVariant !== "none" ? ` | SPACE連打: ${rageSpaceMashCount}回` : "";
  rageHud.innerHTML = `
    <div><strong>怒りメーター: ${Math.floor(player.rageGauge)}%</strong> (${rageVariantLabel})${lockBadge}</div>
    <div style="margin-top:3px;font-size:11px;color:#fca5a5;">苦戦ほど上昇・100%暴走・味方誤射あり・SPACE連打で0%解除${mashBadge}</div>
    <div style="margin-top:3px;font-size:11px;color:#93c5fd;">形式: ${currentMatchMode} ${onlineMatchActive ? `[待機 ${onlineQueueCount}/6 | スキップ ${onlineSkipVotes}/${Math.max(1, onlineQueueCount)}]` : ""}</div>
  `;
  updateCard(player, playerHud, "YOU");
  updateCard(enemy, enemyHud, "CPU");
}

function finishBattle(playerWon: boolean): void {
  (window as any).__tougenSetBattleActive?.(false);
  if (battleEnded) return;
  resetSniperState();
  battleEnded = true;
  if (typeof window !== "undefined") { (window as any).__tougenSyncBattleMobile?.(!homeVisible && !battleEnded); }
  finishSequenceActive = false;
  finishExplosionPending = false;
  setLetterbox(false);

  if (playerWon) {
    let reward = finishBonusEarned ? 750 : 450;
    if (currentBattleConfig?.mode === "story" && currentBattleConfig.chapter) {
      const ch = currentBattleConfig.chapter;
      const epNum = currentBattleConfig.episode ?? 1;
      const list = ch === 1 ? CHAPTER_1_EPISODES : CHAPTER_2_EPISODES;
      const found = list.find((item) => item.ep === epNum);
      reward = (found ? found.reward : ch === 2 ? 700 : 560) + (finishBonusEarned ? 200 : 0);
      if (!saveData.clearedChapters.includes(ch)) {
        saveData.clearedChapters.push(ch);
      }
    }
    saveData.km += reward;
    persistSave(saveData);
    showCutin(
      "VICTORY!!",
      finishBonusEarned ? `★ CRIMSON CLIMAX BONUS! 獲得報酬: +${reward} KM ★` : `獲得報酬: +${reward} KM`,
      "『決着をつけた!!』",
      2.2
    );
  } else {
    showCutin("DEFEAT...", "体力が尽きて倒れた…再挑戦しよう", "『ここで倒れるわけにはいかない』", 2.2);
  }

  setTimeout(() => {
    enterHome();
  }, 2300);
}

// --- Main Loop ---
let lastTime = performance.now();

function animate(now: number): void {
  if (currentMatchMode !== "solo" && matchRoster.length > 0 && !battleEnded && !matchResultShown) {
    const aAlive = matchRoster.some((m) => m.team === "A" && m.hp > 0);
    const bAlive = matchRoster.some((m) => m.team === "B" && m.hp > 0);
    if (!aAlive || !bAlive) {
      renderMatchResultModal(false);
    }
  }
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, (now - lastTime) / 1000);
  syncRemotePlayerVisuals(rawDt);
  const nowSec = now * 0.001;
  lastTime = now;

  for (const em of ambientEmbers) {
    em.mesh.position.y += em.speedY * rawDt;
    em.mesh.rotation.x += rawDt * 2.5;
    em.mesh.rotation.y += rawDt * 3.1;
    em.mesh.position.x = Math.cos(em.angle + now * 0.00025 + em.phase) * em.radius;
    em.mesh.position.z = Math.sin(em.angle + now * 0.00025 + em.phase) * em.radius;
    if (em.mesh.position.y > 15) {
      em.mesh.position.y = 0.2;
    }
  }

  if (hitstopTimer > 0) {
    hitstopTimer = Math.max(0, hitstopTimer - rawDt);
    renderer.render(scene, camera);
    return;
  }

  if (comboDecayTimer > 0) {
    comboDecayTimer = Math.max(0, comboDecayTimer - rawDt);
    if (comboDecayTimer === 0) {
      currentCombo = 0;
    }
  }

  if (sniperMissResetTimer > 0) {
    sniperMissResetTimer -= rawDt;
    if (sniperMissResetTimer <= 0) {
      sniperMissResetTimer = -1;
      resetSniperState();
    }
  }

  const timeScale = finishSequenceActive ? 0.85 : sniperSlowMoActive ? 0.25 : 1.0;
  const dt = rawDt * timeScale;

  if (cutinTimer > 0) {
    cutinTimer = Math.max(0, cutinTimer - rawDt);
    if (cutinTimer === 0) {
      centerBanner.style.display = "none";
    }
  }

  if (calloutTimer > 0) {
    calloutTimer = Math.max(0, calloutTimer - rawDt);
    if (calloutTimer === 0) {
      calloutBox.style.display = "none";
    }
  }

  if (impactFlashAlpha > 0) {
    impactFlashAlpha = Math.max(0, impactFlashAlpha - rawDt * 2.5);
    flashOverlay.style.opacity = String(impactFlashAlpha);
  }

  updateFinishSequence(rawDt);

  for (let i = bloodParticles.length - 1; i >= 0; i--) {
    const bp = bloodParticles[i];
    bp.life -= rawDt;
    bp.vel.y -= bp.gravity * rawDt;
    bp.mesh.position.addScaledVector(bp.vel, rawDt);
    bp.mesh.rotation.x += bp.rotVel.x * rawDt;
    bp.mesh.rotation.y += bp.rotVel.y * rawDt;
    bp.mesh.rotation.z += bp.rotVel.z * rawDt;
    if (!bp.attractTarget && bp.mesh.position.y < 0.04) {
      bp.mesh.position.y = 0.04;
      bp.vel.x *= 0.7;
      bp.vel.y = 0;
      bp.vel.z *= 0.7;
    }
    const ratio = Math.max(0, bp.life / bp.maxLife);
    bp.mesh.scale.setScalar(Math.max(0.05, bp.initialScale * ratio));
    (bp.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
    if (bp.life <= 0) {
      scene.remove(bp.mesh);
      bp.mesh.geometry.dispose();
      (bp.mesh.material as THREE.Material).dispose();
      bloodParticles.splice(i, 1);
    }
  }

  for (let i = finishFxList.length - 1; i >= 0; i--) {
    const fx = finishFxList[i];
    fx.life -= rawDt;
    fx.mesh.position.addScaledVector(fx.vel, rawDt);
    fx.mesh.rotation.x += fx.rotVel.x * rawDt;
    fx.mesh.rotation.y += fx.rotVel.y * rawDt;
    fx.mesh.rotation.z += fx.rotVel.z * rawDt;

    if (fx.kind === "spark" || fx.kind === "tendril") {
      fx.vel.y -= 20 * rawDt;
      if (fx.mesh.position.y < 0.1) {
        fx.mesh.position.y = 0.1;
        fx.vel.y *= -0.4;
      }
    }

    const ratio = Math.max(0, fx.life / fx.maxLife);
    if (fx.kind === "core") {
      fx.mesh.scale.setScalar(1 + (1 - ratio) * 6.5);
    } else if (fx.kind === "pillar") {
      const s = 1 + (1 - ratio) * 1.6;
      fx.mesh.scale.set(s, 1, s);
    } else if (fx.kind === "ring") {
      fx.mesh.scale.setScalar(0.5 + (1 - ratio) * 3.5);
    } else {
      fx.mesh.scale.setScalar(Math.max(0.08, ratio * 1.35));
    }

    fx.mesh.traverse((child) => {
      const m = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      if (m && "transparent" in m) {
        m.transparent = true;
        m.opacity = Math.min(1, ratio * 1.15);
      }
    });

    if (fx.life <= 0) {
      scene.remove(fx.mesh);
      finishFxList.splice(i, 1);
    }
  }

  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.life -= dt;
    const prog = 1 - Math.max(0, sw.life / sw.maxLife);
    sw.mesh.scale.setScalar(1 + prog * sw.maxScale);
    (sw.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - prog) * 0.85);
    if (sw.life <= 0) {
      scene.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
      shockwaves.splice(i, 1);
    }
  }

  if (!homeVisible && player && enemy) {
    if (sniperFormingActive || sniperScopedActive) {
      spawnSniperEnemyTimeStopEffects(enemy, nowSec);
    } else {
      enemyTimeStopGroup.visible = false;
    }

    if (sniperFormingActive) {
      sniperFormingTimer += rawDt;
      const prog = Math.min(1, sniperFormingTimer / 5.0);
      const pct = Math.min(100, Math.floor(prog * 100));
      updateSniperFormationVisual(player, prog, nowSec);

      sniperFocusBarEl.style.width = `${pct}%`;
      if (prog < 0.34) {
        sniperFocusStepEl.textContent = `集中練成 [${pct}%]：腕の血が凝固し機関部・ストックを形成…`;
      } else if (prog < 0.72) {
        sniperFocusStepEl.textContent = `集中練成 [${pct}%]：ロングバレル・マズルブレーキが伸長…`;
      } else {
        sniperFocusStepEl.textContent = `集中練成 [${pct}%]：マガジン・二脚・光学スコープが結合…`;
      }

      const armWorld = new THREE.Vector3(
        player.pos.x + Math.sin(player.yaw) * 0.25 + Math.cos(player.yaw) * 0.32,
        player.pos.y + 1.24,
        player.pos.z + Math.cos(player.yaw) * 0.25 - Math.sin(player.yaw) * 0.32
      );
      const buildTipWorld = new THREE.Vector3(
        player.pos.x + Math.sin(player.yaw) * (0.4 + prog * 1.9) + Math.cos(player.yaw) * 0.34,
        player.pos.y + 1.28,
        player.pos.z + Math.cos(player.yaw) * (0.4 + prog * 1.9) - Math.sin(player.yaw) * 0.34
      );
      spawnSniperBloodCondensation(buildTipWorld, armWorld, 3);
      shakeIntensity = Math.max(shakeIntensity, 0.08 + prog * 0.14);

      const milestone =
        prog >= 0.8 ? 4 : prog >= 0.64 ? 3 : prog >= 0.34 ? 2 : prog >= 0.08 ? 1 : 0;
      if (milestone > sniperLastStageMilestone) {
        sniperLastStageMilestone = milestone;
        soundEngine.playPartAssemble(milestone);
        triggerImpactFlash(0.32 + milestone * 0.08);
        spawnPartAssemblyShockAndLight(buildTipWorld, player.pos, milestone);
        spawnBloodBurst(buildTipWorld, 14 + milestone * 4, 0xff0033, 0.95 + milestone * 0.12, true);
        shakeIntensity = Math.max(shakeIntensity, 0.42 + milestone * 0.12);
      }

      if (sniperFormingTimer >= 5.0) {
        sniperFormingActive = false;
        sniperScopedActive = true;
        sniperFocusOverlay.style.display = "none";
        setPlayerStealthTransparency(player, true);
        sniperScopeOverlay.style.display = "block";
        soundEngine.playSniperReady();
        triggerImpactFlash(0.75);
        spawnPartAssemblyShockAndLight(buildTipWorld, player.pos, 5);
        spawnBloodMagicCircle(player.pos, 0xff0033, 4.6, 0.75);
        spawnBloodBurst(buildTipWorld, 24, 0xff0033, 1.35, true);
        shakeIntensity = Math.max(shakeIntensity, 0.72);
        showCallout("血蝕スナイパー完成!! スコープ覗き中（タップ/クリックで狙撃）", "#fde047", 2.2);
      }
    }

    const snap = consumeInput();
    camYaw -= snap.lookDeltaX;
    camPitch = Math.max(-0.25, Math.min(0.85, camPitch + snap.lookDeltaY));

    if (rageCurrentVariant !== "none" && !battleEnded) {
      if (snap.jumpPressed) {
        clearRageBySpaceMash(player);
      }
      rageActionCooldown = Math.max(0, rageActionCooldown - rawDt);
      rageControlLockTimer = Math.max(0, rageControlLockTimer - rawDt);
      if (rageActionCooldown <= 0) {
        rageActionCooldown = 1.15;
        if (Math.random() < 0.6) {
          rageControlLockTimer = 0.85;
          const allies = matchRoster.filter((m) => m.team === "A" && !m.isPlayer && m.hp > 0);
          const enemies = matchRoster.filter((m) => m.team === "B" && m.hp > 0);
          const pool = [...allies, ...enemies];
          const aimTarget = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : enemy;
          const toTarget = new THREE.Vector3().subVectors(aimTarget.pos, player.pos).setY(0);
          if (toTarget.lengthSq() > 0.001) {
            toTarget.normalize();
            player.yaw = Math.atan2(toTarget.x, toTarget.z);
          }
          const isFull = rageCurrentVariant === "full_rampage";
          const rampageColor = isFull ? 0xff0033 : 0xe11d48;
          const rampageDmg = isFull ? 380 : HALF_RAMPAGE_CONFIG.attackDamage;
          if (isFull) {
            fireVolleyFromBackGuns(player, aimTarget, 6, rampageDmg * 0.4, 0.52);
            spawnProjectile(player.pos, toTarget, rampageColor, true, rampageDmg, false, player.pos.y + 1.35, false, true);
            spawnBloodBurst(player.pos, 14, rampageColor, 1.25, true);
          } else {
            fireVolleyFromBackGuns(
              player,
              aimTarget,
              HALF_RAMPAGE_CONFIG.attackVolleyCount,
              rampageDmg * 0.35,
              0.32
            );
            spawnProjectile(player.pos, toTarget, rampageColor, true, rampageDmg, false, player.pos.y + 1.35, false, false);
            spawnBloodBurst(
              player.pos,
              HALF_RAMPAGE_CONFIG.attackBurstCount,
              rampageColor,
              HALF_RAMPAGE_CONFIG.attackBurstIntensity,
              false
            );
          }
          showCallout(
            aimTarget.team === "A"
              ? "【暴走制御不能(60%)】暴走技が味方に誤射！SPACE連打で解除！"
              : "【暴走制御不能(60%)】暴走技が炸裂！SPACE連打で0%に！",
            "#ff1e42",
            1.35
          );
        }
      }
    } else {
      rageControlLockTimer = 0;
    }

    const effectiveSnap = rageControlLockTimer > 0
      ? { ...snap, moveX: 0, moveZ: 0, lightAttackPressed: false, heavyAttackPressed: false, specialPressed: false, awakenPressed: false, sniperPressed: false, dodgePressed: false, jumpPressed: false }
      : snap;

    updateCombatant(player, enemy, dt, nowSec, effectiveSnap);
    if (currentMatchMode !== "solo" && matchRoster.length > 0) {
      for (const member of matchRoster) {
        if (member.isPlayer || member.hp <= 0) continue;
        const rivals = matchRoster.filter((m) => m.team !== member.team && m.hp > 0);
        if (rivals.length === 0) continue;
        stepEnhanced3v3Bot(member, dt, nowSec);
      }
    } else {
      updateCombatant(enemy, player, dt, nowSec);
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      if (!p.isTracer && Math.random() < 0.7) {
        spawnBloodBurst(new THREE.Vector3(p.pos.x, p.pos.y - 1.0, p.pos.z), 1, p.color, 0.25, false);
      }

      const target = p.fromPlayer ? enemy : player;
      const attacker = p.fromPlayer ? player : enemy;
      const hitDist = Math.hypot(p.pos.x - target.pos.x, p.pos.z - target.pos.z);

      if (hitDist <= p.radius + 0.85 && Math.abs(p.pos.y - (target.pos.y + 1.25)) <= (p.isBloodRifle ? 2.6 : 1.85)) {
        if (p.isBloodRifle) {
          triggerImpactFlash(0.82);
          spawnShockwave(target.pos, 0xff1e42, 14.5, 0.65);
          spawnShockwave(new THREE.Vector3(target.pos.x, target.pos.y + 0.2, target.pos.z), 0xffbe0b, 10.5, 0.5);
          spawnBloodBurst(target.pos, 26, 0xff0033, 1.65, true);
          shakeIntensity = Math.max(shakeIntensity, 1.35);
        }
        if (p.isSniperRound && p.fromPlayer) {
          const blastOrigin = target.pos.clone();
          sniperSlowMoActive = false;
          sniperCloseCamActive = false;
          sniperMissResetTimer = -1;
          resetSniperState();
          triggerImpactFlash(0.85);
          spawnHyperExplosionWave(blastOrigin, 0xff0033, 1);
          spawnBloodBurst(blastOrigin, 28, 0xff0033, 1.75, true);
          shakeIntensity = Math.max(shakeIntensity, 1.65);
        }

        const isRapidOrSpecial = Boolean(
          p.isRapidOrSpecial ||
            p.isSniperRound ||
            attacker.state === "special_attack" ||
            (attacker.isPlayer && isRapidFireActive())
        );
        applyDamage(attacker, target, p.damage, isRapidOrSpecial);
        scene.remove(p.mesh);
        projectiles.splice(i, 1);
        continue;
      }

      if (p.life <= 0) {
        if (p.isSniperRound && p.fromPlayer) {
          sniperSlowMoActive = false;
          sniperCloseCamActive = false;
          sniperMissResetTimer = -1;
          resetSniperState();
        }
        scene.remove(p.mesh);
        projectiles.splice(i, 1);
      }
    }

    const isFinishCam = Boolean(finishSequenceActive || finishExplosionPending);
    const finisherObj = player.hp > 0 ? player : enemy;
    const victimObj = finisherObj === player ? enemy : player;
    const isPlayerInAction =
      player.state === "light_attack" ||
      player.state === "heavy_attack" ||
      player.state === "special_attack" ||
      player.state === "dodge" ||
      player.state === "awaken_anim" ||
      player.state === "finish_anim";

    if (isPlayerInAction || isFinishCam) {
      motionCamPhase += rawDt * (isFinishCam ? 5.2 : 8.5);
    } else {
      motionCamPhase *= Math.max(0, 1 - rawDt * 5);
    }

    if (isFinishCam) {
      const swingWave = Math.sin(finishElapsedTimer * 2.4) * 0.36;
      const baseYaw = finisherObj.yaw + 0.55 + swingWave;
      let distCam = 4.2;
      let pitchClamped = 0.16;
      let targetFov = 48;
      const anchorPos = new THREE.Vector3().copy(finisherObj.pos);
      let lookY = finisherObj.pos.y + 1.5;
      let targetRoll = 0;
      let dynamicHeightBoost = 0;

      if (finishElapsedTimer < 2.0) {
        const jumpProg = finishElapsedTimer / 2.0;
        distCam = THREE.MathUtils.lerp(6.8, 3.6, jumpProg * jumpProg);
        pitchClamped = THREE.MathUtils.lerp(0.24, 0.1, jumpProg);
        targetFov = THREE.MathUtils.lerp(56, 43, jumpProg);
        anchorPos.lerpVectors(finisherObj.pos, victimObj.pos, 0.32);
        lookY = finisherObj.pos.y + 1.45;
        targetRoll = -0.12 * (1 - jumpProg);
        dynamicHeightBoost = 0.35;
      } else if (finishElapsedTimer < 4.2) {
        const chargePulse = Math.sin((finishElapsedTimer - 2.0) * 3.5);
        distCam = 2.55 + chargePulse * 0.18;
        pitchClamped = 0.09;
        targetFov = 40;
        anchorPos.copy(finisherObj.pos);
        lookY = finisherObj.pos.y + 1.58;
        targetRoll = chargePulse * 0.09;
        dynamicHeightBoost = 0.12;
      } else if (finishElapsedTimer < 9.6) {
        const barragePulse = Math.sin((finishElapsedTimer - 4.2) * 2.8);
        distCam = 4.8 + barragePulse * 0.45;
        pitchClamped = 0.18;
        targetFov = 50;
        anchorPos.lerpVectors(finisherObj.pos, victimObj.pos, 0.48);
        lookY = finisherObj.pos.y + 1.52;
        targetRoll = barragePulse * 0.11;
        dynamicHeightBoost = 0.32;
      } else {
        const tEnd = finishElapsedTimer - 9.6;
        const zoomOutEase = 1 - Math.exp(-tEnd * 2.2);
        distCam = THREE.MathUtils.lerp(3.2, 10.5, zoomOutEase);
        pitchClamped = THREE.MathUtils.lerp(0.12, 0.32, zoomOutEase);
        targetFov = THREE.MathUtils.lerp(42, 66, zoomOutEase);
        anchorPos.lerpVectors(finisherObj.pos, victimObj.pos, 0.55);
        lookY = victimObj.pos.y + 1.55;
        targetRoll = Math.sin(tEnd * 3.5) * 0.14;
        dynamicHeightBoost = 0.55;
      }

      const finishCam = new THREE.Vector3(
        anchorPos.x + Math.sin(baseYaw) * Math.cos(pitchClamped) * distCam,
        anchorPos.y + 1.5 + dynamicHeightBoost + Math.sin(pitchClamped) * distCam,
        anchorPos.z + Math.cos(baseYaw) * Math.cos(pitchClamped) * distCam
      );
      camera.position.lerp(finishCam, Math.min(1, rawDt * 15));
      camera.fov += (targetFov - camera.fov) * Math.min(1, rawDt * 11);
      camera.updateProjectionMatrix();

      if (shakeIntensity > 0) {
        camera.position.x += (Math.random() - 0.5) * shakeIntensity * 0.55;
        camera.position.y += (Math.random() - 0.5) * shakeIntensity * 0.55;
        shakeIntensity = Math.max(0, shakeIntensity - rawDt * 2.4);
      }

      camRollAngle += (targetRoll - camRollAngle) * Math.min(1, rawDt * 12);
      camera.lookAt(anchorPos.x, lookY, anchorPos.z);
      camera.rotation.z += camRollAngle;
    } else if (sniperFormingActive) {
      const formProg = Math.min(1, sniperFormingTimer / 5.0);
      const focusYaw = player.yaw + 0.68 - formProg * 0.28;
      const focusDist = THREE.MathUtils.lerp(3.35, 2.25, formProg);
      const focusFov = THREE.MathUtils.lerp(52, 41, formProg);
      const gunFocusTarget = new THREE.Vector3(
        player.pos.x + Math.sin(player.yaw) * 0.65 + Math.cos(player.yaw) * 0.25,
        player.pos.y + 1.34,
        player.pos.z + Math.cos(player.yaw) * 0.65 - Math.sin(player.yaw) * 0.25
      );
      const focusCamPos = new THREE.Vector3(
        gunFocusTarget.x + Math.sin(focusYaw) * focusDist,
        gunFocusTarget.y + 0.28,
        gunFocusTarget.z + Math.cos(focusYaw) * focusDist
      );
      camera.position.lerp(focusCamPos, Math.min(1, rawDt * 8));
      camera.fov += (focusFov - camera.fov) * Math.min(1, rawDt * 8);
      camera.updateProjectionMatrix();

      if (shakeIntensity > 0) {
        camera.position.x += (Math.random() - 0.5) * shakeIntensity * 0.25;
        camera.position.y += (Math.random() - 0.5) * shakeIntensity * 0.25;
        shakeIntensity = Math.max(0, shakeIntensity - rawDt * 2.0);
      }
      camRollAngle += (0 - camRollAngle) * Math.min(1, rawDt * 10);
      camera.lookAt(gunFocusTarget);
    } else if (player.state === "awaken_anim" && cutinTimer > 0) {
      const frontCam = new THREE.Vector3(
        player.pos.x + Math.sin(player.yaw) * 3.8,
        player.pos.y + 1.75,
        player.pos.z + Math.cos(player.yaw) * 3.8
      );
      camera.position.lerp(frontCam, Math.min(1, rawDt * 12));
      camera.fov += (46 - camera.fov) * Math.min(1, rawDt * 10);
      camera.updateProjectionMatrix();
      camRollAngle += (0 - camRollAngle) * Math.min(1, rawDt * 10);
      camera.lookAt(player.pos.x, player.pos.y + 1.45, player.pos.z);
    } else if (sniperScopedActive) {
      const eyePos = new THREE.Vector3(player.pos.x, player.pos.y + 1.58, player.pos.z);
      const lookDir = new THREE.Vector3(
        Math.sin(camYaw) * Math.cos(camPitch),
        Math.sin(camPitch),
        Math.cos(camYaw) * Math.cos(camPitch)
      ).normalize();
      camera.position.copy(eyePos);
      camera.fov += (16 - camera.fov) * Math.min(1, rawDt * 18);
      camera.updateProjectionMatrix();
      camRollAngle += (0 - camRollAngle) * Math.min(1, rawDt * 10);
      camera.lookAt(eyePos.clone().addScaledVector(lookDir, 25));
    } else {
      const baseDist = sniperCloseCamActive ? 3.2 : 6.4;
      const baseFov = sniperCloseCamActive ? 34 : 60;
      const clampedPitch = Math.max(-0.22, Math.min(0.85, camPitch));
      const dynamicOrbitYaw = camYaw + (isPlayerInAction ? Math.sin(motionCamPhase) * 0.22 : 0);
      const dynamicHeight =
        1.55 + (isPlayerInAction ? Math.abs(Math.cos(motionCamPhase)) * 0.34 : 0);

      const desiredPos = new THREE.Vector3(
        player.pos.x - Math.sin(dynamicOrbitYaw) * Math.cos(clampedPitch) * baseDist,
        player.pos.y + dynamicHeight + Math.sin(clampedPitch) * baseDist,
        player.pos.z - Math.cos(dynamicOrbitYaw) * Math.cos(clampedPitch) * baseDist
      );
      camera.position.lerp(desiredPos, Math.min(1, rawDt * 13));
      camera.fov += (baseFov - camera.fov) * Math.min(1, rawDt * 9);
      camera.updateProjectionMatrix();

      if (shakeIntensity > 0) {
        camera.position.x += (Math.random() - 0.5) * shakeIntensity * 0.5;
        camera.position.y += (Math.random() - 0.5) * shakeIntensity * 0.5;
        shakeIntensity = Math.max(0, shakeIntensity - rawDt * 2.2);
      }

      const targetRoll = isPlayerInAction ? Math.sin(motionCamPhase) * 0.08 : 0;
      camRollAngle += (targetRoll - camRollAngle) * Math.min(1, rawDt * 10);
      camera.lookAt(player.pos.x, player.pos.y + 1.38, player.pos.z);
      camera.rotation.z += camRollAngle;
    }

    updateHud();
  } else if (homeVisible) {
    const t = now * 0.00035;
    camera.position.set(Math.sin(t) * 14, 7.2, Math.cos(t) * 14);
    camera.fov += (60 - camera.fov) * Math.min(1, rawDt * 8);
    camera.updateProjectionMatrix();
    camera.lookAt(0, 1.4, 0);
  }

  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  refreshTouchVisibility();
});

requestAnimationFrame(animate);
