import Phaser from 'phaser';
import { defaultSave, loadSave, resetSave, writeSave, type SaveData } from './save';

type Facing = 'down' | 'up' | 'left' | 'right';
type ChestKind = 'sword' | 'shield' | 'bow' | 'glider' | 'heart' | 'stamina';
type BreakableKind = 'bush' | 'pot';
type EnemyKind = 'gel' | 'pig' | 'knight';

type ChestConfig = {
  id: string;
  x: number;
  y: number;
  kind: ChestKind;
  title: string;
  body: string;
};

type BreakableConfig = {
  id: string;
  x: number;
  y: number;
  kind: BreakableKind;
  reward: 'rupee' | 'heart';
};

type EnemyConfig = {
  id: string;
  x: number;
  y: number;
  kind: EnemyKind;
  name: string;
  hp: number;
  reward: number;
};

type NpcConfig = {
  x: number;
  y: number;
  name: string;
  lines: string[];
};

const TILE = 32;
const WORLD_WIDTH = 1920;
const WORLD_HEIGHT = 1080;
const PLAYER_SPEED = 168;
const SHIELD_SPEED = 104;
const GLIDE_SPEED = 236;
const SAFE_POINT = { x: 180, y: 246 };

const CHESTS: ChestConfig[] = [
  {
    id: 'chest-sword',
    x: 390,
    y: 260,
    kind: 'sword',
    title: '晨星短剑',
    body: '短距离横斩。可以砍草、碎罐、击退怪物。',
  },
  {
    id: 'chest-shield',
    x: 520,
    y: 778,
    kind: 'shield',
    title: '森纹圆盾',
    body: '按住盾键正面格挡，像真正的冒险者那样稳住脚步。',
  },
  {
    id: 'chest-bow',
    x: 1260,
    y: 276,
    kind: 'bow',
    title: '游侠木弓',
    body: '射出穿林箭，远程打断追击中的怪物。',
  },
  {
    id: 'chest-heart',
    x: 800,
    y: 820,
    kind: 'heart',
    title: '绯红心器',
    body: '心心上限永久增加。打开宝箱的那一下要够爽。',
  },
  {
    id: 'chest-stamina',
    x: 1420,
    y: 824,
    kind: 'stamina',
    title: '翡翠风种',
    body: '体力上限永久增加，滑翔时间更长。',
  },
  {
    id: 'chest-glider',
    x: 1660,
    y: 858,
    kind: 'glider',
    title: '风行布翼',
    body: '按住翔键越过裂隙和水渠。',
  },
];

const ENEMIES: EnemyConfig[] = [
  { id: 'gel-forest-1', x: 1110, y: 250, kind: 'gel', name: '蓝胶怪', hp: 2, reward: 3 },
  { id: 'gel-forest-2', x: 1400, y: 350, kind: 'gel', name: '蓝胶怪', hp: 2, reward: 3 },
  { id: 'pig-camp-1', x: 1510, y: 210, kind: 'pig', name: '猪面兵', hp: 3, reward: 7 },
  { id: 'pig-camp-2', x: 1580, y: 386, kind: 'pig', name: '猪面兵', hp: 3, reward: 7 },
  { id: 'gel-lake-1', x: 704, y: 744, kind: 'gel', name: '水边胶怪', hp: 2, reward: 4 },
  { id: 'knight-ruin-1', x: 1340, y: 740, kind: 'knight', name: '古代甲兵', hp: 5, reward: 15 },
  { id: 'knight-ruin-2', x: 1580, y: 690, kind: 'knight', name: '古代甲兵', hp: 5, reward: 15 },
];

const NPCS: NpcConfig[] = [
  {
    x: 250,
    y: 304,
    name: '岚谷老人',
    lines: [
      '真正的英雄先从一口宝箱开始。村北的石台上有短剑。',
      '草丛、陶罐、宝箱、敌人，都会给你继续探索的理由。',
    ],
  },
  {
    x: 1080,
    y: 452,
    name: '林间猎手',
    lines: [
      '猪面兵喜欢绕着营火巡逻。先拿剑，再拿弓。',
      '看到会发光的宝箱就去开，里面不是废话。',
    ],
  },
  {
    x: 1220,
    y: 890,
    name: '遗迹守望者',
    lines: [
      '石阵深处沉睡着风行布翼。拿到它后，地图会变得更立体。',
      '古代甲兵比普通怪硬，弓箭和剑交替用会轻松。',
    ],
  },
];

const BREAKABLES: BreakableConfig[] = [
  ...[
    [290, 210],
    [326, 210],
    [362, 210],
    [700, 190],
    [734, 190],
    [768, 190],
    [1030, 330],
    [1064, 330],
    [1098, 330],
    [1160, 166],
    [1194, 166],
    [1500, 480],
    [1534, 480],
    [1568, 480],
    [432, 910],
    [466, 910],
    [690, 910],
  ].map(([x, y], index) => ({
    id: `bush-${index}`,
    x,
    y,
    kind: 'bush' as const,
    reward: index % 5 === 0 ? ('heart' as const) : ('rupee' as const),
  })),
  ...[
    [352, 342],
    [384, 342],
    [1480, 770],
    [1512, 770],
    [1640, 742],
    [1672, 742],
  ].map(([x, y], index) => ({
    id: `pot-${index}`,
    x,
    y,
    kind: 'pot' as const,
    reward: index % 3 === 0 ? ('heart' as const) : ('rupee' as const),
  })),
];

const QUEST_LABELS = [
  ['sword', '拔出晨星短剑'],
  ['camp', '击破森林营地'],
  ['bow', '取得游侠木弓'],
  ['cave', '进入石阵遗迹'],
  ['glider', '取得风行布翼'],
] as const;

