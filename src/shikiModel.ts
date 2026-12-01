import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type BattleState = 'normal' | 'kesshoku' | 'bousou' | 'enki';

export interface ShikiSyncInput {
  pos: THREE.Vector3;
  yaw: number;
  speedSq: number;
  state?: string;
  bloodReleaseActive?: boolean;
  isRampage?: boolean;
  isEnki?: boolean;
}

export const SHIKI_MODEL_HEIGHT = 2.65;

/**
 * 四季モデルの体型・関節位置・曲がり方の調整パラメータ
 * - ny: 足元(0.0)〜頭頂(1.0)の相対高さ
 * - dx: 左右中心(0.0)からの相対横位置（負=左、正=右）
 */
export const LIMB_RIG_CONFIG = {
  // 関節の高さ比率（0.0〜1.0）
  neckNy: 0.80,
  shoulderNy: 0.74,
  pelvisNy: 0.48,
  hipNy: 0.48,

  // 関節の横位置（モデル幅に対する割合）
  shoulderWidthRatio: 0.25,
  hipWidthRatio: 0.14,

  // 部位ウェイトの境界（ny / dx）
  legTopNy: 0.56,
  legFadeStartNy: 0.42,
  armMinNy: 0.38,
  armFadeInNy: 0.52,
  armFadeOutNy: 0.78,
  armMaxNy: 0.88,
  armOuterThresholdDx: 0.22,
  armOuterFullDx: 0.55,
  headStartNy: 0.76,
  headFullNy: 0.86,

  // 腕の下げ角度（Tポーズ解消用・ラジアン）
  idleArmDropZ: 0.36,
  activeArmDropZ: 0.28,
  activeArmDropSwingZ: 0.12,

  // 振り幅・曲がり方の倍率（符号反転したい場合は -1 を掛ける）
  walkArmSwingAmp: 0.62,
  attackArmSwingAmp: 0.75,
  walkLegSwingAmp: 0.55,
  attackLegSwingAmp: 0.45,
  torsoPitchIdle: 0.05,
  torsoPitchWalk: 0.12,
  torsoPitchAttack: 0.22,
  torsoYawWalkAmp: 0.14,
  headYawAttackAmp: 0.22,
} as const;

interface DeformableMeshData {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  basePositions: Float32Array;
  headWeight: Float32Array;
  torsoWeight: Float32Array;
  leftArmWeight: Float32Array;
  rightArmWeight: Float32Array;
  leftLegWeight: Float32Array;
  rightLegWeight: Float32Array;
  neckPivot: THREE.Vector3;
  pelvisPivot: THREE.Vector3;
  leftShoulderPivot: THREE.Vector3;
  rightShoulderPivot: THREE.Vector3;
  leftHipPivot: THREE.Vector3;
  rightHipPivot: THREE.Vector3;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1)));
  return t * t * (3 - 2 * t);
}

export class ShikiPlayerModel {
  public readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly modelUrl: string;
  private currentTargetHeight: number;
  private modelPivot = new THREE.Group();
  private poseGroup = new THREE.Group();
  private meshes: THREE.Mesh[] = [];
  private deformableMeshes: DeformableMeshData[] = [];
  private hiddenRigObjects: THREE.Object3D[] = [];
  private isLoaded = false;
  private isLoading = false;
  private elapsed = 0;
  private enabled = false;
  private state: BattleState = 'normal';

  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(
    scene: THREE.Scene,
    modelUrl = '/models/model.glb',
    targetHeight = SHIKI_MODEL_HEIGHT
  ) {
    this.scene = scene;
    this.modelUrl = modelUrl;
    this.currentTargetHeight = targetHeight;
    this.modelPivot.add(this.poseGroup);
    this.root.add(this.modelPivot);
    this.root.visible = false;
    this.scene.add(this.root);
  }

