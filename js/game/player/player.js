import { SoundBoard } from '../systems/soundBoard.js'
import { wetStep } from '../systems/weatherAudio.js'
import Inventory from '../ui/inventory/inventory.js';
import { createItem } from '../ui/inventory/itemDefinitions.js';

const BUMP_MS = 230       // a refused step: out toward it and back
const BUMP_TILES = 0.3    // ...this far

// Walking pace: every step takes this many times as long as the speed stat alone would make it
// (speed 6: 160ms -> 240ms a tile). A sword fight puts it back to 1 while you're en garde or fighting
// (MeleeBout.update), so combat's timing is the same as it was.
export const WALK_PACE = 1.5

export default class Player {

  constructor(scene, x, y, champion) {
    if (!champion) {
      this.scene    = scene;
      this.tileSize = 16;
      this.sprite   = scene.add.rectangle(x, y, this.tileSize, this.tileSize, 0xff0000);
      this.sprite.setOrigin(0.5, 0.5);
      this.nameGa   = 'Unknown';
      this.stats     = { health: 5, attack: 5, defense: 5, speed: 5, magic: 5, luck: 5 };
      this.baseStats = { ...this.stats };
      this.initializeHP();
      this.initializeInventory();
      return;
    }

    this.champion  = champion;
    this.scene     = scene;
    this.tileSize  = scene.tileSize || 48;

    this.nameGa    = champion.nameGa;
    this.stats     = champion.stats;
    this.baseStats = { ...champion.stats };

    this.initializeHP();
    this.createSprite(x, y);

    this.isMoving      = false;
    this.moveDirection = { x: 0, y: 0 };

    this.baseStepDuration     = 150;
    this.walkPace             = WALK_PACE;
    this.stepDuration         = this.calculateStepDuration();
    this.terrainSpeedModifier = 1.0;
    this.terrainSinkOffset    = 0;

    this.logicalX = x;
    this.logicalY = y;

    this.targetX = x;
    this.targetY = y;
    this.startX  = x;
    this.startY  = y;
    this.moveProgress = 0;

    this.pathQueue = [];

    this._screenStartY    = null;
    this._screenTargetY   = null;
    this._stepPerspCamRow = null;
    this._stepHorizonPx   = null;
    this._stepGroundH     = null;

    this.initializeInventory();
  }

  initializeHP() {
    this.maxHP     = this.stats.health;
    this.currentHP = this.maxHP;
    console.log(`${this.nameGa} initialized with ${this.currentHP}/${this.maxHP} HP`);
  }

  calculateStepDuration() {
    const duration = (250 - (this.stats.speed * 15)) * (this.walkPace ?? WALK_PACE);
    return Math.max(50, duration / this.terrainSpeedModifier);
  }

  // pace: a multiplier on every step's time (WALK_PACE walking; 1 in a fight); null puts walking back
  setWalkPace(pace) {
    const p = pace ?? WALK_PACE
    if (p === this.walkPace) return
    this.walkPace = p
    this.stepDuration = this.calculateStepDuration();
  }

  setTerrainSpeedModifier(modifier) {
    this.terrainSpeedModifier = modifier;
    this.stepDuration = this.calculateStepDuration();
  }

  takeDamage(amount, source = 'unknown') {
    this.currentHP = Math.max(0, this.currentHP - amount);
    console.log(`${this.nameGa} took ${amount} damage from ${source}. HP: ${this.currentHP}/${this.maxHP}`);
    if (this.sprite?.setTint) {
      this.sprite.setTint(0xff0000);
      this.scene.time.delayedCall(100, () => { if (this.sprite) this.sprite.clearTint(); });
    }
    if (this.currentHP <= 0) this.onDeath();
    if (this.scene.events) this.scene.events.emit('playerHPChanged', this.currentHP, this.maxHP);
  }

  heal(amount) {
    const old      = this.currentHP;
    this.currentHP = Math.min(this.maxHP, this.currentHP + amount);
    const gained   = this.currentHP - old;
    if (gained > 0) {
      console.log(`${this.nameGa} healed ${gained} HP. HP: ${this.currentHP}/${this.maxHP}`);
      if (this.sprite?.setTint) {
        this.sprite.setTint(0x00ff00);
        this.scene.time.delayedCall(100, () => { if (this.sprite) this.sprite.clearTint(); });
      }
      if (this.scene.events) this.scene.events.emit('playerHPChanged', this.currentHP, this.maxHP);
    }
  }

