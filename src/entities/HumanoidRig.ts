import * as THREE from "three";

export type CharacterId = "shiki" | "mudano" | "jin" | "homare";

export interface CharacterSpec {
  id: CharacterId;
  name: string;
  roleTitle: string;
  bloodArtName: string;
  specialName: string;
  styleSummary: string;
  maxHp: number;
  moveSpeed: number;
  lightDamage: number;
  heavyDamage: number;
  specialDamage: number;
  scale: number;
  awakenedScale: number;
  palette: {
    jacket: number;
    pants: number;
    skin: number;
    hair: number;
    accent: number;
    weapon: number;
    aura: number;
  };
  weaponKind: "gun_burst" | "umbrella_rain" | "cutter_blades" | "colossus_maul";
}

export type ActionState =
  | "idle"
  | "move"
  | "sprint"
  | "jump"
  | "dodge"
  | "light_attack"
  | "heavy_attack"
  | "special_attack"
  | "awaken_anim"
  | "finish_anim"
  | "guard"
  | "hitstun"
  | "ko";

function createClothBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? "#9e9e9e" : "#626262";
    ctx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 12) {
    ctx.fillStyle = "rgba(255,255,255,0.11)";
    ctx.fillRect(x, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

const SHARED_CLOTH_BUMP = typeof document !== "undefined" ? createClothBumpTexture() : null;

interface PoseTarget {
  hipY: number;
  hipRx: number;
  spineRx: number;
  chestRx: number;
  chestRy: number;
  neckRx: number;
  headRx: number;
  lShoulderRz: number;
  lUpperRx: number;
  lUpperRz: number;
  lElbowRx: number;
  lWristRx: number;
  rShoulderRz: number;
  rUpperRx: number;
  rUpperRz: number;
  rElbowRx: number;
  rWristRx: number;
  lThighRx: number;
  lThighRz: number;
  lKneeRx: number;
  lAnkleRx: number;
  rThighRx: number;
  rThighRz: number;
  rKneeRx: number;
  rAnkleRx: number;
  coatRx: number;
  ahogeRz: number;
}

export class HumanoidRig {
  public readonly root = new THREE.Group();

  public readonly hipsBone: THREE.Bone;
  public readonly spineBone: THREE.Bone;
  public readonly chestBone: THREE.Bone;
  public readonly neckBone: THREE.Bone;
  public readonly headBone: THREE.Bone;

  public readonly leftShoulderBone: THREE.Bone;
  public readonly leftUpperArmBone: THREE.Bone;
  public readonly leftElbowBone: THREE.Bone;
  public readonly leftForearmBone: THREE.Bone;
  public readonly leftWristBone: THREE.Bone;
  public readonly leftHandBone: THREE.Bone;

  public readonly rightShoulderBone: THREE.Bone;
  public readonly rightUpperArmBone: THREE.Bone;
  public readonly rightElbowBone: THREE.Bone;
  public readonly rightForearmBone: THREE.Bone;
  public readonly rightWristBone: THREE.Bone;
  public readonly rightHandBone: THREE.Bone;

  public readonly leftHipBone: THREE.Bone;
  public readonly leftThighBone: THREE.Bone;
  public readonly leftKneeBone: THREE.Bone;
  public readonly leftShinBone: THREE.Bone;
  public readonly leftAnkleBone: THREE.Bone;
  public readonly leftFootBone: THREE.Bone;

  public readonly rightHipBone: THREE.Bone;
  public readonly rightThighBone: THREE.Bone;
  public readonly rightKneeBone: THREE.Bone;
  public readonly rightShinBone: THREE.Bone;
  public readonly rightAnkleBone: THREE.Bone;
  public readonly rightFootBone: THREE.Bone;

  public readonly weaponGroup = new THREE.Group();
  public readonly slashArc: THREE.Mesh;
  public readonly guardShield: THREE.Mesh;

  private coatFlapL?: THREE.Mesh;
  private coatFlapR?: THREE.Mesh;
  private ahogeMesh?: THREE.Mesh;
  private oniHairCrest: THREE.Group;
  private oniHorns: THREE.Group;
  private flameAuraGroup: THREE.Group;
  private rampageArsenalGroup: THREE.Group;
  private rampageGunNodes: THREE.Group[] = [];

  private auraRing: THREE.Mesh;
  private auraOuterRing: THREE.Mesh;
  private auraPillar: THREE.Mesh;

  private spec: CharacterSpec;
  private baseHairMat: THREE.MeshStandardMaterial;
  private baseJacketMat: THREE.MeshStandardMaterial;
  private walkPhase = 0;

  constructor(spec: CharacterSpec) {
    this.spec = spec;

    this.hipsBone = new THREE.Bone();
    this.hipsBone.position.set(0, 0.94, 0);

    this.spineBone = new THREE.Bone();
    this.spineBone.position.set(0, 0.21, 0);
    this.hipsBone.add(this.spineBone);

    this.chestBone = new THREE.Bone();
    this.chestBone.position.set(0, 0.25, 0);
    this.spineBone.add(this.chestBone);

    this.neckBone = new THREE.Bone();
    this.neckBone.position.set(0, 0.28, 0);
    this.chestBone.add(this.neckBone);

    this.headBone = new THREE.Bone();
    this.headBone.position.set(0, 0.13, 0);
    this.neckBone.add(this.headBone);

    this.leftShoulderBone = new THREE.Bone();
    this.leftShoulderBone.position.set(-0.24, 0.22, 0);
    this.leftUpperArmBone = new THREE.Bone();
    this.leftUpperArmBone.position.set(-0.14, -0.02, 0);
    this.leftElbowBone = new THREE.Bone();
    this.leftElbowBone.position.set(0, -0.28, 0);
    this.leftForearmBone = new THREE.Bone();
    this.leftForearmBone.position.set(0, -0.02, 0);
    this.leftWristBone = new THREE.Bone();
    this.leftWristBone.position.set(0, -0.26, 0);
    this.leftHandBone = new THREE.Bone();
    this.leftHandBone.position.set(0, -0.02, 0);

    this.chestBone.add(this.leftShoulderBone);
    this.leftShoulderBone.add(this.leftUpperArmBone);
    this.leftUpperArmBone.add(this.leftElbowBone);
    this.leftElbowBone.add(this.leftForearmBone);
    this.leftForearmBone.add(this.leftWristBone);
    this.leftWristBone.add(this.leftHandBone);

    this.rightShoulderBone = new THREE.Bone();
    this.rightShoulderBone.position.set(0.24, 0.22, 0);
    this.rightUpperArmBone = new THREE.Bone();
    this.rightUpperArmBone.position.set(0.14, -0.02, 0);
    this.rightElbowBone = new THREE.Bone();
    this.rightElbowBone.position.set(0, -0.28, 0);
    this.rightForearmBone = new THREE.Bone();
    this.rightForearmBone.position.set(0, -0.02, 0);
    this.rightWristBone = new THREE.Bone();
    this.rightWristBone.position.set(0, -0.26, 0);
    this.rightHandBone = new THREE.Bone();
    this.rightHandBone.position.set(0, -0.02, 0);

    this.chestBone.add(this.rightShoulderBone);
    this.rightShoulderBone.add(this.rightUpperArmBone);
    this.rightUpperArmBone.add(this.rightElbowBone);
    this.rightElbowBone.add(this.rightForearmBone);
    this.rightForearmBone.add(this.rightWristBone);
    this.rightWristBone.add(this.rightHandBone);

    this.leftHipBone = new THREE.Bone();
    this.leftHipBone.position.set(-0.15, -0.04, 0);
    this.leftThighBone = new THREE.Bone();
    this.leftKneeBone = new THREE.Bone();
    this.leftKneeBone.position.set(0, -0.41, 0);
    this.leftShinBone = new THREE.Bone();
    this.leftShinBone.position.set(0, -0.02, 0);
    this.leftAnkleBone = new THREE.Bone();
    this.leftAnkleBone.position.set(0, -0.39, 0);
    this.leftFootBone = new THREE.Bone();
    this.leftFootBone.position.set(0, -0.02, 0);

    this.hipsBone.add(this.leftHipBone);
    this.leftHipBone.add(this.leftThighBone);
    this.leftThighBone.add(this.leftKneeBone);
    this.leftKneeBone.add(this.leftShinBone);
    this.leftShinBone.add(this.leftAnkleBone);
    this.leftAnkleBone.add(this.leftFootBone);

    this.rightHipBone = new THREE.Bone();
    this.rightHipBone.position.set(0.15, -0.04, 0);
    this.rightThighBone = new THREE.Bone();
    this.rightKneeBone = new THREE.Bone();
    this.rightKneeBone.position.set(0, -0.41, 0);
    this.rightShinBone = new THREE.Bone();
    this.rightShinBone.position.set(0, -0.02, 0);
    this.rightAnkleBone = new THREE.Bone();
    this.rightAnkleBone.position.set(0, -0.39, 0);
    this.rightFootBone = new THREE.Bone();
    this.rightFootBone.position.set(0, -0.02, 0);

    this.hipsBone.add(this.rightHipBone);
    this.rightHipBone.add(this.rightThighBone);
    this.rightThighBone.add(this.rightKneeBone);
    this.rightKneeBone.add(this.rightShinBone);
    this.rightShinBone.add(this.rightAnkleBone);
    this.rightAnkleBone.add(this.rightFootBone);

    this.root.add(this.hipsBone);

    const p = spec.palette;
    const jacketMat = new THREE.MeshStandardMaterial({
      color: p.jacket,
      roughness: 0.34,
      metalness: 0.25,
      bumpMap: SHARED_CLOTH_BUMP,
      bumpScale: 0.015,
    });
    this.baseJacketMat = jacketMat;

    const whiteStripeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f6fa,
      roughness: 0.28,
      metalness: 0.1,
    });
    const jointMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f19,
      roughness: 0.45,
      metalness: 0.35,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: p.pants,
      roughness: 0.52,
      metalness: 0.16,
      bumpMap: SHARED_CLOTH_BUMP,
      bumpScale: 0.02,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x1b2130,
      roughness: 0.3,
      metalness: 0.32,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: p.skin,
      roughness: 0.42,
      metalness: 0.06,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: p.hair,
      roughness: 0.28,
      metalness: 0.26,
    });
    this.baseHairMat = hairMat;

    const accentMat = new THREE.MeshStandardMaterial({
      color: p.accent,
      emissive: p.accent,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.32,
    });
    const weaponMat = new THREE.MeshStandardMaterial({
      color: p.weapon,
      metalness: 0.78,
      roughness: 0.18,
      emissive: p.accent,
      emissiveIntensity: 0.5,
    });

    const pelvisCore = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.21, 0.18, 16), pantsMat);
    const pelvisPlateFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.12), jacketMat);
    pelvisPlateFront.position.set(0, 0.02, 0.14);
    const pelvisPlateBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.12), jacketMat);
    pelvisPlateBack.position.set(0, 0.01, -0.14);
    pelvisCore.castShadow = true;
    this.hipsBone.add(pelvisCore, pelvisPlateFront, pelvisPlateBack);

    if (spec.id === "shiki") {
      const innerWhiteHem = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.275, 0.09, 18), whiteStripeMat);
      innerWhiteHem.position.set(0, -0.05, 0.02);

      const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.66, 0.055), jacketMat);
      flapL.position.set(-0.27, -0.28, -0.02);
      flapL.rotation.z = -0.2;
      flapL.castShadow = true;
      const flapLStripe = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.66, 0.068), whiteStripeMat);
      flapLStripe.position.set(-0.365, -0.28, -0.02);
      flapLStripe.rotation.z = -0.2;
      const flapLBottom = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.075), whiteStripeMat);
      flapLBottom.position.set(-0.33, -0.57, -0.01);
      flapLBottom.rotation.z = -0.28;
      const cordL = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 8), whiteStripeMat);
      cordL.position.set(-0.26, -0.55, 0.04);
      cordL.rotation.z = 0.22;

      const flapR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.66, 0.055), jacketMat);
      flapR.position.set(0.27, -0.28, -0.02);
      flapR.rotation.z = 0.2;
      flapR.castShadow = true;
      const flapRStripe = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.66, 0.068), whiteStripeMat);
      flapRStripe.position.set(0.365, -0.28, -0.02);
      flapRStripe.rotation.z = 0.2;
      const flapRBottom = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.075), whiteStripeMat);
      flapRBottom.position.set(0.33, -0.57, -0.01);
      flapRBottom.rotation.z = 0.28;
      const cordR = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 8), whiteStripeMat);
      cordR.position.set(0.26, -0.55, 0.04);
      cordR.rotation.z = -0.22;

      this.coatFlapL = flapL;
      this.coatFlapR = flapR;
      this.hipsBone.add(
        innerWhiteHem,
        flapL,
        flapLStripe,
        flapLBottom,
        cordL,
        flapR,
        flapRStripe,
        flapRBottom,
        cordR
      );
    } else {
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 16), accentMat);
      belt.position.y = 0.08;
      this.hipsBone.add(belt);
    }

    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.24, 16), jacketMat);
    abdomen.position.y = 0.11;
    abdomen.castShadow = true;
    this.spineBone.add(abdomen);

    const chestCore = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.26, 0.34, 18), jacketMat);
    chestCore.position.y = 0.13;
    chestCore.castShadow = true;
    const pecL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.12), jacketMat);
    pecL.position.set(-0.11, 0.16, 0.24);
    const pecR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.12), jacketMat);
    pecR.position.set(0.11, 0.16, 0.24);
    this.chestBone.add(chestCore, pecL, pecR);

    if (spec.id === "shiki") {
      const highCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.245, 0.21, 18), jacketMat);
      highCollar.position.y = 0.34;
      highCollar.castShadow = true;
      const collarTopBand = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.035, 18), whiteStripeMat);
      collarTopBand.position.y = 0.43;
      const collarBottomBand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 18), whiteStripeMat);
      collarBottomBand.position.y = 0.25;

      const stripeL1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.62, 0.04), whiteStripeMat);
      stripeL1.position.set(-0.072, 0.02, 0.31);
      const stripeL2 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.62, 0.04), whiteStripeMat);
      stripeL2.position.set(-0.105, 0.02, 0.305);
      const stripeR1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.62, 0.04), whiteStripeMat);
      stripeR1.position.set(0.072, 0.02, 0.31);
      const stripeR2 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.62, 0.04), whiteStripeMat);
      stripeR2.position.set(0.105, 0.02, 0.305);

      this.chestBone.add(
        highCollar,
        collarTopBand,
        collarBottomBand,
        stripeL1,
        stripeL2,
        stripeR1,
        stripeR2
      );
    } else {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.13, 14), accentMat);
      collar.position.y = 0.3;
      this.chestBone.add(collar);
    }

    const neckCol = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.098, 0.14, 14), skinMat);
    neckCol.position.y = 0.06;
    const neckJoint = new THREE.Mesh(new THREE.SphereGeometry(0.086, 12, 12), skinMat);
    neckJoint.position.y = 0.12;
    this.neckBone.add(neckCol, neckJoint);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.36), skinMat);
    skull.position.set(0, 0.18, 0);
    skull.castShadow = true;

    const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.18), skinMat);
    cheekL.position.set(-0.12, 0.11, 0.11);
    const cheekR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.18), skinMat);
    cheekR.position.set(0.12, 0.11, 0.11);

    const chin = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.18), skinMat);
    chin.position.set(0, 0.02, 0.11);

    const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.085, 0.065), skinMat);
    noseBridge.position.set(0, 0.14, 0.205);

    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.075), skinMat);
    earL.position.set(-0.2, 0.15, -0.01);
    const earR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.075), skinMat);
    earR.position.set(0.2, 0.15, -0.01);

    const eyeMat = new THREE.MeshBasicMaterial({ color: spec.id === "shiki" ? 0x1e293b : p.accent });
    const browMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.036, 0.035), eyeMat);
    eyeL.position.set(-0.082, 0.165, 0.192);
    eyeL.rotation.z = -0.15;
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.036, 0.035), eyeMat);
    eyeR.position.set(0.082, 0.165, 0.192);
    eyeR.rotation.z = 0.15;

    const browL = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.024, 0.04), browMat);
    browL.position.set(-0.082, 0.202, 0.198);
    browL.rotation.z = -0.24;
    const browR = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.024, 0.04), browMat);
    browR.position.set(0.082, 0.202, 0.198);
    browR.rotation.z = 0.24;

    this.headBone.add(skull, cheekL, cheekR, chin, noseBridge, earL, earR, eyeL, eyeR, browL, browR);

    if (spec.id === "shiki") {
      const grin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.026, 0.036), browMat);
      grin.position.set(0, 0.075, 0.198);
      grin.rotation.z = 0.08;
      this.headBone.add(grin);
    }

    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.16, 0.42), hairMat);
    hairTop.position.set(0, 0.34, -0.01);
    hairTop.castShadow = true;
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.28, 0.14), hairMat);
    hairBack.position.set(0, 0.2, -0.16);
    hairBack.castShadow = true;
    this.headBone.add(hairTop, hairBack);

    if (spec.id === "shiki") {
      for (let i = -4; i <= 4; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.26, 6), hairMat);
        spike.position.set(i * 0.062, 0.38, 0.14);
        spike.rotation.set(0.58, 0, -i * 0.18);
        spike.castShadow = true;
        this.headBone.add(spike);
      }
      for (let j = -2; j <= 2; j++) {
        const sideSpike = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.23, 6), hairMat);
        sideSpike.position.set(j * 0.11, 0.28, -0.16);
        sideSpike.rotation.set(-0.48, 0, -j * 0.25);
        this.headBone.add(sideSpike);
      }
      const ahoge = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 16, Math.PI * 1.15), hairMat);
      ahoge.position.set(-0.02, 0.51, 0.04);
      ahoge.rotation.set(0.1, 0.2, 0.65);
      this.ahogeMesh = ahoge;
      this.headBone.add(ahoge);
    } else if (spec.id === "mudano") {
      const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.1), hairMat);
      fringe.position.set(0, 0.27, 0.18);
      this.headBone.add(fringe);
    } else if (spec.id === "jin") {
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.14, 0.14), jointMat);
      mask.position.set(0, 0.085, 0.15);
      const pony = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.44, 6), hairMat);
      pony.position.set(0, 0.28, -0.25);
      pony.rotation.x = -0.9;
      this.headBone.add(mask, pony);
    } else if (spec.id === "homare") {
      const bunL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), hairMat);
      bunL.position.set(-0.25, 0.28, 0.02);
      const bunR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), hairMat);
      bunR.position.set(0.25, 0.28, 0.02);
      this.headBone.add(bunL, bunR);
    }

    // 炎鬼状態：逆立つ炎髪クレスト
    this.oniHairCrest = new THREE.Group();
    this.oniHairCrest.visible = false;
    const flameHairMat = new THREE.MeshStandardMaterial({
      color: 0xff5a1f,
      emissive: 0xff2a00,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    for (let k = -3; k <= 3; k++) {
      const crestSpike = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.4, 6), flameHairMat);
      crestSpike.position.set(k * 0.075, 0.49, -0.03);
      crestSpike.rotation.set(-0.22, 0, -k * 0.22);
      this.oniHairCrest.add(crestSpike);
    }
    this.headBone.add(this.oniHairCrest);

    // 暴走状態：鋭く反り返る鬼のツノ（画像のような凶暴な角）[cite: 1]
    this.oniHorns = new THREE.Group();
    this.oniHorns.visible = false;
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0x3b040c,
      emissive: 0xd90429,
      emissiveIntensity: 1.45,
      roughness: 0.22,
      metalness: 0.45,
    });
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.48, 7), hornMat);
    hornL.position.set(-0.16, 0.46, 0.05);
    hornL.rotation.set(0.32, 0, 0.52);
    const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.48, 7), hornMat);
    hornR.position.set(0.16, 0.46, 0.05);
    hornR.rotation.set(0.32, 0, -0.52);
    this.oniHorns.add(hornL, hornR);
    this.headBone.add(this.oniHorns);

    // 炎鬼＆暴走時の周囲炎オーラ群
    this.flameAuraGroup = new THREE.Group();
    this.flameAuraGroup.visible = false;
    const flameConeMat = new THREE.MeshBasicMaterial({
      color: 0xff4500,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    for (let f = 0; f < 8; f++) {
      const ang = (f / 8) * Math.PI * 2;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 6), flameConeMat);
      flame.position.set(Math.cos(ang) * 0.65, 0.95, Math.sin(ang) * 0.65);
      flame.rotation.z = -Math.cos(ang) * 0.18;
      flame.rotation.x = Math.sin(ang) * 0.18;
      this.flameAuraGroup.add(flame);
    }
    this.root.add(this.flameAuraGroup);

    // 暴走状態：画像のようなガトリング・ライフル・ショットガン・ミサイル弾が黒オーラで浮遊展開する重火器群[cite: 1]
    this.rampageArsenalGroup = new THREE.Group();
    this.rampageArsenalGroup.visible = false;
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1e242e,
      metalness: 0.85,
      roughness: 0.25,
    });
    const tendrilMat = new THREE.MeshBasicMaterial({
      color: 0x140509,
      transparent: true,
      opacity: 0.9,
    });
    const muzzleGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff1e38,
    });

    const gunConfigs = [
      { pos: [-1.15, 1.85, 0.15], rot: [0, 0.15, 0.22], kind: "gatling" },
      { pos: [1.15, 1.85, 0.15], rot: [0, -0.15, -0.22], kind: "gatling" },
      { pos: [-1.35, 1.25, -0.1], rot: [0.05, 0.2, 0.1], kind: "rifle" },
      { pos: [1.35, 1.25, -0.1], rot: [0.05, -0.2, -0.1], kind: "rifle" },
      { pos: [0.0, 2.35, -0.25], rot: [-0.25, 0, 0], kind: "missile" },
    ];

    gunConfigs.forEach((cfg, idx) => {
      const node = new THREE.Group();
      node.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      node.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);

      const tendril = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 16), tendrilMat);
      tendril.position.set(0, 0, -0.25);
      node.add(tendril);

      if (cfg.kind === "gatling") {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.42, 10), darkMetalMat);
        body.rotation.x = Math.PI / 2;
        node.add(body);
        for (let b = 0; b < 6; b++) {
          const ba = (b / 6) * Math.PI * 2;
          const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 8), darkMetalMat);
          barrel.rotation.x = Math.PI / 2;
          barrel.position.set(Math.cos(ba) * 0.075, Math.sin(ba) * 0.075, 0.42);
          node.add(barrel);
        }
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), muzzleGlowMat);
        tip.position.set(0, 0, 0.78);
        node.add(tip);
      } else if (cfg.kind === "rifle") {
        const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.68), darkMetalMat);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.65, 8), darkMetalMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.02, 0.6);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), muzzleGlowMat);
        tip.position.set(0, 0.02, 0.94);
        node.add(receiver, barrel, tip);
      } else {
        const warhead = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.15, 12), darkMetalMat);
        warhead.rotation.x = Math.PI / 2;
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.35, 12), muzzleGlowMat);
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, 0, 0.74);
        node.add(warhead, nose);
      }

      node.userData = { baseX: cfg.pos[0], baseY: cfg.pos[1], baseZ: cfg.pos[2], phase: idx * 1.1 };
      this.rampageArsenalGroup.add(node);
      this.rampageGunNodes.push(node);
    });
    this.root.add(this.rampageArsenalGroup);

    const lShoulderCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), jacketMat);
    lShoulderCap.castShadow = true;
    this.leftShoulderBone.add(lShoulderCap);

    const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.27, 0.15), jacketMat);
    lUpper.position.y = -0.14;
    lUpper.castShadow = true;
    const lSleeveStripe = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.26, 0.04), whiteStripeMat);
    lSleeveStripe.position.set(-0.08, -0.14, 0);
    this.leftUpperArmBone.add(lUpper, lSleeveStripe);

    const lElbowJoint = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.135, 0.135), jointMat);
    this.leftElbowBone.add(lElbowJoint);

    const lFore = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.25, 0.135), jacketMat);
    lFore.position.y = -0.13;
    lFore.castShadow = true;
    const lForeStripe = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.036), whiteStripeMat);
    lForeStripe.position.set(-0.072, -0.13, 0);
    const lCuff = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.07, 0.145),
      spec.id === "shiki" ? whiteStripeMat : accentMat
    );
    lCuff.position.y = -0.24;
    this.leftForearmBone.add(lFore, lForeStripe, lCuff);

    const lWristJoint = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.1), skinMat);
    this.leftWristBone.add(lWristJoint);

    const lPalm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.08), skinMat);
    lPalm.position.y = -0.05;
    const lFingers = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.055, 0.075), skinMat);
    lFingers.position.set(0, -0.11, 0.01);
    this.leftHandBone.add(lPalm, lFingers);

    const rShoulderCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), jacketMat);
    rShoulderCap.castShadow = true;
    this.rightShoulderBone.add(rShoulderCap);

    const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.27, 0.15), jacketMat);
    rUpper.position.y = -0.14;
    rUpper.castShadow = true;
    const rSleeveStripe = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.26, 0.04), whiteStripeMat);
    rSleeveStripe.position.set(0.08, -0.14, 0);
    this.rightUpperArmBone.add(rUpper, rSleeveStripe);

    const rElbowJoint = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.135, 0.135), jointMat);
    this.rightElbowBone.add(rElbowJoint);

    const rFore = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.25, 0.135), jacketMat);
    rFore.position.y = -0.13;
    rFore.castShadow = true;
    const rForeStripe = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.036), whiteStripeMat);
    rForeStripe.position.set(0.072, -0.13, 0);
    const rCuff = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.07, 0.145),
      spec.id === "shiki" ? whiteStripeMat : accentMat
    );
    rCuff.position.y = -0.24;
    this.rightForearmBone.add(rFore, rForeStripe, rCuff);

    const rWristJoint = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.1), skinMat);
    this.rightWristBone.add(rWristJoint);

    const rPalm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.08), skinMat);
    rPalm.position.y = -0.05;
    const indexFinger = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.09), skinMat);
    indexFinger.position.set(0, -0.065, 0.075);
    this.weaponGroup.position.set(0, -0.06, 0.06);
    this.rightHandBone.add(rPalm, indexFinger, this.weaponGroup);
    this.buildWeapon(spec, weaponMat, accentMat);

    const lThigh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.39, 0.21), pantsMat);
    lThigh.position.y = -0.2;
    lThigh.castShadow = true;
    this.leftThighBone.add(lThigh);

    const lKnee = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.2), jointMat);
    this.leftKneeBone.add(lKnee);

    const lShin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.37, 0.19), pantsMat);
    lShin.position.y = -0.19;
    lShin.castShadow = true;
    this.leftShinBone.add(lShin);

    const lAnkle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.18), jointMat);
    this.leftAnkleBone.add(lAnkle);

    const lBootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.14, 0.24), bootMat);
    lBootUpper.position.set(0, -0.04, 0.02);
    lBootUpper.castShadow = true;
    const lBootToe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.15), bootMat);
    lBootToe.position.set(0, -0.06, 0.16);
    lBootToe.castShadow = true;
    const lSole = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.036, 0.34), whiteStripeMat);
    lSole.position.set(0, -0.125, 0.06);
    const lLace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.045), whiteStripeMat);
    lLace.position.set(0, -0.025, 0.145);
    this.leftFootBone.add(lBootUpper, lBootToe, lSole, lLace);

    const rThigh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.39, 0.21), pantsMat);
    rThigh.position.y = -0.2;
    rThigh.castShadow = true;
    this.rightThighBone.add(rThigh);

    const rKnee = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.2), jointMat);
    this.rightKneeBone.add(rKnee);

    const rShin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.37, 0.19), pantsMat);
    rShin.position.y = -0.19;
    rShin.castShadow = true;
    this.rightShinBone.add(rShin);

    const rAnkle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.18), jointMat);
    this.rightAnkleBone.add(rAnkle);

    const rBootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.14, 0.24), bootMat);
    rBootUpper.position.set(0, -0.04, 0.02);
    rBootUpper.castShadow = true;
    const rBootToe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.15), bootMat);
    rBootToe.position.set(0, -0.06, 0.16);
    rBootToe.castShadow = true;
    const rSole = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.036, 0.34), whiteStripeMat);
    rSole.position.set(0, -0.125, 0.06);
    const rLace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.045), whiteStripeMat);
    rLace.position.set(0, -0.025, 0.145);
    this.rightFootBone.add(rBootUpper, rBootToe, rSole, rLace);

    this.slashArc = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.65, 32, 1, -Math.PI * 0.45, Math.PI * 0.9),
      new THREE.MeshBasicMaterial({ color: p.accent, side: THREE.DoubleSide, transparent: true, opacity: 0 })
    );
    this.slashArc.rotation.x = -Math.PI / 2;
    this.slashArc.position.set(0, 1.28, 0.72);
    this.root.add(this.slashArc);

    this.guardShield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.88, 1.95, 24, 1, true, -0.75, 1.5),
      new THREE.MeshBasicMaterial({ color: p.accent, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    this.guardShield.position.set(0, 1.05, 0.25);
    this.root.add(this.guardShield);

    this.auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.048, 12, 36),
      new THREE.MeshBasicMaterial({ color: p.aura, transparent: true, opacity: 0 })
    );
    this.auraRing.rotation.x = Math.PI / 2;
    this.auraRing.position.y = 1.05;
    this.root.add(this.auraRing);

    this.auraOuterRing = new THREE.Mesh(
      new THREE.RingGeometry(0.98, 1.28, 36),
      new THREE.MeshBasicMaterial({ color: p.aura, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    this.auraOuterRing.rotation.x = -Math.PI / 2;
    this.auraOuterRing.position.y = 0.04;
    this.root.add(this.auraOuterRing);

    this.auraPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.88, 2.8, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: p.aura, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    this.auraPillar.position.y = 1.4;
    this.root.add(this.auraPillar);

    this.root.scale.setScalar(spec.scale);
  }

  private buildWeapon(spec: CharacterSpec, weaponMat: THREE.Material, accentMat: THREE.Material): void {
    if (spec.weaponKind === "gun_burst") {
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.44), weaponMat);
      receiver.position.set(0, 0.03, 0.2);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.56, 12), accentMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.05, 0.52);
      this.weaponGroup.add(receiver, barrel);
    } else if (spec.weaponKind === "umbrella_rain") {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.25, 10), weaponMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, 0.52);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.32, 16, 1, true), accentMat);
      canopy.rotation.x = Math.PI / 2;
      canopy.position.set(0, 0, 1.04);
      this.weaponGroup.add(shaft, canopy);
    } else if (spec.weaponKind === "cutter_blades") {
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.12, 0.88), weaponMat);
      blade1.position.set(0, 0, 0.42);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.085, 0.66), accentMat);
      blade2.position.set(0, 0.14, 0.32);
      this.weaponGroup.add(blade1, blade2);
    } else {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 1.05, 12), weaponMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, 0.44);
      const maul = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.48), accentMat);
      maul.position.set(0, 0, 0.92);
      this.weaponGroup.add(shaft, maul);
    }
  }

  private computeTargetPose(state: ActionState, dt: number, stateTime: number, rushStep = 1): PoseTarget {
    const breath = Math.sin(stateTime * 4.2);
    const pose: PoseTarget = {
      hipY: 0.94 + breath * 0.024,
      hipRx: 0,
      spineRx: 0.06 + breath * 0.02,
      chestRx: 0.05 - breath * 0.02,
      chestRy: 0,
      neckRx: -0.03,
      headRx: 0,
      lShoulderRz: 0,
      lUpperRx: 0.22,
      lUpperRz: -0.2,
      lElbowRx: -0.58 - breath * 0.04,
      lWristRx: -0.14,
      rShoulderRz: 0,
      rUpperRx: -0.36 + breath * 0.05,
      rUpperRz: 0.22,
      rElbowRx: -0.82 + breath * 0.06,
      rWristRx: -0.12,
      lThighRx: -0.12,
      lThighRz: -0.06,
      lKneeRx: 0.26,
      lAnkleRx: -0.14,
      rThighRx: 0.14,
      rThighRz: 0.06,
      rKneeRx: 0.24,
      rAnkleRx: -0.3,
      coatRx: 0.05,
      ahogeRz: 0.65 + Math.sin(stateTime * 8.5) * 0.18,
    };

    if (state === "finish_anim") {
      const p = Math.min(1, stateTime / 0.45);
      const windup = p < 0.45 ? p / 0.45 : 1;
      const blast = p >= 0.45 ? (p - 0.45) / 0.55 : 0;
      const shake = Math.sin(stateTime * 38) * 0.06;

      pose.hipY = 0.88 - windup * 0.12 + blast * 0.14;
      pose.hipRx = -windup * 0.24 + blast * 0.34;
      pose.spineRx = -windup * 0.32 + blast * 0.44 + shake;
      pose.chestRx = -windup * 0.22 + blast * 0.28;
      pose.chestRy = -windup * 0.45 + blast * 0.58;
      pose.neckRx = -0.18;
      pose.headRx = -0.22 + blast * 0.18;

      pose.rUpperRx = -0.55 - windup * 1.15 - blast * 0.25;
      pose.rElbowRx = -1.25 + blast * 1.12;
      pose.rWristRx = -0.25 + blast * 0.42;

      pose.lUpperRx = -0.4 - windup * 0.95 - blast * 0.35;
      pose.lUpperRz = -0.35;
      pose.lElbowRx = -1.15 + blast * 0.98;
      pose.lWristRx = 0.2;

      pose.lThighRx = -0.35 - blast * 0.52;
      pose.lKneeRx = 0.45 + blast * 0.65;
      pose.lAnkleRx = -0.25;

      pose.rThighRx = 0.32 + blast * 0.45;
      pose.rKneeRx = 0.38 + blast * 0.42;
      pose.rAnkleRx = -0.38;

      pose.coatRx = -0.45 - blast * 0.45;
    } else if (state === "awaken_anim") {
      const p = Math.min(1, stateTime / 1.15);
      const lift = Math.sin(p * Math.PI);
      pose.hipY = 0.94 + lift * 0.18;
      pose.spineRx = -0.28 * lift;
      pose.chestRx = -0.35 * lift;
      pose.neckRx = -0.2;
      pose.headRx = -0.45 * lift;
      pose.lUpperRx = -2.2 * lift;
      pose.lUpperRz = -0.75 * lift;
      pose.lElbowRx = -0.35;
      pose.rUpperRx = -2.2 * lift;
      pose.rUpperRz = 0.75 * lift;
      pose.rElbowRx = -0.35;
      pose.coatRx = -0.45 * lift;
    } else if (state === "special_attack") {
      const recoil = Math.sin(stateTime * 42) * 0.08;
      pose.spineRx = 0.22 + recoil;
      pose.chestRy = recoil * 1.4;
      pose.rUpperRx = -1.48 + recoil * 0.8;
      pose.rElbowRx = -0.15;
      pose.lUpperRx = -1.35 - recoil * 0.8;
      pose.lElbowRx = -0.22;
      pose.lThighRx = -0.58;
      pose.lKneeRx = 0.72;
      pose.rThighRx = 0.46;
      pose.rKneeRx = 0.34;
      pose.coatRx = -0.55;
    } else if (state === "jump") {
      pose.spineRx = -0.14;
      pose.lThighRx = -0.82;
      pose.lKneeRx = 1.08;
      pose.lAnkleRx = -0.36;
      pose.rThighRx = 0.38;
      pose.rKneeRx = 0.65;
      pose.lUpperRx = -0.88;
      pose.lUpperRz = -0.45;
      pose.lElbowRx = -0.62;
      pose.rUpperRx = -1.12;
      pose.rUpperRz = 0.35;
      pose.rElbowRx = -0.52;
      pose.coatRx = -0.32;
    } else if (state === "sprint") {
      this.walkPhase += dt * 21;
      const s = Math.sin(this.walkPhase);
      const c = Math.cos(this.walkPhase);
      pose.hipY = 0.91 + Math.abs(c) * 0.085;
      pose.spineRx = 0.36;
      pose.chestRx = 0.18;
      pose.chestRy = s * 0.2;
      pose.neckRx = -0.18;
      pose.headRx = -0.22;
      pose.lThighRx = s * 0.98;
      pose.lKneeRx = Math.max(0.2, -c * 1.15);
      pose.lAnkleRx = -0.26 * Math.max(0, s);
      pose.rThighRx = -s * 0.98;
      pose.rKneeRx = Math.max(0.2, c * 1.15);
      pose.rAnkleRx = -0.26 * Math.max(0, -s);
      pose.lUpperRx = -s * 0.88;
      pose.lElbowRx = -0.85;
      pose.rUpperRx = s * 0.88 - 0.3;
      pose.rElbowRx = -0.95;
      pose.coatRx = -0.58;
    } else if (state === "move") {
      this.walkPhase += dt * 15.5;
      const s = Math.sin(this.walkPhase);
      const c = Math.cos(this.walkPhase);
      pose.hipY = 0.93 + Math.abs(c) * 0.068;
      pose.spineRx = 0.18;
      pose.chestRy = s * 0.15;
      pose.neckRx = -0.08;
      pose.lThighRx = s * 0.84;
      pose.lKneeRx = Math.max(0.14, -c * 0.95);
      pose.lAnkleRx = -0.2 * Math.max(0, s);
      pose.rThighRx = -s * 0.84;
      pose.rKneeRx = Math.max(0.14, c * 0.95);
      pose.rAnkleRx = -0.2 * Math.max(0, -s);
      pose.lUpperRx = -s * 0.7;
      pose.lElbowRx = -0.65;
      pose.rUpperRx = s * 0.6 - 0.35;
      pose.rElbowRx = -0.82;
      pose.coatRx = -0.3 - Math.abs(s) * 0.25;
    } else if (state === "light_attack") {
      const p = Math.min(1, stateTime / 0.19);
      const thrust = Math.sin(p * Math.PI);
      const dirSign = rushStep === 2 ? -1 : 1;
      pose.spineRx = 0.24 * thrust;
      pose.chestRy = -0.38 * thrust * dirSign;
      pose.rUpperRx = -1.58 * thrust - 0.2;
      pose.rElbowRx = -0.2 * thrust - 0.35;
      pose.rWristRx = 0.16 * thrust;
      pose.lUpperRx = 0.45 * thrust;
      pose.lElbowRx = -0.85;
      if (rushStep === 3) {
        pose.rUpperRx = -1.85 * thrust;
        pose.hipY = 0.94 + thrust * 0.12;
      }
      pose.coatRx = -0.38 * thrust;
    } else if (state === "heavy_attack") {
      const p = Math.min(1, stateTime / 0.36);
      const swing = p < 0.32 ? -(p / 0.32) * 1.35 : -1.35 + ((p - 0.32) / 0.68) * 2.55;
      pose.spineRx = swing * 0.32;
      pose.chestRy = swing * 0.28;
      pose.rUpperRx = swing;
      pose.rElbowRx = -0.22;
      pose.rWristRx = 0.18;
      pose.coatRx = -0.45;
    } else if (state === "dodge") {
      pose.hipY = 0.72;
      pose.spineRx = 0.62;
      pose.chestRx = 0.24;
      pose.lThighRx = -0.72;
      pose.lKneeRx = 0.85;
      pose.rThighRx = 0.48;
      pose.rKneeRx = 0.55;
      pose.coatRx = -0.62;
    } else if (state === "guard") {
      pose.spineRx = -0.08;
      pose.lUpperRx = -1.15;
      pose.lElbowRx = -1.25;
      pose.rUpperRx = -1.1;
      pose.rElbowRx = -1.25;
    } else if (state === "hitstun") {
      pose.spineRx = -0.38;
      pose.chestRx = -0.26;
      pose.neckRx = -0.18;
      pose.headRx = -0.32;
      pose.lElbowRx = -0.95;
      pose.rElbowRx = -0.95;
    } else if (state === "ko") {
      pose.hipY = 0.3;
      pose.hipRx = -Math.PI / 2.15;
      pose.lKneeRx = 0.45;
      pose.rKneeRx = 0.35;
    }

    return pose;
  }

  public updatePose(
    state: ActionState,
    dt: number,
    stateTime: number,
    isAwakened: boolean,
    rushStep = 1,
    isEnki = false,
    isRampage = false
  ): void {
    const scaleBoost = isRampage ? 1.14 : isEnki ? 1.06 : isAwakened ? 1.0 : 0;
    const targetScale = (isAwakened ? this.spec.awakenedScale : this.spec.scale) + scaleBoost * 0.12;
    const curScale = this.root.scale.x;
    this.root.scale.setScalar(curScale + (targetScale - curScale) * Math.min(1, dt * 13));

    if (isRampage) {
      this.baseHairMat.color.setHex(0x660714);
      this.baseHairMat.emissive.setHex(0xff0022);
      this.baseHairMat.emissiveIntensity = 1.3;
      this.baseJacketMat.color.setHex(0x28050b);
      this.oniHairCrest.visible = true;
      this.oniHorns.visible = true;
      this.flameAuraGroup.visible = true;
      this.rampageArsenalGroup.visible = true;
    } else if (isEnki) {
      this.baseHairMat.color.setHex(0xff5e1a);
      this.baseHairMat.emissive.setHex(0xff3b00);
      this.baseHairMat.emissiveIntensity = 1.05;
      this.baseJacketMat.color.setHex(this.spec.palette.jacket);
      this.oniHairCrest.visible = true;
      this.oniHorns.visible = false;
      this.flameAuraGroup.visible = true;
      this.rampageArsenalGroup.visible = false;
    } else {
      this.baseHairMat.color.setHex(this.spec.palette.hair);
      this.baseHairMat.emissive.setHex(0x000000);
      this.baseHairMat.emissiveIntensity = 0;
      this.baseJacketMat.color.setHex(this.spec.palette.jacket);
      this.oniHairCrest.visible = false;
      this.oniHorns.visible = false;
      this.flameAuraGroup.visible = false;
      this.rampageArsenalGroup.visible = false;
    }

    if (this.flameAuraGroup.visible) {
      this.flameAuraGroup.rotation.y += dt * (isRampage ? 7.8 : 4.2);
      this.flameAuraGroup.children.forEach((child, idx) => {
        const pulse = 0.85 + Math.sin(stateTime * 16 + idx) * 0.35;
        child.scale.set(1, pulse, 1);
      });
    }

    if (this.rampageArsenalGroup.visible) {
      const firingKick = state === "special_attack" ? Math.sin(stateTime * 55) * 0.14 : 0;
      this.rampageGunNodes.forEach((node) => {
        const ud = node.userData as { baseX: number; baseY: number; baseZ: number; phase: number };
        node.position.x = ud.baseX + Math.sin(stateTime * 6 + ud.phase) * 0.08;
        node.position.y = ud.baseY + Math.cos(stateTime * 7 + ud.phase) * 0.08;
        node.position.z = ud.baseZ - firingKick;
      });
    }

    const auraColor = isRampage ? 0xff002b : isEnki ? 0xff5500 : this.spec.palette.aura;
    const ringMat = this.auraRing.material as THREE.MeshBasicMaterial;
    const outerMat = this.auraOuterRing.material as THREE.MeshBasicMaterial;
    const pillarMat = this.auraPillar.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(auraColor);
    outerMat.color.setHex(auraColor);
    pillarMat.color.setHex(auraColor);

    const hasAnyAura = isAwakened || isEnki || isRampage;
    ringMat.opacity = hasAnyAura ? 0.9 + Math.sin(stateTime * 12) * 0.1 : 0;
    outerMat.opacity = hasAnyAura ? 0.62 + Math.cos(stateTime * 10) * 0.14 : 0;
    pillarMat.opacity = hasAnyAura ? (isRampage ? 0.45 : 0.28) + Math.sin(stateTime * 11) * 0.08 : 0;
    this.auraRing.rotation.z += dt * (hasAnyAura ? 6.2 : 0.8);
    this.auraOuterRing.rotation.z -= dt * 3.0;

    const arcMat = this.slashArc.material as THREE.MeshBasicMaterial;
    arcMat.color.setHex(isRampage ? 0xff1e38 : isEnki ? 0xff6a00 : this.spec.palette.accent);
    arcMat.opacity = 0;
    this.slashArc.scale.setScalar(1);
    if (state === "light_attack") {
      const p = Math.min(1, stateTime / 0.19);
      arcMat.opacity = Math.sin(p * Math.PI) * 0.92;
      this.slashArc.rotation.z = (p - 0.5) * 1.6 * (rushStep === 2 ? -1 : 1);
      if (rushStep === 3) this.slashArc.scale.setScalar(1.35);
    } else if (state === "heavy_attack") {
      const p = Math.min(1, stateTime / 0.36);
      if (p >= 0.32) {
        arcMat.opacity = Math.sin(((p - 0.32) / 0.68) * Math.PI) * 0.96;
        this.slashArc.scale.setScalar(1.55);
      }
    } else if (state === "special_attack" || state === "finish_anim") {
      const p = Math.min(1, stateTime / 0.52);
      arcMat.opacity = Math.sin(p * Math.PI) * 0.98;
      this.slashArc.scale.setScalar(2.15);
    }

    const shieldMat = this.guardShield.material as THREE.MeshBasicMaterial;
    shieldMat.opacity = state === "guard" ? 0.38 + Math.sin(stateTime * 14) * 0.08 : 0;

    const t = this.computeTargetPose(state, dt, stateTime, rushStep);
    const blend = Math.min(1, dt * 24);

    this.hipsBone.position.y += (t.hipY - this.hipsBone.position.y) * blend;
    this.hipsBone.rotation.x += (t.hipRx - this.hipsBone.rotation.x) * blend;
    this.spineBone.rotation.x += (t.spineRx - this.spineBone.rotation.x) * blend;
    this.chestBone.rotation.x += (t.chestRx - this.chestBone.rotation.x) * blend;
    this.chestBone.rotation.y += (t.chestRy - this.chestBone.rotation.y) * blend;
    this.neckBone.rotation.x += (t.neckRx - this.neckBone.rotation.x) * blend;
    this.headBone.rotation.x += (t.headRx - this.headBone.rotation.x) * blend;

    this.leftShoulderBone.rotation.z += (t.lShoulderRz - this.leftShoulderBone.rotation.z) * blend;
    this.leftUpperArmBone.rotation.x += (t.lUpperRx - this.leftUpperArmBone.rotation.x) * blend;
    this.leftUpperArmBone.rotation.z += (t.lUpperRz - this.leftUpperArmBone.rotation.z) * blend;
    this.leftElbowBone.rotation.x += (t.lElbowRx - this.leftElbowBone.rotation.x) * blend;
    this.leftWristBone.rotation.x += (t.lWristRx - this.leftWristBone.rotation.x) * blend;

    this.rightShoulderBone.rotation.z += (t.rShoulderRz - this.rightShoulderBone.rotation.z) * blend;
    this.rightUpperArmBone.rotation.x += (t.rUpperRx - this.rightUpperArmBone.rotation.x) * blend;
    this.rightUpperArmBone.rotation.z += (t.rUpperRz - this.rightUpperArmBone.rotation.z) * blend;
    this.rightElbowBone.rotation.x += (t.rElbowRx - this.rightElbowBone.rotation.x) * blend;
    this.rightWristBone.rotation.x += (t.rWristRx - this.rightWristBone.rotation.x) * blend;

    this.leftThighBone.rotation.x += (t.lThighRx - this.leftThighBone.rotation.x) * blend;
    this.leftThighBone.rotation.z += (t.lThighRz - this.leftThighBone.rotation.z) * blend;
    this.leftKneeBone.rotation.x += (t.lKneeRx - this.leftKneeBone.rotation.x) * blend;
    this.leftAnkleBone.rotation.x += (t.lAnkleRx - this.leftAnkleBone.rotation.x) * blend;

    this.rightThighBone.rotation.x += (t.rThighRx - this.rightThighBone.rotation.x) * blend;
    this.rightThighBone.rotation.z += (t.rThighRz - this.rightThighBone.rotation.z) * blend;
    this.rightKneeBone.rotation.x += (t.rKneeRx - this.rightKneeBone.rotation.x) * blend;
    this.rightAnkleBone.rotation.x += (t.rAnkleRx - this.rightAnkleBone.rotation.x) * blend;

    if (this.coatFlapL && this.coatFlapR) {
      this.coatFlapL.rotation.x += (t.coatRx - this.coatFlapL.rotation.x) * blend;
      this.coatFlapR.rotation.x += (t.coatRx - this.coatFlapR.rotation.x) * blend;
    }
    if (this.ahogeMesh) {
      this.ahogeMesh.rotation.z += (t.ahogeRz - this.ahogeMesh.rotation.z) * blend;
    }

    if (state === "finish_anim") {
      const pulse = Math.sin(Math.min(1, stateTime / 0.45) * Math.PI);
      ringMat.opacity = 1;
      outerMat.opacity = 0.95;
      pillarMat.opacity = 0.65 * pulse;
      this.auraRing.scale.setScalar(1 + pulse * 0.9);
      this.auraOuterRing.scale.setScalar(1 + pulse * 1.25);
    } else if (state === "awaken_anim") {
      const lift = Math.sin(Math.min(1, stateTime / 1.15) * Math.PI);
      ringMat.opacity = 0.95;
      pillarMat.opacity = 0.45 * lift;
    }
  }
}
