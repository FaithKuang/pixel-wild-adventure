import Phaser from 'phaser';
import { defaultSave, loadSave, resetSave, writeSave, type SaveData } from './save';

type Facing = 'down' | 'up' | 'left' | 'right';
type EnemyType = 'slime' | 'guard' | 'archer' | 'brute' | 'boss';

type WaveEnemy = {
  type: EnemyType;
  x: number;
  y: number;
};

type Wave = {
  title: string;
  reward: string;
  unlock?: 'shield' | 'bow' | 'cloak' | 'heart';
  enemies: WaveEnemy[];
};

const GAME_WIDTH = 852;
const GAME_HEIGHT = 393;
const PLAYER_SPEED = 158;
const DASH_SPEED = 420;
const SHIELD_SPEED = 92;
const COMBO_WINDOW = 1800;

const WAVES: Wave[] = [
  {
    title: '第 1 波：胶怪试炼',
    reward: '森纹圆盾',
    unlock: 'shield',
    enemies: [
      { type: 'slime', x: 602, y: 110 },
      { type: 'slime', x: 702, y: 206 },
      { type: 'slime', x: 604, y: 306 },
    ],
  },
  {
    title: '第 2 波：猪面护卫',
    reward: '游侠木弓',
    unlock: 'bow',
    enemies: [
      { type: 'guard', x: 590, y: 102 },
      { type: 'guard', x: 720, y: 294 },
      { type: 'slime', x: 666, y: 196 },
    ],
  },
  {
    title: '第 3 波：远程压制',
    reward: '疾风披风',
    unlock: 'cloak',
    enemies: [
      { type: 'archer', x: 640, y: 78 },
      { type: 'archer', x: 730, y: 314 },
      { type: 'guard', x: 562, y: 202 },
    ],
  },
  {
    title: '第 4 波：围攻宝雨',
    reward: '心心上限',
    unlock: 'heart',
    enemies: [
      { type: 'slime', x: 598, y: 70 },
      { type: 'slime', x: 742, y: 88 },
      { type: 'guard', x: 590, y: 322 },
      { type: 'archer', x: 752, y: 304 },
      { type: 'brute', x: 682, y: 196 },
    ],
  },
  {
    title: '最终波：古代爆奖机兵',
    reward: '大量卢比与稀有碎片',
    enemies: [
      { type: 'boss', x: 700, y: 196 },
      { type: 'guard', x: 590, y: 102 },
      { type: 'archer', x: 590, y: 302 },
    ],
  },
];

export class AdventureScene extends Phaser.Scene {
  private save: SaveData = defaultSave();
  private player!: Phaser.Physics.Arcade.Sprite;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private shieldBubble!: Phaser.GameObjects.Arc;
  private cloakTrail!: Phaser.GameObjects.Arc;
  private enemies!: Phaser.Physics.Arcade.Group;
  private arrows!: Phaser.Physics.Arcade.Group;
  private enemyShots!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.Group;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private hud!: Phaser.GameObjects.Graphics;
  private statsText!: Phaser.GameObjects.Text;
  private gearText!: Phaser.GameObjects.Text;
  private waveText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private rewardTitle!: Phaser.GameObjects.Text;
  private rewardBody!: Phaser.GameObjects.Text;
  private joystickBase!: Phaser.GameObjects.Arc;
  private joystickKnob!: Phaser.GameObjects.Arc;
  private joystickVector = new Phaser.Math.Vector2(0, 0);
  private joystickStart = new Phaser.Math.Vector2(92, 302);
  private joystickPointerId: number | null = null;
  private facing: Facing = 'right';
  private facingVector = new Phaser.Math.Vector2(1, 0);
  private attackStep = 0;
  private attackCooldown = 0;
  private attackChainTimer = 0;
  private bowCooldown = 0;
  private dashCooldown = 0;
  private dashTimer = 0;
  private hurtCooldown = 0;
  private shieldTouchHeld = false;
  private dashTouchQueued = false;
  private combo = 0;
  private comboTimer = 0;
  private waveIndex = 0;
  private waveActive = false;
  private rewardTimer = 0;
  private safe = { top: 10, right: 28, bottom: 10, left: 28 };

  constructor() {
    super('AdventureScene');
  }

