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
} from './content';
import { defaultSave, loadSave, resetSave, writeSave, type SaveData } from './save';

type NpcActor = {
  config: NpcConfig;
  sprite: Phaser.GameObjects.Rectangle;
};

type ActionButton = {
  circle: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
};

const PLAYER_SPEED = 158;
const GLIDE_SPEED = 226;
const SHIELD_SPEED = 96;
const SAFE_POINT = { x: 300, y: 430 };
const CAVE_RECT = new Phaser.Geom.Rectangle(1930, 1080, 360, 430);

export class AdventureScene extends Phaser.Scene {
  private save: SaveData = defaultSave();
  private player!: Phaser.Physics.Arcade.Sprite;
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
  private messageText!: Phaser.GameObjects.Text;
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
    this.cameras.main.setZoom(1);

    this.events.on('force-save', () => this.persist());
    this.showMessage('像素荒野：寻找装备，完成五个小目标。');
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.attackCooldown = Math.max(0, this.attackCooldown - delta);
    this.bowCooldown = Math.max(0, this.bowCooldown - delta);
    this.hurtCooldown = Math.max(0, this.hurtCooldown - delta);
    this.messageTimer = Math.max(0, this.messageTimer - delta);
    this.autosaveTimer += delta;

    this.updatePlayer(dt);
    this.updateEnemies(delta);
    this.updateQuestTriggers();
    this.updateHud();

    if (this.messageTimer <= 0) {
      this.messageText.setText('');
    }

