import { Fighter } from "../entities/Fighter";
import { InputManager } from "../core/InputManager";
export class HudController {
constructor(input: InputManager, onRetry: () => void) {
const isMobileTouch = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
["touch-controls", "toggle-touch-btn", "btn-light", "btn-heavy", "btn-dodge", "btn-guard", "btn-jump"].forEach((id) => {
  const el = document.getElementById(id) as HTMLElement | null;
  if (el && !isMobileTouch) {
    el.style.display = "none";
  }
});
document.getElementById("retry-btn")?.addEventListener("click", () => { this.hideBanner(); onRetry(); });
document.getElementById("toggle-touch-btn")?.addEventListener("click", () => input.toggleTouchUI());
const bind = (id: string, act: "jump" | "dodge" | "light" | "heavy" | "guard") => {
  const btn = document.getElementById(id); if (!btn) return;
  const down = (e: Event) => { e.preventDefault(); btn.classList.add("pressed"); input.setTouchAction(act, true); };
  const up = (e: Event) => { e.preventDefault(); btn.classList.remove("pressed"); input.setTouchAction(act, false); };
  btn.addEventListener("touchstart", down, { passive: false });
  btn.addEventListener("touchend", up, { passive: false });
  btn.addEventListener("touchcancel", up, { passive: false });
  btn.addEventListener("mousedown", down);
  window.addEventListener("mouseup", up);
};
bind("btn-light", "light"); bind("btn-heavy", "heavy"); bind("btn-dodge", "dodge"); bind("btn-guard", "guard"); bind("btn-jump", "jump");
}
public update(player: Fighter, enemy: Fighter, combo: number): void {
const pFill = document.getElementById("player-hp-fill");
const eFill = document.getElementById("enemy-hp-fill");
const pTxt = document.getElementById("player-hp-text");
const eTxt = document.getElementById("enemy-hp-text");
const pSt = document.getElementById("player-state-text");
const eSt = document.getElementById("enemy-state-text");
const badge = document.getElementById("combo-badge");
if (pFill) pFill.style.width = Math.max(0, player.hp / player.maxHp) * 100 + "%";
if (eFill) eFill.style.width = Math.max(0, enemy.hp / enemy.maxHp) * 100 + "%";
if (pTxt) pTxt.textContent = player.hp + " / " + player.maxHp;
if (eTxt) eTxt.textContent = enemy.hp + " / " + enemy.maxHp;
if (pSt) pSt.textContent = "状態: " + player.state;
if (eSt) eSt.textContent = "状態: " + enemy.state;
if (badge) {
  if (combo > 1) { badge.textContent = combo + " HIT COMBO!"; badge.classList.add("active"); }
  else badge.classList.remove("active");
}
}
public showResult(won: boolean): void {
const b = document.getElementById("center-banner"), t = document.getElementById("banner-title"), d = document.getElementById("banner-desc");
if (t) t.textContent = won ? "VICTORY!" : "DEFEAT...";
if (d) d.textContent = won ? "敵キャラクターを撃破しました。再戦しますか？" : "体力が尽きました。再戦して確認しましょう。";
b?.classList.add("show");
if (document.pointerLockElement) document.exitPointerLock();
}
public hideBanner(): void { document.getElementById("center-banner")?.classList.remove("show"); }
}