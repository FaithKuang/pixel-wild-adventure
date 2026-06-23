import Phaser from 'phaser';
import {
  COLLECTIBLES,
  ENEMIES,
  NPCS,
  QUESTS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type CollectibleConfig,
  type EnemyConfig,
  type NpcConfig,
  type Rarity,
} from './content';
import { defaultSave, loadSave, resetSave, writeSave, type SaveData } from './save';

type NpcActor = {
  config: NpcConfig;
  sprite: Phaser.GameObjects.Container;
};

type ActionButton = {
  circle: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
};

const PLAYER_SPEED = 168;
const GLIDE_SPEED = 246;
const SHIELD_SPEED = 104;
const SAFE_POINT = { x: 300, y: 430 };
const CAVE_RECT = new Phaser.Geom.Rectangle(1930, 1080, 360, 430);

const TREE_POINTS = [
  [1090, 260],
  [1180, 310],
  [1270, 245],
  [1390, 350],
  [1700, 300],
  [1820, 360],
  [1900, 300],
  [1320, 520],
  [1515, 900],
  [760, 960],
];

const ROCK_POINTS = [
  [740, 770],
  [1220, 860],
  [1740, 820],
  [1960, 1240],
  [2190, 1410],
  [2140, 1130],
];

const RARITY_COLOR: Record<Rarity, number> = {
  common: 0xf7e6a2,
  rare: 0x6dd6ff,
  epic: 0xffd45c,
};

export class AdventureScene extends Phaser.Scene {
  private save: SaveData = defaultSave();
  private player!: Phaser.Physics.Arcade.Sprite;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private shieldBubble!: Phaser.GameObjects.Arc;
  private gliderWing!: Phaser.GameObjects.Image;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private obstacles!: Phaser.Physics.Arcade.StaticGroup;
  private rifts!: Phaser.Physics.Arcade.StaticGroup;
  private collectibles!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private arrows!: Phaser.Physics.Arcade.Group;
  private npcs: NpcActor[] = [];
  private facing = new Phaser.Math.Vector2(1, 0);
  private joystickVector = new Phaser.Math.Vector2(0, 0);
  private joystickPointerId: number | null = null;
  private joystickStart = new Phaser.Math.Vector2(118, 424);
  private joystickBase!: Phaser.GameObjects.Arc;
  private joystickKnob!: Phaser.GameObjects.Arc;
  private uiGraphics!: Phaser.GameObjects.Graphics;
  private statsText!: Phaser.GameObjects.Text;
  private gearText!: Phaser.GameObjects.Text;
  private questText!: Phaser.GameObjects.Text;
  private rupeeText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private pickupTitle!: Phaser.GameObjects.Text;
  private pickupBody!: Phaser.GameObjects.Text;
  private actionButtons: ActionButton[] = [];
  private shieldHeld = false;
  private glideHeld = false;
  private shieldTouchHeld = false;
  private glideTouchHeld = false;
  private gliding = false;
  private attackCooldown = 0;
  private bowCooldown = 0;
  private hurtCooldown = 0;
  private autosaveTimer = 0;
  private messageTimer = 0;
  private pickupTimer = 0;

  constructor() {
    super('AdventureScene');
  }

  create(): void {
    this.save = loadSave();
    this.createTextures();
    this.drawWorld();
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    this.obstacles = this.physics.add.staticGroup();
    this.rifts = this.physics.add.staticGroup();
    this.collectibles = this.physics.add.group({ allowGravity: false, immovable: true });
    this.enemies = this.physics.add.group({ allowGravity: false });
    this.arrows = this.physics.add.group({ allowGravity: false });

    this.createObstacles();
    this.createPlayer();
    this.createCollectibles();
    this.createNpcs();
    this.createEnemies();
    this.createCollisions();
    this.createControls();
    this.createHud();

    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);

    this.events.on('force-save', () => this.persist());
    this.showMessage('岚谷醒来：先拔剑，再去东边营地。');
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.attackCooldown = Math.max(0, this.attackCooldown - delta);
    this.bowCooldown = Math.max(0, this.bowCooldown - delta);
    this.hurtCooldown = Math.max(0, this.hurtCooldown - delta);
    this.messageTimer = Math.max(0, this.messageTimer - delta);
    this.pickupTimer = Math.max(0, this.pickupTimer - delta);
    this.autosaveTimer += delta;

    this.updatePlayer(dt);
    this.updateEnemies(delta);
    this.updateQuestTriggers();
    this.updateHud();

    if (this.messageTimer <= 0) {
      this.messageText.setText('');
    }
    if (this.pickupTimer <= 0) {
      this.pickupTitle.setText('');
      this.pickupBody.setText('');
    }

