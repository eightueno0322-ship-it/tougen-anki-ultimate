import * as THREE from "three";
export class ThirdPersonCamera {
public readonly camera: THREE.PerspectiveCamera;
private yaw = 0;
private pitch = 0.28;
private readonly distance = 6.2;
private readonly shoulderOffset = 0.65;
private shakeTimer = 0;
private shakeIntensity = 0;
constructor(aspect: number) { this.camera = new THREE.PerspectiveCamera(58, aspect, 0.1, 250); }
public addShake(intensity: number, duration = 0.14): void {
this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
this.shakeTimer = Math.max(this.shakeTimer, duration);
}
public update(dt: number, targetPos: THREE.Vector3, lookDeltaX: number, lookDeltaY: number): void {
this.yaw -= lookDeltaX * 0.0032;
this.pitch = THREE.MathUtils.clamp(this.pitch + lookDeltaY * 0.0032, -0.35, 1.15);
const pivot = new THREE.Vector3(targetPos.x, targetPos.y + 1.45, targetPos.z);
const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
const camPos = new THREE.Vector3(
  pivot.x + sy * cp * this.distance + cy * this.shoulderOffset,
  Math.max(0.6, pivot.y + sp * this.distance),
  pivot.z + cy * cp * this.distance - sy * this.shoulderOffset
);
if (this.shakeTimer > 0) {
  this.shakeTimer -= dt;
  camPos.x += (Math.random() - 0.5) * this.shakeIntensity;
  camPos.y += (Math.random() - 0.5) * this.shakeIntensity;
  camPos.z += (Math.random() - 0.5) * this.shakeIntensity;
  if (this.shakeTimer <= 0) this.shakeIntensity = 0;
}
this.camera.position.copy(camPos);
this.camera.lookAt(pivot);
}
public getCameraBasisXZ(): { forward: THREE.Vector3; right: THREE.Vector3 } {
return {
  forward: new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize(),
  right: new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize()
};
}
public setAspect(aspect: number): void { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }
}