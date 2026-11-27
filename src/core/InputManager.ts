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
  guardHeld: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private jumpQueued = false;
  private dodgeQueued = false;
  private sprintHeld = false;
  private lightAttackQueued = false;
  private heavyAttackQueued = false;
  private specialQueued = false;
  private awakenQueued = false;
  private guardHeld = false;

  private touchMoveX = 0;
  private touchMoveZ = 0;
  private lastLookTouch: { id: number; x: number; y: number } | null = null;
  private isDraggingLook = false;
  private lastMouseX: number | null = null;
  private lastMouseY: number | null = null;

  constructor(_domElement?: HTMLElement) {
    this.bindEvents();
  }

  private bindEvents(): void {
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.code);
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        this.sprintHeld = true;
      }
      if (e.code === "KeyQ") {
        this.dodgeQueued = true;
      }
      if (e.code === "Space") {
        e.preventDefault();
        this.jumpQueued = true;
      }
      if (e.code === "KeyF") {
        this.specialQueued = true;
      }
      if (e.code === "KeyR") {
        this.awakenQueued = true;
      }
      if (e.code === "KeyE") {
        this.guardHeld = true;
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        this.sprintHeld = false;
      }
      if (e.code === "KeyE") {
        this.guardHeld = false;
      }
    });

    window.addEventListener("mousedown", (e) => {
      if (e.button === 0) {
        this.lightAttackQueued = true;
        this.isDraggingLook = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      } else if (e.button === 2) {
        this.heavyAttackQueued = true;
        this.isDraggingLook = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    });

    window.addEventListener("mouseup", () => {
      this.isDraggingLook = false;
      this.lastMouseX = null;
      this.lastMouseY = null;
    });

    window.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });

    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement) {
        this.lookDeltaX += e.movementX * 0.88;
        this.lookDeltaY += e.movementY * 0.88;
        return;
      }
      if (this.isDraggingLook) {
        if (this.lastMouseX !== null && this.lastMouseY !== null) {
          this.lookDeltaX += (e.clientX - this.lastMouseX) * 0.92;
          this.lookDeltaY += (e.clientY - this.lastMouseY) * 0.92;
        }
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    });

    window.addEventListener("touchstart", (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.clientX >= window.innerWidth * 0.45 && !this.lastLookTouch) {
          this.lastLookTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      if (!this.lastLookTouch) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.lastLookTouch?.id) {
          this.lookDeltaX += (t.clientX - this.lastLookTouch.x) * 1.8;
          this.lookDeltaY += (t.clientY - this.lastLookTouch.y) * 1.8;
          this.lastLookTouch.x = t.clientX;
          this.lastLookTouch.y = t.clientY;
        }
      }
    }, { passive: true });

    window.addEventListener("touchend", (e) => {
      if (!this.lastLookTouch) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.lastLookTouch?.id) {
          this.lastLookTouch = null;
        }
      }
    });
  }

  public setVirtualMove(x: number, z: number): void {
    this.touchMoveX = x;
    this.touchMoveZ = z;
  }

  public triggerJump(): void {
    this.jumpQueued = true;
  }

  public triggerDodge(): void {
    this.dodgeQueued = true;
  }

  public triggerLightAttack(): void {
    this.lightAttackQueued = true;
  }

  public triggerHeavyAttack(): void {
    this.heavyAttackQueued = true;
  }

  public setVirtualGuard(held: boolean): void {
    this.guardHeld = held;
  }

  public consumeSnapshot(): InputSnapshot {
    let moveX = this.touchMoveX;
    let moveZ = this.touchMoveZ;

    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) moveX -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) moveX += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) moveZ += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) moveZ -= 1;

    const snap: InputSnapshot = {
      moveX,
      moveZ,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
      jumpPressed: this.jumpQueued,
      dodgePressed: this.dodgeQueued,
      sprintHeld: this.sprintHeld,
      lightAttackPressed: this.lightAttackQueued,
      heavyAttackPressed: this.heavyAttackQueued,
      specialPressed: this.specialQueued,
      awakenPressed: this.awakenQueued,
      guardHeld: this.guardHeld,
    };

    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.jumpQueued = false;
    this.dodgeQueued = false;
    this.lightAttackQueued = false;
    this.heavyAttackQueued = false;
    this.specialQueued = false;
    this.awakenQueued = false;

    return snap;
  }
  public toggleTouchUI(): void {
    const el = document.getElementById("touch-controls") || document.querySelector(".touch-controls");
    if (el instanceof HTMLElement) {
      el.style.display = el.style.display === "none" ? "" : "none";
    }
  }

  public setTouchAction(action: string, pressed: boolean): void {
    const codeMap: Record<string, string> = {
      attack: "KeyJ",
      rush: "KeyJ",
      bloodArt: "KeyK",
      skill: "KeyK",
      enki: "KeyE",
      awaken: "KeyE",
      rampage: "KeyQ",
      jump: "Space",
      dash: "ShiftLeft",
    };
    const mapped = codeMap[action] || action;
    window.dispatchEvent(new KeyboardEvent(pressed ? "keydown" : "keyup", { code: mapped, key: mapped }));
  }

}