    if (this.autosaveTimer >= 2000) {
      this.persist();
      this.autosaveTimer = 0;
    }
  }

  private createTextures(): void {
    this.makePixelTexture('hero', [
      '....gggg....',
      '...gggggg...',
      '..gggggggg..',
      '...sssss....',
      '..sseeses...',
      '..sssnnss...',
      '...sttts....',
      '..gtttttg...',
      '.ggtbbbbgg.',
      '..gtbbbbtg.',
      '..gtdbbdtg.',
      '...bbbbbb..',
      '...bb..bb..',
      '..rr....rr.',
      '..rr....rr.',
      '.rrrr..rrrr',
    ], {
      g: 0x3fa45a,
      s: 0xf2c982,
      e: 0x1e2b2f,
      n: 0x8b4b2c,
      t: 0x2d7d48,
      b: 0x2f5d8c,
      d: 0xd7a64b,
      r: 0x6b3c24,
    }, 3);

    this.makePixelTexture('slime', [
      '....bbbb....',
      '..bbbbbbbb..',
      '.bbccccccbb.',
      'bbccdccdccbb',
      'bbccccccccbb',
      '.bbccccccbb.',
      '..bbcccbbb..',
      '....bbbb....',
    ], { b: 0x1f6484, c: 0x5fc7db, d: 0x102b3a }, 3);

    this.makePixelTexture('boar', [
      '..rrrrrrrr..',
      '.rppppppppr.',
      'rpppwwwwpppr',
      'rppweppewppr',
      'rpppmmmmpppr',
      '.rrpffffprr.',
      '..rrhhhhrr..',
      '.bbrrrrrrbb.',
      'bb..bbbb..bb',
    ], {
      r: 0x5b2e25,
      p: 0x9b5b45,
      w: 0xf0d5a4,
      e: 0x1b1010,
      m: 0x3d1d1d,
      f: 0xe6c06d,
      h: 0xffffff,
      b: 0x2f2522,
    }, 3);

    this.makePixelTexture('sentinel', [
      '...aaaaaa...',
      '..abbbbbba..',
      '.abbccccbba.',
      '.abcdeedcba.',
      '.abbccccbba.',
      '..abbbbbba..',
      '..aaaffa...',
      '.aggffffgga.',
      'aggffhhffgga',
      '.aggffffgga.',
      '..aaaffa...',
      '..ll....ll..',
    ], {
      a: 0x6a7c82,
      b: 0x9fb7bd,
      c: 0xcfd9d2,
      d: 0x56d7ff,
      e: 0x163b4a,
      f: 0x48545b,
      g: 0xffb84a,
      h: 0x2dd6ff,
      l: 0x39464a,
    }, 3);

    this.makePixelTexture('sword', [
      '..........w.',
      '.........ww.',
      '........www.',
      '.......www..',
      '......www...',
      '.ggggwww....',
      '..yywww.....',
      '...yw......',
    ], { w: 0xeef6ff, g: 0x315c36, y: 0xd69a32 }, 3);

    this.makePixelTexture('shield', [
      '..bbbbbb..',
      '.byyyyyyb.',
      'byyggggyyb',
      'bygyyyygyb',
      'bygyrrygyb',
      '.bygyygb.',
      '..byygb..',
      '...bb...',
    ], { b: 0x4b2f1c, y: 0xd8a447, g: 0x338f5a, r: 0xd95942 }, 3);

    this.makePixelTexture('bow', [
      '...bb...',
      '..b..b..',
      '.b....b.',
      '.b.y..b.',
      '.b..y.b.',
      '.b....b.',
      '..b..b..',
      '...bb...',
    ], { b: 0xa76b32, y: 0xf2d38b }, 4);

    this.makePixelTexture('heart', [
      '.rr..rr.',
      'rrrrrrrr',
      'rppppppr',
      '.rppppr.',
      '..rppr..',
      '...rr...',
    ], { r: 0xb71935, p: 0xff6f7d }, 4);

    this.makePixelTexture('stamina', [
      '..gggg..',
      '.gllllg.',
      'gllyyllg',
      'glyyyybg',
      'gllyylg.',
      '.gllllg.',
      '..gggg..',
    ], { g: 0x1e6b34, l: 0x69df78, y: 0xeaff9c, b: 0x35a44e }, 4);

    this.makePixelTexture('glider', [
      '....yyyy....',
      '..yybbbbby..',
      '.ybbwwwwwbby',
      'ybbwwyyywwbb',
      'ybwwygggywwb',
      '.ywwgggggwy.',
      '..yyg...gy..',
    ], { y: 0xa97736, b: 0x5e4128, w: 0xe8d8a0, g: 0x3c8f67 }, 4);

    this.makePixelTexture('rupee', [
      '..g..',
      '.glg.',
      'glhlg',
      '.glg.',
      '..g..',
    ], { g: 0x125f45, l: 0x32d17d, h: 0xcaffd2 }, 5);

    this.makePixelTexture('arrow', ['yyyyyyyyw', '........w'], { y: 0xd8a447, w: 0xf6f0c6 }, 3);
    this.makePixelTexture('gliderWing', [
      'yy......yy',
      'ywwyyyywwy',
      '.ywwwwwwy.',
      '..yywwyy..',
    ], { y: 0xa97037, w: 0xe6d49a }, 5);
  }

  private makePixelTexture(key: string, rows: string[], palette: Record<string, number>, scale: number): void {
    if (this.textures.exists(key)) {
      return;
    }

    const width = rows[0].length * scale;
    const height = rows.length * scale;
    const g = this.add.graphics();

    rows.forEach((row, y) => {
      [...row].forEach((cell, x) => {
        if (cell === '.') {
          return;
        }
        g.fillStyle(palette[cell] ?? 0xffffff, 1);
        g.fillRect(x * scale, y * scale, scale, scale);
      });
    });

    g.generateTexture(key, width, height);
    g.destroy();
  }

  private drawWorld(): void {
    const g = this.add.graphics();
    g.setDepth(-100);
    g.fillStyle(0x355f3b, 1);
    g.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    for (let x = 0; x < WORLD_WIDTH; x += 48) {
      for (let y = 0; y < WORLD_HEIGHT; y += 48) {
        g.fillStyle((x / 48 + y / 48) % 2 === 0 ? 0x437a45 : 0x3c7041, 0.95);
        g.fillRect(x, y, 46, 46);
        if ((x * 13 + y * 7) % 5 === 0) {
          g.fillStyle(0xe6d56c, 0.55);
          g.fillRect(x + 10, y + 14, 4, 4);
          g.fillRect(x + 30, y + 30, 3, 3);
        }
      }
    }

    this.drawPath(g, 160, 384, 760, 58);
    this.drawPath(g, 820, 430, 82, 440);
    this.drawPath(g, 890, 810, 650, 62);

    this.drawWater(g, 1450, 0, 145, 620);
    this.drawWater(g, 1510, 540, 165, 240);
    this.drawWater(g, 1560, 760, 130, 320);

    this.drawForest(g, 1040, 210, 520, 270);
    this.drawForest(g, 1650, 250, 330, 230);
    this.drawCave(g);
    this.drawVillage(g);
    this.drawCamp(g);

    for (const [x, y] of TREE_POINTS) {
      this.drawTree(x, y);
    }
    for (const [x, y] of ROCK_POINTS) {
      this.drawRock(x, y);
    }

    this.addAreaLabel(268, 260, '岚谷村');
    this.addAreaLabel(895, 560, '猪面营地');
    this.addAreaLabel(1120, 170, '松针林');
    this.addAreaLabel(1700, 210, '心泉');
    this.addAreaLabel(1980, 1035, '古风遗迹');
  }

  private drawPath(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, height: number): void {
    g.fillStyle(0x9b7445, 1);
    g.fillRoundedRect(x, y, width, height, 12);
    g.fillStyle(0xd0a365, 0.34);
    g.fillRoundedRect(x + 8, y + 9, width - 16, height - 18, 8);
  }

  private drawWater(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, height: number): void {
    g.fillStyle(0x236aa0, 1);
    g.fillRoundedRect(x, y, width, height, 12);
    g.fillStyle(0x59c6df, 0.5);
    for (let yy = y + 26; yy < y + height; yy += 52) {
      g.fillRect(x + 18, yy, width - 36, 5);
    }
  }

  private drawForest(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, height: number): void {
    g.fillStyle(0x214f34, 0.75);
    g.fillRoundedRect(x, y, width, height, 18);
    g.fillStyle(0x58a15d, 0.35);
    g.fillRoundedRect(x + 18, y + 18, width - 36, height - 36, 14);
  }

  private drawCave(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(0x735b47, 1);
    g.fillRoundedRect(1850, 1020, 520, 500, 16);
    g.fillStyle(0x1f2524, 1);
    g.fillRoundedRect(1930, 1080, 360, 430, 10);
    g.fillStyle(0x323d39, 1);
    g.fillRoundedRect(1970, 1130, 280, 330, 8);
    g.fillStyle(0x6ee0ff, 0.28);
    g.fillRect(2050, 1120, 120, 8);
    g.fillRect(1998, 1310, 180, 8);
  }

  private drawVillage(g: Phaser.GameObjects.Graphics): void {
    this.drawHouse(g, 250, 300, 96, 70);
    this.drawHouse(g, 480, 500, 130, 80);
    this.drawHouse(g, 650, 340, 110, 70);
    this.drawCampfire(405, 475);
  }

  private drawHouse(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, height: number): void {
    g.fillStyle(0x7c5634, 1);
    g.fillRect(x, y + 18, width, height - 18);
    g.fillStyle(0xbf8d49, 1);
    g.fillTriangle(x - 8, y + 20, x + width / 2, y - 18, x + width + 8, y + 20);
    g.fillStyle(0xf4d08a, 1);
    g.fillRect(x + width * 0.35, y + height * 0.45, width * 0.3, height * 0.38);
  }

  private drawCamp(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(0x5f3729, 0.86);
    g.fillRoundedRect(850, 570, 320, 210, 18);
    this.drawCampfire(1010, 670);
    g.fillStyle(0x362319, 1);
    g.fillRect(910, 600, 68, 42);
    g.fillRect(1070, 710, 54, 36);
  }

  private drawCampfire(x: number, y: number): void {
    this.add.rectangle(x, y + 8, 44, 10, 0x4b2b1b, 1).setDepth(-12);
    this.add.triangle(x, y - 4, 0, 22, 12, 0, 24, 22, 0xffb43f, 1).setDepth(-11);
    this.add.triangle(x + 5, y, 0, 18, 9, 0, 18, 18, 0xff5938, 1).setDepth(-10);
  }

  private drawTree(x: number, y: number): void {
    this.add.ellipse(x, y + 25, 54, 18, 0x20311f, 0.28).setDepth(-30);
    this.add.rectangle(x, y + 18, 14, 40, 0x6c4428, 1).setDepth(-22);
    this.add.triangle(x, y - 42, 0, 76, 42, 0, 84, 76, 0x1f5a37, 1).setDepth(-21);
    this.add.triangle(x, y - 16, 0, 66, 36, 0, 72, 66, 0x2d7a45, 1).setDepth(-20);
  }

  private drawRock(x: number, y: number): void {
    this.add.ellipse(x, y + 12, 58, 18, 0x1b211d, 0.24).setDepth(-25);
    const rock = this.add.polygon(x, y, [
      -28, 12,
      -18, -10,
      6, -18,
      28, -2,
      22, 18,
      -12, 20,
    ], 0x70776d, 1);
    rock.setStrokeStyle(4, 0x454b45).setDepth(-24);
  }

  private addAreaLabel(x: number, y: number, text: string): void {
    this.add
      .text(x, y, text, {
        fontSize: '22px',
        color: '#fff2b8',
        stroke: '#1d241c',
        strokeThickness: 4,
      })
      .setDepth(-10);
  }

  private createPlayer(): void {
    this.playerShadow = this.add.ellipse(this.save.x, this.save.y + 18, 40, 15, 0x0f1712, 0.35).setDepth(10);
    this.player = this.physics.add.sprite(this.save.x, this.save.y, 'hero');
    this.player.setDepth(24);
    this.player.setCollideWorldBounds(true);
    this.player.body?.setSize(24, 30).setOffset(6, 10);
    this.shieldBubble = this.add.circle(this.save.x, this.save.y, 34, 0x86d7ff, 0).setDepth(23);
    this.shieldBubble.setStrokeStyle(4, 0xbceeff, 0);
    this.gliderWing = this.add.image(this.save.x, this.save.y - 30, 'gliderWing').setDepth(25).setVisible(false);
  }

  private createObstacles(): void {
    this.addObstacle(1460, 0, 120, 620);
    this.addObstacle(1510, 540, 150, 240);
    this.addObstacle(1560, 760, 120, 320);
    this.addRift(1840, 830, 230, 78);
    this.addRift(1810, 1110, 120, 330);
    this.addRift(2265, 1040, 80, 480);
    this.addObstacle(250, 300, 96, 70);
    this.addObstacle(480, 500, 130, 80);
    this.addObstacle(650, 340, 110, 70);

    for (const [x, y] of TREE_POINTS) {
      this.addObstacle(x - 18, y + 4, 36, 42);
    }
    for (const [x, y] of ROCK_POINTS) {
      this.addObstacle(x - 24, y - 4, 48, 36);
    }
  }

  private addObstacle(x: number, y: number, width: number, height: number): void {
    const rect = this.add.rectangle(x + width / 2, y + height / 2, width, height, 0x000000, 0);
    this.physics.add.existing(rect, true);
    this.obstacles.add(rect);
  }

  private addRift(x: number, y: number, width: number, height: number): void {
    const rect = this.add.rectangle(x + width / 2, y + height / 2, width, height, 0x0b0f10, 0.55);
    rect.setDepth(-18);
    rect.setStrokeStyle(3, 0x6be4ff, 0.18);
    this.physics.add.existing(rect, true);
    this.rifts.add(rect);
  }

  private createCollectibles(): void {
    for (const item of COLLECTIBLES) {
      if (this.save.collected.includes(item.id)) {
        continue;
      }
      this.spawnCollectible(item);
    }
  }

  private spawnCollectible(item: CollectibleConfig): void {
    const auraColor = RARITY_COLOR[item.rarity];
    const aura = this.add.circle(item.x, item.y, item.rarity === 'epic' ? 42 : 34, auraColor, 0.2).setDepth(13);
    aura.setStrokeStyle(3, auraColor, 0.72);
    this.tweens.add({
      targets: aura,
      scale: item.rarity === 'epic' ? 1.18 : 1.08,
      alpha: 0.08,
      duration: 900,
      yoyo: true,
      repeat: -1,
    });

    const sprite = this.physics.add.sprite(item.x, item.y, item.kind);
    sprite.setData('item', item);
    sprite.setData('aura', aura);
    sprite.setDepth(16);
    this.collectibles.add(sprite);
    this.tweens.add({
      targets: sprite,
      y: item.y - 8,
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });

    const label = this.add
      .text(item.x, item.y + 36, item.label, {
        fontSize: item.rarity === 'epic' ? '16px' : '14px',
        color: '#fff5be',
        stroke: '#172018',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(17);
    sprite.setData('label', label);
  }

  private createNpcs(): void {
    this.npcs = NPCS.map((config) => {
      const container = this.add.container(config.x, config.y).setDepth(18);
      const shadow = this.add.ellipse(0, 20, 38, 12, 0x0d1510, 0.28);
      const body = this.add.rectangle(0, 2, 26, 36, 0xf0bd61, 1).setStrokeStyle(3, 0x563719);
      const hood = this.add.triangle(0, -22, -18, 14, 0, -18, 18, 14, 0x51724a, 1);
      const face = this.add.rectangle(0, -4, 16, 12, 0xf0cd93, 1);
      container.add([shadow, body, hood, face]);
      this.add
        .text(config.x, config.y + 36, config.name, {
          fontSize: '14px',
          color: '#fff2bd',
          stroke: '#1d241c',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(19);
      return { config, sprite: container };
    });
  }

  private createEnemies(): void {
    for (const config of ENEMIES) {
      if (this.save.defeated.includes(config.id)) {
        continue;
      }

      const sprite = this.physics.add.sprite(config.x, config.y, config.kind);
      sprite.setData('config', config);
      sprite.setData('homeX', config.x);
      sprite.setData('homeY', config.y);
      sprite.setData('hp', config.kind === 'sentinel' ? 5 : config.kind === 'boar' ? 3 : 2);
      sprite.setData('attackTimer', 0);
      sprite.setData('wanderSeed', Math.random() * 1000);
      sprite.setDepth(22);
      sprite.setCollideWorldBounds(true);
      this.enemies.add(sprite);

      this.add
        .text(config.x, config.y - 38, config.name, {
          fontSize: '12px',
          color: '#ffe3c6',
          stroke: '#2b1510',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(23)
        .setData('enemy', sprite);
    }
  }

  private createCollisions(): void {
    this.physics.add.collider(this.player, this.obstacles);
    this.physics.add.collider(this.player, this.rifts, undefined, () => !this.gliding, this);
    this.physics.add.collider(this.enemies, this.obstacles);
    this.physics.add.collider(this.enemies, this.rifts);
    this.physics.add.overlap(this.player, this.collectibles, (_player, object) => {
      this.collectItem(object as Phaser.Physics.Arcade.Sprite);
    });
    this.physics.add.overlap(this.arrows, this.enemies, (arrow, enemy) => {
      arrow.destroy();
      this.damageEnemy(enemy as Phaser.Physics.Arcade.Sprite, 1);
    });
  }

  private createControls(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      throw new Error('Keyboard input unavailable');
    }

    this.cursors = keyboard.createCursorKeys();
    this.keys = keyboard.addKeys('W,A,S,D,J,K,L,E,SPACE,R') as Record<
      string,
      Phaser.Input.Keyboard.Key
    >;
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
      if (pointer.id !== this.joystickPointerId) {
        return;
      }

      const delta = new Phaser.Math.Vector2(pointer.x - this.joystickStart.x, pointer.y - this.joystickStart.y);
      const distance = Math.min(56, delta.length());
      this.joystickVector = delta.length() > 0 ? delta.normalize().scale(distance / 56) : delta;
      this.joystickKnob.setPosition(
        this.joystickStart.x + this.joystickVector.x * 56,
        this.joystickStart.y + this.joystickVector.y * 56,
      );
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id === this.joystickPointerId) {
        this.joystickPointerId = null;
        this.joystickVector.set(0, 0);
        this.joystickBase.setPosition(118, 424);
        this.joystickKnob.setPosition(118, 424);
      }
    });
  }

  private createHud(): void {
    this.uiGraphics = this.add.graphics().setScrollFactor(0).setDepth(900);
    this.statsText = this.add
      .text(22, 16, '', {
        fontSize: '18px',
        color: '#fff5c8',
        stroke: '#102018',
        strokeThickness: 4,
      })
      .setScrollFactor(0)
      .setDepth(910);
    this.rupeeText = this.add
      .text(200, 18, '', {
        fontSize: '18px',
        color: '#baffcf',
        stroke: '#102018',
        strokeThickness: 4,
      })
      .setScrollFactor(0)
      .setDepth(910);
    this.gearText = this.add
      .text(24, 66, '', {
        fontSize: '15px',
        color: '#e8f8d5',
        stroke: '#102018',
        strokeThickness: 4,
      })
      .setScrollFactor(0)
      .setDepth(910);
    this.questText = this.add
      .text(700, 14, '', {
        fontSize: '14px',
        color: '#fff5c8',
        stroke: '#102018',
        strokeThickness: 4,
        lineSpacing: 5,
      })
      .setScrollFactor(0)
      .setDepth(910);
    this.messageText = this.add
      .text(480, 100, '', {
        fontSize: '20px',
        color: '#fff8d8',
        stroke: '#172018',
        strokeThickness: 5,
        align: 'center',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(930);
    this.pickupTitle = this.add
      .text(480, 152, '', {
        fontSize: '24px',
        color: '#ffe589',
        stroke: '#271a0b',
        strokeThickness: 6,
        align: 'center',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(930);
    this.pickupBody = this.add
      .text(480, 184, '', {
        fontSize: '15px',
        color: '#fff5d0',
        stroke: '#271a0b',
        strokeThickness: 4,
        align: 'center',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(930);

    this.joystickBase = this.add.circle(118, 424, 66, 0x0f1a17, 0.48).setScrollFactor(0).setDepth(930);
    this.joystickBase.setStrokeStyle(4, 0xf2e7ad, 0.7);
    this.joystickKnob = this.add.circle(118, 424, 30, 0xf2e7ad, 0.76).setScrollFactor(0).setDepth(931);
    this.joystickKnob.setStrokeStyle(3, 0x23392e, 0.78);

    this.makeActionButton(850, 410, '剑', 0xc95846, () => this.attack());
    this.makeActionButton(770, 472, '盾', 0x4f8dc2, () => {
      this.shieldTouchHeld = true;
    }, () => {
      this.shieldTouchHeld = false;
    });
    this.makeActionButton(858, 500, '弓', 0xd39a40, () => this.shootArrow());
    this.makeActionButton(684, 430, '翔', 0x66a8c8, () => {
      this.glideTouchHeld = true;
    }, () => {
      this.glideTouchHeld = false;
    });
    this.makeActionButton(762, 380, '谈', 0x6fac5b, () => this.interact());

    const reset = this.add
      .text(886, 505, '重置', {
        fontSize: '14px',
        color: '#ffe8d0',
        backgroundColor: '#49302c',
        padding: { x: 8, y: 5 },
      })
      .setScrollFactor(0)
      .setDepth(940)
      .setInteractive({ useHandCursor: true });
    reset.on('pointerdown', () => {
      this.save = resetSave();
      this.scene.restart();
    });
  }

  private makeActionButton(
    x: number,
    y: number,
    label: string,
    color: number,
    onDown: () => void,
    onUp?: () => void,
  ): void {
    const circle = this.add.circle(x, y, 36, color, 0.78).setScrollFactor(0).setDepth(930);
    circle.setStrokeStyle(4, 0xfff1bd, 0.78);
    circle.setInteractive({ useHandCursor: true });
    const text = this.add
      .text(x, y, label, {
        fontSize: '19px',
        color: '#fff8d8',
        stroke: '#172018',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(931);

    circle.on('pointerdown', onDown);
    circle.on('pointerup', () => onUp?.());
    circle.on('pointerout', () => onUp?.());
    this.actionButtons.push({ circle, label: text });
  }

  private updatePlayer(dt: number): void {
    if (Phaser.Input.Keyboard.JustDown(this.keys.J)) {
      this.attack();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.L)) {
      this.shootArrow();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.E)) {
      this.interact();
    }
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
      this.facing.copy(move);
    }

    this.updateGlideState(dt, move.lengthSq() > 0);
    const speed = this.gliding ? GLIDE_SPEED : this.shieldHeld ? SHIELD_SPEED : PLAYER_SPEED;
    this.player.setVelocity(move.x * speed, move.y * speed);
    this.player.setTint(this.gliding ? 0xc6f1ff : 0xffffff);
    this.player.flipX = this.facing.x < -0.2;
    this.playerShadow.setPosition(this.player.x, this.player.y + 22);
    this.shieldBubble.setPosition(this.player.x + this.facing.x * 12, this.player.y + this.facing.y * 12);
    this.shieldBubble.setAlpha(this.shieldHeld && this.save.inventory.shield ? 0.28 : 0);
    this.shieldBubble.setStrokeStyle(4, 0xbceeff, this.shieldHeld && this.save.inventory.shield ? 0.92 : 0);
    this.gliderWing.setPosition(this.player.x, this.player.y - 34);
    this.gliderWing.setVisible(this.gliding);
  }

  private updateGlideState(dt: number, moving: boolean): void {
    if (this.glideHeld && !this.save.inventory.glider) {
      this.showMessage('还没有风行布翼，先去古风遗迹。');
      this.glideHeld = false;
      this.gliding = false;
      return;
    }

    this.gliding = this.glideHeld && this.save.stamina > 1 && moving;
    if (this.gliding) {
      this.save.stamina = Math.max(0, this.save.stamina - 22 * dt);
      if (this.save.stamina <= 0) {
        this.glideHeld = false;
        this.gliding = false;
        this.showMessage('体力耗尽，落回地面。');
      }
    } else {
      this.save.stamina = Math.min(this.save.maxStamina, this.save.stamina + 15 * dt);
    }
  }

  private updateEnemies(delta: number): void {
    this.enemies.children.iterate((child) => {
      const enemy = child as Phaser.Physics.Arcade.Sprite | undefined;
      if (!enemy?.active) {
        return true;
      }

      const config = enemy.getData('config') as EnemyConfig;
      const vector = new Phaser.Math.Vector2(this.player.x - enemy.x, this.player.y - enemy.y);
      const distance = vector.length();
      const speed = config.kind === 'sentinel' ? 78 : config.kind === 'boar' ? 116 : 88;

      if (distance < 285) {
        const chase = vector.normalize();
        enemy.setVelocity(chase.x * speed, chase.y * speed);
      } else {
        const seed = enemy.getData('wanderSeed') as number;
        const home = new Phaser.Math.Vector2(enemy.getData('homeX') as number, enemy.getData('homeY') as number);
        const drift = new Phaser.Math.Vector2(
          Math.cos(this.time.now / 900 + seed),
          Math.sin(this.time.now / 1200 + seed),
        );
        const homePull = home.subtract(new Phaser.Math.Vector2(enemy.x, enemy.y)).scale(0.006);
        const velocity = drift.add(homePull).normalize().scale(speed * 0.35);
        enemy.setVelocity(velocity.x, velocity.y);
      }

      enemy.flipX = enemy.body?.velocity.x ? enemy.body.velocity.x < 0 : false;
      const attackTimer = Math.max(0, (enemy.getData('attackTimer') as number) - delta);
      enemy.setData('attackTimer', attackTimer);
      if (distance < 42 && attackTimer <= 0) {
        this.damagePlayer(enemy);
        enemy.setData('attackTimer', config.kind === 'boar' ? 700 : 850);
      }

      return true;
    });
  }

  private attack(): void {
    if (!this.save.inventory.sword) {
      this.showMessage('先拔出晨星短剑。');
      return;
    }
    if (this.attackCooldown > 0) {
      return;
    }

    this.attackCooldown = 300;
    const center = new Phaser.Math.Vector2(this.player.x, this.player.y).add(this.facing.clone().scale(42));
    const slash = this.add.ellipse(center.x, center.y, 72, 44, 0xfff1b8, 0.32);
    slash.rotation = this.facing.angle();
    slash.setStrokeStyle(6, 0xffdd66, 0.88);
    slash.setDepth(36);
    this.tweens.add({
      targets: slash,
      alpha: 0,
      scaleX: 1.38,
      scaleY: 1.18,
      duration: 150,
      onComplete: () => slash.destroy(),
    });
    this.burst(center.x, center.y, 0xffe17a, 7);

    this.enemies.children.iterate((child) => {
      const enemy = child as Phaser.Physics.Arcade.Sprite | undefined;
      if (!enemy?.active) {
        return true;
      }

      const distance = Phaser.Math.Distance.Between(center.x, center.y, enemy.x, enemy.y);
      if (distance <= 62) {
        this.damageEnemy(enemy, 1);
      }

      return true;
    });
  }

  private shootArrow(): void {
    if (!this.save.inventory.bow) {
      this.showMessage('还没有游侠木弓，去松针林找找。');
      return;
    }
    if (this.bowCooldown > 0) {
      return;
    }

    this.bowCooldown = 470;
    const arrow = this.physics.add.sprite(
      this.player.x + this.facing.x * 32,
      this.player.y + this.facing.y * 32,
      'arrow',
    );
    arrow.rotation = this.facing.angle();
    arrow.setDepth(34);
    arrow.setVelocity(this.facing.x * 420, this.facing.y * 420);
    this.arrows.add(arrow);
    this.time.delayedCall(1200, () => arrow.destroy());
  }

  private interact(): void {
    const nearestNpc = this.npcs
      .map((npc) => ({
        npc,
        distance: Phaser.Math.Distance.Between(this.player.x, this.player.y, npc.config.x, npc.config.y),
      }))
      .sort((a, b) => a.distance - b.distance)[0];

    if (nearestNpc && nearestNpc.distance < 88) {
      const lines = nearestNpc.npc.config.lines;
      const line = lines[Math.floor(Math.random() * lines.length)];
      this.showMessage(`${nearestNpc.npc.config.name}：${line}`);
      return;
    }

    if (Phaser.Geom.Rectangle.Contains(CAVE_RECT, this.player.x, this.player.y)) {
      this.save.quests.cave = true;
      this.showMessage('你听见遗迹深处的风声，任务已记录。');
      this.persist();
      return;
    }

    if (Phaser.Math.Distance.Between(this.player.x, this.player.y, 405, 475) < 120) {
      this.save.hearts = this.save.maxHearts;
      this.showMessage('在篝火旁休息，心心恢复了。');
      return;
    }

    this.showMessage('附近没有可互动的东西。');
  }

  private collectItem(sprite: Phaser.Physics.Arcade.Sprite): void {
    const item = sprite.getData('item') as CollectibleConfig;
    const aura = sprite.getData('aura') as Phaser.GameObjects.Arc | undefined;
    const label = sprite.getData('label') as Phaser.GameObjects.Text | undefined;

    if (item.kind !== 'rupee' && this.save.collected.includes(item.id)) {
      sprite.destroy();
      aura?.destroy();
      label?.destroy();
      return;
    }

    if (item.kind !== 'rupee') {
      this.save.collected.push(item.id);
    }

    switch (item.kind) {
      case 'sword':
        this.save.inventory.sword = true;
        this.save.quests.sword = true;
        this.showPickup(item);
        break;
      case 'shield':
        this.save.inventory.shield = true;
        this.showPickup(item);
        break;
      case 'bow':
        this.save.inventory.bow = true;
        this.save.quests.bow = true;
        this.showPickup(item);
        break;
      case 'heart':
        this.save.maxHearts += 1;
        this.save.hearts = this.save.maxHearts;
        this.showPickup(item);
        break;
      case 'stamina':
        this.save.maxStamina += 20;
        this.save.stamina = this.save.maxStamina;
        this.showPickup(item);
        break;
      case 'glider':
        this.save.inventory.glider = true;
        this.save.quests.glider = true;
        this.save.quests.cave = true;
        this.showPickup(item);
        break;
      case 'rupee':
        this.save.rupees += item.value ?? 1;
        this.showMessage(`获得 ${item.value ?? 1} 枚翡翠卢比。`);
        break;
    }

    this.burst(sprite.x, sprite.y, RARITY_COLOR[item.rarity], item.rarity === 'epic' ? 18 : 10);
    sprite.destroy();
    aura?.destroy();
    label?.destroy();
    this.persist();
  }

  private showPickup(item: CollectibleConfig): void {
    this.pickupTitle.setText(`获得 ${item.label}`);
    this.pickupTitle.setColor(`#${RARITY_COLOR[item.rarity].toString(16).padStart(6, '0')}`);
    this.pickupBody.setText(item.description);
    this.pickupTimer = 3400;
    this.cameras.main.flash(180, 255, 230, 130);
  }

  private damageEnemy(enemy: Phaser.Physics.Arcade.Sprite, amount: number): void {
    const hp = (enemy.getData('hp') as number) - amount;
    enemy.setData('hp', hp);
    enemy.setTint(0xfff2a8);
    enemy.setVelocity(enemy.body?.velocity.x ? -enemy.body.velocity.x * 0.35 : 0, enemy.body?.velocity.y ? -enemy.body.velocity.y * 0.35 : 0);
    this.time.delayedCall(90, () => enemy.clearTint());
    this.burst(enemy.x, enemy.y, 0xffdf79, 4);

    if (hp > 0) {
      return;
    }

    const config = enemy.getData('config') as EnemyConfig;
    if (!this.save.defeated.includes(config.id)) {
      this.save.defeated.push(config.id);
    }
    this.spawnLoot(enemy.x, enemy.y, config);
    this.burst(enemy.x, enemy.y, config.kind === 'sentinel' ? 0x62e3ff : 0xff7d48, 16);
    enemy.destroy();
    this.checkCampQuest();
    this.persist();
  }

  private spawnLoot(x: number, y: number, enemy: EnemyConfig): void {
    const item: CollectibleConfig = {
      id: `loot-${enemy.id}-${Date.now()}`,
      kind: 'rupee',
      x,
      y,
      label: `+${enemy.reward}`,
      description: `${enemy.name} 掉落的战利品。`,
      rarity: enemy.reward >= 10 ? 'rare' : 'common',
      value: enemy.reward,
    };
    this.spawnCollectible(item);
  }

  private damagePlayer(enemy: Phaser.Physics.Arcade.Sprite): void {
    if (this.hurtCooldown > 0) {
      return;
    }

    this.hurtCooldown = 520;
    const toEnemy = new Phaser.Math.Vector2(enemy.x - this.player.x, enemy.y - this.player.y).normalize();
    const blocking = this.save.inventory.shield && this.shieldHeld && this.facing.dot(toEnemy) > 0.2;

    if (blocking && this.save.stamina >= 5) {
      this.save.stamina -= 5;
      this.showMessage('森纹圆盾挡住了正面攻击。');
      this.burst(this.player.x + this.facing.x * 20, this.player.y + this.facing.y * 20, 0x93dcff, 8);
      return;
    }

    this.save.hearts -= 1;
    this.cameras.main.shake(120, 0.006);
    this.player.setTint(0xffadad);
    this.time.delayedCall(160, () => this.player.clearTint());

    if (this.save.hearts <= 0) {
      this.save.hearts = this.save.maxHearts;
      this.save.stamina = this.save.maxStamina;
      this.player.setPosition(SAFE_POINT.x, SAFE_POINT.y);
      this.showMessage('你被送回岚谷村，成长进度已保留。');
    }
  }

  private checkCampQuest(): void {
    const campCleared = ['camp-slime-1', 'camp-slime-2', 'camp-boar-1'].every((id) =>
      this.save.defeated.includes(id),
    );
    if (campCleared && !this.save.quests.camp) {
      this.save.quests.camp = true;
      this.showMessage('猪面营地已清理，战利品归你了。');
      this.save.rupees += 10;
    }
  }

  private updateQuestTriggers(): void {
    if (Phaser.Geom.Rectangle.Contains(CAVE_RECT, this.player.x, this.player.y)) {
      this.save.quests.cave = true;
    }
    this.checkCampQuest();
  }

  private updateHud(): void {
    this.uiGraphics.clear();
    this.uiGraphics.fillStyle(0x081210, 0.58);
    this.uiGraphics.fillRoundedRect(10, 8, 330, 94, 8);
    this.uiGraphics.fillRoundedRect(694, 8, 256, 160, 8);
    this.uiGraphics.lineStyle(2, 0xf5d678, 0.56);
    this.uiGraphics.strokeRoundedRect(10, 8, 330, 94, 8);
    this.uiGraphics.strokeRoundedRect(694, 8, 256, 160, 8);

    for (let i = 0; i < this.save.maxHearts; i += 1) {
      const x = 28 + i * 24;
      const filled = i < this.save.hearts;
      this.uiGraphics.fillStyle(filled ? 0xe33f57 : 0x51313a, 1);
      this.uiGraphics.fillCircle(x, 26, 8);
      this.uiGraphics.fillCircle(x + 8, 26, 8);
      this.uiGraphics.fillTriangle(x - 8, 30, x + 16, 30, x + 4, 46);
    }

    this.uiGraphics.fillStyle(0x19351e, 0.95);
    this.uiGraphics.fillRoundedRect(24, 54, 190, 14, 6);
    this.uiGraphics.fillStyle(0x69d57b, 1);
    this.uiGraphics.fillRoundedRect(24, 54, 190 * (this.save.stamina / this.save.maxStamina), 14, 6);

    this.statsText.setText(`体力 ${Math.round(this.save.stamina)}/${this.save.maxStamina}`);
    this.rupeeText.setText(`◆ ${this.save.rupees}`);
    const gear = [
      this.save.inventory.sword ? '晨星剑' : '空手',
      this.save.inventory.shield ? '圆盾' : '无盾',
      this.save.inventory.bow ? '游侠弓' : '无弓',
      this.save.inventory.glider ? '布翼' : '无布翼',
    ].join('  ');
    this.gearText.setText(`装备 ${gear}`);

    this.questText.setText(
      [`冒险札记`, ...QUESTS.map((quest) => `${this.save.quests[quest.id] ? '◆' : '◇'} ${quest.label}`)].join(
        '\n',
      ),
    );
  }

  private burst(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.25, 0.25);
      const distance = Phaser.Math.Between(24, 64);
      const particle = this.add.rectangle(x, y, 5, 5, color, 1).setDepth(60);
      this.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        alpha: 0,
        scale: 0.2,
        duration: Phaser.Math.Between(260, 460),
        ease: 'Quad.out',
        onComplete: () => particle.destroy(),
      });
    }
  }

  private showMessage(text: string): void {
    this.messageText?.setText(text);
    this.messageTimer = 2600;
  }

  private persist(): void {
    if (!this.player) {
      return;
    }

    this.save.x = Math.round(this.player.x);
    this.save.y = Math.round(this.player.y);
    writeSave(this.save);
  }
}
