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

export const CHARACTERS: Record<CharacterId, CharacterSpec> = {
  shiki: {
    id: "shiki",
    name: "一ノ瀬 四季",
    roleTitle: "鬼の血統・主人公",
    bloodArtName: "血蝕解放：紅蓮銃撃",
    specialName: "奥義・紅蓮血弾バースト",
    styleSummary: "黒×白ロングアウターと不敵な突貫力で押し切る正面突破アタッカー",
    maxHp: 150,
    moveSpeed: 10.6,
    lightDamage: 14,
    heavyDamage: 26,
    specialDamage: 48,
    scale: 1.02,
    awakenedScale: 1.16,
    palette: {
      jacket: 0x151824,
      pants: 0x12151f,
      skin: 0xf4c7aa,
      hair: 0x2a3254,
      accent: 0xff2a4b,
      weapon: 0xf8fafc,
      aura: 0xff3b5c,
    },
    weaponKind: "gun_burst",
  },
  mudano: {
    id: "mudano",
    name: "無陀野 無人",
    roleTitle: "羅刹学園・教官",
    bloodArtName: "血蝕解放：繚乱時雨",
    specialName: "奥義・時雨傘連弾",
    styleSummary: "高い機動と傘・血の雨による中距離制圧を操る冷静な実力者",
    maxHp: 155,
    moveSpeed: 11.4,
    lightDamage: 12,
    heavyDamage: 24,
    specialDamage: 44,
    scale: 1.05,
    awakenedScale: 1.16,
    palette: {
      jacket: 0x222b3d,
      pants: 0x151a26,
      skin: 0xf0d1b6,
      hair: 0x3b4458,
      accent: 0x38bdf8,
      weapon: 0x7dd3fc,
      aura: 0x38bdf8,
    },
    weaponKind: "umbrella_rain",
  },
  jin: {
    id: "jin",
    name: "皇后崎 迅",
    roleTitle: "羅刹学園・生徒",
    bloodArtName: "血蝕解放：多段切断刃",
    specialName: "奥義・黒刃乱舞斬",
    styleSummary: "黒マスクのクールな実力者。複数の切断刃で素早く斬り刻むスピード型",
    maxHp: 140,
    moveSpeed: 11.8,
    lightDamage: 14,
    heavyDamage: 23,
    specialDamage: 46,
    scale: 1.0,
    awakenedScale: 1.12,
    palette: {
      jacket: 0x171a22,
      pants: 0x0f1117,
      skin: 0xecc29e,
      hair: 0x1b1e28,
      accent: 0xc084fc,
      weapon: 0xf1f5f9,
      aura: 0xc084fc,
    },
    weaponKind: "cutter_blades",
  },
  homare: {
    id: "homare",
    name: "屏風ヶ浦 帆稀",
    roleTitle: "羅刹学園・生徒",
    bloodArtName: "血蝕解放：巨影重撃",
    specialName: "奥義・巨影破砕撃",
    styleSummary: "普段は小柄だが、解放時に巨大な血の力と重厚な一撃を放つ逆転型",
    maxHp: 165,
    moveSpeed: 9.8,
    lightDamage: 13,
    heavyDamage: 32,
    specialDamage: 54,
    scale: 0.9,
    awakenedScale: 1.38,
    palette: {
      jacket: 0x293348,
      pants: 0x1a2130,
      skin: 0xf5cdb2,
      hair: 0x4b3552,
      accent: 0xf97316,
      weapon: 0xfdba74,
      aura: 0xff6b2b,
    },
    weaponKind: "colossus_maul",
  },
};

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

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 1,
    title: "第1話：鬼の血統と日常の崩壊",
    stageName: "一ノ瀬家・日常の街並み",
    playerId: "shiki",
    enemyId: "jin",
    introLines: [
      "育ての親・一ノ瀬剛志との穏やかな日々は、突然の襲撃によって破られる。",
      "自分が「鬼」の血を引く存在であることを知った四季は、大切なものを守るため拳を構える。"
    ],
    victoryLine: "荒い息を整えながらも、四季は自分の足で立つ覚悟を固めた。次なる舞台は羅刹学園へ。",
    defeatLine: "圧倒的な力の差を突きつけられた。もう一度、踏み込みとガードのタイミングを練り直そう。"
  },
  {
    id: 2,
    title: "第2話：冷徹なる教官・無陀野無人",
    stageName: "羅刹学園・訓練場",
    playerId: "shiki",
    enemyId: "mudano",
    introLines: [
      "鬼機関の羅刹学園に足を踏み入れた四季の前に、合理主義の教官・無陀野無人が立ちはだかる。",
      "感情論を排した冷徹な一撃と血の雨を前に、実戦での生き残り方が問われる。"
    ],
    victoryLine: "無陀野はわずかに目を見開き、四季のしぶとさと伸びしろを静かに認めた。",
    defeatLine: "無陀野の素早い軌道と制圧に押された。相手の攻撃後の隙を見極めて反撃しよう。"
  },
  {
    id: 3,
    title: "第3話：黒き刃・皇后崎迅との衝突",
    stageName: "羅刹学園・演習エリア",
    playerId: "shiki",
    enemyId: "jin",
    introLines: [
      "無言の圧力を放つ黒マスクの同級生・皇后崎迅と対峙する。",
      "複数の切断工具を自在に操る鋭い連撃をいなし、互いの信念をぶつけ合う。"
    ],
    victoryLine: "激しい斬り合いの末、互いの実力を認め合う確かな手応えが残った。",
    defeatLine: "連続する鋭い斬撃にリズムを崩された。Q回避やShift疾走で間合いを管理しよう。"
  },
  {
    id: 4,
    title: "第4話：秘めたる巨影・屏風ヶ浦帆稀",
    stageName: "羅刹学園・決戦アリーナ",
    playerId: "shiki",
    enemyId: "homare",
    introLines: [
      "小柄で気弱そうなクラスメイト・屏風ヶ浦帆稀が、内に秘めた巨大な力を解き放つ。",
      "重厚な一撃と広範囲のプレッシャーを受け止め、血蝕のぶつかり合いを制しきれ。"
    ],
    victoryLine: "巨大な力を受け止めた四季は、羅刹学園での戦いを一歩前へと進めた。",
    defeatLine: "重い一撃をまともに受けてしまった。モーションを見てからQ回避で背後へ回ろう。"
  }
];
