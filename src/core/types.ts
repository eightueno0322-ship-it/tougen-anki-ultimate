export type ActionState = "idle" | "move" | "jump" | "dodge" | "light_attack" | "heavy_attack" | "guard" | "hitstun" | "ko";
export interface InputSnapshot {
  moveX: number;
  moveZ: number;
  lookDeltaX: number;
  lookDeltaY: number;
  jumpPressed: boolean;
  dodgePressed: boolean;
  lightAttackPressed: boolean;
  heavyAttackPressed: boolean;
  guardHeld: boolean;
}