    if (this.autosaveTimer >= 2000) {
      this.persist();
      this.autosaveTimer = 0;
    }
  }

  private createTextures(): void {
    this.makeTexture('hero', 28, 34, 0x6fcf7d, 0x173f35);
    this.makeTexture('slime', 28, 22, 0x9bd45b, 0x335d2d);
    this.makeTexture('boar', 34, 24, 0xb87949, 0x51311f);
    this.makeTexture('sentinel', 32, 34, 0x8fa4ad, 0x38464d);
    this.makeTexture('sword', 32, 12, 0xd8d0a6, 0x604f32);
    this.makeTexture('shield', 28, 30, 0xb1844c, 0x47321e);
    this.makeTexture('bow', 30, 28, 0xd6a75b, 0x593820);
    this.makeTexture('heart', 26, 24, 0xe8515b, 0x7b1f2b);
    this.makeTexture('stamina', 24, 24, 0x65d176, 0x2d6a3c);
    this.makeTexture('glider', 36, 26, 0xe4d9aa, 0x5d5137);
    this.makeTexture('arrow', 26, 6, 0xeee1a8, 0x684d2d);
  }

  private makeTexture(key: string, width: number, height: number, color: number, stroke: number): void {
    if (this.textures.exists(key)) {
      return;
    }

    const g = this.add.graphics();
    g.fillStyle(stroke, 1);
    g.fillRect(0, 0, width, height);
    g.fillStyle(color, 1);
    g.fillRect(3, 3, width - 6, height - 6);

    if (key === 'hero') {
      g.fillStyle(0xf3d68b, 1);
      g.fillRect(8, 4, 12, 9);
      g.fillStyle(0x284b32, 1);
      g.fillRect(7, 17, 5, 12);
      g.fillRect(17, 17, 5, 12);
    }

    if (key === 'heart') {
      g.fillStyle(0xff9aa0, 1);
      g.fillRect(6, 5, 6, 6);
      g.fillRect(14, 5, 6, 6);
      g.fillRect(9, 11, 8, 8);
    }

    g.generateTexture(key, width, height);
    g.destroy();
  }

  private drawWorld(): void {
    const g = this.add.graphics();
    g.setDepth(-100);
    g.fillStyle(0x4f8a45, 1);
    g.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    for (let x = 0; x < WORLD_WIDTH; x += 64) {
      for (let y = 0; y < WORLD_HEIGHT; y += 64) {
        g.fillStyle((x + y) % 128 === 0 ? 0x5a984d : 0x4b8342, 0.55);
        g.fillRect(x, y, 62, 62);
      }
    }

    g.fillStyle(0xb88b55, 1);
    g.fillRect(160, 380, 740, 54);
    g.fillRect(820, 430, 70, 430);
    g.fillRect(890, 810, 620, 56);

    g.fillStyle(0x3c84b7, 1);
    g.fillRect(1460, 0, 120, 620);
    g.fillRect(1510, 540, 150, 240);
    g.fillRect(1560, 760, 120, 320);

    g.fillStyle(0x6d5745, 1);
    g.fillRect(1850, 1020, 520, 500);
    g.fillStyle(0x1f2524, 1);
    g.fillRect(1930, 1080, 360, 430);
    g.fillStyle(0x303b38, 1);
    g.fillRect(1970, 1130, 280, 330);

    g.fillStyle(0x275a39, 1);
    g.fillRect(1040, 210, 520, 270);
    g.fillRect(1650, 250, 330, 230);

    g.fillStyle(0x8c6941, 1);
    g.fillRect(250, 300, 96, 70);
    g.fillRect(480, 500, 130, 80);
    g.fillRect(650, 340, 110, 70);
    g.fillStyle(0xc6aa65, 1);
    g.fillRect(266, 315, 64, 40);
    g.fillRect(502, 516, 86, 46);
    g.fillRect(668, 356, 74, 42);

    this.addAreaLabel(268, 260, '岚谷村');
    this.addAreaLabel(895, 560, '草坡营地');
    this.addAreaLabel(1120, 170, '松针林');
    this.addAreaLabel(1700, 210, '心泉');
    this.addAreaLabel(1980, 1035, '回声洞窟');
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
    this.player = this.physics.add.sprite(this.save.x, this.save.y, 'hero');
    this.player.setDepth(20);
    this.player.setCollideWorldBounds(true);
    this.player.body?.setSize(20, 24).setOffset(4, 8);
  }

  private createObstacles(): void {
    this.addObstacle(1460, 0, 120, 620, 0x225e91, 0.15);
    this.addObstacle(1510, 540, 150, 240, 0x225e91, 0.12);
    this.addObstacle(1560, 760, 120, 320, 0x225e91, 0.12);

    this.addRift(1840, 830, 230, 78);
    this.addRift(1810, 1110, 120, 330);
    this.addRift(2265, 1040, 80, 480);

    this.addObstacle(250, 300, 96, 70, 0x8c6941, 0);
    this.addObstacle(480, 500, 130, 80, 0x8c6941, 0);
    this.addObstacle(650, 340, 110, 70, 0x8c6941, 0);

    for (const tree of [
      [1090, 260],
      [1180, 310],
      [1270, 245],
      [1390, 350],
      [1700, 300],
      [1820, 360],
      [1900, 300],
    ]) {
      this.addObstacle(tree[0], tree[1], 36, 42, 0x215334, 0.25);
    }

    for (const rock of [
      [740, 770],
      [1220, 860],
      [1740, 820],
      [1960, 1240],
      [2190, 1410],
    ]) {
      this.addObstacle(rock[0], rock[1], 48, 36, 0x676d65, 0.25);
    }
  }

  private addObstacle(x: number, y: number, width: number, height: number, color: number, alpha: number): void {
    const rect = this.add.rectangle(x + width / 2, y + height / 2, width, height, color, alpha);
    this.physics.add.existing(rect, true);
    this.obstacles.add(rect);
  }

  private addRift(x: number, y: number, width: number, height: number): void {
    const rect = this.add.rectangle(x + width / 2, y + height / 2, width, height, 0x101513, 0.38);
    rect.setDepth(-20);
    this.physics.add.existing(rect, true);
    this.rifts.add(rect);
  }

  private createCollectibles(): void {
    for (const item of COLLECTIBLES) {
      if (this.save.collected.includes(item.id)) {
        continue;
      }

      const sprite = this.physics.add.sprite(item.x, item.y, item.kind);
      sprite.setData('item', item);
      sprite.setDepth(15);
      this.collectibles.add(sprite);
      this.add
        .text(item.x - 25, item.y + 24, item.label, {
          fontSize: '14px',
          color: '#fff5be',
          stroke: '#172018',
          strokeThickness: 3,
        })
        .setDepth(16);
    }
  }

  private createNpcs(): void {
    this.npcs = NPCS.map((config) => {
      const sprite = this.add.rectangle(config.x, config.y, 30, 38, 0xf1c36d, 1);
      sprite.setStrokeStyle(3, 0x5a3d24);
      sprite.setDepth(14);
      this.add
        .text(config.x - 38, config.y + 28, config.name, {
          fontSize: '14px',
          color: '#fff2bd',
          stroke: '#1d241c',
          strokeThickness: 3,
        })
        .setDepth(15);
      return { config, sprite };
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
      sprite.setData('hp', config.kind === 'sentinel' ? 4 : config.kind === 'boar' ? 3 : 2);
      sprite.setData('attackTimer', 0);
      sprite.setData('wanderSeed', Math.random() * 1000);
      sprite.setDepth(18);
      sprite.setCollideWorldBounds(true);
      this.enemies.add(sprite);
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
        this.joystickBase.setPosition(pointer.x, pointer.y).setVisible(true);
        this.joystickKnob.setPosition(pointer.x, pointer.y).setVisible(true);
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
        this.joystickBase.setPosition(118, 424).setVisible(true);
        this.joystickKnob.setPosition(118, 424).setVisible(true);
      }
    });
  }

  private createHud(): void {
    this.uiGraphics = this.add.graphics().setScrollFactor(0).setDepth(900);
    this.statsText = this.add
      .text(16, 12, '', {
        fontSize: '18px',
        color: '#fff5c8',
        stroke: '#102018',
        strokeThickness: 4,
      })
      .setScrollFactor(0)
      .setDepth(910);
    this.gearText = this.add
      .text(16, 66, '', {
        fontSize: '15px',
        color: '#e8f8d5',
        stroke: '#102018',
        strokeThickness: 4,
      })
      .setScrollFactor(0)
      .setDepth(910);
    this.questText = this.add
      .text(706, 14, '', {
        fontSize: '14px',
        color: '#fff5c8',
        stroke: '#102018',
        strokeThickness: 4,
        lineSpacing: 5,
      })
      .setScrollFactor(0)
      .setDepth(910);
    this.messageText = this.add
      .text(480, 96, '', {
        fontSize: '20px',
        color: '#fff8d8',
        stroke: '#172018',
        strokeThickness: 5,
        align: 'center',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(920);

    this.joystickBase = this.add.circle(118, 424, 66, 0x0f1a17, 0.46).setScrollFactor(0).setDepth(930);
    this.joystickBase.setStrokeStyle(4, 0xf2e7ad, 0.65);
    this.joystickKnob = this.add.circle(118, 424, 30, 0xf2e7ad, 0.72).setScrollFactor(0).setDepth(931);
    this.joystickKnob.setStrokeStyle(3, 0x23392e, 0.7);

    this.makeActionButton(850, 410, '剑', 0xc95846, () => this.attack());
    this.makeActionButton(770, 472, '盾', 0x5e81a2, () => {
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
    const circle = this.add.circle(x, y, 36, color, 0.72).setScrollFactor(0).setDepth(930);
    circle.setStrokeStyle(4, 0xfff1bd, 0.72);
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
    this.player.setTint(this.gliding ? 0xc6f1ff : this.shieldHeld ? 0xb8d5ff : 0xffffff);
  }

  private updateGlideState(dt: number, moving: boolean): void {
    if (this.glideHeld && !this.save.inventory.glider) {
      this.showMessage('还没有布翼，先去回声洞窟。');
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
      this.save.stamina = Math.min(this.save.maxStamina, this.save.stamina + 14 * dt);
    }
  }

  private updateEnemies(delta: number): void {
    this.enemies.children.iterate((child) => {
      const enemy = child as Phaser.Physics.Arcade.Sprite | undefined;
      if (!enemy?.active) {
        return true;
      }

      const config = enemy.getData('config') as EnemyConfig;
      const toPlayer = new Phaser.Math.Vector2(this.player.x - enemy.x, this.player.y - enemy.y);
      const distance = toPlayer.length();
      const speed = config.kind === 'sentinel' ? 72 : config.kind === 'boar' ? 104 : 82;

      if (distance < 260) {
        enemy.setVelocity(toPlayer.normalize().x * speed, toPlayer.y * speed);
      } else {
        const seed = enemy.getData('wanderSeed') as number;
        const home = new Phaser.Math.Vector2(enemy.getData('homeX') as number, enemy.getData('homeY') as number);
        const drift = new Phaser.Math.Vector2(
          Math.cos(this.time.now / 900 + seed),
          Math.sin(this.time.now / 1200 + seed),
        );
        const homePull = home.subtract(new Phaser.Math.Vector2(enemy.x, enemy.y)).scale(0.006);
        const velocity = drift.add(homePull).normalize().scale(speed * 0.32);
        enemy.setVelocity(velocity.x, velocity.y);
      }

      const attackTimer = Math.max(0, (enemy.getData('attackTimer') as number) - delta);
      enemy.setData('attackTimer', attackTimer);
      if (distance < 38 && attackTimer <= 0) {
        this.damagePlayer(enemy);
        enemy.setData('attackTimer', 850);
      }

      return true;
    });
  }

  private attack(): void {
    if (!this.save.inventory.sword) {
      this.showMessage('先找到旧剑。');
      return;
    }
    if (this.attackCooldown > 0) {
      return;
    }

    this.attackCooldown = 320;
    const center = new Phaser.Math.Vector2(this.player.x, this.player.y).add(this.facing.clone().scale(38));
    const slash = this.add.rectangle(center.x, center.y, 54, 42, 0xfff1b8, 0.36);
    slash.rotation = this.facing.angle();
    slash.setDepth(35);
    this.tweens.add({
      targets: slash,
      alpha: 0,
      scaleX: 1.4,
      scaleY: 1.2,
      duration: 150,
      onComplete: () => slash.destroy(),
    });

    this.enemies.children.iterate((child) => {
      const enemy = child as Phaser.Physics.Arcade.Sprite | undefined;
      if (!enemy?.active) {
        return true;
      }

      const distance = Phaser.Math.Distance.Between(center.x, center.y, enemy.x, enemy.y);
      if (distance <= 54) {
        this.damageEnemy(enemy, 1);
      }

      return true;
    });
  }

  private shootArrow(): void {
    if (!this.save.inventory.bow) {
      this.showMessage('还没有弓，去松针林找找。');
      return;
    }
    if (this.bowCooldown > 0) {
      return;
    }

    this.bowCooldown = 520;
    const arrow = this.physics.add.sprite(
      this.player.x + this.facing.x * 30,
      this.player.y + this.facing.y * 30,
      'arrow',
    );
    arrow.rotation = this.facing.angle();
    arrow.setDepth(30);
    arrow.setVelocity(this.facing.x * 360, this.facing.y * 360);
    this.arrows.add(arrow);
    this.time.delayedCall(1300, () => arrow.destroy());
  }

  private interact(): void {
    const nearestNpc = this.npcs
      .map((npc) => ({
        npc,
        distance: Phaser.Math.Distance.Between(this.player.x, this.player.y, npc.config.x, npc.config.y),
      }))
      .sort((a, b) => a.distance - b.distance)[0];

    if (nearestNpc && nearestNpc.distance < 86) {
      const lines = nearestNpc.npc.config.lines;
      const line = lines[Math.floor(Math.random() * lines.length)];
      this.showMessage(`${nearestNpc.npc.config.name}：${line}`);
      return;
    }

    if (Phaser.Geom.Rectangle.Contains(CAVE_RECT, this.player.x, this.player.y)) {
      this.save.quests.cave = true;
      this.showMessage('你听见洞窟深处的风声，任务已记录。');
      this.persist();
      return;
    }

    if (Phaser.Math.Distance.Between(this.player.x, this.player.y, 410, 470) < 120) {
      this.save.hearts = this.save.maxHearts;
      this.showMessage('在村口篝火旁休息，心心恢复了。');
      return;
    }

    this.showMessage('附近没有可互动的东西。');
  }

  private collectItem(sprite: Phaser.Physics.Arcade.Sprite): void {
    const item = sprite.getData('item') as CollectibleConfig;
    if (this.save.collected.includes(item.id)) {
      sprite.destroy();
      return;
    }

    this.save.collected.push(item.id);
    switch (item.kind) {
      case 'sword':
        this.save.inventory.sword = true;
        this.save.quests.sword = true;
        this.showMessage('获得旧剑：可以按“剑”攻击。');
        break;
      case 'shield':
        this.save.inventory.shield = true;
        this.showMessage('获得木盾：按住“盾”能减轻伤害。');
        break;
      case 'bow':
        this.save.inventory.bow = true;
        this.save.quests.bow = true;
        this.showMessage('获得松木弓：按“弓”射箭。');
        break;
      case 'heart':
        this.save.maxHearts += 1;
        this.save.hearts = this.save.maxHearts;
        this.showMessage('心心上限增加。');
        break;
      case 'stamina':
        this.save.maxStamina += 20;
        this.save.stamina = this.save.maxStamina;
        this.showMessage('体力上限增加。');
        break;
      case 'glider':
        this.save.inventory.glider = true;
        this.save.quests.glider = true;
        this.save.quests.cave = true;
        this.showMessage('获得布翼：按住“翔”滑翔越过裂隙。');
        break;
    }

    sprite.destroy();
    this.persist();
  }

  private damageEnemy(enemy: Phaser.Physics.Arcade.Sprite, amount: number): void {
    const hp = (enemy.getData('hp') as number) - amount;
    enemy.setData('hp', hp);
    enemy.setTint(0xfff2a8);
    this.time.delayedCall(90, () => enemy.clearTint());

    if (hp > 0) {
      return;
    }

    const config = enemy.getData('config') as EnemyConfig;
    if (!this.save.defeated.includes(config.id)) {
      this.save.defeated.push(config.id);
    }
    enemy.destroy();
    this.checkCampQuest();
    this.persist();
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
      this.showMessage('木盾挡住了攻击。');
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
      this.showMessage('草坡营地已清理。');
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
    this.uiGraphics.fillStyle(0x0b1411, 0.48);
    this.uiGraphics.fillRoundedRect(10, 8, 230, 86, 8);
    this.uiGraphics.fillRoundedRect(700, 8, 248, 160, 8);
    this.uiGraphics.fillStyle(0x18331e, 0.85);
    this.uiGraphics.fillRoundedRect(18, 42, 178, 14, 6);
    this.uiGraphics.fillStyle(0x69d57b, 0.95);
    this.uiGraphics.fillRoundedRect(18, 42, 178 * (this.save.stamina / this.save.maxStamina), 14, 6);

    const hearts = `${'心'.repeat(this.save.hearts)}${'·'.repeat(this.save.maxHearts - this.save.hearts)}`;
    this.statsText.setText(`心心 ${hearts}\n体力 ${Math.round(this.save.stamina)}/${this.save.maxStamina}`);

    const gear = [
      this.save.inventory.sword ? '剑' : '--',
      this.save.inventory.shield ? '盾' : '--',
      this.save.inventory.bow ? '弓' : '--',
      this.save.inventory.glider ? '布翼' : '--',
    ].join('  ');
    this.gearText.setText(`装备 ${gear}`);

    this.questText.setText(
      [`任务`, ...QUESTS.map((quest) => `${this.save.quests[quest.id] ? '[x]' : '[ ]'} ${quest.label}`)].join(
        '\n',
      ),
    );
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
