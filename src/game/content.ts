import type { QuestId } from './save';

export type CollectibleKind = 'sword' | 'shield' | 'bow' | 'heart' | 'stamina' | 'glider';

export type CollectibleConfig = {
  id: string;
  kind: CollectibleKind;
  x: number;
  y: number;
  label: string;
};

export type EnemyConfig = {
  id: string;
  x: number;
  y: number;
  kind: 'slime' | 'boar' | 'sentinel';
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
  { id: 'sword', label: '找到村口旧剑' },
  { id: 'camp', label: '清理草坡怪物营地' },
  { id: 'bow', label: '在松林找到弓' },
  { id: 'cave', label: '探入回声洞窟' },
  { id: 'glider', label: '取得滑翔翼' },
];

export const COLLECTIBLES: CollectibleConfig[] = [
  { id: 'old-sword', kind: 'sword', x: 450, y: 430, label: '旧剑' },
  { id: 'wood-shield', kind: 'shield', x: 620, y: 520, label: '木盾' },
  { id: 'pine-bow', kind: 'bow', x: 1190, y: 360, label: '松木弓' },
  { id: 'heart-spring', kind: 'heart', x: 1880, y: 330, label: '心之露' },
  { id: 'stamina-orb', kind: 'stamina', x: 1680, y: 900, label: '风之种' },
  { id: 'cloth-glider', kind: 'glider', x: 2050, y: 1180, label: '布翼' },
];

export const ENEMIES: EnemyConfig[] = [
  { id: 'camp-slime-1', x: 910, y: 620, kind: 'slime' },
  { id: 'camp-slime-2', x: 1020, y: 720, kind: 'slime' },
  { id: 'camp-boar-1', x: 1110, y: 610, kind: 'boar' },
  { id: 'pine-slime-1', x: 1370, y: 410, kind: 'slime' },
  { id: 'spring-boar-1', x: 1780, y: 430, kind: 'boar' },
  { id: 'cave-sentinel-1', x: 2030, y: 1360, kind: 'sentinel' },
  { id: 'cave-slime-1', x: 2150, y: 1280, kind: 'slime' },
];

export const NPCS: NpcConfig[] = [
  {
    id: 'elder',
    x: 350,
    y: 360,
    name: '岚谷长者',
    lines: [
      '沿着东边草坡出发，先拿起那把旧剑。',
      '心心、体力和装备都会留在你的存档里。',
    ],
  },
  {
    id: 'scout',
    x: 760,
    y: 470,
    name: '巡路人',
    lines: [
      '草坡营地有三只怪物。拿到剑再去会稳一点。',
      '木盾能挡住大多数普通撞击。',
    ],
  },
  {
    id: 'wind-child',
    x: 1930,
    y: 1040,
    name: '听风的孩子',
    lines: [
      '洞窟深处有一副布翼。按住滑翔按钮可以越过裂隙。',
      '没有体力时，风会把你放回地面。',
    ],
  },
];
