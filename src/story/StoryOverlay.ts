import { CHARACTERS, STORY_CHAPTERS } from "./storyData";

export type CharacterId = "shiki" | "mudano" | "jin" | "homare";

export interface StoryChapter {
id: number;
title: string;
stageName: string;
playerId: CharacterId;
enemyId: CharacterId;
introLines: string[];
victoryLine: string;
defeatLine: string;
}

export class StoryOverlay {
private root: HTMLDivElement;
private onStartChapter: (chapter: StoryChapter) => void;
private currentChapter: StoryChapter = STORY_CHAPTERS[0] as StoryChapter;

constructor(onStartChapter: (chapter: StoryChapter) => void) {
this.onStartChapter = onStartChapter;
this.root = document.createElement("div");
this.root.id = "story-overlay";
this.root.style.cssText = `
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(8, 11, 20, 0.78);
  backdrop-filter: blur(6px);
  color: #f8fafc;
  font-family: system-ui, -apple-system, sans-serif;
  padding: 16px;
`;
document.body.appendChild(this.root);
this.renderChapterSelect();
}

public showChapterSelect(): void {
this.root.style.display = "flex";
this.renderChapterSelect();
}

public showBattleResult(chapter: StoryChapter, won: boolean, onNext: () => void): void {
this.currentChapter = chapter;
this.root.style.display = "flex";
const player = CHARACTERS[chapter.playerId];
const enemy = CHARACTERS[chapter.enemyId];
const nextChapter = (STORY_CHAPTERS as StoryChapter[]).find((c) => c.id === chapter.id + 1);

this.root.innerHTML = `
  <div style="max-width:640px;width:100%;background:#111827;border:1px solid rgba(255,255,255,0.16);border-radius:16px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
    <div style="font-size:12px;letter-spacing:0.12em;color:${won ? "#34d399" : "#f87171"};font-weight:700;margin-bottom:6px;">
      ${won ? "CHAPTER CLEAR" : "BATTLE DEFEAT"}
    </div>
    <h2 style="margin:0 0 8px;font-size:22px;">${chapter.title}</h2>
    <div style="font-size:13px;color:#94a3b8;margin-bottom:16px;">${player.name} VS ${enemy.name}（${chapter.stageName}）</div>
    <p style="background:rgba(255,255,255,0.05);padding:14px;border-radius:10px;line-height:1.7;margin:0 0 20px;font-size:15px;">
      ${won ? chapter.victoryLine : chapter.defeatLine}
    </p>
    <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:flex-end;">
      <button id="story-retry-btn" style="padding:10px 18px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:#1f2937;color:#fff;cursor:pointer;font-weight:600;">
        もう一度戦う
      </button>
      <button id="story-menu-btn" style="padding:10px 18px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:#1e293b;color:#e2e8f0;cursor:pointer;font-weight:600;">
        チャプター選択へ
      </button>
      ${
        won && nextChapter
          ? `<button id="story-next-btn" style="padding:10px 20px;border-radius:10px;border:none;background:#e11d48;color:#fff;cursor:pointer;font-weight:700;">
               次の話へ（第${nextChapter.id}話）
             </button>`
          : ""
      }
    </div>
  </div>
`;

this.root.querySelector("#story-retry-btn")?.addEventListener("click", () => {
  this.root.style.display = "none";
  this.onStartChapter(chapter);
});
this.root.querySelector("#story-menu-btn")?.addEventListener("click", () => {
  this.renderChapterSelect();
});
this.root.querySelector("#story-next-btn")?.addEventListener("click", () => {
  if (nextChapter) {
    this.currentChapter = nextChapter;
    this.renderIntro(nextChapter);
  } else {
    onNext();
  }
});
}

private renderChapterSelect(): void {
const cards = (STORY_CHAPTERS as StoryChapter[]).map((ch) => {
  const p = CHARACTERS[ch.playerId];
  const e = CHARACTERS[ch.enemyId];
  return `
    <button data-ch="${ch.id}" style="text-align:left;background:#1e293b;border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:14px;color:#f8fafc;cursor:pointer;">
      <div style="font-size:12px;color:#fb7185;font-weight:700;margin-bottom:4px;">${ch.stageName}</div>
      <div style="font-size:16px;font-weight:700;margin-bottom:6px;">${ch.title}</div>
      <div style="font-size:12px;color:#cbd5e1;">${p.name}（${p.bloodArtName}） VS ${e.name}（${e.bloodArtName}）</div>
    </button>
  `;
}).join("");

this.root.innerHTML = `
  <div style="max-width:760px;width:100%;background:#0f172a;border:1px solid rgba(255,255,255,0.16);border-radius:18px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,0.65);">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;flex-wrap:wrap;">
      <div>
        <div style="font-size:11px;letter-spacing:0.14em;color:#f43f5e;font-weight:800;">TOUGEN ANKI ULTIMATE BATTLE</div>
        <h1 style="margin:2px 0 0;font-size:24px;">ストーリーモード（原作準拠）</h1>
      </div>
      <div style="font-size:12px;color:#94a3b8;background:rgba(255,255,255,0.05);padding:8px 12px;border-radius:8px;">
        WASD: 移動 / Shift: 走る / Q: 回避 / Space: ジャンプ / E: ガード / 左: 3段弱 / 右: 強弾 / R: 解放 / F: 奥義
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:12px;margin-bottom:16px;">
      ${cards}
    </div>
  </div>
`;

this.root.querySelectorAll<HTMLButtonElement>("button[data-ch]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = Number(btn.dataset.ch);
    const found = (STORY_CHAPTERS as StoryChapter[]).find((c) => c.id === id) || (STORY_CHAPTERS[0] as StoryChapter);
    this.currentChapter = found;
    this.renderIntro(found);
  });
});
}

