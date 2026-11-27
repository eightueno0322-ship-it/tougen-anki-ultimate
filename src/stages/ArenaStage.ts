import * as THREE from "three";
export class ArenaStage {
public readonly group = new THREE.Group();
constructor() {
this.group.add(new THREE.HemisphereLight(0xdbeafe, 0x1e1b4b, 0.9));
const dir = new THREE.DirectionalLight(0xfff1f2, 1.8);
dir.position.set(16, 28, 14); dir.castShadow = true; dir.shadow.mapSize.set(1024, 1024);
this.group.add(dir);
const ground = new THREE.Mesh(new THREE.CylinderGeometry(30, 32, 1.2, 48), new THREE.MeshStandardMaterial({ color: 0x182032, roughness: 0.8 }));
ground.position.y = -0.6; ground.receiveShadow = true; this.group.add(ground);
const grid = new THREE.GridHelper(54, 27, 0xf43f5e, 0x334155); grid.position.y = 0.01; this.group.add(grid);
const ring = new THREE.Mesh(new THREE.TorusGeometry(26.2, 0.25, 10, 64), new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x9f1239, emissiveIntensity: 0.4 }));
ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; this.group.add(ring);
const pillarMat = new THREE.MeshStandardMaterial({ color: 0x273249, roughness: 0.6 });
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7.5, 1.1), pillarMat);
  p.position.set(Math.cos(a) * 28.5, 3.75, Math.sin(a) * 28.5); p.castShadow = true; this.group.add(p);
}
}
}