export class AdventureScene extends Phaser.Scene {
  private save: SaveData = defaultSave();
  private player!: Phaser.Physics.Arcade.Sprite;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private gliderWing!: Phaser.GameObjects.Image;
  private shieldBubble!: Phaser.GameObjects.Arc;
  private obstacles!: Phaser.Physics.Arcade.StaticGroup;
  private water!: Phaser.Physics.Arcade.StaticGroup;
  private chests!: Phaser.Physics.Arcade.StaticGroup;
  private breakables!: Phaser.Physics.Arcade.StaticGroup;
  private enemies!: Phaser.Physics.Arcade.Group;
  private arrows!: Phaser.Physics.Arcade.Group;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private joystickBase!: Phaser.GameObjects.Arc;
  private joystickKnob!: Phaser.GameObjects.Arc;
  private ui!: Phaser.GameObjects.Graphics;
  private statsText!: Phaser.GameObjects.Text;
  private rupeeText!: Phaser.GameObjects.Text;
  private gearText!: Phaser.GameObjects.Text;
  private questText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private rewardTitle!: Phaser.GameObjects.Text;
  private rewardBody!: Phaser.GameObjects.Text;
  private facing: Facing = 'down';
  private facingVector = new Phaser.Math.Vector2(0, 1);
  private joystickVector = new Phaser.Math.Vector2(0, 0);
  private joystickPointerId: number | null = null;
  private joystickStart = new Phaser.Math.Vector2(118, 424);
  private shieldTouchHeld = false;
  private glideTouchHeld = false;
  private shieldHeld = false;
  private glideHeld = false;
  private gliding = false;
  private attackCooldown = 0;
  private bowCooldown = 0;
  private hurtCooldown = 0;
  private autosaveTimer = 0;
  private messageTimer = 0;
  private rewardTimer = 0;

  constructor() {
    super('AdventureScene');
  }

  create(): void {
    this.save = loadSave();
    this.createTextures();
    this.drawOverworld();

    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.obstacles = this.physics.add.staticGroup();
    this.water = this.physics.add.staticGroup();
    this.chests = this.physics.add.staticGroup();
    this.breakables = this.physics.add.staticGroup();
    this.enemies = this.physics.add.group({ allowGravity: false });
    this.arrows = this.physics.add.group({ allowGravity: false });

    this.createBoundaries();
    this.createSceneObjects();
    this.createPlayer();
    this.createEnemies();
    this.createCollisions();
    this.createControls();
    this.createHud();

    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.11, 0.11);
    this.events.on('force-save', () => this.persist());
    this.showMessage('16-bit 冒险重制：开宝箱、砍草、进遗迹。');
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.attackCooldown = Math.max(0, this.attackCooldown - delta);
    this.bowCooldown = Math.max(0, this.bowCooldown - delta);
    this.hurtCooldown = Math.max(0, this.hurtCooldown - delta);
    this.messageTimer = Math.max(0, this.messageTimer - delta);
    this.rewardTimer = Math.max(0, this.rewardTimer - delta);
    this.autosaveTimer += delta;

    this.updatePlayer(dt);
    this.updateEnemies(delta);
    this.updateHud();