  onDeath() {
    console.log(`${this.nameGa} has died!`);
    this.isMoving  = false;
    this.pathQueue = [];
    if (this.sprite) {
      this.scene.tweens.add({
        targets: this.sprite, alpha: 0, duration: 1000,
        onComplete: () => console.log('Player death sequence complete')
      });
    }
    if (this.scene.textPanel) {
      this.scene.textPanel.show({
        irish: 'Tá mé marbh...', english: 'I have died...', type: 'notification'
      });
    }
  }

  isAlive() { return this.currentHP > 0; }

  initializeInventory() {
    this.inventory = new Inventory({ rows: 5, cols: 5 });
    this.inventory.setItem(0, null);
    this.inventory.setItem(1, null);
    this.inventory.setItem(2, createItem('leather_armor'));
    this.inventory.setItem(3, null);
    this.inventory.setItem(4, null);
    // nothing else to begin with: what a champion carries is given where it is earned (the bow tutorial and the faiche lend a bow; the main game adds its own)
    this.updateStatsFromEquipment();
  }

  updateStatsFromEquipment() {
    const eq   = this.inventory.calculateEquippedStats();
    this.stats = { ...this.baseStats };
    this.stats.defense = (this.stats.defense || 0) + (eq.defense || 0);
    this.stats.attack  = (this.stats.attack  || 0) + (eq.attack  || 0);
    this.stats.health  = (this.stats.health  || 0) + (eq.health  || 0);
    this.stats.speed   = (this.stats.speed   || 0) + (eq.speed   || 0);

    const newMax = this.stats.health;
    if (newMax !== this.maxHP) {
      const diff     = newMax - this.maxHP;
      this.maxHP     = newMax;
      this.currentHP = Math.min(this.maxHP, this.currentHP + diff);
      if (this.scene.events) this.scene.events.emit('playerHPChanged', this.currentHP, this.maxHP);
    }

    this.stepDuration = this.calculateStepDuration();

    const weapon = this.inventory.getItem(0);
    this.setEquipmentVisible('weapon', !!(weapon && weapon.id === 'simple_bow'));
    const armor = this.inventory.getItem(2);
    const leineDev = typeof location !== 'undefined' && new URLSearchParams(location.search).get('leine') === '1'      // (dev: ?leine=1, his armour off everywhere)
    this.setArmorVisible(!!(armor && armor.type === 'armor') && !leineDev);

    console.log('Player stats updated:', this.stats);
    console.log(`HP: ${this.currentHP}/${this.maxHP}, Speed: ${this.stats.speed}, Step: ${this.stepDuration}ms`);
  }

  createSprite(x, y) {
    try {
      console.log('=== createSprite: starting ===');
      const atlas = this.scene.cache.json.get('championAtlas');

      if (!atlas) {
        console.warn('Champion atlas not loaded');
        this.sprite = this.scene.add.rectangle(x, y, this.tileSize, this.tileSize, 0x00ff00);
        this.sprite.setOrigin(0.5, 0.5);
        this.baseDisplaySize = this.tileSize;
        return;
      }

      const frameName = this.champion.spriteKey.endsWith('.png')
        ? this.champion.spriteKey : `${this.champion.spriteKey}.png`;

      if (!this.scene.textures.exists('championAtlas_armored')) {
        this.scene.textures.addAtlas('championAtlas_armored',
          this.scene.textures.get('championSheet_armored').getSourceImage(), atlas);
      }
      if (!this.scene.textures.exists('championAtlas_unarmored')) {
        this.scene.textures.addAtlas('championAtlas_unarmored',
          this.scene.textures.get('championSheet_unarmored').getSourceImage(), atlas);
      }

      this.sprite = this.scene.add.image(x, y, 'championAtlas_armored', frameName);
      this.sprite.setOrigin(0.5, 0.5);
      this.baseDisplaySize = this.tileSize;
      this.sprite.setDisplaySize(this.baseDisplaySize, this.baseDisplaySize);
      this.sprite.setDepth(100);
      this.sprite.setVisible(false);
      this.currentFrameName = frameName;

      this.bowOverlay = this.scene.add.image(x, y, 'item_simple_bow')
        .setOrigin(0.5, 0.5)
        .setDisplaySize(this.tileSize * 1.2, this.tileSize * 1.2)
        .setDepth(101)
        .setVisible(false);

      console.log('=== Sprite and Equipment Overlays created! ===');
    } catch (error) {
      console.error('Error in createSprite:', error);
      this.sprite = this.scene.add.rectangle(x, y, this.tileSize, this.tileSize, 0x00ff00);
      this.sprite.setOrigin(0.5, 0.5);
      this.sprite.setVisible(false);
      this.baseDisplaySize = this.tileSize;
    }
  }