  create(): void {
    this.save = loadSave();
    this.safe = this.readSafeInsets();
    this.createTextures();
    this.drawArena();

    this.physics.world.setBounds(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.enemies = this.physics.add.group({ allowGravity: false });
    this.arrows = this.physics.add.group({ allowGravity: false });
    this.enemyShots = this.physics.add.group({ allowGravity: false });
    this.pickups = this.physics.add.group({ allowGravity: false });

    this.createPlayer();
    this.createControls();
    this.createHud();
    this.createCollisions();
    this.startWave(0);

    this.events.on('force-save', () => this.persist());
    this.showMessage('iPhone 15 横屏战斗版：连击越高，爆得越爽。');
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.attackCooldown = Math.max(0, this.attackCooldown - delta);
    this.attackChainTimer = Math.max(0, this.attackChainTimer - delta);
    this.bowCooldown = Math.max(0, this.bowCooldown - delta);
    this.dashCooldown = Math.max(0, this.dashCooldown - delta);
    this.dashTimer = Math.max(0, this.dashTimer - delta);
    this.hurtCooldown = Math.max(0, this.hurtCooldown - delta);
    this.comboTimer = Math.max(0, this.comboTimer - delta);
    this.rewardTimer = Math.max(0, this.rewardTimer - delta);

    if (this.comboTimer <= 0) {
      this.combo = 0;
    }
    if (this.rewardTimer <= 0) {
      this.rewardTitle.setText('');
      this.rewardBody.setText('');
    }

    this.updatePlayer(dt);
    this.updateEnemies(delta);
    this.updatePickups();
    this.updateWaveState();
    this.updateHud();
  }

  private readSafeInsets(): { top: number; right: number; bottom: number; left: number } {
    const rootStyle = getComputedStyle(document.documentElement);
    const scaleX = GAME_WIDTH / Math.max(1, window.innerWidth);
    const scaleY = GAME_HEIGHT / Math.max(1, window.innerHeight);
    const read = (name: string, fallback: number, scale: number) => {
      const raw = rootStyle.getPropertyValue(name).trim();
      const px = Number.parseFloat(raw);
      return Number.isFinite(px) && px > 0 ? Math.round(px * scale) : fallback;
    };

    return {
      top: read('--safe-top', 10, scaleY),
      right: read('--safe-right', 28, scaleX),
      bottom: read('--safe-bottom', 10, scaleY),
      left: read('--safe-left', 28, scaleX),
    };
  }

  private createTextures(): void {
    this.pixel('hero-basic', [
      '..gggg..',
      '.gggggg.',
      '..ssss..',
      '.seeses.',
      '.ssnnss.',
      '.gttttg.',
      'ggtbbtgg',
      '.gtbbtg.',
      '..bbbb..',
      '..r..r..',
    ], { g: 0x44ad62, s: 0xf0c989, e: 0x12222a, n: 0x743821, t: 0x2c7845, b: 0x2c5b8e, r: 0x703c22 }, 4);
    this.pixel('hero-shield', [
      '..gggg..',
      '.gggggg.',
      '..ssss..',
      '.seeses.',
      '.ssnnss.',
      '.gttttg.',
      'ggtbbtgg',
      '.gtbbty.',
      '..bbbby.',
      '..r..r..',
    ], { g: 0x44ad62, s: 0xf0c989, e: 0x12222a, n: 0x743821, t: 0x2c7845, b: 0x2c5b8e, r: 0x703c22, y: 0xd7a548 }, 4);
    this.pixel('hero-bow', [
      '..gggg..',
      '.gggggg.',
      '..ssss..',
      '.seeses.',
      '.ssnnss.',
      '.gttttg.',
      'ggtbbtgg',
      '.gtbbyg.',
      '..bbby..',
      '..r..r..',
    ], { g: 0x44ad62, s: 0xf0c989, e: 0x12222a, n: 0x743821, t: 0x2c7845, b: 0x2c5b8e, r: 0x703c22, y: 0xc57b36 }, 4);
    this.pixel('hero-cloak', [
      '..gggg..',
      '.gggggg.',
      '..ssss..',
      '.seeses.',
      '.ssnnss.',
      '.cttttc.',
      'cctbbtcc',
      '.ctbbtc.',
      '..cccc..',
      '..r..r..',
    ], { g: 0x44ad62, s: 0xf0c989, e: 0x12222a, n: 0x743821, t: 0x2c7845, b: 0x2c5b8e, c: 0x55c7d6, r: 0x703c22 }, 4);
    this.pixel('slime', ['..bbbb..', '.bccccb.', 'bccdccb.', 'bcccccb.', '.bccb..', '..bb...'], { b: 0x1d617d, c: 0x64cbe4, d: 0x102a35 }, 4);
    this.pixel('guard', ['..rrrr..', '.rppppr.', 'rpwppwpr', 'rpeppepr', '.rpmmpr.', '..ffff..', '.bbrrbb.'], { r: 0x5b2b22, p: 0xa45e45, w: 0xf0d5a4, e: 0x161010, m: 0x3c1b1b, f: 0xe1b75f, b: 0x2f2620 }, 4);
    this.pixel('archer', ['..yyyy..', '.yggggy.', '.gssssg.', '.geseg.', '.gtttg.', '..bby..', '.r..r..'], { y: 0xb98536, g: 0x397b48, s: 0xf0c989, e: 0x12222a, t: 0x7a5230, b: 0x2c5b8e, r: 0x6b3a22 }, 4);
    this.pixel('brute', ['..rrrr..', '.rppppr.', 'rppwwppr', 'rpeppepr', 'rppmmpr.', '.bffffb.', 'bbrrrrbb'], { r: 0x5a2821, p: 0xb66a50, w: 0xf0d7aa, e: 0x161010, m: 0x3c1b1b, f: 0xebc46b, b: 0x312520 }, 5);
    this.pixel('boss', ['...aaaa...', '..abbbba..', '.abbccbba.', 'abceddecba', 'abbccccbba', '.ggffffgg.', 'ggffhhffgg', '.ggffffgg.', '..ll..ll..'], { a: 0x68767b, b: 0xa9b7b9, c: 0xd9e2dc, e: 0x58dcff, d: 0x113b4a, f: 0x414e54, g: 0xffb34a, h: 0x35e0ff, l: 0x303a3e }, 5);
    this.pixel('arrow', ['yyyyyyyyw', '........w'], { y: 0xd8a447, w: 0xf6f0c6 }, 3);
    this.pixel('enemy-shot', ['..m..', '.mhm.', 'mhhhm', '.mhm.', '..m..'], { m: 0xa33dff, h: 0xf0d1ff }, 4);
    this.pixel('rupee', ['..g..', '.glg.', 'glhlg', '.glg.', '..g..'], { g: 0x126044, l: 0x34d77f, h: 0xd3ffdc }, 4);
    this.pixel('heart', ['.r.r.', 'rrrrr', '.rrr.', '..r..'], { r: 0xf05268 }, 4);
    this.pixel('shard', ['..y..', '.ywy.', 'ywwwy', '.ywy.', '..y..'], { y: 0xffc64f, w: 0xffffcf }, 4);
  }

  private pixel(key: string, rows: string[], palette: Record<string, number>, scale: number): void {
    const g = this.add.graphics();
    rows.forEach((row, y) => {
      [...row].forEach((cell, x) => {
        if (cell === '.') return;
        g.fillStyle(palette[cell] ?? 0xffffff, 1);
        g.fillRect(x * scale, y * scale, scale, scale);
      });
    });
    g.generateTexture(key, rows[0].length * scale, rows.length * scale);
    g.destroy();
  }

  private drawArena(): void {
    const g = this.add.graphics();
    g.fillStyle(0x4d8f46, 1).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    for (let x = 0; x < GAME_WIDTH; x += 32) {
      for (let y = 0; y < GAME_HEIGHT; y += 32) {
        g.fillStyle((x / 32 + y / 32) % 2 === 0 ? 0x5aa14d : 0x4f9348, 0.86);
        g.fillRect(x, y, 31, 31);
      }
    }
    g.fillStyle(0xb77f43, 1).fillRoundedRect(70, 74, 710, 250, 24);
    g.fillStyle(0xc99655, 1).fillRoundedRect(92, 96, 666, 206, 18);
    g.lineStyle(8, 0x2c5532, 1).strokeRoundedRect(58, 62, 734, 274, 24);
    g.lineStyle(3, 0xffe08a, 0.45).strokeRoundedRect(102, 106, 646, 186, 14);
    g.fillStyle(0x2e663f, 1);
    g.fillRect(0, 0, GAME_WIDTH, 28);
    g.fillRect(0, GAME_HEIGHT - 24, GAME_WIDTH, 24);
    g.fillRect(0, 0, 26, GAME_HEIGHT);
    g.fillRect(GAME_WIDTH - 26, 0, 26, GAME_HEIGHT);
    this.add.text(334, 334, '连击竞技场', {
      fontSize: '18px',
      color: '#fff0aa',
      stroke: '#19321e',
      strokeThickness: 5,
    }).setDepth(1);
  }

  private createPlayer(): void {
    this.playerShadow = this.add.ellipse(196, 210, 42, 14, 0x101812, 0.35).setDepth(18);
    this.player = this.physics.add.sprite(196, 196, this.heroTexture());
    this.player.setDepth(30);
    this.player.setCollideWorldBounds(true);
    this.player.body?.setSize(22, 28).setOffset(5, 10);
    this.shieldBubble = this.add.circle(this.player.x, this.player.y, 31, 0x8bddff, 0).setDepth(29);
    this.shieldBubble.setStrokeStyle(4, 0xc2efff, 0);
    this.cloakTrail = this.add.circle(this.player.x, this.player.y, 38, 0x65e4ff, 0).setDepth(19);
  }

  private heroTexture(): string {
    if (this.save.inventory.cloak) return 'hero-cloak';
    if (this.save.inventory.bow) return 'hero-bow';
    if (this.save.inventory.shield) return 'hero-shield';
    return 'hero-basic';
  }

  private createControls(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error('Keyboard input unavailable');
    this.cursors = keyboard.createCursorKeys();
    this.keys = keyboard.addKeys('W,A,S,D,J,K,L,SPACE,R') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.addPointer(4);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.x < GAME_WIDTH * 0.38 && pointer.y > GAME_HEIGHT * 0.43) {
        this.joystickPointerId = pointer.id;
        this.joystickStart.set(pointer.x, pointer.y);
        this.joystickBase.setPosition(pointer.x, pointer.y);
        this.joystickKnob.setPosition(pointer.x, pointer.y);
      }
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joystickPointerId) return;
      const delta = new Phaser.Math.Vector2(pointer.x - this.joystickStart.x, pointer.y - this.joystickStart.y);
      const distance = Math.min(48, delta.length());
      this.joystickVector = delta.length() ? delta.normalize().scale(distance / 48) : delta;
      this.joystickKnob.setPosition(this.joystickStart.x + this.joystickVector.x * 48, this.joystickStart.y + this.joystickVector.y * 48);
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joystickPointerId) return;
      this.joystickPointerId = null;
      this.joystickVector.set(0, 0);
      this.layoutJoystick();
    });
  }

  private createHud(): void {
    this.hud = this.add.graphics().setScrollFactor(0).setDepth(900);
    this.statsText = this.add.text(0, 0, '', { fontSize: '13px', color: '#fff5c8', stroke: '#101812', strokeThickness: 4 }).setDepth(910).setScrollFactor(0);
    this.gearText = this.add.text(0, 0, '', { fontSize: '12px', color: '#e9ffd4', stroke: '#101812', strokeThickness: 4 }).setDepth(910).setScrollFactor(0);
    this.waveText = this.add.text(0, 0, '', { fontSize: '13px', color: '#fff5c8', stroke: '#101812', strokeThickness: 4, align: 'right' }).setDepth(910).setScrollFactor(0);
    this.comboText = this.add.text(GAME_WIDTH / 2, 28, '', { fontSize: '25px', color: '#ffe36d', stroke: '#2b1708', strokeThickness: 6 }).setOrigin(0.5).setDepth(915).setScrollFactor(0);
    this.messageText = this.add.text(GAME_WIDTH / 2, 88, '', { fontSize: '17px', color: '#fff8d8', stroke: '#17120c', strokeThickness: 5, align: 'center' }).setOrigin(0.5).setDepth(920).setScrollFactor(0);
    this.rewardTitle = this.add.text(GAME_WIDTH / 2, 138, '', { fontSize: '25px', color: '#ffdf65', stroke: '#211408', strokeThickness: 6, align: 'center' }).setOrigin(0.5).setDepth(925).setScrollFactor(0);
    this.rewardBody = this.add.text(GAME_WIDTH / 2, 169, '', { fontSize: '13px', color: '#fff5d0', stroke: '#211408', strokeThickness: 4, align: 'center' }).setOrigin(0.5).setDepth(925).setScrollFactor(0);

    this.joystickBase = this.add.circle(0, 0, 56, 0x0f1a17, 0.5).setDepth(930).setScrollFactor(0).setStrokeStyle(4, 0xf2e7ad, 0.68);
    this.joystickKnob = this.add.circle(0, 0, 25, 0xf2e7ad, 0.78).setDepth(931).setScrollFactor(0).setStrokeStyle(3, 0x23392e, 0.78);
    this.layoutJoystick();
    this.makeButton('剑', GAME_WIDTH - this.safe.right - 58, GAME_HEIGHT - this.safe.bottom - 82, 34, 0xc95042, () => this.attack());
    this.makeButton('盾', GAME_WIDTH - this.safe.right - 132, GAME_HEIGHT - this.safe.bottom - 54, 31, 0x4e8ac2, () => { this.shieldTouchHeld = true; }, () => { this.shieldTouchHeld = false; });
    this.makeButton('弓', GAME_WIDTH - this.safe.right - 56, GAME_HEIGHT - this.safe.bottom - 25, 31, 0xd2943d, () => this.shootArrow());
    this.makeButton('冲', GAME_WIDTH - this.safe.right - 198, GAME_HEIGHT - this.safe.bottom - 34, 31, 0x61bdd4, () => { this.dashTouchQueued = true; });
    this.add.text(GAME_WIDTH - this.safe.right - 26, this.safe.top + 10, '重置', { fontSize: '12px', color: '#ffe8d0', backgroundColor: '#49302c', padding: { x: 7, y: 4 } })
      .setOrigin(1, 0)
      .setDepth(940)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        this.save = resetSave();
        this.scene.restart();
      });
  }

  private layoutJoystick(): void {
    const x = this.safe.left + 66;
    const y = GAME_HEIGHT - this.safe.bottom - 64;
    this.joystickStart.set(x, y);
    this.joystickBase.setPosition(x, y);
    this.joystickKnob.setPosition(x, y);
  }

  private makeButton(label: string, x: number, y: number, radius: number, color: number, onDown: () => void, onUp?: () => void): void {
    const circle = this.add.circle(x, y, radius, color, 0.82).setDepth(930).setScrollFactor(0).setStrokeStyle(4, 0xfff1bd, 0.78).setInteractive({ useHandCursor: true });
    this.add.text(x, y, label, { fontSize: '17px', color: '#fff8d8', stroke: '#172018', strokeThickness: 4 }).setOrigin(0.5).setDepth(931).setScrollFactor(0);
    circle.on('pointerdown', onDown);
    circle.on('pointerup', () => onUp?.());
    circle.on('pointerout', () => onUp?.());
  }

  private createCollisions(): void {
    this.physics.add.overlap(this.arrows, this.enemies, (arrow, enemy) => {
      arrow.destroy();
      this.damageEnemy(enemy as Phaser.Physics.Arcade.Sprite, 1, true);
    });
    this.physics.add.overlap(this.enemyShots, this.player, (shot) => {
      shot.destroy();
      this.damagePlayer(1);
    });
    this.physics.add.overlap(this.pickups, this.player, (_player, pickup) => {
      this.collectPickup(pickup as Phaser.Physics.Arcade.Sprite);
    });
  }

  private startWave(index: number): void {
    this.waveIndex = index;
    this.waveActive = true;
    const wave = WAVES[index];
    this.showMessage(wave.title);
    for (const enemy of wave.enemies) {
      this.spawnEnemy(enemy);
    }
  }

  private spawnEnemy(config: WaveEnemy): void {
    const key = config.type === 'boss' ? 'boss' : config.type === 'brute' ? 'brute' : config.type === 'archer' ? 'archer' : config.type === 'guard' ? 'guard' : 'slime';
    const sprite = this.physics.add.sprite(config.x, config.y, key);
    sprite.setDepth(28);
    sprite.setCollideWorldBounds(true);
    sprite.setData('type', config.type);
    sprite.setData('hp', this.enemyHp(config.type));
    sprite.setData('speed', this.enemySpeed(config.type));
    sprite.setData('shotTimer', Phaser.Math.Between(900, 1800));
    this.enemies.add(sprite);
    this.burst(config.x, config.y, 0xfff09a, 10);
  }

  private enemyHp(type: EnemyType): number {
    return type === 'boss' ? 18 : type === 'brute' ? 7 : type === 'guard' ? 4 : type === 'archer' ? 3 : 2;
  }

  private enemySpeed(type: EnemyType): number {
    return type === 'boss' ? 54 : type === 'brute' ? 70 : type === 'guard' ? 82 : type === 'archer' ? 66 : 96;
  }

  private updatePlayer(dt: number): void {
    if (Phaser.Input.Keyboard.JustDown(this.keys.J)) this.attack();
    if (Phaser.Input.Keyboard.JustDown(this.keys.L)) this.shootArrow();
    if (Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) this.tryDash();
    if (Phaser.Input.Keyboard.JustDown(this.keys.R)) {
      this.save = resetSave();
      this.scene.restart();
      return;
    }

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
    }

    if (this.dashTouchQueued) {
      this.dashTouchQueued = false;
      this.tryDash();
    }

    const shielding = (this.shieldTouchHeld || this.keys.K.isDown) && this.save.inventory.shield && this.dashTimer <= 0;
    const speed = this.dashTimer > 0 ? DASH_SPEED : shielding ? SHIELD_SPEED : PLAYER_SPEED;
    this.player.setVelocity(move.x * speed, move.y * speed);
    this.player.setTexture(this.heroTexture());
    this.player.flipX = this.facing === 'left';
    this.playerShadow.setPosition(this.player.x, this.player.y + 18);
    this.shieldBubble.setPosition(this.player.x + this.facingVector.x * 15, this.player.y + this.facingVector.y * 15);
    this.shieldBubble.setAlpha(shielding ? 0.28 : 0);
    this.shieldBubble.setStrokeStyle(4, 0xc2efff, shielding ? 0.85 : 0);
    this.cloakTrail.setPosition(this.player.x, this.player.y);
    this.cloakTrail.setAlpha(this.dashTimer > 0 ? 0.25 : 0);
    this.save.stamina = Math.min(this.save.maxStamina, this.save.stamina + (shielding ? 6 : 18) * dt);
  }

  private tryDash(): void {
    if (!this.save.inventory.cloak) {
      this.showMessage('击破第 3 波解锁疾风披风。');
      return;
    }
    if (this.dashCooldown > 0 || this.save.stamina < 18) return;
    this.save.stamina -= 18;
    this.dashCooldown = 620;
    this.dashTimer = 150;
    this.burst(this.player.x, this.player.y, 0x73e8ff, 12);
  }

  private attack(): void {
    if (this.attackCooldown > 0) return;
    this.attackStep = this.attackChainTimer > 0 ? (this.attackStep % 3) + 1 : 1;
    this.attackChainTimer = 520;
    this.attackCooldown = this.attackStep === 3 ? 310 : 220;
    const radius = this.attackStep === 3 ? 76 : 56;
    const center = new Phaser.Math.Vector2(this.player.x, this.player.y).add(this.facingVector.clone().scale(38));
    const color = this.attackStep === 3 ? 0xfff06a : 0xffdf9a;
    const slash = this.add.ellipse(center.x, center.y, radius, this.attackStep === 3 ? radius : 42, color, 0.32).setDepth(62);
    slash.rotation = this.facingVector.angle();
    slash.setStrokeStyle(5, color, 0.95);
    this.tweens.add({ targets: slash, alpha: 0, scale: 1.35, duration: 145, onComplete: () => slash.destroy() });
    this.burst(center.x, center.y, color, this.attackStep === 3 ? 14 : 7);
    this.hitEnemies(center, radius * 0.75, this.attackStep === 3 ? 2 : 1);
  }

  private shootArrow(): void {
    if (!this.save.inventory.bow) {
      this.showMessage('击破第 2 波解锁游侠木弓。');
      return;
    }
    if (this.bowCooldown > 0 || this.save.stamina < 6) return;
    this.save.stamina -= 6;
    this.bowCooldown = 360;
    const arrow = this.physics.add.sprite(this.player.x + this.facingVector.x * 30, this.player.y + this.facingVector.y * 30, 'arrow');
    arrow.rotation = this.facingVector.angle();
    arrow.setVelocity(this.facingVector.x * 430, this.facingVector.y * 430);
    arrow.setDepth(58);
    this.arrows.add(arrow);
    this.time.delayedCall(1050, () => arrow.destroy());
  }

  private hitEnemies(center: Phaser.Math.Vector2, radius: number, damage: number): void {
    this.enemies.children.iterate((child) => {
      const enemy = child as Phaser.Physics.Arcade.Sprite | undefined;
      if (!enemy?.active) return true;
      if (Phaser.Math.Distance.Between(center.x, center.y, enemy.x, enemy.y) <= radius) {
        this.damageEnemy(enemy, damage, false);
      }
      return true;
    });
  }

  private updateEnemies(delta: number): void {
    this.enemies.children.iterate((child) => {
      const enemy = child as Phaser.Physics.Arcade.Sprite | undefined;
      if (!enemy?.active) return true;
      const type = enemy.getData('type') as EnemyType;
      const toPlayer = new Phaser.Math.Vector2(this.player.x - enemy.x, this.player.y - enemy.y);
      const distance = toPlayer.length();
      const speed = enemy.getData('speed') as number;
      if (type === 'archer' && distance < 210) {
        const away = toPlayer.normalize().scale(-speed * 0.55);
        enemy.setVelocity(away.x, away.y);
      } else {
        const chase = toPlayer.normalize();
        enemy.setVelocity(chase.x * speed, chase.y * speed);
      }
      enemy.flipX = (enemy.body?.velocity.x ?? 0) < 0;
      if (distance < (type === 'boss' ? 48 : 36)) this.damagePlayer(type === 'boss' ? 2 : 1);
      if (type === 'archer' || type === 'boss') {
        const timer = Math.max(0, (enemy.getData('shotTimer') as number) - delta);
        enemy.setData('shotTimer', timer);
        if (timer <= 0) {
          this.enemyShoot(enemy);
          enemy.setData('shotTimer', type === 'boss' ? 780 : 1250);
        }
      }
      return true;
    });
  }

  private enemyShoot(enemy: Phaser.Physics.Arcade.Sprite): void {
    const vector = new Phaser.Math.Vector2(this.player.x - enemy.x, this.player.y - enemy.y).normalize();
    const shot = this.physics.add.sprite(enemy.x, enemy.y, 'enemy-shot');
    shot.setVelocity(vector.x * 210, vector.y * 210);
    shot.setDepth(57);
    this.enemyShots.add(shot);
    this.time.delayedCall(1600, () => shot.destroy());
  }

  private damageEnemy(enemy: Phaser.Physics.Arcade.Sprite, damage: number, ranged: boolean): void {
    const hp = (enemy.getData('hp') as number) - damage;
    enemy.setData('hp', hp);
    enemy.setTint(ranged ? 0xaeeaff : 0xfff0a0);
    this.time.delayedCall(80, () => enemy.clearTint());
    this.addCombo(damage);
    this.burst(enemy.x, enemy.y, ranged ? 0x9ee9ff : 0xffd66a, 5 + damage * 3);
    if (hp > 0) return;
    const type = enemy.getData('type') as EnemyType;
    const reward = type === 'boss' ? 40 : type === 'brute' ? 14 : type === 'guard' ? 8 : type === 'archer' ? 7 : 4;
    this.spawnRewardBurst(enemy.x, enemy.y, reward, type === 'boss');
    enemy.destroy();
    this.cameras.main.shake(type === 'boss' ? 180 : 90, type === 'boss' ? 0.009 : 0.004);
  }

  private addCombo(amount: number): void {
    this.combo += amount;
    this.comboTimer = COMBO_WINDOW;
    if (this.combo > this.save.bestCombo) this.save.bestCombo = this.combo;
  }

  private spawnRewardBurst(x: number, y: number, value: number, rare: boolean): void {
    const multiplier = 1 + Math.floor(Math.min(this.combo, 30) / 8);
    const total = value * multiplier;
    this.save.rupees += total;
    if (rare) this.save.shards += 1;
    const count = Math.min(18, 5 + multiplier * 4);
    for (let i = 0; i < count; i += 1) {
      const key = rare && i % 5 === 0 ? 'shard' : i % 6 === 0 ? 'heart' : 'rupee';
      const pickup = this.physics.add.sprite(x, y, key);
      pickup.setData('kind', key);
      pickup.setDepth(66);
      pickup.setVelocity(Phaser.Math.Between(-130, 130), Phaser.Math.Between(-150, 80));
      this.pickups.add(pickup);
      this.time.delayedCall(900, () => pickup?.active && pickup.destroy());
    }
    this.floatText(x, y - 24, `+${total} 卢比${rare ? '  +稀有碎片' : ''}`, rare ? 0xfff06a : 0xbaffcf);
  }

  private updatePickups(): void {
    this.pickups.children.iterate((child) => {
      const pickup = child as Phaser.Physics.Arcade.Sprite | undefined;
      if (!pickup?.active) return true;
      pickup.setVelocity(pickup.body!.velocity.x * 0.92, pickup.body!.velocity.y * 0.92);
      return true;
    });
  }

  private collectPickup(pickup: Phaser.Physics.Arcade.Sprite): void {
    if (pickup.getData('kind') === 'heart') {
      this.save.hearts = Math.min(this.save.maxHearts, this.save.hearts + 1);
    }
    pickup.destroy();
  }

  private damagePlayer(amount: number): void {
    if (this.hurtCooldown > 0 || this.dashTimer > 0) return;
    const shielding = (this.shieldTouchHeld || this.keys.K.isDown) && this.save.inventory.shield && this.save.stamina >= 8;
    this.hurtCooldown = shielding ? 260 : 560;
    if (shielding) {
      this.save.stamina -= 8;
      this.burst(this.player.x + this.facingVector.x * 18, this.player.y + this.facingVector.y * 18, 0x9fe7ff, 10);
      return;
    }
    this.save.hearts -= amount;
    this.player.setTint(0xff9e9e);
    this.cameras.main.shake(120, 0.008);
    this.time.delayedCall(140, () => this.player.clearTint());
    if (this.save.hearts <= 0) {
      this.save.hearts = this.save.maxHearts;
      this.save.stamina = this.save.maxStamina;
      this.combo = 0;
      this.player.setPosition(196, 196);
      this.showMessage('被击倒了，但成长保留。继续打！');
    }
  }

  private updateWaveState(): void {
    if (!this.waveActive || this.enemies.countActive(true) > 0) return;
    this.waveActive = false;
    this.applyWaveReward(WAVES[this.waveIndex]);
    if (this.waveIndex + 1 < WAVES.length) {
      this.time.delayedCall(1800, () => this.startWave(this.waveIndex + 1));
    } else {
      this.rewardTitle.setText('竞技场清空！');
      this.rewardBody.setText(`最佳连击 ${this.save.bestCombo}，稀有碎片 ${this.save.shards}`);
      this.rewardTimer = 6000;
    }
    this.persist();
  }

  private applyWaveReward(wave: Wave): void {
    if (wave.unlock === 'shield') this.save.inventory.shield = true;
    if (wave.unlock === 'bow') this.save.inventory.bow = true;
    if (wave.unlock === 'cloak') this.save.inventory.cloak = true;
    if (wave.unlock === 'heart') {
      this.save.maxHearts += 1;
      this.save.hearts = this.save.maxHearts;
    }
    this.save.highestWave = Math.max(this.save.highestWave, this.waveIndex + 2);
    this.player.setTexture(this.heroTexture());
    this.rewardTitle.setText(`解锁：${wave.reward}`);
    this.rewardBody.setText('装备外观与战斗能力已变化。下一波奖励更夸张。');
    this.rewardTimer = 3200;
    this.cameras.main.flash(160, 255, 230, 120);
    this.burst(this.player.x, this.player.y - 10, 0xffdf68, 24);
  }

  private updateHud(): void {
    this.hud.clear();
    this.hud.fillStyle(0x07110e, 0.68).fillRoundedRect(this.safe.left + 6, this.safe.top + 5, 266, 62, 8);
    this.hud.fillRoundedRect(GAME_WIDTH - this.safe.right - 222, this.safe.top + 5, 216, 62, 8);
    this.hud.lineStyle(2, 0xf2d474, 0.56).strokeRoundedRect(this.safe.left + 6, this.safe.top + 5, 266, 62, 8);
    for (let i = 0; i < this.save.maxHearts; i += 1) {
      const x = this.safe.left + 25 + i * 20;
      const y = this.safe.top + 22;
      const filled = i < this.save.hearts;
      this.hud.fillStyle(filled ? 0xe9435f : 0x4b2832, 1).fillCircle(x, y, 6).fillCircle(x + 6, y, 6).fillTriangle(x - 6, y + 3, x + 12, y + 3, x + 3, y + 16);
    }
    const staminaX = this.safe.left + 20;
    const staminaY = this.safe.top + 48;
    this.hud.fillStyle(0x17351d, 1).fillRoundedRect(staminaX, staminaY, 154, 9, 5);
    this.hud.fillStyle(0x6fdf79, 1).fillRoundedRect(staminaX, staminaY, 154 * (this.save.stamina / this.save.maxStamina), 9, 5);
    this.statsText.setPosition(this.safe.left + 186, this.safe.top + 18).setText(`◆ ${this.save.rupees}\n✦ ${this.save.shards}`);
    this.gearText.setPosition(this.safe.left + 20, this.safe.top + 69).setText([
      '剑',
      this.save.inventory.shield ? '盾' : '锁盾',
      this.save.inventory.bow ? '弓' : '锁弓',
      this.save.inventory.cloak ? '披风' : '锁冲',
    ].join('  '));
    const wave = WAVES[this.waveIndex];
    this.waveText
      .setPosition(GAME_WIDTH - this.safe.right - 214, this.safe.top + 16)
      .setText(`${wave?.title ?? '完成'}\n敌人 ${this.enemies.countActive(true)}  最佳 ${this.save.bestCombo}`);
    this.comboText.setText(this.combo > 1 ? `${this.combo} HIT` : '');
  }

  private burst(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.24, 0.24);
      const particle = this.add.rectangle(x, y, 4, 4, color, 1).setDepth(80);
      this.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * Phaser.Math.Between(22, 64),
        y: y + Math.sin(angle) * Phaser.Math.Between(22, 64),
        alpha: 0,
        scale: 0.2,
        duration: Phaser.Math.Between(220, 460),
        onComplete: () => particle.destroy(),
      });
    }
  }

  private floatText(x: number, y: number, text: string, color: number): void {
    const label = this.add.text(x, y, text, {
      fontSize: '15px',
      color: `#${color.toString(16).padStart(6, '0')}`,
      stroke: '#191009',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(88);
    this.tweens.add({ targets: label, y: y - 32, alpha: 0, duration: 900, onComplete: () => label.destroy() });
  }

  private showMessage(text: string): void {
    this.messageText.setText(text);
    this.time.delayedCall(2400, () => {
      if (this.messageText.text === text) this.messageText.setText('');
    });
  }

  private persist(): void {
    writeSave(this.save);
  }
}