    if (this.messageTimer <= 0) this.messageText.setText('');
    if (this.rewardTimer <= 0) {
      this.rewardTitle.setText('');
      this.rewardBody.setText('');
    }
    if (this.autosaveTimer >= 1800) {
      this.persist();
      this.autosaveTimer = 0;
    }
  }

  private createTextures(): void {
    this.makeTile('grass', 0x5a9a46, 0x4c873f, 0x74b85a);
    this.makeTile('darkGrass', 0x356b3d, 0x2c5e37, 0x45844a);
    this.makeTile('path', 0xb78345, 0x9d6c39, 0xd1a160);
    this.makeTile('stone', 0x687174, 0x51595c, 0x8b9698);
    this.makeTile('waterTile', 0x2775a8, 0x1f5f8c, 0x5fc2df);
    this.makeTile('floor', 0x4c5557, 0x394244, 0x6f7a7c);

    this.makePixelTexture('heroDown', [
      '..gggg..',
      '.gggggg.',
      '..ssss..',
      '.seeses.',
      '.ssnnss.',
      '.gttttg.',
      'ggtbbtgg',
      '.gtbbtg.',
      '..bbbb..',
      '..b..b..',
      '.rr..rr.',
    ], { g: 0x3ba35d, s: 0xf1c987, e: 0x14242b, n: 0x7c3b26, t: 0x2d7846, b: 0x2d5c91, r: 0x704021 }, 4);
    this.makePixelTexture('heroUp', [
      '..gggg..',
      '.gggggg.',
      '.gggggg.',
      '.gttttg.',
      'ggtbbtgg',
      '.gtbbtg.',
      '..bbbb..',
      '..b..b..',
      '.rr..rr.',
    ], { g: 0x3ba35d, t: 0x2d7846, b: 0x2d5c91, r: 0x704021 }, 4);
    this.makePixelTexture('heroSide', [
      '..ggg...',
      '.ggggg..',
      '..ssss.',
      '.sesns.',
      '.gtttg.',
      'ggtbbg.',
      '.gtbb..',
      '..bb...',
      '.rrr...',
    ], { g: 0x3ba35d, s: 0xf1c987, e: 0x14242b, n: 0x7c3b26, t: 0x2d7846, b: 0x2d5c91, r: 0x704021 }, 4);

    this.makePixelTexture('gel', [
      '..bbbb..',
      '.bccccb.',
      'bccdcccb',
      'bccccccb',
      '.bcccb.',
      '..bbb..',
    ], { b: 0x1c5f80, c: 0x65c9dc, d: 0x102d3a }, 4);
    this.makePixelTexture('pig', [
      '..rrrr..',
      '.rppppr.',
      'rpwppwpr',
      'rpeppepr',
      '.rpmmpr.',
      '..ffff..',
      '.bbrrbb.',
    ], { r: 0x5c2d22, p: 0xa65f45, w: 0xf0d7aa, e: 0x171010, m: 0x3e1b1b, f: 0xe0b75f, b: 0x2d2420 }, 4);
    this.makePixelTexture('knight', [
      '..aaaa..',
      '.abbbba.',
      'abbccbb.',
      'abceedba',
      '.abbba.',
      '.gffffg.',
      'ggfhhfgg',
      '.gffffg.',
      '..l..l..',
    ], { a: 0x6a777b, b: 0xaab7b9, c: 0xd5ddd9, e: 0x55d7ff, d: 0x143c4a, f: 0x424f54, g: 0xffb84a, h: 0x37dfff, l: 0x313c40 }, 4);

    this.makePixelTexture('bush', [
      '..gggg..',
      '.gllllg.',
      'gllglllg',
      'gllllllg',
      '.ggllg.',
      '..ggg..',
    ], { g: 0x226c35, l: 0x5fbf57 }, 4);
    this.makePixelTexture('pot', [
      '..bbbb..',
      '.byyyyb.',
      '.byyyyb.',
      '.byrryb.',
      '..bbbb..',
    ], { b: 0x6f4527, y: 0xc28b4c, r: 0x7c3227 }, 4);
    this.makePixelTexture('chestClosed', [
      'bbbbbbbb',
      'byyyyyyb',
      'byykkkyb',
      'bkkkkkkb',
      'bkkkkkkb',
      'bbbbbbbb',
    ], { b: 0x4b2b18, y: 0xd8a348, k: 0x8a5326 }, 4);
    this.makePixelTexture('chestOpen', [
      'bbbbbbbb',
      'byyyyyyb',
      'bbbbbbbb',
      'bkkkkkkb',
      'bkkkkkkb',
      'bbbbbbbb',
    ], { b: 0x4b2b18, y: 0xffde73, k: 0x8a5326 }, 4);
    this.makePixelTexture('rupee', ['..g..', '.glg.', 'glhlg', '.glg.', '..g..'], { g: 0x115f45, l: 0x34d77f, h: 0xd1ffd8 }, 5);
    this.makePixelTexture('heartDrop', ['.r.r.', 'rrrrr', '.rrr.', '..r..'], { r: 0xef425a }, 5);
    this.makePixelTexture('arrow', ['yyyyyyyyw', '........w'], { y: 0xd8a447, w: 0xf6f0c6 }, 3);
    this.makePixelTexture('gliderWing', ['y......y', 'ywwyywwy', '.ywwwwy.', '..yyyy..'], { y: 0xa97037, w: 0xe6d49a }, 5);
  }

  private makeTile(key: string, base: number, shade: number, hi: number): void {
    const g = this.add.graphics();
    g.fillStyle(base, 1).fillRect(0, 0, TILE, TILE);
    g.fillStyle(shade, 1).fillRect(0, TILE - 4, TILE, 4);
    g.fillStyle(hi, 0.8).fillRect(6, 8, 4, 4).fillRect(22, 20, 4, 4);
    g.generateTexture(key, TILE, TILE);
    g.destroy();
  }

  private makePixelTexture(key: string, rows: string[], palette: Record<string, number>, scale: number): void {
    const g = this.add.graphics();
    rows.forEach((row, y) => {
      [...row].forEach((cell, x) => {
        if (cell === '.') return;
        g.fillStyle(palette[cell] ?? 0xffffff, 1).fillRect(x * scale, y * scale, scale, scale);
      });
    });
    g.generateTexture(key, rows[0].length * scale, rows.length * scale);
    g.destroy();
  }

  private drawOverworld(): void {
    this.fillTiles(0, 0, 30, 17, 'grass');
    this.fillTiles(30, 0, 30, 17, 'darkGrass');
    this.fillTiles(0, 17, 30, 17, 'grass');
    this.fillTiles(30, 17, 30, 17, 'floor');

    this.fillRectTiles(5, 7, 20, 3, 'path');
    this.fillRectTiles(20, 8, 3, 10, 'path');
    this.fillRectTiles(24, 9, 13, 2, 'path');
    this.fillRectTiles(10, 23, 15, 2, 'path');
    this.fillRectTiles(32, 20, 24, 12, 'stone');
    this.fillRectTiles(38, 19, 8, 2, 'path');
    this.fillRectTiles(4, 20, 7, 12, 'waterTile');
    this.fillRectTiles(11, 24, 6, 2, 'path');

    this.drawHouse(190, 156, '道具屋');
    this.drawHouse(560, 160, '林边屋');
    this.drawCamp(1470, 300);
    this.drawStoneGate(1290, 620);
    this.addZoneLabel(44, 38, '岚谷村');
    this.addZoneLabel(1050, 40, '迷雾森林');
    this.addZoneLabel(44, 590, '湖畔小径');
    this.addZoneLabel(1240, 590, '古风石阵');
  }

  private fillTiles(tx: number, ty: number, w: number, h: number, key: string): void {
    for (let y = ty; y < ty + h; y += 1) {
      for (let x = tx; x < tx + w; x += 1) {
        this.add.image(x * TILE + TILE / 2, y * TILE + TILE / 2, key).setDepth(-100);
      }
    }
  }

  private fillRectTiles(tx: number, ty: number, w: number, h: number, key: string): void {
    this.fillTiles(tx, ty, w, h, key);
  }

  private drawHouse(x: number, y: number, label: string): void {
    this.add.rectangle(x, y + 34, 130, 82, 0x775033, 1).setDepth(-30);
    this.add.triangle(x, y - 48, -76, 50, 0, -34, 76, 50, 0xb66c35, 1).setDepth(-29);
    this.add.rectangle(x, y + 52, 36, 48, 0xe2b26c, 1).setDepth(-28);
    this.add.text(x, y + 98, label, { fontSize: '14px', color: '#fff0bd', stroke: '#1d241c', strokeThickness: 3 }).setOrigin(0.5).setDepth(-20);
  }

  private drawCamp(x: number, y: number): void {
    this.add.rectangle(x, y + 24, 280, 172, 0x623929, 0.82).setDepth(-40);
    this.add.rectangle(x, y + 20, 64, 12, 0x3c2015, 1).setDepth(-25);
    this.add.triangle(x, y - 18, -16, 34, 0, -8, 16, 34, 0xffbb38, 1).setDepth(-24);
    this.add.triangle(x + 8, y - 10, -10, 24, 0, -8, 10, 24, 0xff553d, 1).setDepth(-23);
  }

  private drawStoneGate(x: number, y: number): void {
    this.add.rectangle(x, y, 250, 44, 0x2d3334, 1).setDepth(-25);
    this.add.rectangle(x - 100, y + 52, 42, 120, 0x596266, 1).setDepth(-24);
    this.add.rectangle(x + 100, y + 52, 42, 120, 0x596266, 1).setDepth(-24);
  }

  private addZoneLabel(x: number, y: number, text: string): void {
    this.add.text(x, y, text, { fontSize: '22px', color: '#fff1aa', stroke: '#152016', strokeThickness: 5 }).setDepth(5);
  }

  private createBoundaries(): void {
    this.addObstacle(0, 0, WORLD_WIDTH, 18);
    this.addObstacle(0, WORLD_HEIGHT - 18, WORLD_WIDTH, 18);
    this.addObstacle(0, 0, 18, WORLD_HEIGHT);
    this.addObstacle(WORLD_WIDTH - 18, 0, 18, WORLD_HEIGHT);
    this.addObstacle(190 - 65, 156, 130, 82);
    this.addObstacle(560 - 65, 160, 130, 82);
    this.addObstacle(38 * TILE, 19 * TILE, 9 * TILE, 32);
    this.addWater(4 * TILE, 20 * TILE, 7 * TILE, 12 * TILE);

    const treeBlocks = [
      [910, 20, 44, 470],
      [1010, 64, 64, 288],
      [1710, 42, 70, 420],
      [980, 492, 790, 40],
      [40, 930, 380, 56],
      [730, 930, 190, 56],
      [1060, 980, 720, 48],
    ];
    for (const [x, y, w, h] of treeBlocks) this.addObstacle(x, y, w, h);

    for (let x = 930; x < 1770; x += 72) this.drawTree(x, 62 + ((x / 72) % 2) * 28);
    for (let x = 970; x < 1780; x += 72) this.drawTree(x, 492);
    for (let x = 1040; x < 1760; x += 88) this.drawTree(x, 982);
    for (let y = 640; y < 980; y += 72) this.drawRock(1120, y);
    for (let y = 640; y < 980; y += 72) this.drawRock(1790, y);
  }

  private addObstacle(x: number, y: number, width: number, height: number): void {
    const rect = this.add.rectangle(x + width / 2, y + height / 2, width, height, 0x000000, 0);
    this.physics.add.existing(rect, true);
    this.obstacles.add(rect);
  }

  private addWater(x: number, y: number, width: number, height: number): void {
    const rect = this.add.rectangle(x + width / 2, y + height / 2, width, height, 0x000000, 0);
    this.physics.add.existing(rect, true);
    this.water.add(rect);
  }

  private drawTree(x: number, y: number): void {
    this.add.ellipse(x, y + 38, 72, 20, 0x142016, 0.28).setDepth(-50);
    this.add.rectangle(x, y + 18, 18, 48, 0x704626, 1).setDepth(-45);
    this.add.triangle(x, y - 48, -48, 82, 0, -26, 48, 82, 0x1f643b, 1).setDepth(-44);
    this.add.triangle(x, y - 18, -42, 72, 0, -20, 42, 72, 0x2d884a, 1).setDepth(-43);
  }

  private drawRock(x: number, y: number): void {
    this.add.polygon(x, y, [-28, 18, -20, -12, 8, -22, 30, 0, 20, 24], 0x6e7776, 1).setDepth(-35);
  }

  private createSceneObjects(): void {
    for (const chest of CHESTS) {
      const opened = this.save.collected.includes(chest.id);
      const sprite = this.physics.add.staticSprite(chest.x, chest.y, opened ? 'chestOpen' : 'chestClosed');
      sprite.setData('chest', chest);
      sprite.setDepth(18);
      this.chests.add(sprite);
      if (!opened) this.addSparkle(chest.x, chest.y - 18);
    }

    for (const item of BREAKABLES) {
      if (this.save.collected.includes(item.id)) continue;
      const sprite = this.physics.add.staticSprite(item.x, item.y, item.kind);
      sprite.setData('breakable', item);
      sprite.setDepth(17);
      this.breakables.add(sprite);
    }

    for (const npc of NPCS) this.createNpc(npc);
  }

  private createNpc(npc: NpcConfig): void {
    const c = this.add.container(npc.x, npc.y).setDepth(22);
    c.add(this.add.ellipse(0, 20, 36, 12, 0x101812, 0.28));
    c.add(this.add.rectangle(0, 4, 28, 36, 0xcaa36a, 1).setStrokeStyle(3, 0x4a3324));
    c.add(this.add.triangle(0, -24, -18, 14, 0, -18, 18, 14, 0x466d47, 1));
    c.add(this.add.rectangle(0, -4, 16, 12, 0xf1ce93, 1));
    c.setData('npc', npc);
    this.add.text(npc.x, npc.y + 38, npc.name, { fontSize: '14px', color: '#fff3bf', stroke: '#172018', strokeThickness: 3 }).setOrigin(0.5).setDepth(23);
  }

  private createPlayer(): void {
    this.playerShadow = this.add.ellipse(this.save.x, this.save.y + 18, 42, 14, 0x0b130e, 0.34).setDepth(20);
    this.player = this.physics.add.sprite(this.save.x, this.save.y, 'heroDown');
    this.player.setDepth(30);
    this.player.setCollideWorldBounds(true);
    this.player.body?.setSize(22, 26).setOffset(5, 14);
    this.shieldBubble = this.add.circle(this.save.x, this.save.y, 32, 0x8bdcff, 0).setDepth(29);
    this.gliderWing = this.add.image(this.save.x, this.save.y - 34, 'gliderWing').setDepth(32).setVisible(false);
  }

  private createEnemies(): void {
    for (const enemy of ENEMIES) {
      if (this.save.defeated.includes(enemy.id)) continue;
      const texture = enemy.kind === 'gel' ? 'gel' : enemy.kind === 'pig' ? 'pig' : 'knight';
      const sprite = this.physics.add.sprite(enemy.x, enemy.y, texture);
      sprite.setDepth(26);
      sprite.setCollideWorldBounds(true);
      sprite.setData('enemy', enemy);
      sprite.setData('hp', enemy.hp);
      sprite.setData('homeX', enemy.x);
      sprite.setData('homeY', enemy.y);
      sprite.setData('attackTimer', 0);
      sprite.setData('seed', Phaser.Math.FloatBetween(0, 1000));
      this.enemies.add(sprite);
    }
  }

  private createCollisions(): void {
    this.physics.add.collider(this.player, this.obstacles);
    this.physics.add.collider(this.player, this.water, undefined, () => this.gliding, this);
    this.physics.add.collider(this.player, this.chests);
    this.physics.add.collider(this.player, this.breakables);
    this.physics.add.collider(this.enemies, this.obstacles);
    this.physics.add.collider(this.enemies, this.water);
    this.physics.add.collider(this.enemies, this.chests);
    this.physics.add.overlap(this.arrows, this.enemies, (arrow, enemy) => {
      arrow.destroy();
      this.damageEnemy(enemy as Phaser.Physics.Arcade.Sprite, 1);
    });
  }

  private createControls(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error('Keyboard input unavailable');
    this.cursors = keyboard.createCursorKeys();
    this.keys = keyboard.addKeys('W,A,S,D,J,K,L,E,SPACE,R') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.addPointer(4);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.x < 330 && pointer.y > 210) {
        this.joystickPointerId = pointer.id;
        this.joystickStart.set(pointer.x, pointer.y);
        this.joystickBase.setPosition(pointer.x, pointer.y);
        this.joystickKnob.setPosition(pointer.x, pointer.y);
      }
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joystickPointerId) return;
      const delta = new Phaser.Math.Vector2(pointer.x - this.joystickStart.x, pointer.y - this.joystickStart.y);
      const distance = Math.min(56, delta.length());
      this.joystickVector = delta.length() > 0 ? delta.normalize().scale(distance / 56) : delta;
      this.joystickKnob.setPosition(this.joystickStart.x + this.joystickVector.x * 56, this.joystickStart.y + this.joystickVector.y * 56);
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joystickPointerId) return;
      this.joystickPointerId = null;
      this.joystickVector.set(0, 0);
      this.joystickBase.setPosition(118, 424);
      this.joystickKnob.setPosition(118, 424);
    });
  }

  private createHud(): void {
    this.ui = this.add.graphics().setScrollFactor(0).setDepth(900);
    this.statsText = this.add.text(24, 16, '', { fontSize: '16px', color: '#fff2c6', stroke: '#101812', strokeThickness: 4 }).setScrollFactor(0).setDepth(910);
    this.rupeeText = this.add.text(224, 18, '', { fontSize: '18px', color: '#baffcf', stroke: '#101812', strokeThickness: 4 }).setScrollFactor(0).setDepth(910);
    this.gearText = this.add.text(24, 70, '', { fontSize: '14px', color: '#edf6c8', stroke: '#101812', strokeThickness: 4 }).setScrollFactor(0).setDepth(910);
    this.questText = this.add.text(714, 16, '', { fontSize: '13px', color: '#fff2c6', stroke: '#101812', strokeThickness: 4, lineSpacing: 4 }).setScrollFactor(0).setDepth(910);
    this.messageText = this.add.text(480, 106, '', { fontSize: '20px', color: '#fff8d8', stroke: '#17120c', strokeThickness: 5, align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(920);
    this.rewardTitle = this.add.text(480, 152, '', { fontSize: '27px', color: '#ffe27a', stroke: '#24180b', strokeThickness: 6, align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(925);
    this.rewardBody = this.add.text(480, 188, '', { fontSize: '15px', color: '#fff3c8', stroke: '#24180b', strokeThickness: 4, align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(925);
    this.joystickBase = this.add.circle(118, 424, 66, 0x0f1a17, 0.48).setScrollFactor(0).setDepth(930).setStrokeStyle(4, 0xf2e7ad, 0.7);
    this.joystickKnob = this.add.circle(118, 424, 30, 0xf2e7ad, 0.78).setScrollFactor(0).setDepth(931).setStrokeStyle(3, 0x23392e, 0.78);
    this.makeButton(850, 410, '剑', 0xc95846, () => this.attack());
    this.makeButton(770, 472, '盾', 0x4f8dc2, () => { this.shieldTouchHeld = true; }, () => { this.shieldTouchHeld = false; });
    this.makeButton(858, 500, '弓', 0xd39a40, () => this.shootArrow());
    this.makeButton(684, 430, '翔', 0x66a8c8, () => { this.glideTouchHeld = true; }, () => { this.glideTouchHeld = false; });
    this.makeButton(762, 380, '开', 0x6fac5b, () => this.interact());
    this.add.text(890, 505, '重置', { fontSize: '14px', color: '#ffe8d0', backgroundColor: '#49302c', padding: { x: 8, y: 5 } })
      .setScrollFactor(0).setDepth(940).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        this.save = resetSave();
        this.scene.restart();
      });
  }

  private makeButton(x: number, y: number, label: string, color: number, onDown: () => void, onUp?: () => void): void {
    const circle = this.add.circle(x, y, 36, color, 0.78).setScrollFactor(0).setDepth(930).setStrokeStyle(4, 0xfff1bd, 0.78).setInteractive({ useHandCursor: true });
    this.add.text(x, y, label, { fontSize: '19px', color: '#fff8d8', stroke: '#172018', strokeThickness: 4 }).setOrigin(0.5).setScrollFactor(0).setDepth(931);
    circle.on('pointerdown', onDown).on('pointerup', () => onUp?.()).on('pointerout', () => onUp?.());
  }

  private updatePlayer(dt: number): void {
    if (Phaser.Input.Keyboard.JustDown(this.keys.J)) this.attack();
    if (Phaser.Input.Keyboard.JustDown(this.keys.L)) this.shootArrow();
    if (Phaser.Input.Keyboard.JustDown(this.keys.E)) this.interact();
    if (Phaser.Input.Keyboard.JustDown(this.keys.R)) {
      this.save = resetSave();
      this.scene.restart();
      return;
    }
    this.shieldHeld = this.shieldTouchHeld || this.keys.K.isDown;
    this.glideHeld = this.glideTouchHeld || this.keys.SPACE.isDown;

    const move = new Phaser.Math.Vector2(0, 0);
    if (this.cursors.left.isDown || this.keys.A.isDown) move.x -= 1;
    if (this.cursors.right.isDown || this.keys.D.isDown) move.x += 1;
    if (this.cursors.up.isDown || this.keys.W.isDown) move.y -= 1;
    if (this.cursors.down.isDown || this.keys.S.isDown) move.y += 1;
    move.add(this.joystickVector);
    if (move.lengthSq() > 0) {
      move.normalize();
      this.facingVector.copy(move);
      this.facing = Math.abs(move.x) > Math.abs(move.y) ? (move.x < 0 ? 'left' : 'right') : (move.y < 0 ? 'up' : 'down');
      this.player.setTexture(this.facing === 'up' ? 'heroUp' : this.facing === 'down' ? 'heroDown' : 'heroSide');
      this.player.flipX = this.facing === 'left';
    }

    this.updateGlide(dt, move.lengthSq() > 0);
    const speed = this.gliding ? GLIDE_SPEED : this.shieldHeld ? SHIELD_SPEED : PLAYER_SPEED;
    this.player.setVelocity(move.x * speed, move.y * speed);
    this.playerShadow.setPosition(this.player.x, this.player.y + 20);
    this.gliderWing.setPosition(this.player.x, this.player.y - 36).setVisible(this.gliding);
    this.shieldBubble.setPosition(this.player.x + this.facingVector.x * 16, this.player.y + this.facingVector.y * 16);
    this.shieldBubble.setAlpha(this.shieldHeld && this.save.inventory.shield ? 0.25 : 0);
  }

  private updateGlide(dt: number, moving: boolean): void {
    if (this.glideHeld && !this.save.inventory.glider) {
      this.showMessage('还没有风行布翼，去石阵深处找宝箱。');
      this.glideHeld = false;
      this.gliding = false;
      return;
    }
    this.gliding = this.glideHeld && this.save.stamina > 1 && moving;
    if (this.gliding) {
      this.save.stamina = Math.max(0, this.save.stamina - 24 * dt);
    } else {
      this.save.stamina = Math.min(this.save.maxStamina, this.save.stamina + 16 * dt);
    }
  }

  private updateEnemies(delta: number): void {
    this.enemies.children.iterate((child) => {
      const enemy = child as Phaser.Physics.Arcade.Sprite | undefined;
      if (!enemy?.active) return true;
      const config = enemy.getData('enemy') as EnemyConfig;
      const toPlayer = new Phaser.Math.Vector2(this.player.x - enemy.x, this.player.y - enemy.y);
      const distance = toPlayer.length();
      const speed = config.kind === 'knight' ? 76 : config.kind === 'pig' ? 110 : 82;
      if (distance < 260) {
        const chase = toPlayer.normalize();
        enemy.setVelocity(chase.x * speed, chase.y * speed);
      } else {
        const seed = enemy.getData('seed') as number;
        const home = new Phaser.Math.Vector2(enemy.getData('homeX') as number, enemy.getData('homeY') as number);
        const drift = new Phaser.Math.Vector2(Math.cos(this.time.now / 780 + seed), Math.sin(this.time.now / 1020 + seed));
        const homePull = home.subtract(new Phaser.Math.Vector2(enemy.x, enemy.y)).scale(0.008);
        const v = drift.add(homePull).normalize().scale(speed * 0.36);
        enemy.setVelocity(v.x, v.y);
      }
      enemy.flipX = (enemy.body?.velocity.x ?? 0) < 0;
      const attackTimer = Math.max(0, (enemy.getData('attackTimer') as number) - delta);
      enemy.setData('attackTimer', attackTimer);
      if (distance < 40 && attackTimer <= 0) {
        this.damagePlayer(enemy);
        enemy.setData('attackTimer', 780);
      }
      return true;
    });
  }

  private attack(): void {
    if (!this.save.inventory.sword) {
      this.showMessage('先打开村北宝箱，拿到晨星短剑。');
      return;
    }
    if (this.attackCooldown > 0) return;
    this.attackCooldown = 270;

    const center = new Phaser.Math.Vector2(this.player.x, this.player.y).add(this.facingVector.clone().scale(42));
    const slash = this.add.ellipse(center.x, center.y, this.facing === 'up' || this.facing === 'down' ? 74 : 48, this.facing === 'up' || this.facing === 'down' ? 48 : 74, 0xfff0a0, 0.28).setDepth(60);
    slash.setStrokeStyle(6, 0xffdb5c, 0.9);
    this.tweens.add({ targets: slash, alpha: 0, scale: 1.25, duration: 140, onComplete: () => slash.destroy() });
    this.burst(center.x, center.y, 0xffde66, 7);
    this.hitEnemies(center, 62, 1);
    this.hitBreakables(center, 64);
  }

  private shootArrow(): void {
    if (!this.save.inventory.bow) {
      this.showMessage('还没有游侠木弓，去迷雾森林开宝箱。');
      return;
    }
    if (this.bowCooldown > 0) return;
    this.bowCooldown = 430;
    const arrow = this.physics.add.sprite(this.player.x + this.facingVector.x * 34, this.player.y + this.facingVector.y * 34, 'arrow');
    arrow.rotation = this.facingVector.angle();
    arrow.setDepth(56).setVelocity(this.facingVector.x * 430, this.facingVector.y * 430);
    this.arrows.add(arrow);
    this.time.delayedCall(1200, () => arrow.destroy());
  }

  private hitEnemies(center: Phaser.Math.Vector2, radius: number, damage: number): void {
    this.enemies.children.iterate((child) => {
      const enemy = child as Phaser.Physics.Arcade.Sprite | undefined;
      if (enemy?.active && Phaser.Math.Distance.Between(center.x, center.y, enemy.x, enemy.y) <= radius) {
        this.damageEnemy(enemy, damage);
      }
      return true;
    });
  }

  private hitBreakables(center: Phaser.Math.Vector2, radius: number): void {
    this.breakables.children.iterate((child) => {
      const sprite = child as Phaser.Physics.Arcade.Sprite | undefined;
      if (!sprite?.active || Phaser.Math.Distance.Between(center.x, center.y, sprite.x, sprite.y) > radius) return true;
      const item = sprite.getData('breakable') as BreakableConfig;
      this.save.collected.push(item.id);
      this.dropReward(sprite.x, sprite.y, item.reward);
      this.burst(sprite.x, sprite.y, item.kind === 'pot' ? 0xd4a36a : 0x73d46a, 10);
      sprite.destroy();
      return true;
    });
  }

  private interact(): void {
    const chest = this.findNearest(this.chests, 58);
    if (chest) {
      this.openChest(chest);
      return;
    }
    const npc = NPCS.map((n) => ({ npc: n, distance: Phaser.Math.Distance.Between(this.player.x, this.player.y, n.x, n.y) })).sort((a, b) => a.distance - b.distance)[0];
    if (npc && npc.distance < 86) {
      this.showMessage(`${npc.npc.name}：${Phaser.Utils.Array.GetRandom(npc.npc.lines)}`);
      return;
    }
    if (this.player.x > 1180 && this.player.y > 600) {
      this.save.quests.cave = true;
      this.showMessage('石阵遗迹已记录在冒险札记里。');
      return;
    }
    this.showMessage('这里没有可打开的东西。');
  }

  private findNearest(group: Phaser.Physics.Arcade.StaticGroup, radius: number): Phaser.Physics.Arcade.Sprite | null {
    let nearest: Phaser.Physics.Arcade.Sprite | null = null;
    let best = radius;
    group.children.iterate((child) => {
      const sprite = child as Phaser.Physics.Arcade.Sprite | undefined;
      if (!sprite?.active) return true;
      const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, sprite.x, sprite.y);
      if (distance < best) {
        best = distance;
        nearest = sprite;
      }
      return true;
    });
    return nearest;
  }

  private openChest(sprite: Phaser.Physics.Arcade.Sprite): void {
    const chest = sprite.getData('chest') as ChestConfig;
    if (this.save.collected.includes(chest.id)) {
      this.showMessage('宝箱已经空了。');
      return;
    }
    this.save.collected.push(chest.id);
    sprite.setTexture('chestOpen');
    if (chest.kind === 'sword') {
      this.save.inventory.sword = true;
      this.save.quests.sword = true;
    } else if (chest.kind === 'shield') {
      this.save.inventory.shield = true;
    } else if (chest.kind === 'bow') {
      this.save.inventory.bow = true;
      this.save.quests.bow = true;
    } else if (chest.kind === 'glider') {
      this.save.inventory.glider = true;
      this.save.quests.glider = true;
      this.save.quests.cave = true;
    } else if (chest.kind === 'heart') {
      this.save.maxHearts += 1;
      this.save.hearts = this.save.maxHearts;
    } else if (chest.kind === 'stamina') {
      this.save.maxStamina += 24;
      this.save.stamina = this.save.maxStamina;
    }
    this.rewardTitle.setText(`获得 ${chest.title}`);
    this.rewardBody.setText(chest.body);
    this.rewardTimer = 3600;
    this.cameras.main.flash(180, 255, 229, 126);
    this.burst(sprite.x, sprite.y - 10, 0xffdf69, 24);
    this.persist();
  }

  private damageEnemy(enemy: Phaser.Physics.Arcade.Sprite, damage: number): void {
    const hp = (enemy.getData('hp') as number) - damage;
    enemy.setData('hp', hp);
    enemy.setTint(0xfff1a8);
    this.time.delayedCall(90, () => enemy.clearTint());
    this.burst(enemy.x, enemy.y, 0xffd35a, 5);
    if (hp > 0) return;
    const config = enemy.getData('enemy') as EnemyConfig;
    this.save.defeated.push(config.id);
    this.save.rupees += config.reward;
    this.showMessage(`${config.name} 掉落 ${config.reward} 卢比。`);
    this.burst(enemy.x, enemy.y, config.kind === 'knight' ? 0x5bdfff : 0xff7c46, 18);
    enemy.destroy();
    if (['gel-forest-1', 'gel-forest-2', 'pig-camp-1', 'pig-camp-2'].every((id) => this.save.defeated.includes(id))) {
      this.save.quests.camp = true;
    }
    this.persist();
  }

  private damagePlayer(enemy: Phaser.Physics.Arcade.Sprite): void {
    if (this.hurtCooldown > 0) return;
    this.hurtCooldown = 520;
    const toEnemy = new Phaser.Math.Vector2(enemy.x - this.player.x, enemy.y - this.player.y).normalize();
    const blocking = this.save.inventory.shield && this.shieldHeld && this.facingVector.dot(toEnemy) > 0.15;
    if (blocking && this.save.stamina >= 6) {
      this.save.stamina -= 6;
      this.showMessage('圆盾挡住了攻击。');
      this.burst(this.player.x + this.facingVector.x * 20, this.player.y + this.facingVector.y * 20, 0x97e1ff, 8);
      return;
    }
    this.save.hearts -= 1;
    this.cameras.main.shake(120, 0.006);
    this.player.setTint(0xff9e9e);
    this.time.delayedCall(160, () => this.player.clearTint());
    if (this.save.hearts <= 0) {
      this.save.hearts = this.save.maxHearts;
      this.save.stamina = this.save.maxStamina;
      this.player.setPosition(SAFE_POINT.x, SAFE_POINT.y);
      this.showMessage('你被送回岚谷村，成长保留。');
    }
  }

  private dropReward(x: number, y: number, reward: 'rupee' | 'heart'): void {
    if (reward === 'heart' && this.save.hearts < this.save.maxHearts) {
      this.save.hearts += 1;
      this.showMessage('捡到红心，恢复 1 点生命。');
    } else {
      const amount = Phaser.Math.Between(1, 5);
      this.save.rupees += amount;
      this.showMessage(`捡到 ${amount} 卢比。`);
    }
    this.add.image(x, y - 6, reward === 'heart' ? 'heartDrop' : 'rupee').setDepth(60);
    this.time.delayedCall(360, () => this.children.getChildren().filter((obj) => obj instanceof Phaser.GameObjects.Image && obj.x === x).forEach((obj) => obj.destroy()));
  }

  private addSparkle(x: number, y: number): void {
    const star = this.add.star(x, y, 5, 4, 13, 0xffe27a, 0.68).setDepth(19);
    this.tweens.add({ targets: star, alpha: 0.16, scale: 1.5, duration: 900, yoyo: true, repeat: -1 });
  }

  private updateHud(): void {
    this.ui.clear();
    this.ui.fillStyle(0x07110e, 0.68).fillRoundedRect(10, 8, 346, 94, 8).fillRoundedRect(702, 8, 248, 154, 8);
    this.ui.lineStyle(2, 0xf2d474, 0.58).strokeRoundedRect(10, 8, 346, 94, 8).strokeRoundedRect(702, 8, 248, 154, 8);
    for (let i = 0; i < this.save.maxHearts; i += 1) {
      const x = 30 + i * 24;
      const filled = i < this.save.hearts;
      this.ui.fillStyle(filled ? 0xe9435f : 0x4b2832, 1).fillCircle(x, 28, 8).fillCircle(x + 8, 28, 8).fillTriangle(x - 8, 31, x + 16, 31, x + 4, 47);
    }
    this.ui.fillStyle(0x17351d, 1).fillRoundedRect(24, 56, 194, 14, 6);
    this.ui.fillStyle(0x6fdf79, 1).fillRoundedRect(24, 56, 194 * (this.save.stamina / this.save.maxStamina), 14, 6);
    this.statsText.setText(`体力 ${Math.round(this.save.stamina)}/${this.save.maxStamina}`);
    this.rupeeText.setText(`◆ ${this.save.rupees}`);
    this.gearText.setText([
      this.save.inventory.sword ? '剑' : '空手',
      this.save.inventory.shield ? '盾' : '无盾',
      this.save.inventory.bow ? '弓' : '无弓',
      this.save.inventory.glider ? '布翼' : '无布翼',
    ].join('  '));
    this.questText.setText(['冒险札记', ...QUEST_LABELS.map(([id, label]) => `${this.save.quests[id] ? '◆' : '◇'} ${label}`)].join('\n'));
  }

  private burst(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.2, 0.2);
      const particle = this.add.rectangle(x, y, 5, 5, color, 1).setDepth(80);
      this.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * Phaser.Math.Between(26, 68),
        y: y + Math.sin(angle) * Phaser.Math.Between(26, 68),
        alpha: 0,
        scale: 0.2,
        duration: Phaser.Math.Between(240, 460),
        onComplete: () => particle.destroy(),
      });
    }
  }

  private showMessage(text: string): void {
    this.messageText?.setText(text);
    this.messageTimer = 2600;
  }

  private persist(): void {
    if (!this.player) return;
    this.save.x = Math.round(this.player.x);
    this.save.y = Math.round(this.player.y);
    writeSave(this.save);
  }
}