  setArmorVisible(isVisible) {
    if (!this.sprite || !this.currentFrameName) return;
    this.sprite.setTexture(
      isVisible ? 'championAtlas_armored' : 'championAtlas_unarmored',
      this.currentFrameName
    );
    if (this.scene.perspectiveGround) {
      this.scene.perspectiveGround._playerFrameKey = null;
    }
  }

  setEquipmentVisible(slot, isVisible) {
    if (slot === 'weapon' && this.bowOverlay) this.bowOverlay.setVisible(false);
  }

  // delta: ms since the last frame, from the scene's update(). A step takes
  // stepDuration of real time whatever the screen's refresh rate (it used to
  // assume 60 fps, so on a 120 Hz phone every step took half as long).
  // Capped so a frame after the app comes back from the background can't
  // complete a step that never visibly happened.
  update(joystick, delta = 1000 / 60) {
    if (!joystick)       return;
    if (!this.isAlive()) return;

    if (this.inBoat) return;

    const force = joystick.force;

    // a bump (see bumpAgainst): out toward what blocked the step and back. A held press doesn't bump again.
    if (force <= 10) this._blockedKey = null;
    if (this._bump) {
      const b = this._bump;
      b.t += Math.min(delta, 100) / BUMP_MS;
      if (b.t >= 1) {
        this.logicalX = b.x; this.logicalY = b.y;
        this._bump = null;
      } else {
        const o = Math.sin(Math.PI * Math.pow(b.t, 0.8)) * BUMP_TILES * this.tileSize;
        this.logicalX = b.x + b.dx * o;
        this.logicalY = b.y + b.dy * o;
      }
    }

    if (this.isMoving) {
      this.moveProgress += Math.min(delta, 100) / this.stepDuration;

      if (this.moveProgress >= 1) {
        this.logicalX     = this.targetX;
        this.logicalY     = this.targetY;
        this.isMoving     = false;
        const terrain = this.scene?.footTerrain?.() ?? this.scene?.terrainManager?.currentTerrain?.name
        const tm      = this.scene?.terrainManager
        const armor   = this.inventory?.getItem(2)
        const hasArmor = !!(armor && armor.type === 'armor')
        if (terrain === 'Water') {
          if (hasArmor) SoundBoard.playWeb('FOOTSTEP_SUBMERGED')
          else SoundBoard.playWeb('FOOTSTEP_WADE')
        } else if (terrain === 'Bog Shore') {
        } else if (terrain === 'Forest') {
          SoundBoard.playWeb('FOOTSTEP_FOREST')
        } else {
          SoundBoard.playWeb('FOOTSTEP_GRASS')
        }
        wetStep(window._phaserAudioContext, terrain)    // squelch, when it is wet
        this.moveProgress = 0;
        if (force > 10) {
          this.pathQueue = [];
          this.startNewStep(joystick);
        } else if (this.pathQueue.length > 0) {
          this._consumePathStep();
        }
      } else {
        this.logicalX = this.startX + (this.targetX - this.startX) * this.moveProgress;

        // When a height map is active, PGR handles the visual lift per-frame,
        // so screen-space lerp is not needed and would corrupt logicalY.
        // Use linear interpolation in all cases when terrain is present.
        const _pgr = this.scene.perspectiveGround;
        if (this.moveDirection.y !== 0 &&
            this._screenStartY  !== null &&
            this._screenTargetY !== null &&
            !_pgr?._heightMapSrc) {
          const screenY = this._screenStartY +
            (this._screenTargetY - this._screenStartY) * this.moveProgress;
          this.logicalY = this._screenYToWorldY(screenY);
        } else {
          this.logicalY = this.startY + (this.targetY - this.startY) * this.moveProgress;
        }
      }
    } else if (force > 10) {
      this.pathQueue = [];
      this.startNewStep(joystick);
    } else if (this.pathQueue.length > 0) {
      this._consumePathStep();
    }
  }

