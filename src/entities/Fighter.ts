import { HumanoidRig } from "./HumanoidRig";
export interface RigPalette { jacket: number; pants: number; skin: number; hair: number; accent: number; weapon: number; }
export type ActionState = "idle" | "move" | "jump" | "dodge" | "light_attack" | "heavy_attack" | "guard" | "hitstun" | "ko";
import * as THREE from "three";
export interface AttackHitboxResult { hit: boolean; damage: number; knockback: number; isHeavy: boolean; hitPoint: THREE.Vector3; }
export class Fighter {
public readonly name: string;
public readonly rig: HumanoidRig;
public readonly position = new THREE.Vector3();
public readonly velocity = new THREE.Vector3();
public yaw = 0;
public hp: number;
public readonly maxHp: number;
public state: ActionState = "idle";
private stateTimer = 0;
private stateDuration = 0;
private hasDealtDamage = false;
private comboStep = 0;
private comboResetTimer = 0;
constructor(name: string, startPos: THREE.Vector3, startYaw: number, maxHp: number, palette: RigPalette) {
this.name = name; this.position.copy(startPos); this.yaw = startYaw; this.maxHp = maxHp; this.hp = maxHp;
this.rig = new HumanoidRig((typeof palette !== "undefined" ? palette : {}) as never); this.rig.root.position.copy(this.position); this.rig.root.rotation.y = this.yaw;
}
public isGrounded(): boolean { return this.position.y <= 0.001 && this.velocity.y <= 0; }
public getForwardVector(): THREE.Vector3 { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize(); }
public faceTowards(t: THREE.Vector3, speed = 12, dt = 0.016): void {
const dx = t.x - this.position.x, dz = t.z - this.position.z;
if (dx * dx + dz * dz < 0.0001) return;
const desired = Math.atan2(dx, dz);
const diff = Math.atan2(Math.sin(desired - this.yaw), Math.cos(desired - this.yaw));
this.yaw += diff * Math.min(1, speed * dt);
}
public startMove(dirX: number, dirZ: number, speed: number, dt: number): void {
if (["ko", "hitstun", "dodge", "light_attack", "heavy_attack"].includes(this.state)) return;
const len = Math.hypot(dirX, dirZ);
if (len > 0.01 && this.state !== "guard") {
  const nx = dirX / len, nz = dirZ / len;
  this.velocity.x = nx * speed; this.velocity.z = nz * speed;
  const desired = Math.atan2(nx, nz);
  const diff = Math.atan2(Math.sin(desired - this.yaw), Math.cos(desired - this.yaw));
  this.yaw += diff * Math.min(1, 16 * dt);
  if (this.isGrounded() && this.state !== "jump") this.state = "move";
} else {
  this.velocity.x *= Math.pow(0.001, dt); this.velocity.z *= Math.pow(0.001, dt);
  if (this.isGrounded() && this.state === "move") this.state = "idle";
}
}
public setGuard(held: boolean): void {
if (["ko", "hitstun", "dodge", "light_attack", "heavy_attack"].includes(this.state)) return;
if (held && this.isGrounded()) { this.state = "guard"; this.velocity.x *= 0.5; this.velocity.z *= 0.5; }
else if (!held && this.state === "guard") this.state = "idle";
}
public tryJump(): boolean {
if (!this.isGrounded() || ["ko", "hitstun", "dodge"].includes(this.state)) return false;
this.velocity.y = 10.2; this.state = "jump"; return true;
}
public tryDodge(dirX: number, dirZ: number): boolean {
if (["ko", "hitstun", "dodge"].includes(this.state)) return false;
let dx = dirX, dz = dirZ;
if (Math.hypot(dx, dz) < 0.1) { const f = this.getForwardVector(); dx = f.x; dz = f.z; }
else { const l = Math.hypot(dx, dz); dx /= l; dz /= l; }
this.yaw = Math.atan2(dx, dz); this.velocity.x = dx * 16.5; this.velocity.z = dz * 16.5;
this.state = "dodge"; this.stateTimer = 0; this.stateDuration = 0.28; this.hasDealtDamage = true; return true;
}
public tryLightAttack(): boolean {
if (["ko", "hitstun", "dodge"].includes(this.state)) return false;
if (this.state === "light_attack" && this.stateTimer < this.stateDuration * 0.55) return false;
this.comboStep = (this.comboStep % 3) + 1; this.comboResetTimer = 1.1;
const f = this.getForwardVector();
this.velocity.x = f.x * (this.comboStep === 3 ? 7.5 : 4.2);
this.velocity.z = f.z * (this.comboStep === 3 ? 7.5 : 4.2);
this.state = "light_attack"; this.stateTimer = 0; this.stateDuration = this.comboStep === 3 ? 0.36 : 0.25; this.hasDealtDamage = false; return true;
}
public tryHeavyAttack(): boolean {
if (["ko", "hitstun", "dodge", "heavy_attack"].includes(this.state)) return false;
const f = this.getForwardVector();
this.velocity.x = f.x * 9.5; this.velocity.z = f.z * 9.5;
this.state = "heavy_attack"; this.stateTimer = 0; this.stateDuration = 0.52; this.hasDealtDamage = false; return true;
}
public evaluateAttackHit(opp: Fighter): AttackHitboxResult | null {
if (this.hasDealtDamage || opp.state === "ko") return null;
const isLight = this.state === "light_attack", isHeavy = this.state === "heavy_attack";
if (!isLight && !isHeavy) return null;
const p = this.stateTimer / Math.max(0.001, this.stateDuration);
if (p < (isLight ? 0.25 : 0.38) || p > (isLight ? 0.78 : 0.82)) return null;
const f = this.getForwardVector(), dx = opp.position.x - this.position.x, dz = opp.position.z - this.position.z;
const hDist = Math.hypot(dx, dz), vDist = Math.abs(opp.position.y - this.position.y);
if (hDist > (isHeavy ? 3.2 : 2.6) || vDist > 1.8) return null;
if (hDist > 0.01 && (f.x * dx + f.z * dz) / hDist < 0.15) return null;
this.hasDealtDamage = true;
return {
  hit: true,
  damage: isHeavy ? 22 : this.comboStep === 3 ? 14 : 9,
  knockback: isHeavy ? 11.5 : this.comboStep === 3 ? 7.5 : 4.0,
  isHeavy,
  hitPoint: new THREE.Vector3(opp.position.x, opp.position.y + 1.25, opp.position.z)
};
}
public receiveHit(dmg: number, kb: number, atkPos: THREE.Vector3): { blocked: boolean; actualDamage: number } {
if (this.state === "ko" || this.state === "dodge") return { blocked: false, actualDamage: 0 };
const dx = this.position.x - atkPos.x, dz = this.position.z - atkPos.z, l = Math.max(0.01, Math.hypot(dx, dz));
const nx = dx / l, nz = dz / l;
if (this.state === "guard") {
  const ad = Math.max(1, Math.round(dmg * 0.2));
  this.hp = Math.max(0, this.hp - ad); this.velocity.x = nx * kb * 0.35; this.velocity.z = nz * kb * 0.35;
  if (this.hp <= 0) this.state = "ko";
  return { blocked: true, actualDamage: ad };
}
this.hp = Math.max(0, this.hp - dmg); this.velocity.x = nx * kb; this.velocity.z = nz * kb;
if (this.hp <= 0) this.state = "ko";
else { this.state = "hitstun"; this.stateTimer = 0; this.stateDuration = 0.28; }
return { blocked: false, actualDamage: dmg };
}
public update(dt: number): void {
if (this.comboResetTimer > 0 && (this.comboResetTimer -= dt) <= 0) this.comboStep = 0;
if (["dodge", "light_attack", "heavy_attack", "hitstun"].includes(this.state)) {
  this.stateTimer += dt; this.velocity.x *= Math.pow(0.015, dt); this.velocity.z *= Math.pow(0.015, dt);
  if (this.stateTimer >= this.stateDuration) this.state = this.isGrounded() ? "idle" : "jump";
}
this.velocity.y += -24 * dt;
this.position.x += this.velocity.x * dt; this.position.y += this.velocity.y * dt; this.position.z += this.velocity.z * dt;
if (this.position.y <= 0) { this.position.y = 0; this.velocity.y = 0; if (this.state === "jump") this.state = Math.hypot(this.velocity.x, this.velocity.z) > 0.6 ? "move" : "idle"; }
const r = Math.hypot(this.position.x, this.position.z);
if (r > 26) { const s = 26 / r; this.position.x *= s; this.position.z *= s; }
const ratio = Math.min(1, Math.hypot(this.velocity.x, this.velocity.z) / 8.5);
const prog = this.stateDuration > 0 ? Math.min(1, this.stateTimer / this.stateDuration) : 0;
this.rig.root.position.copy(this.position); this.rig.root.rotation.y = this.yaw;
(() => { const fn = (this.rig as unknown as { updateAnimation?: (...a: unknown[]) => void }).updateAnimation; if (typeof fn === "function") fn.call(this.rig, dt, this.state, ratio, prog); })();
}
}