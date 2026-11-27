import { Fighter } from "./Fighter";
export class EnemyAI {
private timer = 0.25;
private strafe = 1;
public update(dt: number, self: Fighter, target: Fighter): void {
if (self.state === "ko" || target.state === "ko") { self.startMove(0, 0, 0, dt); return; }
const dx = target.position.x - self.position.x, dz = target.position.z - self.position.z, dist = Math.hypot(dx, dz);
const nx = dist > 0.01 ? dx / dist : 0, nz = dist > 0.01 ? dz / dist : 1;
self.faceTowards(target.position, 9, dt);
if ((this.timer -= dt) <= 0) {
  this.timer = 0.28 + Math.random() * 0.3;
  if (Math.random() < 0.45) this.strafe *= -1;
  if (dist < 2.5) {
    const r = Math.random();
    if (r < 0.42) self.tryLightAttack();
    else if (r < 0.62) self.tryHeavyAttack();
    else if (r < 0.8) self.setGuard(true);
    else self.tryDodge(-nx, -nz);
  } else { self.setGuard(false); }
}
if (self.state !== "guard") {
  let mx = -nz * this.strafe * 0.65, mz = nx * this.strafe * 0.65;
  if (dist > 2.3) { mx += nx * 0.85; mz += nz * 0.85; }
  else if (dist < 1.3) { mx -= nx * 0.5; mz -= nz * 0.5; }
  self.startMove(mx, mz, 6.2, dt);
}
}
}