  setPath(steps) {
    this.pathQueue = steps ?? [];
    this._waitUntil = 0;
  }

  clearPath() {
    this.pathQueue = [];
  }

  _consumePathStep() {
    if (!this.pathQueue.length) return;
    // A wait drawn into a route (input/routeDraw.js): stand here till it's done.
    const head = this.pathQueue[0];
    if (head.wait) {
      // the fight's clock (slowed with the world in bullet time; routeDraw measured the wait on it too)
      const now = this.scene?._melee?.melee?.clock ?? performance.now();
      if (!this._waitUntil) { this._waitStart = now; this._waitUntil = now + head.wait; }
      if (now < this._waitUntil) return;
      this._waitUntil = 0;
      this.pathQueue.shift();
      return;
    }
    const step = this.pathQueue.shift();
    const fakeJoystick = {
      force: 100,
      angle: Math.atan2(step.dy, step.dx) * (180 / Math.PI)
    };
    this.startNewStep(fakeJoystick);
  }

  _screenYToWorldY(screenY) {
    const pgr = this.scene.perspectiveGround;
    if (!pgr || this._stepPerspCamRow == null) {
      return this.startY + (this.targetY - this.startY) * this.moveProgress;
    }
    const horizonPx   = this._stepHorizonPx;
    const groundH     = this._stepGroundH;
    const FL          = pgr.constructor.FOCAL_LENGTH;
    const perspCamRow = this._stepPerspCamRow;
    const tileSize    = pgr.tileDisplaySize;

    const denom = screenY - horizonPx;
    if (denom <= 0) return this.logicalY;

    const d        = FL * groundH / denom - FL;
    const worldRow = perspCamRow - d - 1;
    return worldRow * tileSize;
  }

  // The step was refused (rock, a tree, a figure, too steep): the press was heard, so lean into it and
  // come back, rather than a dead stop. Held, it leans once, not on every frame.
  bumpAgainst(dx, dy) {
    if (!dx && !dy) return;
    const n = Math.hypot(dx, dy);
    this._blockedKey = this._rawKey;
    this._bump = { t: 0, dx: dx / n, dy: dy / n, x: this.startX, y: this.startY };
    this._faceTo = [Math.sign(dx), Math.sign(dy)];      // (he turns to it: pgrPlayerBoat.js)
  }

