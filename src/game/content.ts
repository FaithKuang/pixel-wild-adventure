import type { QuestId } from './save';

export type CollectibleKind = 'sword' | 'shield' | 'bow' | 'heart' | 'stamina' | 'glider' | 'rupee';
export type Rarity = 'common' | 'rare' | 'epic';

export type CollectibleConfig = {
  id: string;
  kind: CollectibleKind;
  x: number;
  y: number;
  label: string;
  description: string;
  rarity: Rarity;
  value?: number;
};

export type EnemyConfig = {
  id: string;
  x: number;
  y: number;
  kind: 'slime' | 'boar' | 'sentinel';
  name: string;
  reward: number;
};

export type NpcConfig = {
  id: string;
  x: number;
  y: number;
  name: string;
  lines: string[];
};

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1600;

export const QUESTS: Array<{ id: QuestId; label: string }> = [
  { id: 'sword', label: '拔出晨星短剑' },
  { id: 'camp', label: '清理猪面营地' },
  { id: 'bow', label: '取得森纹游侠弓' },
  { id: 'cave', label: '踏入古风遗迹' },
  { id: 'glider', label: '唤醒风行布翼' },
];

export const COLLECTIBLES: CollectibleConfig[] = [
  {
    id: 'old-sword',
    kind: 'sword',
    x: 450,
    y: 430,
    label: '晨星短剑',
    description: '锋刃会在挥砍时拖出金色弧光。',
    rarity: 'rare',
  },
  {
    id: 'wood-shield',
    kind: 'shield',
    x: 620,
    y: 520,
    label: '森纹圆盾',
    description: '按住盾键正面格挡，消耗少量体力。',
    rarity: 'common',
  },
  {
    id: 'pine-bow',
    kind: 'bow',
    x: 1190,
    y: 360,
    label: '游侠木弓',
    description: '射出穿林箭，适合拉开距离打怪。',
    rarity: 'rare',
  },
  {
    id: 'heart-spring',
    kind: 'heart',
    x: 1880,
    y: 330,
    label: '绯红心露',
    description: '心心上限永久增加。',
    rarity: 'epic',
  },
  {
    id: 'stamina-orb',
    kind: 'stamina',
    x: 1680,
    y: 900,
    label: '翡翠风种',
    description: '体力上限永久增加。',
    rarity: 'epic',
  },
  {
    id: 'cloth-glider',
    kind: 'glider',
    x: 2050,
    y: 1180,
    label: '风行布翼',
    description: '按住滑翔键越过裂隙与溪谷。',
    rarity: 'epic',
  },
];

export const ENEMIES: EnemyConfig[] = [
  { id: 'camp-slime-1', x: 910, y: 620, kind: 'slime', name: '蓝胶小怪', reward: 2 },
  { id: 'camp-slime-2', x: 1020, y: 720, kind: 'slime', name: '蓝胶小怪', reward: 2 },
  { id: 'camp-boar-1', x: 1110, y: 610, kind: 'boar', name: '猪面突击兵', reward: 6 },
  { id: 'pine-slime-1', x: 1370, y: 410, kind: 'slime', name: '森胶小怪', reward: 3 },
  { id: 'spring-boar-1', x: 1780, y: 430, kind: 'boar', name: '猪面斥候', reward: 6 },
  { id: 'cave-sentinel-1', x: 2030, y: 1360, kind: 'sentinel', name: '古代哨兵', reward: 14 },
  { id: 'cave-slime-1', x: 2150, y: 1280, kind: 'slime', name: '洞穴胶怪', reward: 4 },
];

export const NPCS: NpcConfig[] = [
  {
    id: 'elder',
    x: 350,
    y: 360,
    name: '岚谷长者',
    lines: [
      '东边的营地亮起了怪物篝火，先拔出村口那把短剑。',
      '真正的冒险不是空跑，要收集心露、风种和闪亮卢比。',
    ],
  },
  {
    id: 'scout',
    x: 760,
    y: 470,
    name: '巡路人',
    lines: [
      '猪面突击兵会冲撞，举盾能挡住正面伤害。',
      '弓能打断胶怪靠近，远程清怪会轻松很多。',
    ],
  },
  {
    id: 'wind-child',
    x: 1930,
    y: 1040,
    name: '听风的孩子',
    lines: [
      '遗迹深处有风行布翼，拿到它之后才能越过黑色裂隙。',
      '稀有道具会带光环，靠近时别错过。',
    ],
  },
];