  public async setEnabled(
    active: boolean,
    rigRoot?: THREE.Object3D,
    extraObjects: THREE.Object3D[] = []
  ): Promise<void> {
    this.enabled = active;

    if (rigRoot && !this.hiddenRigObjects.includes(rigRoot)) {
      this.hiddenRigObjects.push(rigRoot);
    }
    for (const obj of extraObjects) {
      if (obj && !this.hiddenRigObjects.includes(obj)) {
        this.hiddenRigObjects.push(obj);
      }
    }

    if (!active) {
      this.root.visible = false;
      for (const obj of this.hiddenRigObjects) {
        if (obj === rigRoot) {
          obj.visible = true;
        }
      }
      return;
    }

    for (const obj of this.hiddenRigObjects) {
      obj.visible = false;
    }
    this.root.visible = true;

    if (!this.isLoaded && !this.isLoading) {
      await this.loadModel();
    }
  }

  public setTargetHeight(nextHeight: number): void {
    if (this.currentTargetHeight === nextHeight) return;
    this.currentTargetHeight = nextHeight;
    if (this.poseGroup.children.length > 0) {
      this.fitModelToHeight(this.poseGroup.children[0]);
      this.rebuildDeformableMeshes();
    }
  }

  public rebuildRig(): void {
    if (this.poseGroup.children.length > 0) {
      this.fitModelToHeight(this.poseGroup.children[0]);
      this.rebuildDeformableMeshes();
    }
  }

  private fitModelToHeight(model: THREE.Object3D): void {
    model.scale.setScalar(1);
    model.position.set(0, 0, 0);
    model.rotation.set(0, 0, 0);
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const rawHeight = size.y > 0.001 ? size.y : Math.max(size.x, size.z, 1);
    const scale = this.currentTargetHeight / rawHeight;

    model.scale.setScalar(scale);
    model.position.set(
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale
    );
    model.updateMatrixWorld(true);
  }