  startNewStep(joystick) {
    const angle = joystick.angle;
    let dx = 0, dy = 0;

    if      (angle >= -22.5  && angle <  22.5)  { dx =  1;           }
    else if (angle >=  22.5  && angle <  67.5)  { dx =  1;  dy =  1; }
    else if (angle >=  67.5  && angle < 112.5)  {            dy =  1; }
    else if (angle >= 112.5  && angle < 157.5)  { dx = -1;  dy =  1; }
    else if (angle >=  157.5 || angle < -157.5) { dx = -1;            }
    else if (angle >= -157.5 && angle < -112.5) { dx = -1;  dy = -1; }
    else if (angle >= -112.5 && angle <  -67.5) {            dy = -1; }
    else if (angle >=  -67.5 && angle <  -22.5) { dx =  1;  dy = -1; }

    // BUG FIX: previously snapped to the tile's TOP-LEFT CORNER
    // (Math.round(logicalX/tileSize) * tileSize), not its centre. Spawn
    // position (BaseLocationScene.initializeLocation) places the player at
    // tileIndex*tileSize + tileSize/2 -- centred. Every step after spawn
    // was re-snapping back to the corner, so after the very first move the
    // player would visually drift toward the top-left of its tile instead
    // of staying centred. Fixed by computing the tile INDEX first, then
    // re-applying the same +tileSize/2 centring offset spawn uses.
    // still held against the same obstacle: stay put (the bump has played, or is playing)
    const rawKey = dx + ',' + dy;
    if (this._blockedKey === rawKey) return;
    this._bump = null;

    const startTileX = Math.round((this.logicalX - this.tileSize / 2) / this.tileSize);
    const startTileY = Math.round((this.logicalY - this.tileSize / 2) / this.tileSize);
    this.startX   = startTileX * this.tileSize + this.tileSize / 2;
    this.startY   = startTileY * this.tileSize + this.tileSize / 2;
    this.logicalX = this.startX;
    this.logicalY = this.startY;

    // a scene may adjust the step from where the player stands (a cave: a diagonal that would catch a
    // corner of rock slides along it instead of stopping dead). Returns [dx, dy], or null to leave it.
    this._rawKey = rawKey;
    const want = [dx, dy];
    const adj = this.scene?.adjustStep?.(this.startX, this.startY, dx, dy, angle);
    if (adj) { dx = adj[0]; dy = adj[1]; }
    if (dx === 0 && dy === 0) { this.isMoving = false; this.bumpAgainst(want[0], want[1]); return; }

    this.targetX = this.startX + dx * this.tileSize;
    this.targetY = this.startY + dy * this.tileSize;

    
if (this.scene?.isColliding?.(this.targetX, this.targetY)) {
      this.targetX = this.startX;
      this.targetY = this.startY;
      this.isMoving = false;
      this.bumpAgainst(dx, dy);
      return;
    }

    // A figure standing there (a sparring partner): not a wall, so the
    // held brooch isn't cancelled the way a wall cancels it -- the step
    // simply doesn't happen. A tapped route ends here.
    if (this.scene?.isOccupied?.(this.targetX, this.targetY)) {
      this.targetX = this.startX;
      this.targetY = this.startY;
      this.isMoving = false;
      this.pathQueue = [];
      this.bumpAgainst(dx, dy);
      this.scene?.onBumpFigure?.(dx, dy);   // e.g. a shove, in a sword fight
      return;
    }

    // NEW: slope collision -- blocks climbing a step that's too steep,
    // never blocks dropping down. See PerspectiveScene.isSlopeBlocked.
    if (this.scene?.isSlopeBlocked?.(this.startX, this.startY, this.targetX, this.targetY)) {
      this.targetX = this.startX;
      this.targetY = this.startY;
      this.isMoving = false;
      this.bumpAgainst(dx, dy);
      return;
    }
    const pgr = this.scene.perspectiveGround;
    if (pgr && dy !== 0 && !pgr._heightMapSrc) {
      // Screen-space lerp for smooth perspective movement — only used when
      // no height map is active. With terrain, linear logicalY interpolation
      // is used instead (PGR applies the visual lift each frame).
      const ts = pgr.tileDisplaySize;
      this._stepPerspCamRow = pgr._perspCamRow();
      this._stepHorizonPx   = pgr._horizonPx();
      this._stepGroundH     = pgr._groundH();

      const startRow  = this.startY  / ts + 0.5;
      const targetRow = this.targetY / ts + 0.5;

      this._screenStartY  = pgr._rowToScreenY(startRow);
      const rawTarget     = pgr._rowToScreenY(targetRow);
      this._screenTargetY = rawTarget ?? (this._stepHorizonPx + 1);
    } else {
      this._screenStartY    = null;
      this._screenTargetY   = null;
      this._stepPerspCamRow = null;
      this._stepHorizonPx   = null;
      this._stepGroundH     = null;
    }

    this._blockedKey   = null;      // a step taken: whatever stopped him before no longer holds this way (held on, it did: an invisible wall)
    this.isMoving      = true;
    this.moveProgress  = 0;
    this.moveDirection = { x: dx, y: dy };
  }

  canMoveTo(x, y) { return true; }

  cancelMove() {
    this.logicalX     = this.startX;
    this.logicalY     = this.startY;
    this.targetX      = this.startX;
    this.targetY      = this.startY;
    this.isMoving     = false;
    this.moveProgress = 0;
    this.pathQueue    = [];
    this._screenStartY    = null;
    this._screenTargetY   = null;
    this._stepPerspCamRow = null;
    this._stepHorizonPx   = null;
    this._stepGroundH     = null;
  }
}