private renderIntro(chapter: StoryChapter): void {
const player = CHARACTERS[chapter.playerId];
const enemy = CHARACTERS[chapter.enemyId];
this.root.innerHTML = `
  <div style="max-width:680px;width:100%;background:#111827;border:1px solid rgba(255,255,255,0.16);border-radius:16px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,0.65);">
    <div style="font-size:12px;color:#fb7185;font-weight:700;margin-bottom:4px;">${chapter.stageName}</div>
    <h2 style="margin:0 0 12px;font-size:22px;">${chapter.title}</h2>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;">
      <div style="background:rgba(244,63,94,0.12);border:1px solid rgba(244,63,94,0.35);border-radius:10px;padding:10px;">
        <div style="font-size:11px;color:#fda4af;">PLAYER</div>
        <div style="font-weight:700;">${player.name}</div>
        <div style="font-size:12px;color:#e2e8f0;">${player.bloodArtName}</div>
        <div style="font-size:11px;color:#cbd5e1;margin-top:4px;">${player.styleSummary}</div>
      </div>
      <div style="background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.35);border-radius:10px;padding:10px;">
        <div style="font-size:11px;color:#7dd3fc;">RIVAL / ENEMY</div>
        <div style="font-weight:700;">${enemy.name}</div>
        <div style="font-size:12px;color:#e2e8f0;">${enemy.bloodArtName}</div>
        <div style="font-size:11px;color:#cbd5e1;margin-top:4px;">${enemy.styleSummary}</div>
      </div>
    </div>
    <div style="background:rgba(255,255,255,0.05);border-radius:12px;padding:14px;margin-bottom:20px;line-height:1.75;font-size:15px;">
      ${chapter.introLines.map((line) => `<p style="margin:0 0 8px;">${line}</p>`).join("")}
    </div>
    <div style="display:flex;justify-content:space-between;gap:12px;">
      <button id="story-back-btn" style="padding:10px 16px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:#1f2937;color:#fff;cursor:pointer;">
        ← チャプター一覧
      </button>
      <button id="story-battle-btn" style="padding:12px 24px;border-radius:10px;border:none;background:#e11d48;color:#fff;cursor:pointer;font-weight:700;font-size:15px;">
        戦闘開始！
      </button>
    </div>
  </div>
`;

this.root.querySelector("#story-back-btn")?.addEventListener("click", () => {
  this.renderChapterSelect();
});
this.root.querySelector("#story-battle-btn")?.addEventListener("click", () => {
  this.root.style.display = "none";
  this.onStartChapter(this.currentChapter);
});
}
}