  private rebuildDeformableMeshes(): void {
    const cfg = LIMB_RIG_CONFIG;
    this.deformableMeshes = [];

    for (const mesh of this.meshes) {
      const geo = mesh.geometry;
      const posAttr = geo.getAttribute('position');
      if (!posAttr) continue;

      const clonedGeo = geo.clone();
      const clonedPos = clonedGeo.getAttribute('position') as THREE.BufferAttribute;
      const count = clonedPos.count;
      const basePositions = new Float32Array(clonedPos.array as Float32Array);

      clonedGeo.computeBoundingBox();
      const bbox = clonedGeo.boundingBox ?? new THREE.Box3(
        new THREE.Vector3(-0.6, 0, -0.4),
        new THREE.Vector3(0.6, this.currentTargetHeight, 0.4)
      );

      const minY = bbox.min.y;
      const maxY = bbox.max.y;
      const h = Math.max(0.001, maxY - minY);
      const midX = (bbox.min.x + bbox.max.x) * 0.5;
      const w = Math.max(0.001, bbox.max.x - bbox.min.x);

      const headWeight = new Float32Array(count);
      const torsoWeight = new Float32Array(count);
      const leftArmWeight = new Float32Array(count);
      const rightArmWeight = new Float32Array(count);
      const leftLegWeight = new Float32Array(count);
      const rightLegWeight = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        const x = basePositions[i * 3];
        const y = basePositions[i * 3 + 1];
        const ny = (y - minY) / h;
        const dx = (x - midX) / (w * 0.5);

        const legMaskY = 1.0 - smoothstep(cfg.legFadeStartNy, cfg.legTopNy, ny);
        const rightSide = smoothstep(-0.08, 0.25, dx);
        const leftSide = smoothstep(0.08, -0.25, dx);

        rightLegWeight[i] = legMaskY * rightSide;
        leftLegWeight[i] = legMaskY * leftSide;

        const armMaskY =
          smoothstep(cfg.armMinNy, cfg.armFadeInNy, ny) *
          (1.0 - smoothstep(cfg.armFadeOutNy, cfg.armMaxNy, ny));
        const outerArm = smoothstep(cfg.armOuterThresholdDx, cfg.armOuterFullDx, Math.abs(dx));

        rightArmWeight[i] = armMaskY * outerArm * rightSide;
        leftArmWeight[i] = armMaskY * outerArm * leftSide;

        headWeight[i] = smoothstep(cfg.headStartNy, cfg.headFullNy, ny);

        const limbSum = Math.min(
          1,
          rightLegWeight[i] + leftLegWeight[i] + rightArmWeight[i] + leftArmWeight[i] + headWeight[i]
        );
        torsoWeight[i] =
          Math.max(0, 1.0 - limbSum * 0.85) *
          smoothstep(0.35, 0.5, ny) *
          (1.0 - smoothstep(cfg.armFadeOutNy, cfg.armMaxNy, ny));
      }

      mesh.geometry = clonedGeo;

      this.deformableMeshes.push({
        mesh,
        geometry: clonedGeo,
        basePositions,
        headWeight,
        torsoWeight,
        leftArmWeight,
        rightArmWeight,
        leftLegWeight,
        rightLegWeight,
        neckPivot: new THREE.Vector3(midX, minY + h * cfg.neckNy, 0),
        pelvisPivot: new THREE.Vector3(midX, minY + h * cfg.pelvisNy, 0),
        leftShoulderPivot: new THREE.Vector3(midX - w * cfg.shoulderWidthRatio, minY + h * cfg.shoulderNy, 0),
        rightShoulderPivot: new THREE.Vector3(midX + w * cfg.shoulderWidthRatio, minY + h * cfg.shoulderNy, 0),
        leftHipPivot: new THREE.Vector3(midX - w * cfg.hipWidthRatio, minY + h * cfg.hipNy, 0),
        rightHipPivot: new THREE.Vector3(midX + w * cfg.hipWidthRatio, minY + h * cfg.hipNy, 0),
      });
    }
  }

  private async loadModel(): Promise<void> {
    this.isLoading = true;
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(this.modelUrl);
      const model = gltf.scene;

      this.fitModelToHeight(model);

      this.meshes = [];
      model.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          this.meshes.push(obj);
        }
      });

      this.poseGroup.clear();
      this.poseGroup.add(model);
      this.rebuildDeformableMeshes();
      this.isLoaded = true;
      this.applyStateVisual(this.state);
    } finally {
      this.isLoading = false;
    }
  }

  public setState(nextState: BattleState): void {
    this.state = nextState;
    if (this.isLoaded) {
      this.applyStateVisual(nextState);
    }
  }

  private applyStateVisual(nextState: BattleState): void {
    const emissiveMap: Record<BattleState, { color: number; intensity: number }> = {
      normal: { color: 0x000000, intensity: 0 },
      kesshoku: { color: 0xdc143c, intensity: 0.75 },
      bousou: { color: 0x8b0000, intensity: 1.25 },
      enki: { color: 0xff4500, intensity: 1.45 },
    };
    const cfg = emissiveMap[nextState];

    for (const mesh of this.meshes) {
      if (mesh.material instanceof THREE.MeshStandardMaterial) {
        mesh.material.emissive.setHex(cfg.color);
        mesh.material.emissiveIntensity = cfg.intensity;
      }
    }
  }

  private applyLimbRotation(
    outPos: THREE.Vector3,
    pivot: THREE.Vector3,
    euler: THREE.Euler,
    weight: number
  ): void {
    if (weight <= 0.001) return;
    this.tmpQuat.setFromEuler(euler);
    this.tmpVec.subVectors(outPos, pivot).applyQuaternion(this.tmpQuat).add(pivot);
    outPos.lerp(this.tmpVec, weight);
  }

  private updateLimbPose(time: number, isMoving: boolean, isAttacking: boolean): void {
    const cfg = LIMB_RIG_CONFIG;
    const strideFreq = isAttacking ? 15.0 : isMoving ? 11.5 : 2.6;
    const phase = time * strideFreq;

    const armAmp = isAttacking ? cfg.attackArmSwingAmp : cfg.walkArmSwingAmp;
    const legAmp = isAttacking ? cfg.attackLegSwingAmp : cfg.walkLegSwingAmp;

    const torsoPitch = isAttacking
      ? cfg.torsoPitchAttack
      : isMoving
        ? cfg.torsoPitchWalk
        : cfg.torsoPitchIdle;
    const torsoYaw = isMoving ? Math.sin(phase) * cfg.torsoYawWalkAmp : Math.sin(time * 2.0) * 0.04;

    const headPitch = -torsoPitch * 0.6 + Math.sin(phase * 2) * (isMoving ? 0.06 : 0.02);
    const headYaw = isAttacking ? Math.sin(phase * 1.3) * cfg.headYawAttackAmp : -torsoYaw * 0.5;

    const leftArmX = isAttacking
      ? -0.85 + Math.sin(phase * 1.4) * 0.45
      : -Math.sin(phase) * (isMoving ? armAmp : 0.08) - (isMoving ? 0.18 : 0.25);
    const rightArmX = isAttacking
      ? -0.65 - Math.sin(phase * 1.4) * 0.45
      : Math.sin(phase) * (isMoving ? armAmp : 0.08) - (isMoving ? 0.18 : 0.25);

    const dropAngle =
      isMoving || isAttacking
        ? cfg.activeArmDropZ + Math.abs(Math.cos(phase)) * cfg.activeArmDropSwingZ
        : cfg.idleArmDropZ;
    const leftArmZ = dropAngle;
    const rightArmZ = -dropAngle;

    const activeLegAmp = isMoving || isAttacking ? legAmp : 0.03;
    const leftLegX = Math.sin(phase) * activeLegAmp;
    const rightLegX = -Math.sin(phase) * activeLegAmp;

    for (const item of this.deformableMeshes) {
      const posAttr = item.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const base = item.basePositions;
      const count = posAttr.count;

      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        this.tmpVec.set(base[idx], base[idx + 1], base[idx + 2]);

        this.tmpEuler.set(torsoPitch, torsoYaw, 0);
        this.applyLimbRotation(this.tmpVec, item.pelvisPivot, this.tmpEuler, item.torsoWeight[i]);

        this.tmpEuler.set(headPitch, headYaw, 0);
        this.applyLimbRotation(this.tmpVec, item.neckPivot, this.tmpEuler, item.headWeight[i]);

        this.tmpEuler.set(leftArmX, 0, leftArmZ);
        this.applyLimbRotation(this.tmpVec, item.leftShoulderPivot, this.tmpEuler, item.leftArmWeight[i]);

        this.tmpEuler.set(rightArmX, 0, rightArmZ);
        this.applyLimbRotation(this.tmpVec, item.rightShoulderPivot, this.tmpEuler, item.rightArmWeight[i]);

        this.tmpEuler.set(leftLegX, 0, 0);
        this.applyLimbRotation(this.tmpVec, item.leftHipPivot, this.tmpEuler, item.leftLegWeight[i]);

        this.tmpEuler.set(rightLegX, 0, 0);
        this.applyLimbRotation(this.tmpVec, item.rightHipPivot, this.tmpEuler, item.rightLegWeight[i]);

        arr[idx] = this.tmpVec.x;
        arr[idx + 1] = this.tmpVec.y;
        arr[idx + 2] = this.tmpVec.z;
      }

      posAttr.needsUpdate = true;
    }
  }

  public update(delta: number, input: ShikiSyncInput): void {
    if (!this.enabled || !this.root.visible) return;

    const nextState: BattleState = input.isEnki
      ? 'enki'
      : input.isRampage
        ? 'bousou'
        : input.bloodReleaseActive
          ? 'kesshoku'
          : 'normal';

    if (nextState !== this.state) {
      this.setState(nextState);
    }

    this.elapsed += delta;
    this.root.position.copy(input.pos);
    this.root.rotation.y = input.yaw;

    const isMoving = input.speedSq > 0.04;
    const isAttacking =
      typeof input.state === 'string' &&
      (input.state.includes('attack') || input.state === 'special_attack' || input.state === 'awaken_anim');

    this.modelPivot.position.y = isMoving
      ? Math.abs(Math.sin(this.elapsed * 11.5)) * 0.08
      : Math.sin(this.elapsed * 2.6) * 0.025;

    if (this.isLoaded) {
      this.updateLimbPose(this.elapsed, isMoving, isAttacking);
    }

    if (this.state === 'bousou' || this.state === 'enki') {
      const pulse = 1.0 + Math.sin(this.elapsed * 8) * 0.4;
      for (const mesh of this.meshes) {
        if (mesh.material instanceof THREE.MeshStandardMaterial) {
          mesh.material.emissiveIntensity = pulse;
        }
      }
    }
  }
}
