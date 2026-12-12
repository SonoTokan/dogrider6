import { audioEngine } from './audio';
import {
  computeEffectiveWeaponStats,
  getDifficultyById,
  getDogById,
  getDogLevelFromXp,
  getFriendlyFireBulletDamage,
  getMilitaryRank,
  getReviveRestoredHp,
  getWeaponById,
  getWeatherById,
} from './data';
import {
  DEFAULT_DLC_STATE,
  getDlcBikePartById,
  getDlcCarById,
  getDlcDogSkinById,
  getDlcRiderSkinById,
} from './dlc';
import { lanClient } from './network';
import { funnyVoice } from './voice';
import type {
  AxisFaction,
  BikeUpgrades,
  DifficultyDef,
  DifficultyId,
  DlcState,
  DogProfile,
  GameMode,
  HardwareInfo,
  HudSnapshot,
  LanPlayerState,
  RunSummary,
  SettingsState,
  TalismanType,
  WeaponDef,
  WeatherDef,
  WeatherId,
} from './types';

interface ObstacleEntity {
  id: number;
  kind:
    | 'car'
    | 'taxi'
    | 'van'
    | 'truck'
    | 'bus'
    | 'cone'
    | 'crate'
    | 'barrier'
    | 'ramp'
    | 'drone'
    | 'mailbox'
    | 'phone_booth';
  x: number;
  lane: number; // 0..3 or -0.35 for sidewalk props
  y: number;
  width: number;
  height: number;
  vx: number;
  hp: number;
  maxHp: number;
  color: string;
  used: boolean;
  hitFlash: number;
  bulletHits?: number;
  exploded?: boolean;
  // Ragdoll / knocked flying physics for cones & crates
  flying?: boolean;
  flyVx?: number;
  flyVy?: number;
  rot?: number;
  vRot?: number;
}

interface AllyDogEntity {
  id: number;
  name: string;
  dogId: string;
  weaponId: string;
  x: number;
  y: number;
  targetOffsetX: number;
  targetLane: number;
  hp: number;
  maxHp: number;
  wheelAngle: number;
  hitFlash: number;
  fireCooldown: number;
  muzzleFlashTimer: number;
  screamCooldown: number;
  knockVx: number;
  knockVy: number;
  state: 'riding' | 'downed' | 'reviving';
  dismounted: boolean;
  reviveProgress: number;
  reviveDuration: number;
  reviveTargetId: number | null; // Ally ID, or -1 if reviving local player
  reviveTool: 'bandage' | 'medkit';
  downedTimer: number;
  healParticleTimer: number;
  bikeParkedX: number;
  bikeParkedY: number;
}

interface PickupEntity {
  id: number;
  kind: 'bone' | 'golden_bone' | 'medkit' | 'ammo';
  x: number;
  y: number;
  z: number;
  vz: number;
  value: number;
  bobPhase: number;
}

interface EnemyDogEntity {
  id: number;
  isBossInvader: boolean;
  name: string;
  x: number;
  y: number;
  lane: number;
  targetLane: number;
  vx: number;
  hp: number;
  maxHp: number;
  bleedStacks: number;
  bleedTimer: number;
  bleedDripTimer: number;
  fireCooldown: number;
  coatColor: string;
  bikeColor: string;
  wheelAngle: number;
  taggedTimer: number;
  hitFlash: number;
  isAlliedTarget: boolean;
}

interface BulletEntity {
  id: number;
  fromPlayer: boolean;
  fromAlly?: boolean;
  isHumanAlly?: boolean;
  ownerAllyId?: number | string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  penetration: number;
  color: string;
  life: number;
  isRifle: boolean;
  hitIds: Set<number>;
  trail: { x: number; y: number }[];
}

interface ParticleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'spark' | 'blood' | 'debris' | 'dust' | 'envelope' | 'casing' | 'smoke' | 'frost' | 'shock' | 'fire' | 'heal';
  rot?: number;
  vRot?: number;
}

interface RoadDecal {
  x: number;
  y: number;
  rx: number;
  ry: number;
  color: string;
  alpha: number;
  kind: 'blood' | 'skid' | 'scorch';
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface WeatherDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  size: number;
  alpha: number;
}

interface BuildingDecor {
  x: number;
  w: number;
  h: number;
  color: string;
  accent: string;
  windows: number;
  layer: 0 | 1; // 0 far skyline, 1 mid city block
  signText?: string;
}

export interface GameEngineConfig {
  canvas: HTMLCanvasElement;
  mode: GameMode;
  difficultyId: DifficultyId;
  weatherId: WeatherId;
  dogId: string;
  weaponId: string;
  ownedWeaponIds: string[];
  talismanLevels: Record<TalismanType, number>;
  dogXp: number;
  militaryRankLevel?: number;
  bikeUpgrades: BikeUpgrades;
  dlc?: DlcState;
  settings: SettingsState;
  hardware: HardwareInfo | null;
  axisFaction: AxisFaction;
  isLanMatch: boolean;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onBonesGained: (deltaBones: number) => void;
  onRunFinished: (summary: RunSummary) => void;
  onOpenFieldArmory: () => void;
  onCloseFieldArmory?: () => void;
  onWeaponSwitched: (weaponId: string) => void;
  onAchievementUnlock?: (achievementId: string) => void;
  onMilestoneNotify?: (evt: {
    kind: 'milestone' | 'takeover';
    categoryLabel: string;
    title: string;
    subtitle: string;
    accent: 'amber' | 'red' | 'sky' | 'emerald';
  }) => void;
}

const LANE_COUNT = 4;
const FIXED_DT = 1 / 120;

export class BigDogGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cfg: GameEngineConfig;

  private mode: GameMode;
  private difficulty: DifficultyDef;
  private weather: WeatherDef;
  private dog: DogProfile;
  private weapon: WeaponDef;
  private ownedWeaponIds: string[];
  private talismanLevels: Record<TalismanType, number>;
  private bikeUpgrades: BikeUpgrades;
  private dlc: DlcState;
  private settings: SettingsState;
  private hardware: HardwareInfo | null;
  private axisFaction: AxisFaction;

  // Dimensions
  private width = 1280;
  private height = 720;
  private roadTop = 300;
  private roadBottom = 640;
  private laneHeight = 85;

  // Loop & FPS pacing
  private rafId: number | null = null;
  private running = false;
  private paused = false;
  private armoryOpen = false;
  private militaryRankLevel = 1;
  private alliedHuangHits = 0;
  private lastRafTime = 0;
  private lastRenderTime = 0;
  private physicsAccum = 0;
  private hudThrottle = 0;
  private lanSyncTimer = 0;
  private measuredFps = 60;
  private measuredFrameMs = 16.6;
  private fpsSamples: number[] = [];

  // World & time
  private worldTime = 0;
  private survivedSec = 0;
  private timeScale = 1.0;
  private bulletCamTimer = 0;
  private bulletCamText: string | null = null;
  private bulletCamLine: { x1: number; y1: number; x2: number; y2: number } | null = null;
  private shakeTime = 0;
  private shakeMag = 0;
  private lightningAlpha = 0;
  private nextLightningSec = 4;

  // Player bicycle physics state
  private playerX = 240;
  private playerY = 420;
  private playerVy = 0;
  private playerZ = 0; // Jump height above road
  private playerVz = 0;
  private speed = 340; // px/s
  private targetBaseSpeed = 380;
  private wheelAngle = 0;
  private pitchAngle = 0; // Radians: negative = wheelie up, positive = nose dive
  private pitchVel = 0;
  private leanAngle = 0;
  private frontSusp = 0;
  private frontSuspVel = 0;
  private rearSusp = 0;
  private rearSuspVel = 0;
  private recoilOffsetX = 0;
  private recoilKickPitch = 0;
  private aimBloom = 0;
  private mouseX = 900;
  private mouseY = 420;
  private pointerActive = false;

  // Player combat & stats
  private hp = 100;
  private maxHp = 100;
  private invulnTimer = 0;
  private bleedingStacks = 0;
  private playerBleedTimer = 0;
  private playerBleedDrip = 0;
  private ammo = 8;
  private maxAmmo = 8;
  private reloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.6;
  private fireCooldown = 0;
  private muzzleFlashTimer = 0;
  private scoped = false;
  private skillCooldown = 0;
  private skillMaxCooldown = 14;
  private skillActiveSec = 0;
  private phoneCooldownSec = 0;
  private invasionAlert: string | null = null;
  private invasionAlertTimer = 0;

  // Score & progression
  private distanceMeters = 0;
  private score = 0;
  private runBones = 0;
  private combo = 1;
  private comboTimer = 0;
  private deliveries = 0;
  private targetsHit = 0;
  private invasionKills = 0;
  private headshots = 0;
  private wave = 1;
  private alive = true;
  private finished = false;
  private playerDowned = false;
  private playerReviveProgress = 0;
  private playerDownedCount = 0;
  private playerDownedTimer = 0;
  private playerDeathReason = '';
  private allyAssists = 0;
  private squadFinishBoostTimer = 0;

  // Tutorial progress
  private tutSteered = false;
  private tutJumped = false;
  private tutFired = false;
  private tutSkill = false;

  // Spawners & entities
  private nextEntityId = 1;
  private obstacleSpawnTimer = 1.0;
  private pickupSpawnTimer = 0.6;
  private enemySpawnTimer = 3.2;
  private phoneSpawnTimer = 9.0;
  private meteorBoneTimer = 2.5;
  private roadScroll = 0;

  private obstacles: ObstacleEntity[] = [];
  private pickups: PickupEntity[] = [];
  private enemyDogs: EnemyDogEntity[] = [];
  private allyDogs: AllyDogEntity[] = [];
  private allyRespawnTimer = 0;
  private bullets: BulletEntity[] = [];
  private particles: ParticleEntity[] = [];
  private decals: RoadDecal[] = [];
  private floats: FloatingText[] = [];
  private weatherDrops: WeatherDrop[] = [];
  private buildings: BuildingDecor[] = [];
  private lanPeers = new Map<string, LanPlayerState>();
  private unsubLan: (() => void) | null = null;

  // Input flags
  private keys = new Set<string>();
  private spacePressedThisFrame = false;

  constructor(cfg: GameEngineConfig) {
    this.cfg = cfg;
    this.canvas = cfg.canvas;
    const ctx = cfg.canvas.getContext('2d');
    if (!ctx) throw new Error('2D Canvas context unavailable');
    this.ctx = ctx;

    this.mode = cfg.mode;
    this.difficulty = getDifficultyById(cfg.difficultyId);
    this.weather = getWeatherById(cfg.weatherId);
    this.dog = getDogById(cfg.dogId);
    this.weapon = getWeaponById(cfg.weaponId);
    this.ownedWeaponIds = [...cfg.ownedWeaponIds];
    this.talismanLevels = { ...cfg.talismanLevels };
    this.bikeUpgrades = { ...cfg.bikeUpgrades };
    this.dlc = cfg.dlc ? structuredClone(cfg.dlc) : structuredClone(DEFAULT_DLC_STATE);
    this.settings = { ...cfg.settings };
    this.hardware = cfg.hardware;
    this.axisFaction = cfg.axisFaction;
    this.militaryRankLevel = cfg.militaryRankLevel || 1;

    this.initStats();
    this.handleResize();
    this.initScenery();
    this.initWeatherParticles();
    this.bindEvents();
    this.bindLanEvents();

    this.spawnInitialAllies();

    if (this.mode === 'axis_invasion') {
      this.invasionAlert =
        this.axisFaction === 'axis_invader'
          ? '轴心国入侵已启动：猎杀盟军小黄防卫队并冲过终点线！'
          : '警告：轴心国猎犬已入侵本街区！寻找电话亭(E)并开镜(F)反击！';
      this.invasionAlertTimer = 6.5;
      audioEngine.playInvasionAlarm();
      this.spawnAxisEnemy(true);
      funnyVoice.speakRandom(this.axisFaction === 'axis_invader' ? 'run_start_axis' : 'run_start_postal', this.dog.name);
    } else {
      funnyVoice.speakRandom('run_start_postal', this.dog.name);
    }
  }

  private isLiveHumanMultiplayer(): boolean {
    return this.cfg.isLanMatch && this.lanPeers.size > 0;
  }

  private initStats(): void {
    const dogLv = getDogLevelFromXp(this.cfg.dogXp).level;
    const expTal = Math.max(0, (this.talismanLevels.dog_exp || 1) - 1);
    const rank = getMilitaryRank(this.militaryRankLevel);
    const mastiffMult = this.dog.id === 'titan_mastiff' ? 1.4 : 1.0;

    const activeCar =
      this.dlc.installedPacks.includes('pack_cars') && this.dlc.equippedVehicleType === 'car'
        ? getDlcCarById(this.dlc.equippedCarId)
        : null;

    this.maxHp = Math.round(
      (100 + this.dog.stats.armor * 0.75 + dogLv * 4 + expTal * 12 + rank.hpBonus + (activeCar?.armorBonusHp || 0)) *
        mastiffMult *
        this.difficulty.playerHpMult
    );
    this.hp = this.maxHp;

    const cdr = Math.min(0.6, expTal * 0.022 + rank.skillCdrPct / 100);
    this.skillMaxCooldown = Math.max(4, this.dog.skill.cooldownSec * (1 - cdr));

    this.applyWeaponLoadout(this.weapon);
    const carSpeedMult = activeCar ? 1 + activeCar.speedBonusPct / 100 : 1;
    this.targetBaseSpeed = (340 + this.dog.stats.speed * 1.9) * this.difficulty.speedMult * carSpeedMult;
    this.speed = this.targetBaseSpeed * 0.85;
  }

  public updateDlcLive(dlc: DlcState): void {
    this.dlc = structuredClone(dlc);
  }

  private applyWeaponLoadout(weapon: WeaponDef): void {
    this.weapon = weapon;
    const eff = computeEffectiveWeaponStats(weapon, this.talismanLevels);
    this.maxAmmo = eff.magSize;
    this.ammo = eff.magSize;
    this.reloadDuration = eff.reloadSec;
    this.reloading = false;
    this.reloadTimer = 0;
  }

  public equipWeaponLive(weaponId: string, ownedIds: string[]): void {
    this.ownedWeaponIds = [...ownedIds];
    const w = getWeaponById(weaponId);
    this.applyWeaponLoadout(w);
    audioEngine.playReload();
    this.spawnFloat(this.playerX, this.playerY - 70, `已切换: ${w.name}`, '#F59E0B', 1.15);
  }

  public updateSettingsLive(settings: SettingsState, hardware: HardwareInfo | null): void {
    this.settings = { ...settings };
    this.hardware = hardware;
    audioEngine.syncSettings(settings);
    funnyVoice.syncSettings(settings);
  }

  public setPaused(val: boolean): void {
    this.paused = val;
    this.pushHudSnapshot();
  }

  public setArmoryOpen(open: boolean): void {
    this.armoryOpen = open;
    if (!this.isLiveHumanMultiplayer()) {
      this.paused = open;
    }
    this.pushHudSnapshot();
  }

  public triggerMobileAction(
    action: 'up' | 'down' | 'left' | 'right' | 'jump' | 'fire' | 'reload' | 'skill' | 'scope' | 'bell',
    active: boolean
  ): void {
    if (action === 'up') {
      if (active) this.keys.add('KeyW');
      else this.keys.delete('KeyW');
    } else if (action === 'down') {
      if (active) this.keys.add('KeyS');
      else this.keys.delete('KeyS');
    } else if (action === 'left') {
      if (active) this.keys.add('KeyA');
      else this.keys.delete('KeyA');
    } else if (action === 'right') {
      if (active) this.keys.add('KeyD');
      else this.keys.delete('KeyD');
    } else if (action === 'jump' && active) {
      this.tryJump();
    } else if (action === 'fire') {
      if (active) {
        this.keys.add('Space');
        this.spacePressedThisFrame = true;
      } else {
        this.keys.delete('Space');
      }
    } else if (action === 'reload' && active) {
      this.startReload();
    } else if (action === 'skill' && active) {
      this.activateSkillOrPhone();
    } else if (action === 'scope' && active) {
      this.scoped = !this.scoped;
    } else if (action === 'bell' && active) {
      audioEngine.playBikeBell(this.bikeUpgrades.bellTone);
      this.spawnFloat(this.playerX + 35, this.playerY - 75, '叮铃铃!', '#FDE047', 1);
    }
  }

  private laneCenterY(lane: number): number {
    return this.roadTop + (lane + 0.5) * this.laneHeight;
  }

  private initScenery(): void {
    this.buildings = [];
    const signs = ['POST', 'EXPRESS', 'BONE CAFE', 'METRO', 'BAKERY', 'BIKE SHOP', 'HOTEL', 'RADIO'];
    for (let layer = 0 as 0 | 1; layer <= 1; layer = (layer + 1) as 0 | 1) {
      let x = -100;
      while (x < this.width + 600) {
        const w = layer === 0 ? 75 + Math.random() * 90 : 95 + Math.random() * 110;
        const h = layer === 0 ? 110 + Math.random() * 145 : 85 + Math.random() * 95;
        const palette0 = ['#1E293B', '#172554', '#1E1B4B', '#27272A'];
        const palette1 = ['#334155', '#3F3F46', '#475569', '#292524', '#3B2F2F'];
        this.buildings.push({
          x,
          w,
          h,
          color: (layer === 0 ? palette0 : palette1)[Math.floor(Math.random() * (layer === 0 ? palette0.length : palette1.length))],
          accent: ['#F59E0B', '#38BDF8', '#EF4444', '#10B981'][Math.floor(Math.random() * 4)],
          windows: 3 + Math.floor(Math.random() * 5),
          layer,
          signText: layer === 1 && Math.random() > 0.45 ? signs[Math.floor(Math.random() * signs.length)] : undefined,
        });
        x += w + (layer === 0 ? 6 : 12);
      }
    }
  }

  private initWeatherParticles(): void {
    this.weatherDrops = [];
    const densityMult =
      this.settings.particleQuality === 'low' ? 0.45 : this.settings.particleQuality === 'medium' ? 0.72 : 1.0;
    const count =
      this.weather.particleType === 'none'
        ? 0
        : this.weather.particleType === 'meteor'
        ? Math.round(28 * densityMult)
        : Math.round(140 * densityMult);

    for (let i = 0; i < count; i++) {
      this.weatherDrops.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: -this.weather.windForce * 28 - (this.weather.particleType === 'sand' ? 280 : 60),
        vy:
          this.weather.particleType === 'snow'
            ? 55 + Math.random() * 55
            : this.weather.particleType === 'fog'
            ? 8
            : this.weather.particleType === 'meteor'
            ? 140 + Math.random() * 120
            : 520 + Math.random() * 260,
        len: this.weather.particleType === 'rain' || this.weather.particleType === 'storm' ? 16 + Math.random() * 14 : 6,
        size: this.weather.particleType === 'snow' ? 2 + Math.random() * 3.5 : 2,
        alpha: 0.25 + Math.random() * 0.55,
      });
    }
  }

  private handleResize = (): void => {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(640, Math.floor(rect.width));
    this.height = Math.max(420, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.roadTop = Math.round(this.height * 0.39);
    this.roadBottom = Math.round(this.height * 0.9);
    this.laneHeight = (this.roadBottom - this.roadTop) / LANE_COUNT;
    this.playerY = Math.max(this.roadTop + 26, Math.min(this.roadBottom - 26, this.playerY));
    this.playerX = Math.round(this.width * 0.21);
  };

  private normalizeKeyCode(e: KeyboardEvent): string {
    const k = e.key.toLowerCase();
    if (k === 'w') return 'KeyW';
    if (k === 's') return 'KeyS';
    if (k === 'a') return 'KeyA';
    if (k === 'd') return 'KeyD';
    return e.code;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = this.normalizeKeyCode(e);
    if (e.repeat && code === 'Space' && !this.weapon.isAuto) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);

    if (code === 'Escape') {
      if (this.armoryOpen) {
        this.armoryOpen = false;
        this.paused = false;
        this.cfg.onCloseFieldArmory?.();
      } else {
        this.paused = !this.paused;
      }
      this.pushHudSnapshot();
      return;
    }

    if (code === 'KeyB' && this.alive) {
      if (this.armoryOpen) {
        this.armoryOpen = false;
        this.paused = false;
        this.cfg.onCloseFieldArmory?.();
      } else {
        this.armoryOpen = true;
        if (!this.isLiveHumanMultiplayer()) this.paused = true;
        this.cfg.onOpenFieldArmory();
      }
      this.pushHudSnapshot();
      return;
    }

    if ((this.paused && !this.isLiveHumanMultiplayer()) || !this.alive) return;

    if (code === 'Space') {
      this.spacePressedThisFrame = true;
    } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') {
      this.tryJump();
    } else if (code === 'KeyR') {
      this.startReload();
    } else if (code === 'KeyE') {
      this.activateSkillOrPhone();
    } else if (code === 'KeyF') {
      this.scoped = !this.scoped;
    } else if (code === 'KeyG') {
      audioEngine.playBikeBell(this.bikeUpgrades.bellTone);
      this.spawnFloat(this.playerX + 35, this.playerY - 75, '叮铃铃!', '#FDE047', 1);
    } else if (code === 'KeyQ') {
      this.cycleOwnedWeapon();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    this.keys.delete(this.normalizeKeyCode(e));
  };

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = e.clientX - rect.left;
    this.mouseY = e.clientY - rect.top;
    this.pointerActive = true;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.paused || !this.alive) return;
    if (e.button === 2) {
      this.scoped = !this.scoped;
    } else if (e.button === 0) {
      this.keys.add('MouseLeft');
      this.spacePressedThisFrame = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.keys.delete('MouseLeft');
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  private isPeerFriendly(peer: LanPlayerState): boolean {
    if (this.mode === 'axis_invasion') {
      return peer.faction === this.axisFaction;
    }
    return true;
  }

  private getPeerScreenPos(peer: LanPlayerState): { x: number; y: number } {
    const peerY = this.laneCenterY(Math.max(0, Math.min(3, peer.laneY)));
    const relX = this.playerX + Math.max(-180, Math.min(this.width - 280, (peer.x - this.distanceMeters) * 14));
    return { x: relX, y: peerY };
  }

  private bindLanEvents(): void {
    if (!this.cfg.isLanMatch) return;
    this.unsubLan = lanClient.subscribe({
      onPeerState: (peer) => {
        this.lanPeers.set(peer.id, peer);
      },
      onPeerShoot: (payload) => {
        const peer = this.lanPeers.get(payload.playerId);
        if (!peer || !peer.alive || peer.downed) return;
        const { x: relX, y: py } = this.getPeerScreenPos(peer);
        const pwep = getWeaponById(payload.weaponId || peer.weaponId);
        const friendly = this.isPeerFriendly(peer);
        this.spawnParticle(relX + 42, py - 26, 220, 0, 6, '#FDE047', 0.14, 0, 'spark');
        // Spawn a REAL bullet from real human teammates (or hostile LAN invader)!
        this.bullets.push({
          id: this.nextEntityId++,
          fromPlayer: friendly,
          fromAlly: friendly,
          isHumanAlly: friendly,
          ownerAllyId: peer.id,
          x: relX + (friendly ? 44 : -44),
          y: py - 28 - (peer.z || 0),
          vx: (friendly ? 1 : -1) * Math.max(920, pwep.bulletSpeed * 0.85),
          vy: 0,
          damage: pwep.damageValue,
          penetration: Math.max(1, pwep.penetration),
          color: friendly ? '#38BDF8' : '#EF4444',
          life: 1.5,
          isRifle: pwep.weaponClass === 'rifle',
          hitIds: new Set<number>(),
          trail: [{ x: relX + (friendly ? 44 : -44), y: py - 28 }],
        });
      },
      onInvasionPing: (payload) => {
        if (this.mode !== 'axis_invasion') return;
        this.invasionAlert = `入侵电话警报：${payload.callerName} 使用了电话亭，坐标已暴露！`;
        this.invasionAlertTimer = 4.5;
        audioEngine.playInvasionAlarm();
      },
      onIncomingHit: (payload) => {
        if (!this.alive || this.playerDowned || this.invulnTimer > 0) return;
        if (payload.friendlyFire) {
          if (!this.settings.friendlyFire) return;
          const capDmg = Math.min(payload.damage, getFriendlyFireBulletDamage(this.difficulty.id));
          this.applyFriendlyFireToPlayer(capDmg, `友军 ${payload.attackerName}`);
          return;
        }
        this.applyPlayerDamage(
          payload.damage,
          payload.bleed && this.mode === 'axis_invasion',
          payload.attackerName,
          'gunshot'
        );
      },
      onReviveAlly: (payload) => {
        if (!this.playerDowned || !this.alive) return;
        const restoredHp = Math.min(this.maxHp, getReviveRestoredHp(this.difficulty.id));
        this.completePlayerRevive(restoredHp, payload.rescuerName, payload.tool);
      },
    });
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastRafTime = performance.now();
    this.lastRenderTime = this.lastRafTime;
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    if (this.unsubLan) {
      this.unsubLan();
      this.unsubLan = null;
    }
  }

  private cycleOwnedWeapon(): void {
    if (this.ownedWeaponIds.length <= 1) return;
    const idx = this.ownedWeaponIds.indexOf(this.weapon.id);
    const nextId = this.ownedWeaponIds[(idx + 1) % this.ownedWeaponIds.length];
    this.equipWeaponLive(nextId, this.ownedWeaponIds);
    this.cfg.onWeaponSwitched(nextId);
  }

  private tryJump(): void {
    if (this.playerZ > 2) return;
    const suspBonus = 1 + (this.bikeUpgrades.suspensionLevel - 1) * 0.055;
    const huskyBoost =
      this.dog.skill.kind === 'frost_drift' && this.skillActiveSec > 0 ? 1.35 : 1.0;
    this.playerVz = 470 * suspBonus * huskyBoost;
    this.pitchVel -= 3.2; // Wheelie lift on jump!
    this.frontSuspVel += 12;
    this.rearSuspVel += 18;
    this.tutJumped = true;
    audioEngine.playJump();
    funnyVoice.speakRandom('jump', this.dog.name);
    for (let i = 0; i < 8; i++) {
      this.spawnParticle(
        this.playerX - 18 + Math.random() * 36,
        this.playerY + 14,
        -120 - Math.random() * 80,
        -30 - Math.random() * 40,
        4 + Math.random() * 4,
        '#CBD5E1',
        0.35,
        120,
        'dust'
      );
    }
  }

  private startReload(): void {
    if (this.reloading || this.ammo >= this.maxAmmo) return;
    this.reloading = true;
    const jagerMult =
      this.dog.skill.kind === 'jager_ping' && this.skillActiveSec > 0 ? 0.5 : 1.0;
    this.reloadTimer = this.reloadDuration * jagerMult;
    audioEngine.playReload();
  }

  private activateSkillOrPhone(): void {
    // Check if near an Axis Invasion Phone Booth first
    if (this.mode === 'axis_invasion' && this.phoneCooldownSec <= 0) {
      const booth = this.obstacles.find(
        (o) => o.kind === 'phone_booth' && !o.used && Math.abs(o.x - this.playerX) < 135
      );
      if (booth) {
        booth.used = true;
        this.phoneCooldownSec = this.dog.id === 'axis_doberman' ? 7 : 10;
        for (const e of this.enemyDogs) {
          e.taggedTimer = 8.5;
        }
        this.invasionAlert = '入侵电话接通！已获取敌方猎犬精准坐标 (8.5 秒)，注意你的位置也已暴露！';
        this.invasionAlertTimer = 5;
        audioEngine.playInvasionAlarm();
        this.spawnFloat(this.playerX, this.playerY - 88, '电话侦测：目标已标记!', '#F59E0B', 1.25);
        if (this.cfg.isLanMatch) lanClient.sendInvasionPhone();
        return;
      }
    }

    if (this.skillCooldown > 0) return;
    this.skillCooldown = this.skillMaxCooldown;
    this.skillActiveSec = this.dog.skill.durationSec;
    this.tutSkill = true;
    audioEngine.playDogBark(this.dog.id === 'titan_mastiff' ? 0.65 : this.dog.id === 'turbo_corgi' ? 1.45 : 1.0);
    funnyVoice.speakRandom('skill', this.dog.name);
    this.spawnFloat(this.playerX, this.playerY - 95, `技能发动: ${this.dog.skill.name}!`, '#FBBF24', 1.3);
    this.addShake(6, 0.25);

    if (this.dog.skill.kind === 'med_airdrop') {
      const heal = Math.round(this.maxHp * 0.45);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.bleedingStacks = 0;
      this.spawnFloat(this.playerX, this.playerY - 60, `+${heal} HP · 已止血`, '#10B981', 1.2);
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'ammo',
        x: this.playerX + 260,
        y: this.playerY,
        z: 180,
        vz: -90,
        value: 1,
        bobPhase: 0,
      });
    } else if (this.dog.skill.kind === 'jager_ping') {
      for (const e of this.enemyDogs) e.taggedTimer = 7.5;
    } else if (this.dog.skill.kind === 'frost_drift') {
      for (let i = 0; i < 24; i++) {
        const ang = (Math.PI * 2 * i) / 24;
        this.spawnParticle(
          this.playerX,
          this.playerY - 20,
          Math.cos(ang) * 320,
          Math.sin(ang) * 180,
          6,
          '#38BDF8',
          0.6,
          0,
          'frost'
        );
      }
    } else if (this.dog.skill.kind === 'behemoth_slam') {
      this.spawnParticle(this.playerX + 30, this.playerY, 0, 0, 12, '#EF4444', 0.45, 0, 'shock');
    }
  }

  private fireWeapon(): void {
    if (this.reloading || this.fireCooldown > 0) return;
    if (this.ammo <= 0) {
      this.startReload();
      return;
    }

    const eff = computeEffectiveWeaponStats(this.weapon, this.talismanLevels);
    const deadeye = this.dog.skill.kind === 'eagle_deadeye' && this.skillActiveSec > 0;
    const jager = this.dog.skill.kind === 'jager_ping' && this.skillActiveSec > 0;
    const rpm = eff.rpm * (jager ? 1.25 : 1.0);

    this.ammo -= 1;
    this.fireCooldown = 60 / rpm;
    this.muzzleFlashTimer = 0.06;
    this.tutFired = true;

    audioEngine.playGunshot(this.weapon.weaponClass, this.weapon.cost >= 3800);

    // Compute aim vector
    const gunX = this.playerX + 46 + this.recoilOffsetX;
    const gunY = this.playerY - 34 - this.playerZ;
    let baseAngle = 0;
    if (this.scoped || (this.pointerActive && this.mouseX > this.playerX + 40)) {
      baseAngle = Math.atan2(this.mouseY - gunY, Math.max(80, this.mouseX - gunX));
      baseAngle = Math.max(-0.55, Math.min(0.55, baseAngle));
    }

    const spreadMult = deadeye ? 0.05 : this.scoped ? 0.25 : 1.0;
    const spread = (Math.random() - 0.5) * (eff.spreadAngle + this.aimBloom) * spreadMult;
    const finalAngle = baseAngle + spread;

    const bulletSpeed = eff.bulletSpeed * (deadeye ? 1.35 : 1.0);
    const bulletDmg = eff.damage * (deadeye ? 1.45 : 1.0);

    this.bullets.push({
      id: this.nextEntityId++,
      fromPlayer: true,
      x: gunX,
      y: gunY,
      vx: Math.cos(finalAngle) * bulletSpeed,
      vy: Math.sin(finalAngle) * bulletSpeed,
      damage: bulletDmg,
      penetration: this.weapon.penetration + (deadeye ? 2 : 0),
      color: this.weapon.cost >= 6400 ? '#FDE047' : this.weapon.weaponClass === 'rifle' ? '#FB923C' : '#FEF08A',
      life: 1.5,
      isRifle: this.weapon.weaponClass === 'rifle',
      hitIds: new Set<number>(),
      trail: [{ x: gunX, y: gunY }],
    });

    // REAL PHYSICS RECOIL on the bicycle!
    let recoilForce = eff.recoilKick * this.difficulty.recoilMult;
    if (this.dog.id === 'ghost_greyhound') recoilForce *= 0.78;
    if (this.dog.id === 'titan_mastiff') recoilForce *= 0.65;
    if (deadeye) recoilForce *= 0.08;

    this.recoilOffsetX = Math.max(-14, this.recoilOffsetX - recoilForce * 2.4);
    this.recoilKickPitch -= recoilForce * 0.032;
    this.speed = Math.max(140, this.speed - recoilForce * 9.5);
    this.frontSuspVel += recoilForce * 2.2;
    this.aimBloom = Math.min(0.16, this.aimBloom + recoilForce * 0.014);

    if (this.settings.screenShake) {
      this.addShake(Math.min(7, recoilForce * 1.4), 0.09);
    }

    // Eject spinning brass shell casing with gravity
    this.spawnParticle(
      gunX - 14,
      gunY - 4,
      -90 - Math.random() * 80,
      -120 - Math.random() * 70,
      4,
      '#F59E0B',
      0.7,
      540,
      'casing'
    );

    if (this.cfg.isLanMatch) {
      const approxLane = (this.playerY - this.roadTop) / this.laneHeight;
      lanClient.sendShoot(this.weapon.id, approxLane, this.distanceMeters);
    }

    if (this.ammo <= 0) {
      this.startReload();
    }
  }

  private addShake(mag: number, dur: number): void {
    if (!this.settings.screenShake) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    maxLife: number,
    gravity: number,
    kind: ParticleEntity['kind']
  ): void {
    const cap = this.settings.particleQuality === 'low' ? 140 : this.settings.particleQuality === 'medium' ? 280 : 520;
    if (this.particles.length > cap) this.particles.shift();
    this.particles.push({
      x,
      y,
      vx,
      vy,
      size,
      color,
      alpha: 1,
      life: maxLife,
      maxLife,
      gravity,
      kind,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 14,
    });
  }

  private spawnFloat(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floats.push({ x, y, vy: -48, text, color, life: 1.15, maxLife: 1.15, scale });
  }

  // EXCLUSIVE TO AXIS INVASION: Enemy dog realistic blood spray + asphalt blood stain decals!
  private spawnDogBloodEffect(x: number, y: number, heavy: boolean): void {
    if (this.mode !== 'axis_invasion') return;
    const count = heavy ? 28 : 14;
    for (let i = 0; i < count; i++) {
      const ang = (Math.random() - 0.5) * 2.1;
      const spd = 80 + Math.random() * (heavy ? 310 : 190);
      this.spawnParticle(
        x,
        y,
        Math.cos(ang) * spd + 45,
        Math.sin(ang) * spd - 65,
        2.6 + Math.random() * (heavy ? 4.8 : 3.2),
        i % 3 === 0 ? '#7F1D1D' : '#DC2626',
        0.55 + Math.random() * 0.45,
        520,
        'blood'
      );
    }
    // Road asphalt blood decal
    this.decals.push({
      x: x + (Math.random() - 0.5) * 24,
      y: Math.max(this.roadTop + 14, Math.min(this.roadBottom - 10, y + 26)),
      rx: heavy ? 24 + Math.random() * 14 : 13 + Math.random() * 9,
      ry: heavy ? 9 + Math.random() * 5 : 5 + Math.random() * 4,
      color: '#991B1B',
      alpha: 0.78,
      kind: 'blood',
    });
    if (this.decals.length > 90) this.decals.shift();
  }

  private spawnAxisEnemy(isBoss: boolean): void {
    if (this.mode !== 'axis_invasion') return;
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const isAlliedTarget = this.axisFaction === 'axis_invader';
    const baseHp = (isBoss ? 220 : 95) * this.difficulty.enemyHpMult;
    this.enemyDogs.push({
      id: this.nextEntityId++,
      isBossInvader: isBoss,
      name: isAlliedTarget
        ? isBoss
          ? '盟军王牌·邮递小黄'
          : '盟军巡逻犬'
        : isBoss
        ? '轴心国入侵者·幽暗杜宾'
        : '轴心猎犬巡逻骑手',
      x: this.width + 110,
      y: this.laneCenterY(lane),
      lane,
      targetLane: lane,
      vx: 0,
      hp: baseHp,
      maxHp: baseHp,
      bleedStacks: 0,
      bleedTimer: 0,
      bleedDripTimer: 0,
      fireCooldown: 1.6 + Math.random() * 1.4,
      coatColor: isAlliedTarget ? '#E8A838' : isBoss ? '#1E242B' : '#3F3F46',
      bikeColor: isAlliedTarget ? '#1E6B52' : isBoss ? '#991B1B' : '#475569',
      wheelAngle: 0,
      taggedTimer: isBoss ? 3.5 : 0,
      hitFlash: 0,
      isAlliedTarget,
    });
  }

  private spawnRivalCyclist(): void {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const isElite = Math.random() < 0.35;
    const names = isElite
      ? ['街头狂飙车王', '重装拦截猎犬', '暗影飙车头目']
      : ['敌方飙车犬', '改装拦截车手', '荒野公路骑手'];
    const baseHp = (isElite ? 165 : 88) * this.difficulty.enemyHpMult;
    this.enemyDogs.push({
      id: this.nextEntityId++,
      isBossInvader: isElite,
      name: names[Math.floor(Math.random() * names.length)],
      x: this.width + 110,
      y: this.laneCenterY(lane),
      lane,
      targetLane: lane,
      vx: 0,
      hp: baseHp,
      maxHp: baseHp,
      bleedStacks: 0,
      bleedTimer: 0,
      bleedDripTimer: 0,
      fireCooldown: 1.7 + Math.random() * 1.4,
      coatColor: isElite ? '#7C2D12' : '#475569',
      bikeColor: isElite ? '#DC2626' : '#EA580C',
      wheelAngle: 0,
      taggedTimer: 0,
      hitFlash: 0,
      isAlliedTarget: false,
    });
  }

  private isVehicleKind(kind: ObstacleEntity['kind']): boolean {
    return kind === 'car' || kind === 'taxi' || kind === 'van' || kind === 'truck' || kind === 'bus';
  }

  private isLargeVehicleKind(kind: ObstacleEntity['kind']): boolean {
    return kind === 'van' || kind === 'truck' || kind === 'bus';
  }

  private spawnInitialAllies(): void {
    this.allyDogs = [];
    const isAxisPlayer = this.mode === 'axis_invasion' && this.axisFaction === 'axis_invader';
    const roster: Array<{
      name: string;
      dogId: string;
      weaponId: string;
      offsetX: number;
      lane: number;
      tool: 'bandage' | 'medkit';
    }> = isAxisPlayer
      ? [
          { name: '轴心队友·幽影灵缇', dogId: 'ghost_greyhound', weaponId: 'valkyrie_assault_rifle', offsetX: 98, lane: 0, tool: 'bandage' },
          { name: '轴心队友·战地军医', dogId: 'medic_beagle', weaponId: 'courier_45_pistol', offsetX: -58, lane: 3, tool: 'medkit' },
          { name: '轴心队友·铁甲护卫', dogId: 'iron_shepherd', weaponId: 'alley_mp40_smg', offsetX: 46, lane: 2, tool: 'bandage' },
        ]
      : [
          { name: '盟军队友·铁甲牧羊', dogId: 'iron_shepherd', weaponId: 'valkyrie_assault_rifle', offsetX: 98, lane: 0, tool: 'bandage' },
          { name: '盟军队友·战地比格', dogId: 'medic_beagle', weaponId: 'courier_45_pistol', offsetX: -58, lane: 3, tool: 'medkit' },
          { name: '盟军队友·雪原二哈', dogId: 'frost_husky', weaponId: 'alley_mp40_smg', offsetX: 46, lane: 2, tool: 'bandage' },
        ];

    for (const r of roster) {
      const maxHp = Math.round(115 * this.difficulty.playerHpMult);
      const y = this.laneCenterY(r.lane);
      const x = this.playerX + r.offsetX;
      this.allyDogs.push({
        id: this.nextEntityId++,
        name: r.name,
        dogId: r.dogId,
        weaponId: r.weaponId,
        x,
        y,
        targetOffsetX: r.offsetX,
        targetLane: r.lane,
        hp: maxHp,
        maxHp,
        wheelAngle: 0,
        hitFlash: 0,
        fireCooldown: 0.9 + Math.random() * 0.7,
        muzzleFlashTimer: 0,
        screamCooldown: 0,
        knockVx: 0,
        knockVy: 0,
        state: 'riding',
        dismounted: false,
        reviveProgress: 0,
        reviveDuration: 3.0,
        reviveTargetId: null,
        reviveTool: r.tool,
        downedTimer: 0,
        healParticleTimer: 0,
        bikeParkedX: x,
        bikeParkedY: y,
      });
    }
  }

  private spawnSingleAllyReinforcement(): void {
    const isAxisPlayer = this.mode === 'axis_invasion' && this.axisFaction === 'axis_invader';
    const pool: Array<{ name: string; dogId: string; weaponId: string; tool: 'bandage' | 'medkit' }> = isAxisPlayer
      ? [
          { name: '轴心增援·猎犬', dogId: 'ghost_greyhound', weaponId: 'alley_mp40_smg', tool: 'bandage' },
          { name: '轴心增援·战地军医', dogId: 'medic_beagle', weaponId: 'courier_45_pistol', tool: 'medkit' },
        ]
      : [
          { name: '盟军增援·邮递队员', dogId: 'postal_huang', weaponId: 'courier_45_pistol', tool: 'bandage' },
          { name: '盟军增援·铁甲牧羊', dogId: 'iron_shepherd', weaponId: 'alley_mp40_smg', tool: 'bandage' },
          { name: '盟军增援·战地比格', dogId: 'medic_beagle', weaponId: 'courier_45_pistol', tool: 'medkit' },
        ];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const maxHp = Math.round(115 * this.difficulty.playerHpMult);
    const offsetX = Math.random() < 0.5 ? 95 : -55;
    const y = this.laneCenterY(lane);
    this.allyDogs.push({
      id: this.nextEntityId++,
      name: pick.name,
      dogId: pick.dogId,
      weaponId: pick.weaponId,
      x: -50,
      y,
      targetOffsetX: offsetX,
      targetLane: lane,
      hp: maxHp,
      maxHp,
      wheelAngle: 0,
      hitFlash: 0,
      fireCooldown: 1.0,
      muzzleFlashTimer: 0,
      screamCooldown: 0,
      knockVx: 0,
      knockVy: 0,
      state: 'riding',
      dismounted: false,
      reviveProgress: 0,
      reviveDuration: 3.0,
      reviveTargetId: null,
      reviveTool: pick.tool,
      downedTimer: 0,
      healParticleTimer: 0,
      bikeParkedX: -50,
      bikeParkedY: y,
    });
    this.spawnFloat(this.playerX, this.playerY - 92, `${pick.name} 赶来支援!`, '#34D399', 1.05);
  }

  private damageAllyDog(
    ally: AllyDogEntity,
    _index: number,
    rawDmg: number,
    cause: 'normal' | 'gunshot' | 'explosion' | 'mega_explosion' | 'friendly_fire',
    label: string,
    knockVx = 0,
    knockVy = 0
  ): void {
    if (ally.state === 'downed') return;
    // Strictly preserve 0.5 ~ 10 exact friendly fire damage without clamping up to 6!
    const dmg =
      cause === 'friendly_fire'
        ? Math.max(0.5, Math.min(10, Math.round(rawDmg * 10) / 10))
        : Math.max(6, Math.round(rawDmg));
    ally.hp = Math.max(0, Math.round((ally.hp - dmg) * 10) / 10);
    ally.hitFlash = 0.28;
    ally.knockVx += knockVx;
    ally.knockVy += knockVy;

    if (ally.hp <= 0) {
      // Teammate hits 0 HP -> FALLS DOWN (倒下) instead of disappearing!
      // Other AI or human teammates will automatically dismount to bandage/medkit revive them!
      ally.hp = 0;
      ally.state = 'downed';
      ally.dismounted = true;
      ally.reviveProgress = 0;
      ally.reviveDuration = 3.0;
      ally.reviveTargetId = null;
      ally.downedTimer = 0;
      ally.bikeParkedX = ally.x - 32;
      ally.bikeParkedY = ally.y + 8;

      const screamCause = cause === 'friendly_fire' ? 'gunshot' : cause;
      audioEngine.playDeathScream(screamCause, true);
      const dieText =
        cause === 'mega_explosion'
          ? '哎呦喂！！队友被大车炸倒了！快下车急救！！'
          : cause === 'explosion'
            ? '哎呦喂！队友被炸倒啦！请求绷带医疗包！'
            : cause === 'friendly_fire'
              ? '哎呦喂！友军误伤把我打倒啦！快来包扎汪！'
              : cause === 'gunshot'
                ? '哎呦喂！队友中枪倒下啦！队友自动下车急救！'
                : '哎呦喂！队友归零血倒下啦！快来救我！';
      this.spawnFloat(ally.x, ally.y - 82, dieText, '#FCA5A5', cause === 'mega_explosion' ? 1.32 : 1.15);
      if (this.mode === 'axis_invasion' && cause !== 'friendly_fire') {
        this.spawnDogBloodEffect(ally.x, ally.y - 24, cause === 'mega_explosion');
      }
      for (let k = 0; k < 10; k++) {
        this.spawnParticle(
          ally.x,
          ally.y - 20,
          (Math.random() - 0.5) * 240,
          -90 - Math.random() * 140,
          4,
          '#F87171',
          0.5,
          440,
          'debris'
        );
      }
    } else {
      // Survived hit
      if ((cause === 'mega_explosion' || cause === 'explosion') && ally.screamCooldown <= 0) {
        audioEngine.playDeathScream(cause === 'mega_explosion' ? 'explosion' : 'normal', true);
        ally.screamCooldown = 1.6;
      }
      const dmgStr = Number.isInteger(dmg) ? `${dmg}` : dmg.toFixed(1);
      this.spawnFloat(
        ally.x,
        ally.y - 72,
        `${label} -${dmgStr}`,
        cause === 'friendly_fire' ? '#FDE047' : '#FB923C',
        cause === 'mega_explosion' ? 1.2 : cause === 'friendly_fire' ? 1.0 : 1.05
      );
    }
  }

  private explodeVehicle(
    o: ObstacleEntity,
    causeTag: string,
    awardedByPlayer: boolean,
    causedByPlayerCollision = false
  ): void {
    if (o.exploded) return;
    o.exploded = true;
    const isLarge = this.isLargeVehicleKind(o.kind);

    // Wreck flies violently through the air
    o.flying = true;
    o.flyVx = 240 + Math.random() * 220;
    o.flyVy = isLarge ? -420 - Math.random() * 140 : -310 - Math.random() * 120;
    o.vRot = (Math.random() < 0.5 ? -1 : 1) * (isLarge ? 9 : 13);

    // Explosion SFX & Heavy Screen Shake
    audioEngine.playExplosion(isLarge ? 'large' : 'normal');
    this.addShake(isLarge ? 24 : 13, isLarge ? 0.55 : 0.3);

    // Reward if destroyed by player gunfire
    if (awardedByPlayer) {
      this.score += isLarge ? 260 : 140;
      this.combo = Math.min(12, this.combo + 1);
      this.comboTimer = 4.6;
      this.awardBones(isLarge ? 28 : 16, o.x, o.y - 44, isLarge ? '大型车爆破 +' : '爆车奖励 +');
    }

    // Scorch crater on asphalt
    this.decals.push({
      x: o.x,
      y: Math.max(this.roadTop + 14, Math.min(this.roadBottom - 10, o.y + 8)),
      rx: isLarge ? 68 : 42,
      ry: isLarge ? 24 : 15,
      color: '#090D16',
      alpha: 0.78,
      kind: 'scorch',
    });
    if (this.decals.length > 90) this.decals.shift();

    // Shockwave rings
    this.spawnParticle(o.x, o.y - 14, 0, 0, isLarge ? 22 : 14, '#F97316', isLarge ? 0.52 : 0.36, 0, 'shock');
    if (isLarge) {
      this.spawnParticle(o.x, o.y - 14, 0, 0, 10, '#FEF08A', 0.44, 0, 'shock');
    }

    // Fireball, thick smoke, sparks, and flying shrapnel debris
    const fireCount = isLarge ? 38 : 20;
    for (let k = 0; k < fireCount; k++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * (isLarge ? 340 : 220);
      this.spawnParticle(
        o.x + (Math.random() - 0.5) * o.width * 0.6,
        o.y - 16 + (Math.random() - 0.5) * 24,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - (isLarge ? 90 : 50),
        (isLarge ? 9 : 6) + Math.random() * (isLarge ? 14 : 9),
        k % 3 === 0 ? '#FEF08A' : k % 2 === 0 ? '#F97316' : '#EF4444',
        (isLarge ? 0.55 : 0.4) + Math.random() * 0.25,
        -60,
        'fire'
      );
    }
    const smokeCount = isLarge ? 22 : 12;
    for (let k = 0; k < smokeCount; k++) {
      this.spawnParticle(
        o.x + (Math.random() - 0.5) * o.width * 0.7,
        o.y - 22,
        (Math.random() - 0.5) * 160 - 60,
        -90 - Math.random() * 130,
        (isLarge ? 14 : 9) + Math.random() * 12,
        '#334155',
        0.75 + Math.random() * 0.45,
        -45,
        'smoke'
      );
    }
    for (let k = 0; k < (isLarge ? 18 : 10); k++) {
      this.spawnParticle(
        o.x,
        o.y - 18,
        (Math.random() - 0.5) * 440,
        -160 - Math.random() * 240,
        4 + Math.random() * 4,
        k % 2 === 0 ? o.color : '#1E293B',
        0.7 + Math.random() * 0.35,
        620,
        'debris'
      );
    }

    this.spawnFloat(
      o.x,
      o.y - 68,
      isLarge ? `💥 大型车剧烈爆炸! ${causeTag}` : `💥 车辆爆炸! ${causeTag}`,
      isLarge ? '#FEF08A' : '#FB923C',
      isLarge ? 1.42 : 1.18
    );

    // AoE Blast Radius & Friendly-Fire Splash Damage!
    const blastRadius = isLarge ? 320 : 205;
    const baseBlastDmg = isLarge ? 62 : 34;
    const screamScale: 'explosion' | 'mega_explosion' = isLarge ? 'mega_explosion' : 'explosion';
    let anyScreamPlayed = false;

    // 1. Splash Damage to ALL Allied Teammates / Friends within blast radius!
    for (let a = this.allyDogs.length - 1; a >= 0; a--) {
      const ally = this.allyDogs[a];
      const dist = Math.hypot(ally.x - o.x, ally.y - o.y);
      if (dist <= blastRadius) {
        const falloff = Math.max(0.55, 1 - (dist / blastRadius) * 0.45);
        const ang = Math.atan2(ally.y - o.y, ally.x - o.x);
        const knock = isLarge ? 260 : 150;
        const willDie = ally.hp - Math.max(6, Math.round(baseBlastDmg * falloff)) <= 0;
        if (willDie || ally.screamCooldown <= 0) anyScreamPlayed = true;
        this.damageAllyDog(
          ally,
          a,
          baseBlastDmg * falloff,
          screamScale,
          isLarge ? '大车爆炸误伤盟军!' : '爆炸误伤队友!',
          Math.cos(ang) * knock,
          Math.sin(ang) * knock
        );
      }
    }

    // 2. Local visual feedback if LAN teammates are near the explosion
    for (const peer of this.lanPeers.values()) {
      if (!peer.alive) continue;
      const peerY = this.laneCenterY(Math.max(0, Math.min(3, peer.laneY)));
      const relX = this.playerX + Math.max(-180, Math.min(this.width - 280, (peer.x - this.distanceMeters) * 14));
      if (Math.hypot(relX - o.x, peerY - o.y) <= blastRadius) {
        this.spawnFloat(relX, peerY - 78, isLarge ? '队友被大车爆炸波及!' : '队友被爆炸波及!', '#FB923C', 1.15);
        if (!anyScreamPlayed) {
          audioEngine.playDeathScream(screamScale, true);
          anyScreamPlayed = true;
        }
      }
    }

    // 3. Damage Player if collided or caught inside blast radius!
    const playerDist = Math.hypot(this.playerX - o.x, this.playerY - o.y);
    if (causedByPlayerCollision || playerDist <= blastRadius) {
      const falloff = causedByPlayerCollision ? 1.0 : Math.max(0.45, 1 - (playerDist / blastRadius) * 0.55);
      const playerBlastDmg = (causedByPlayerCollision ? (isLarge ? 48 : 28) : baseBlastDmg * 0.72) * falloff;
      this.applyPlayerDamage(
        playerBlastDmg,
        false,
        isLarge ? '大型车辆剧烈爆炸' : '车辆爆炸',
        screamScale
      );
      if (!this.alive) {
        anyScreamPlayed = true;
      } else if (isLarge && !anyScreamPlayed) {
        // Large vehicle explosion right next to us still triggers a loud startled scream!
        audioEngine.playDeathScream('mega_explosion', false);
        this.spawnFloat(this.playerX, this.playerY - 102, '哎呦喂！！大车炸啦！！', '#FEF08A', 1.28);
        anyScreamPlayed = true;
      }
    } else if (isLarge && !anyScreamPlayed) {
      // Even when shot from afar, a massive vehicle explosion draws a loud comic scream from nearby traffic/allies
      audioEngine.playDeathScream('explosion', true);
    }

    // 4. Damage Enemy Dogs in blast radius
    for (let eIdx = this.enemyDogs.length - 1; eIdx >= 0; eIdx--) {
      const e = this.enemyDogs[eIdx];
      const dist = Math.hypot(e.x - o.x, e.y - o.y);
      if (dist <= blastRadius) {
        const dmg = Math.round(baseBlastDmg * 1.45 * Math.max(0.5, 1 - (dist / blastRadius) * 0.5));
        e.hp -= dmg;
        e.hitFlash = 0.25;
        if (this.mode === 'axis_invasion') {
          e.bleedStacks = Math.min(4, e.bleedStacks + 2);
          e.bleedTimer = 6.5;
          this.spawnDogBloodEffect(e.x, e.y - 24, true);
        }
        this.spawnFloat(e.x, e.y - 78, `爆炸重创 -${dmg}!`, '#F97316', 1.2);
        if (e.hp <= 0) {
          this.handleEnemyDogKilled(e, false);
          this.enemyDogs.splice(eIdx, 1);
        }
      }
    }

    // 5. Chain-Reaction Explosion on adjacent unexploded vehicles!
    const chainRadius = blastRadius * 0.76;
    for (const other of this.obstacles) {
      if (other.id === o.id || other.exploded || other.flying) continue;
      if (!this.isVehicleKind(other.kind)) continue;
      if (Math.hypot(other.x - o.x, other.y - o.y) <= chainRadius) {
        other.hp -= baseBlastDmg * 2;
        this.explodeVehicle(other, '连锁爆炸!', awardedByPlayer, false);
      }
    }
  }

  private spawnObstacle(): void {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const roll = Math.random();
    let kind: ObstacleEntity['kind'] = 'car';
    let w = 96;
    let h = 44;
    let hp = 85;
    let color = ['#3B82F6', '#EF4444', '#10B981', '#6366F1', '#E2E8F0'][Math.floor(Math.random() * 5)];
    let vx = -this.speed * (0.22 + Math.random() * 0.2);

    if (roll < 0.12) {
      kind = 'mailbox';
      w = 34;
      h = 46;
      hp = 9999;
      color = '#15803D';
      vx = 0;
    } else if (roll < 0.21) {
      kind = 'ramp';
      w = 82;
      h = 26;
      hp = 9999;
      color = '#F59E0B';
      vx = 0;
    } else if (roll < 0.32) {
      kind = 'crate';
      w = 48;
      h = 44;
      hp = 35 * this.difficulty.enemyHpMult;
      color = '#B45309';
      vx = 0;
    } else if (roll < 0.42) {
      kind = 'cone';
      w = 26;
      h = 30;
      hp = 14;
      color = '#F97316';
      vx = 0;
    } else if (roll < 0.51) {
      kind = 'barrier';
      w = 56;
      h = 46;
      hp = 70 * this.difficulty.enemyHpMult;
      color = '#DC2626';
      vx = 0;
    } else if (roll < 0.62) {
      kind = 'taxi';
      w = 98;
      h = 44;
      hp = 90;
      color = '#FACC15';
      vx = -this.speed * 0.28;
    } else if (roll < 0.72) {
      kind = 'car';
      w = 96;
      h = 44;
      hp = 85;
      vx = -this.speed * 0.24;
    } else if (roll < 0.8) {
      kind = 'van';
      w = 126;
      h = 54;
      hp = 135;
      color = '#CBD5E1';
      vx = -this.speed * 0.16;
    } else if (roll < 0.88) {
      kind = 'truck';
      w = 158;
      h = 62;
      hp = 185;
      color = '#DC2626';
      vx = -this.speed * 0.12;
    } else if (roll < 0.94) {
      kind = 'bus';
      w = 166;
      h = 64;
      hp = 210;
      color = '#0284C7';
      vx = -this.speed * 0.14;
    } else {
      kind = 'drone';
      w = 48;
      h = 34;
      hp = 52 * this.difficulty.enemyHpMult;
      color = '#0EA5E9';
      vx = -this.speed * 0.35;
    }

    const y = kind === 'mailbox' ? this.roadTop - 16 : this.laneCenterY(lane);
    // Avoid spawning overlapping obstacles on same lane
    const tooClose = this.obstacles.some(
      (o) => Math.abs(o.x - (this.width + 130)) < 185 && Math.abs(o.y - y) < 55
    );
    if (tooClose) return;

    this.obstacles.push({
      id: this.nextEntityId++,
      kind,
      x: this.width + 130,
      lane: kind === 'mailbox' ? -0.35 : lane,
      y,
      width: w,
      height: h,
      vx,
      hp,
      maxHp: hp,
      color,
      used: false,
      hitFlash: 0,
      bulletHits: 0,
      exploded: false,
    });
  }

  private spawnPickup(forceGolden = false): void {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const roll = Math.random();
    let kind: PickupEntity['kind'] = 'bone';
    let value = 8;
    if (forceGolden || roll < 0.14 + this.weather.bonusBoneChance * 0.4) {
      kind = 'golden_bone';
      value = 25;
    } else if (roll < 0.22 && this.hp < this.maxHp * 0.85) {
      kind = 'medkit';
      value = 28;
    } else if (roll < 0.3) {
      kind = 'ammo';
      value = 1;
    }
    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      x: this.width + 80,
      y: this.laneCenterY(lane),
      z: forceGolden ? 260 : 0,
      vz: forceGolden ? -140 : 0,
      value,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private awardBones(baseAmount: number, x: number, y: number, labelPrefix = '+'): void {
    const expTal = Math.max(0, (this.talismanLevels.dog_exp || 1) - 1);
    const mult = this.difficulty.boneMult * (1 + expTal * 0.08);
    const finalBones = Math.max(1, Math.round(baseAmount * mult));
    this.runBones += finalBones;
    this.cfg.onBonesGained(finalBones);
    this.spawnFloat(x, y, `${labelPrefix}${finalBones} 骨头`, '#FBBF24', 1.05);
  }

  private applyFriendlyFireToPlayer(rawDmg: number, sourceLabel: string): void {
    if (!this.alive || this.playerDowned || !this.settings.friendlyFire) return;
    // Strictly 0.5 on normal difficulties, max 10 on high difficulties!
    const dmg = Math.max(0.5, Math.min(10, Math.round(rawDmg * 10) / 10));
    this.hp = Math.max(0, Math.round((this.hp - dmg) * 10) / 10);
    const dmgStr = Number.isInteger(dmg) ? `${dmg}` : dmg.toFixed(1);
    audioEngine.playHitMarker(false);
    this.spawnFloat(this.playerX, this.playerY - 78, `友伤 -${dmgStr} (${sourceLabel})`, '#FDE047', 1.02);
    if (this.hp <= 0) {
      this.handlePlayerZeroHp('gunshot', sourceLabel);
    }
  }

  private completePlayerRevive(restoredHp: number, rescuerName: string, tool: 'bandage' | 'medkit'): void {
    this.playerDowned = false;
    this.playerReviveProgress = 0;
    this.playerDownedTimer = 0;
    this.hp = Math.min(this.maxHp, Math.max(1, restoredHp));
    this.bleedingStacks = 0;
    this.invulnTimer = 2.2;
    this.speed = this.targetBaseSpeed * 0.72;
    audioEngine.playMailDelivery();
    const toolName = tool === 'medkit' ? '医疗包' : '绷带';
    this.spawnFloat(
      this.playerX,
      this.playerY - 94,
      `${rescuerName} 用${toolName}救起你！+${this.hp} HP`,
      '#34D399',
      1.25
    );
    funnyVoice.speak({
      speaker: rescuerName,
      line: `${toolName}包扎完毕！恢复了${this.hp}滴血，快上车冲向终点汪！`,
      tone: 'victory',
      cooldownKey: 'ally_revive',
      cooldownMs: 3500,
    });
    for (const a of this.allyDogs) {
      if (a.state === 'reviving' && a.reviveTargetId === -1) {
        a.state = 'riding';
        a.dismounted = false;
        a.reviveTargetId = null;
      }
    }
  }

  private handlePlayerZeroHp(
    deathCause: 'normal' | 'gunshot' | 'explosion' | 'mega_explosion',
    sourceLabel?: string
  ): void {
    audioEngine.playDeathScream(deathCause, false);
    const screamBanner =
      deathCause === 'mega_explosion'
        ? '哎呦喂——大型车炸飞啦啊啊！！'
        : deathCause === 'explosion'
          ? '哎呦喂——炸死啦啊！！'
          : deathCause === 'gunshot'
            ? '哎呦喂——中枪倒下啦啊！！'
            : '哎呦喂——啊！！';
    this.spawnFloat(this.playerX, this.playerY - 104, screamBanner, '#FEF08A', deathCause === 'mega_explosion' ? 1.45 : 1.25);

    const deathReason =
      deathCause === 'mega_explosion'
        ? '惨叫阵亡：撞击或卷入大型车辆剧烈爆炸'
        : deathCause === 'gunshot'
          ? `惨叫阵亡：被 ${sourceLabel || '枪弹'} 击毙`
          : sourceLabel
            ? `惨叫阵亡：被 ${sourceLabel} 击败`
            : '惨叫阵亡：重伤倒地，骑行中断';

    // Check if standing AI or real human teammates can auto-dismount and revive us (up to 2 times per run)!
    const hasStandingAlly =
      this.allyDogs.some((a) => a.state !== 'downed') ||
      Array.from(this.lanPeers.values()).some((p) => p.alive && !p.downed && this.isPeerFriendly(p));

    if (hasStandingAlly && this.playerDownedCount < 2) {
      this.playerDowned = true;
      this.playerDownedCount += 1;
      this.playerReviveProgress = 0;
      this.playerDownedTimer = 0;
      this.playerDeathReason = deathReason;
      this.speed = Math.min(this.speed, 90);
      this.spawnFloat(
        this.playerX,
        this.playerY - 126,
        '倒地 0 HP！队友正自动下车用绷带/医疗包抢救！',
        '#34D399',
        1.18
      );
      return;
    }

    this.finishRun(false, deathReason);
  }

  private applyPlayerDamage(
    rawDmg: number,
    causeBleed: boolean,
    sourceLabel?: string,
    deathCause: 'normal' | 'gunshot' | 'explosion' | 'mega_explosion' = 'normal'
  ): void {
    if (!this.alive || this.playerDowned) return;
    if (this.invulnTimer > 0) return;
    if (
      (this.dog.skill.kind === 'postal_overdrive' ||
        this.dog.skill.kind === 'riot_barrier' ||
        this.dog.skill.kind === 'behemoth_slam') &&
      this.skillActiveSec > 0
    ) {
      this.spawnFloat(this.playerX, this.playerY - 70, '护盾格挡!', '#38BDF8', 1.05);
      return;
    }

    let dmg = rawDmg * this.difficulty.enemyDamageMult;
    if (this.dog.id === 'iron_shepherd') dmg *= 0.75;
    dmg = Math.max(4, Math.round(dmg));
    this.hp = Math.max(0, Math.round((this.hp - dmg) * 10) / 10);
    this.combo = 1;
    this.invulnTimer = 0.55;
    this.addShake(deathCause === 'mega_explosion' ? 18 : 10, deathCause === 'mega_explosion' ? 0.42 : 0.25);
    audioEngine.playCrash();

    if (causeBleed && this.mode === 'axis_invasion') {
      this.bleedingStacks = Math.min(3, this.bleedingStacks + 1);
      this.playerBleedTimer = this.dog.id === 'iron_shepherd' ? 3.0 : 5.5;
      this.spawnDogBloodEffect(this.playerX, this.playerY - 26, false);
      this.spawnFloat(
        this.playerX,
        this.playerY - 82,
        `-${dmg} 流血!${sourceLabel ? ` (${sourceLabel})` : ''}`,
        '#EF4444',
        1.15
      );
    } else {
      this.spawnFloat(
        this.playerX,
        this.playerY - 76,
        `-${dmg} HP${sourceLabel ? ` · ${sourceLabel}` : ''}`,
        '#F87171',
        deathCause === 'mega_explosion' ? 1.25 : 1.1
      );
    }

    if (this.hp <= 0) {
      this.handlePlayerZeroHp(deathCause, sourceLabel);
    }
  }

  private finishRun(victory: boolean, reason: string): void {
    if (this.finished) return;
    this.finished = true;
    this.alive = false;
    const expTal = Math.max(0, (this.talismanLevels.dog_exp || 1) - 1);
    const xpEarned = Math.round(
      (this.distanceMeters * 0.45 + this.deliveries * 25 + this.invasionKills * 90 + this.targetsHit * 10) *
        this.difficulty.xpMult *
        (1 + expTal * 0.18)
    );
    const axisProtagonistTakeover =
      victory &&
      this.mode === 'axis_invasion' &&
      this.axisFaction === 'axis_invader' &&
      this.alliedHuangHits > 0;

    if (axisProtagonistTakeover) {
      funnyVoice.speakAxisProtagonistTakeover();
      this.cfg.onMilestoneNotify?.({
        kind: 'takeover',
        categoryLabel: '轴心国入侵者·主角宣言',
        title: '“啊哈，我才是主角！”',
        subtitle: `射中盟军小黄防卫队 ${this.alliedHuangHits} 次并冲线通关！`,
        accent: 'red',
      });
    } else if (victory) {
      funnyVoice.speakRandom('victory', this.dog.name);
    }

    this.pushHudSnapshot();
    this.cfg.onRunFinished({
      mode: this.mode,
      difficulty: this.difficulty.id,
      weather: this.weather.id,
      dogId: this.dog.id,
      weaponId: this.weapon.id,
      axisFaction: this.axisFaction,
      score: Math.round(this.score),
      distanceMeters: Math.round(this.distanceMeters),
      targetDistanceMeters: this.difficulty.targetDistanceMeters,
      bonesEarned: this.runBones,
      xpEarned,
      deliveries: this.deliveries,
      targetsHit: this.targetsHit,
      invasionKills: this.invasionKills,
      headshots: this.headshots,
      survivedSec: Math.round(this.survivedSec),
      victory,
      reason,
      hitAlliedHuangSquad: this.alliedHuangHits > 0,
      alliedHuangHits: this.alliedHuangHits,
      axisProtagonistTakeover,
      axisVictoryQuote: axisProtagonistTakeover ? '啊哈，我才是主角！' : undefined,
      completedAt: Date.now(),
    });
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.loop);

    // Real FPS limit pacing from Settings
    const fpsCap = this.settings.fpsLimit;
    if (fpsCap > 0) {
      const minInterval = 1000 / fpsCap;
      if (now - this.lastRenderTime < minInterval - 0.8) {
        return;
      }
    }

    const rawDeltaMs = Math.max(1, now - this.lastRenderTime);
    this.lastRenderTime = now;

    // Track real FPS
    this.fpsSamples.push(rawDeltaMs);
    if (this.fpsSamples.length > 24) this.fpsSamples.shift();
    const avgMs = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
    this.measuredFrameMs = avgMs;
    this.measuredFps = Math.min(999, 1000 / Math.max(1, avgMs));

    const frameDt = Math.min(0.05, (now - this.lastRafTime) / 1000);
    this.lastRafTime = now;

    if (this.alive && (!this.paused || this.isLiveHumanMultiplayer())) {
      this.physicsAccum += frameDt * this.timeScale;
      let subSteps = 0;
      while (this.physicsAccum >= FIXED_DT && subSteps < 8) {
        this.stepPhysics(FIXED_DT);
        this.physicsAccum -= FIXED_DT;
        subSteps++;
      }
    }

    this.render();

    this.hudThrottle += frameDt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.pushHudSnapshot();
    }
  };

  private stepPhysics(dt: number): void {
    this.worldTime += dt;
    this.survivedSec += dt / Math.max(0.2, this.timeScale);

    // Slow-motion bullet cam decay
    if (this.bulletCamTimer > 0) {
      this.bulletCamTimer -= dt / Math.max(0.15, this.timeScale);
      if (this.bulletCamTimer <= 0) {
        this.bulletCamTimer = 0;
        this.bulletCamText = null;
        this.bulletCamLine = null;
      }
    }

    const deadeyeActive = this.dog.skill.kind === 'eagle_deadeye' && this.skillActiveSec > 0;
    this.timeScale = this.bulletCamTimer > 0 ? 0.22 : deadeyeActive ? 0.55 : 1.0;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.muzzleFlashTimer > 0) this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.skillActiveSec > 0) this.skillActiveSec = Math.max(0, this.skillActiveSec - dt);
    if (this.phoneCooldownSec > 0) this.phoneCooldownSec = Math.max(0, this.phoneCooldownSec - dt);
    if (this.invasionAlertTimer > 0) {
      this.invasionAlertTimer -= dt;
      if (this.invasionAlertTimer <= 0) this.invasionAlert = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.squadFinishBoostTimer > 0) this.squadFinishBoostTimer = Math.max(0, this.squadFinishBoostTimer - dt);

    // If player is downed (0 HP), wait for teammates to auto-dismount & bandage/medkit revive!
    if (this.playerDowned) {
      this.playerDownedTimer += dt;
      this.speed += (35 - this.speed) * Math.min(1, dt * 6);
      this.playerVy *= Math.pow(0.02, dt);
      // Real human teammates nearby also assist reviving the downed player!
      for (const peer of this.lanPeers.values()) {
        if (!peer.alive || peer.downed || !this.isPeerFriendly(peer)) continue;
        const pos = this.getPeerScreenPos(peer);
        if (Math.hypot(pos.x - this.playerX, pos.y - this.playerY) < 180) {
          this.playerReviveProgress += dt / 2.8;
          if (this.playerReviveProgress >= 1) {
            const restoredHp = Math.min(this.maxHp, getReviveRestoredHp(this.difficulty.id));
            this.completePlayerRevive(restoredHp, `真人队友 ${peer.name}`, 'medkit');
            break;
          }
        }
      }
      const anyRescuerAlive =
        this.allyDogs.some((a) => a.state !== 'downed') ||
        Array.from(this.lanPeers.values()).some((p) => p.alive && !p.downed && this.isPeerFriendly(p));
      if (!anyRescuerAlive && this.playerDownedTimer > 4.5) {
        this.finishRun(false, this.playerDeathReason || '全队倒地，急救中断');
        return;
      }
    }

    // Medic Beagle passive regen
    if (!this.playerDowned && this.dog.id === 'medic_beagle' && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + 2.4 * dt);
    }

    // Player bleeding DoT (ONLY in Axis Invasion!)
    if (!this.playerDowned && this.mode === 'axis_invasion' && this.bleedingStacks > 0) {
      this.playerBleedTimer -= dt * (this.dog.id === 'medic_beagle' ? 2.0 : 1.0);
      this.playerBleedDrip -= dt;
      if (this.playerBleedDrip <= 0) {
        this.playerBleedDrip = 0.42;
        const bleedTick = 1.6 * this.bleedingStacks * this.difficulty.enemyDamageMult;
        this.hp = Math.max(0, Math.round((this.hp - bleedTick) * 10) / 10);
        this.spawnParticle(
          this.playerX - 8,
          this.playerY - 22 - this.playerZ,
          -60,
          20,
          3.4,
          '#DC2626',
          0.45,
          380,
          'blood'
        );
        if (this.hp <= 0) {
          this.handlePlayerZeroHp('gunshot', '流血重伤');
          if (!this.alive) return;
        }
      }
      if (this.playerBleedTimer <= 0) {
        this.bleedingStacks = 0;
      }
    }

    // Reload timer
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.ammo = this.maxAmmo;
      }
    }

    // Spacebar or mouse firing (disabled while player is downed being bandaged)
    if (
      !this.playerDowned &&
      (this.spacePressedThisFrame ||
        (this.weapon.isAuto && (this.keys.has('Space') || this.keys.has('MouseLeft'))))
    ) {
      this.fireWeapon();
      this.spacePressedThisFrame = false;
    } else {
      this.spacePressedThisFrame = false;
    }

    // Turbo Corgi auto-turret during Nitro Rocket
    if (!this.playerDowned && this.dog.skill.kind === 'nitro_rocket' && this.skillActiveSec > 0 && Math.random() < dt * 7) {
      this.bullets.push({
        id: this.nextEntityId++,
        fromPlayer: true,
        x: this.playerX + 45,
        y: this.playerY - 26 - this.playerZ,
        vx: 1350,
        vy: (Math.random() - 0.5) * 140,
        damage: 24,
        penetration: 1,
        color: '#F59E0B',
        life: 0.9,
        isRifle: false,
        hitIds: new Set(),
        trail: [],
      });
    }

    // Postal Huang overdrive throws explosive mail parcels
    if (!this.playerDowned && this.dog.skill.kind === 'postal_overdrive' && this.skillActiveSec > 0 && Math.random() < dt * 9) {
      this.spawnParticle(
        this.playerX - 24,
        this.playerY - 34 - this.playerZ,
        -180 - Math.random() * 120,
        -60 - Math.random() * 80,
        9,
        '#FEF3C7',
        0.65,
        240,
        'envelope'
      );
    }

    // Realistic bicycle longitudinal speed & acceleration physics
    const effWep = computeEffectiveWeaponStats(this.weapon, this.talismanLevels);
    const overdrive =
      (this.dog.skill.kind === 'postal_overdrive' || this.dog.skill.kind === 'nitro_rocket') &&
      this.skillActiveSec > 0
        ? 1.48
        : 1.0;
    const squadBoost = this.squadFinishBoostTimer > 0 ? 1.16 : 1.0;
    const waveMult = 1 + Math.min(0.55, (this.wave - 1) * 0.06);
    const desiredCruise = this.targetBaseSpeed * effWep.mobilityFactor * overdrive * squadBoost * waveMult;

    const accelPressed = !this.playerDowned && (this.keys.has('KeyD') || this.keys.has('ArrowRight'));
    const brakePressed = !this.playerDowned && (this.keys.has('KeyA') || this.keys.has('ArrowLeft'));

    // Tire friction affected by weather & bike tire upgrades & Frost Husky passive
    let grip = this.weather.friction + (this.bikeUpgrades.tiresLevel - 1) * 0.04;
    if (this.dog.id === 'frost_husky' && this.weather.friction < 0.9) {
      grip = 1 - (1 - this.weather.friction) * 0.4;
    }
    grip = Math.max(0.45, Math.min(1.18, grip));

    const brakePower = (520 + (this.bikeUpgrades.brakesLevel - 1) * 75) * grip;
    if (!this.playerDowned) {
      if (accelPressed) {
        this.speed += (desiredCruise * 1.28 - this.speed) * Math.min(1, dt * 3.8 * grip);
        this.pitchVel -= 1.8 * dt; // Subtle wheelie lift!
      } else if (brakePressed) {
        this.speed = Math.max(155, this.speed - brakePower * dt);
        this.pitchVel += 2.6 * dt; // Nose dive on hard braking!
        if (this.playerZ <= 1 && Math.random() < dt * 20) {
          this.decals.push({
            x: this.playerX - 24,
            y: this.playerY + 12,
            rx: 12,
            ry: 3,
            color: '#0F172A',
            alpha: 0.45,
            kind: 'skid',
          });
        }
      } else {
        this.speed += (desiredCruise - this.speed) * Math.min(1, dt * 2.2);
      }
    }

    // Lateral lane steering with realistic inertia & weather crosswind force!
    const steerUp = !this.playerDowned && (this.keys.has('KeyW') || this.keys.has('ArrowUp'));
    const steerDown = !this.playerDowned && (this.keys.has('KeyS') || this.keys.has('ArrowDown'));
    const agility = (275 + this.dog.stats.agility * 2.6) * (this.scoped ? 0.65 : 1.0);
    let steerInput = 0;
    if (steerUp) {
      steerInput -= 1;
      this.tutSteered = true;
    }
    if (steerDown) {
      steerInput += 1;
      this.tutSteered = true;
    }

    // Crosswind physically pushes the giant dog bicycle sideways in storms/typhoon!
    const windGust = this.playerDowned
      ? 0
      : Math.sin(this.worldTime * 1.7) * this.weather.windForce * 9.5 * this.difficulty.windMult;
    const targetVy = steerInput * agility + windGust;
    const lateralResponse = 9.5 * grip; // Lower grip = slippery drift!
    this.playerVy += (targetVy - this.playerVy) * Math.min(1, dt * lateralResponse);
    this.playerY += this.playerVy * dt;

    // Keep bike inside road curb boundaries
    const minY = this.roadTop + 20;
    const maxY = this.roadBottom - 20;
    if (this.playerY < minY) {
      this.playerY = minY;
      this.playerVy = Math.max(0, this.playerVy * -0.2);
    } else if (this.playerY > maxY) {
      this.playerY = maxY;
      this.playerVy = Math.min(0, this.playerVy * -0.2);
    }

    // Lean banking angle follows lateral velocity
    const targetLean = (this.playerVy / 420) * 0.24;
    this.leanAngle += (targetLean - this.leanAngle) * Math.min(1, dt * 12);

    // Parabolic Jump & Gravity Physics
    const gravity = 1280 * this.weather.gravityMult;
    if (this.playerZ > 0 || this.playerVz > 0) {
      this.playerVz -= gravity * dt;
      this.playerZ += this.playerVz * dt;
      if (this.playerZ <= 0) {
        const impact = Math.abs(this.playerVz);
        this.playerZ = 0;
        this.playerVz = 0;
        // Landing compresses both front & rear suspension springs!
        this.frontSuspVel += impact * 0.045;
        this.rearSuspVel += impact * 0.055;
        this.addShake(Math.min(6, impact * 0.012), 0.14);
        for (let i = 0; i < 6; i++) {
          this.spawnParticle(
            this.playerX + (Math.random() - 0.5) * 44,
            this.playerY + 14,
            -90 - Math.random() * 90,
            -15 - Math.random() * 45,
            3.5,
            '#94A3B8',
            0.3,
            160,
            'dust'
          );
        }
      }
    }

    // Spring-damper suspension physics (k=145, c=15)
    const suspStiffness = 140 + (this.bikeUpgrades.suspensionLevel - 1) * 14;
    const suspDamping = 14.5;
    // Subtle cobblestone micro-vibration while rolling on ground
    const roadBump = this.playerZ <= 1 ? Math.sin(this.roadScroll * 0.14) * (this.speed * 0.006) : 0;
    this.frontSuspVel += (-suspStiffness * this.frontSusp - suspDamping * this.frontSuspVel + roadBump) * dt;
    this.frontSusp = Math.max(-10, Math.min(16, this.frontSusp + this.frontSuspVel * dt));

    this.rearSuspVel += (-suspStiffness * this.rearSusp - suspDamping * this.rearSuspVel - roadBump * 0.7) * dt;
    this.rearSusp = Math.max(-10, Math.min(16, this.rearSusp + this.rearSuspVel * dt));

    // Pitch spring back to neutral
    this.pitchVel += (-48 * this.pitchAngle - 9.5 * this.pitchVel) * dt;
    this.pitchAngle = Math.max(-0.34, Math.min(0.24, this.pitchAngle + this.pitchVel * dt + this.recoilKickPitch));
    this.recoilKickPitch *= Math.pow(0.05, dt);
    this.recoilOffsetX *= Math.pow(0.002, dt);
    this.aimBloom = Math.max(0, this.aimBloom - dt * 0.18);

    // Distance, score, wheel rotation, wave progression
    const dx = this.speed * dt;
    this.roadScroll += dx;
    this.wheelAngle += dx / 22;
    this.distanceMeters += dx / 24;
    this.score += (dx / 12) * this.combo;
    this.wave = 1 + Math.floor(this.distanceMeters / 220);

    // Finish line check across ALL 5 modes (singleplayer, survival, multiplayer, coop, axis_invasion)!
    // Real human teammates crossing the finish line in Co-op / Multiplayer also help pull the squad across!
    let humanAllyFinished = false;
    for (const peer of this.lanPeers.values()) {
      if (peer.alive && !peer.downed && this.isPeerFriendly(peer) && peer.x >= this.difficulty.targetDistanceMeters) {
        humanAllyFinished = true;
        this.squadFinishBoostTimer = Math.max(this.squadFinishBoostTimer, 2.0);
      }
    }

    if (
      this.distanceMeters >= this.difficulty.targetDistanceMeters ||
      (humanAllyFinished && this.mode === 'coop' && this.distanceMeters >= this.difficulty.targetDistanceMeters - 45)
    ) {
      this.distanceMeters = this.difficulty.targetDistanceMeters;
      const modeNameMap: Record<GameMode, string> = {
        singleplayer: '单人模式',
        survival: '生存模式',
        multiplayer: '多人模式',
        coop: '合作模式',
        axis_invasion: '轴心国入侵',
      };
      const assistNote =
        humanAllyFinished
          ? '与真人友军协同冲线'
          : this.allyAssists > 0
            ? `在队友火力支援（清障/助攻 ${this.allyAssists} 次）下`
            : '';
      this.finishRun(
        true,
        `${modeNameMap[this.mode]}：${assistNote}冲过 ${this.difficulty.targetDistanceMeters}m 终点线，完美通关！`
      );
      return;
    }

    // Scroll buildings & road decals
    for (const b of this.buildings) {
      b.x -= dx * (b.layer === 0 ? 0.16 : 0.42);
    }
    const maxB0 = Math.max(...this.buildings.filter((b) => b.layer === 0).map((b) => b.x + b.w), this.width);
    const maxB1 = Math.max(...this.buildings.filter((b) => b.layer === 1).map((b) => b.x + b.w), this.width);
    for (const b of this.buildings) {
      if (b.x + b.w < -120) {
        b.x = (b.layer === 0 ? maxB0 : maxB1) + (b.layer === 0 ? 6 : 12);
      }
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].x -= dx;
      if (this.decals[i].x < -80) this.decals.splice(i, 1);
    }

    // Spawners
    this.obstacleSpawnTimer -= dt;
    if (this.obstacleSpawnTimer <= 0) {
      this.spawnObstacle();
      const baseInterval = Math.max(0.38, 1.38 / (this.difficulty.trafficDensity * (1 + (this.wave - 1) * 0.08)));
      this.obstacleSpawnTimer = baseInterval * (0.7 + Math.random() * 0.6);
    }

    this.pickupSpawnTimer -= dt;
    if (this.pickupSpawnTimer <= 0) {
      this.spawnPickup(false);
      this.pickupSpawnTimer = 1.15 + Math.random() * 0.9;
    }

    if (this.weather.id === 'meteor_bones') {
      this.meteorBoneTimer -= dt;
      if (this.meteorBoneTimer <= 0) {
        this.spawnPickup(true);
        this.meteorBoneTimer = 2.6 + Math.random() * 1.8;
      }
    }

    // Enemy Dog Spawner across ALL 5 modes!
    // Axis Invasion adds phone booths + exclusive dog bleeding; all other modes spawn rival enemy cyclists!
    if (this.mode === 'axis_invasion') {
      this.phoneSpawnTimer -= dt;
      if (this.phoneSpawnTimer <= 0) {
        this.obstacles.push({
          id: this.nextEntityId++,
          kind: 'phone_booth',
          x: this.width + 90,
          lane: -0.38,
          y: this.roadTop - 22,
          width: 42,
          height: 58,
          vx: 0,
          hp: 9999,
          maxHp: 9999,
          color: '#DC2626',
          used: false,
          hitFlash: 0,
        });
        this.phoneSpawnTimer = 11 + Math.random() * 5;
      }

      this.enemySpawnTimer -= dt;
      if (this.enemySpawnTimer <= 0 && this.enemyDogs.length < 3) {
        const hasBoss = this.enemyDogs.some((e) => e.isBossInvader);
        this.spawnAxisEnemy(!hasBoss && Math.random() < 0.45);
        this.enemySpawnTimer = Math.max(3.2, 7.2 / this.difficulty.trafficDensity);
      }
    } else {
      const maxRivals = this.mode === 'survival' ? 3 : 2;
      this.enemySpawnTimer -= dt;
      if (this.enemySpawnTimer <= 0 && this.enemyDogs.length < maxRivals) {
        this.spawnRivalCyclist();
        this.enemySpawnTimer = Math.max(4.0, 8.2 / this.difficulty.trafficDensity);
      }
    }

    // Update obstacles & player collisions
    const hitboxScale = this.dog.id === 'turbo_corgi' ? 0.82 : 1.0;
    const frostSlow = this.dog.skill.kind === 'frost_drift' && this.skillActiveSec > 0 ? 0.45 : 1.0;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (o.hitFlash > 0) o.hitFlash = Math.max(0, o.hitFlash - dt);

      if (o.flying) {
        o.x += (o.flyVx || 0) * dt;
        o.y += (o.flyVy || 0) * dt;
        o.flyVy = (o.flyVy || 0) + 680 * dt;
        o.rot = (o.rot || 0) + (o.vRot || 8) * dt;
        if (o.y > this.height + 120 || o.x < -160 || o.x > this.width + 200) {
          this.obstacles.splice(i, 1);
        }
        continue;
      }

      o.x -= (this.speed - o.vx * frostSlow) * dt;

      // Mailbox express delivery interaction!
      if (o.kind === 'mailbox' && !o.used && Math.abs(o.x - this.playerX) < 75 && this.playerY < this.roadTop + 72) {
        o.used = true;
        this.deliveries += 1;
        this.combo = Math.min(12, this.combo + 1);
        this.comboTimer = 4.5;
        this.score += 180 * this.combo;
        const mailBones = this.dog.id === 'postal_huang' ? 24 : 16;
        this.awardBones(mailBones, o.x, o.y - 24, '邮筒投递 +');
        audioEngine.playMailDelivery();
        funnyVoice.speakRandom('delivery', this.dog.name);
        for (let k = 0; k < 6; k++) {
          this.spawnParticle(o.x, o.y - 10, (Math.random() - 0.5) * 140, -100 - Math.random() * 80, 8, '#FEF9C3', 0.7, 220, 'envelope');
        }
      }

      // Jump ramp launch!
      if (
        o.kind === 'ramp' &&
        !o.used &&
        this.playerZ < 14 &&
        Math.abs(o.x - this.playerX) < 50 &&
        Math.abs(o.y - this.playerY) < 34
      ) {
        o.used = true;
        this.playerVz = 590;
        this.pitchVel -= 4.2;
        this.score += 120;
        this.combo = Math.min(12, this.combo + 1);
        this.comboTimer = 4.5;
        audioEngine.playJump();
        this.spawnFloat(this.playerX, this.playerY - 82, '飞跃跳台! +120', '#F59E0B', 1.15);
      }

      // Collision with solid hazards
      const isSolid = !['mailbox', 'ramp', 'phone_booth'].includes(o.kind);
      if (isSolid) {
        const dxHit = Math.abs(o.x - this.playerX);
        const dyHit = Math.abs(o.y - this.playerY);
        const canJumpOver = o.kind === 'cone' || o.kind === 'crate' || o.kind === 'barrier';
        const clearedByJump = this.playerZ > (canJumpOver ? 34 : 58);

        if (
          !clearedByJump &&
          dxHit < (o.width * 0.45 + 34) * hitboxScale &&
          dyHit < (o.height * 0.45 + 16) * hitboxScale
        ) {
          const isSmashing =
            (this.dog.skill.kind === 'behemoth_slam' ||
              this.dog.skill.kind === 'postal_overdrive' ||
              this.dog.skill.kind === 'riot_barrier') &&
            this.skillActiveSec > 0;

          if (this.isLargeVehicleKind(o.kind)) {
            // Colliding into ANY large vehicle (van/truck/bus) ALWAYS explodes it with a massive blast!
            if (isSmashing) {
              this.explodeVehicle(o, '冲撞大车引爆!', true, false);
            } else {
              this.explodeVehicle(o, '撞击大车爆炸!', false, true);
            }
          } else if (isSmashing || o.kind === 'cone') {
            o.flying = true;
            o.flyVx = 420 + Math.random() * 200;
            o.flyVy = -320 - Math.random() * 140;
            o.vRot = 12;
            if (isSmashing) {
              this.score += 95;
              this.awardBones(10, o.x, o.y - 20, '撞飞奖励 +');
              this.addShake(5, 0.12);
              audioEngine.playCrash();
            } else {
              this.score += 20;
            }
          } else {
            const crashDmg = o.kind === 'car' || o.kind === 'taxi' ? 22 : 15;
            this.applyPlayerDamage(crashDmg, false, o.kind === 'car' || o.kind === 'taxi' ? '车辆撞击' : '障碍撞击', 'normal');
            o.flying = true;
            o.flyVx = 280;
            o.flyVy = -220;
            o.vRot = 7;
          }
        }
      }

      if (o.x < -180) this.obstacles.splice(i, 1);
    }

    // Update Pickups
    const magnetRadius =
      (this.dog.id === 'postal_huang' ? 110 : 75) +
      (this.dog.skill.kind === 'postal_overdrive' && this.skillActiveSec > 0 ? 150 : 0);

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.x -= this.speed * dt;
      p.bobPhase += dt * 5;
      if (p.z > 0) {
        p.vz -= 420 * dt;
        p.z = Math.max(0, p.z + p.vz * dt);
      }

      const ddx = this.playerX - p.x;
      const ddy = this.playerY - p.y;
      const dist = Math.hypot(ddx, ddy);

      if (dist < magnetRadius && p.z < 50) {
        p.x += (ddx / Math.max(1, dist)) * 420 * dt;
        p.y += (ddy / Math.max(1, dist)) * 420 * dt;
      }

      if (dist < 48 && p.z < 55) {
        if (p.kind === 'bone' || p.kind === 'golden_bone') {
          this.awardBones(p.value, p.x, p.y - 24);
          this.score += p.value * 8;
          audioEngine.playBonePickup();
        } else if (p.kind === 'medkit') {
          this.hp = Math.min(this.maxHp, this.hp + p.value);
          this.bleedingStacks = 0;
          this.spawnFloat(p.x, p.y - 26, `+${p.value} HP · 止血`, '#10B981', 1.1);
          audioEngine.playMailDelivery();
        } else if (p.kind === 'ammo') {
          this.ammo = this.maxAmmo;
          this.reloading = false;
          this.spawnFloat(p.x, p.y - 26, '弹药满载!', '#38BDF8', 1.05);
          audioEngine.playReload();
        }
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.x < -80) this.pickups.splice(i, 1);
    }

    // Update Allied / Teammate Dogs: Active Shooting, Stage Clearing, Downed State, & Auto-Dismount Revival!
    if (this.allyDogs.length < 3) {
      this.allyRespawnTimer -= dt;
      if (this.allyRespawnTimer <= 0) {
        this.spawnSingleAllyReinforcement();
        this.allyRespawnTimer = 7.0;
      }
    }

    // Find priority downed target (downed player first, otherwise first downed AI teammate)
    const firstDownedAlly = this.allyDogs.find((a) => a.state === 'downed') || null;
    const priorityDownedId: number | null = this.playerDowned ? -1 : firstDownedAlly ? firstDownedAlly.id : null;

    // If an AI teammate is downed AND a real human LAN peer is friendly & standing, they also help revive!
    if (firstDownedAlly) {
      for (const peer of this.lanPeers.values()) {
        if (peer.alive && !peer.downed && this.isPeerFriendly(peer)) {
          firstDownedAlly.reviveProgress += (dt / firstDownedAlly.reviveDuration) * 0.55;
        }
      }
    }

    for (let i = this.allyDogs.length - 1; i >= 0; i--) {
      const ally = this.allyDogs[i];
      if (ally.hitFlash > 0) ally.hitFlash = Math.max(0, ally.hitFlash - dt);
      if (ally.muzzleFlashTimer > 0) ally.muzzleFlashTimer = Math.max(0, ally.muzzleFlashTimer - dt);
      if (ally.screamCooldown > 0) ally.screamCooldown = Math.max(0, ally.screamCooldown - dt);

      if (ally.state === 'downed') {
        ally.downedTimer += dt;
        // Keep downed teammate inside the visible squad rescue zone so player sees dismount + bandage/medkit!
        const anchorX = Math.max(
          95,
          Math.min(this.width * 0.42, this.playerX + Math.max(-95, Math.min(115, ally.targetOffsetX)))
        );
        ally.x += (anchorX - ally.x) * Math.min(1, dt * 2.5) + ally.knockVx * dt;
        ally.knockVx *= Math.pow(0.02, dt);
        ally.knockVy *= Math.pow(0.02, dt);
        ally.bikeParkedX = ally.x - 36;
        ally.bikeParkedY = ally.y + 8;

        // If every single AI & human teammate is downed, allow slow self-bandaging after 4.5s so squad never deadlocks
        const anyStandingOther =
          this.allyDogs.some((other) => other.id !== ally.id && other.state !== 'downed') ||
          Array.from(this.lanPeers.values()).some((p) => p.alive && !p.downed && this.isPeerFriendly(p));
        if (!anyStandingOther && ally.downedTimer > 4.5) {
          ally.reviveProgress += dt / 3.8;
        }

        if (ally.reviveProgress >= 1) {
          const restoredHp = Math.min(ally.maxHp, getReviveRestoredHp(this.difficulty.id));
          ally.hp = restoredHp;
          ally.state = 'riding';
          ally.dismounted = false;
          ally.reviveProgress = 0;
          ally.downedTimer = 0;
          audioEngine.playMailDelivery();
          this.spawnFloat(ally.x, ally.y - 84, `急救完成！恢复 ${restoredHp} HP!`, '#34D399', 1.24);
          funnyVoice.speak({
            speaker: ally.name,
            line: `多谢队友用医疗包和绷带救我！恢复了${restoredHp}滴血，继续掩护冲终点汪！`,
            tone: 'victory',
            cooldownKey: 'ally_revive',
            cooldownMs: 3600,
          });
          // Release all rescuers who were reviving this ally
          for (const other of this.allyDogs) {
            if (other.state === 'reviving' && other.reviveTargetId === ally.id) {
              other.state = 'riding';
              other.dismounted = false;
              other.reviveTargetId = null;
            }
          }
        }
        continue;
      }

      // Standing teammate: if ANY teammate (or player) is downed, automatically rush over & dismount to bandage/medkit!
      if (priorityDownedId !== null) {
        if (ally.state !== 'reviving' || ally.reviveTargetId !== priorityDownedId) {
          ally.state = 'reviving';
          ally.reviveTargetId = priorityDownedId;
          ally.dismounted = false;
          const toolName = ally.reviveTool === 'medkit' ? '医疗包' : '绷带';
          this.spawnFloat(ally.x, ally.y - 74, `自动下车！${toolName}救援!`, '#34D399', 1.05);
        }

        const targetAlly =
          priorityDownedId === -1 ? null : this.allyDogs.find((a) => a.id === priorityDownedId && a.state === 'downed') || null;
        if (priorityDownedId !== -1 && !targetAlly) {
          ally.state = 'riding';
          ally.dismounted = false;
          ally.reviveTargetId = null;
        } else {
          const tx = targetAlly ? targetAlly.x : this.playerX;
          const ty = targetAlly ? targetAlly.y : this.playerY;
          // Space multiple rescuers neatly on left/right of the downed dog
          const rescuerRank = this.allyDogs.filter(
            (a) => a.state === 'reviving' && a.reviveTargetId === priorityDownedId && a.id < ally.id
          ).length;
          const standOffsetX = rescuerRank % 2 === 0 ? 44 : -44;
          const standOffsetY = rescuerRank % 2 === 0 ? -6 : 10;
          const destX = tx + standOffsetX;
          const destY = Math.max(this.roadTop + 20, Math.min(this.roadBottom - 20, ty + standOffsetY));

          const distToTarget = Math.hypot(destX - ally.x, destY - ally.y);
          ally.x += (destX - ally.x) * Math.min(1, dt * 6.5);
          ally.y += (destY - ally.y) * Math.min(1, dt * 6.5);

          if (distToTarget < 42) {
            if (!ally.dismounted) {
              ally.dismounted = true;
              ally.bikeParkedX = ally.x + (standOffsetX > 0 ? 38 : -44);
              ally.bikeParkedY = ally.y + 8;
            } else {
              ally.bikeParkedX = ally.x + (standOffsetX > 0 ? 38 : -44);
              ally.bikeParkedY = ally.y + 8;
            }

            // Actively repair HP with bandage or medkit!
            const medicBonus = ally.dogId === 'medic_beagle' || ally.reviveTool === 'medkit' ? 1.35 : 1.0;
            const progressStep = (dt / 3.0) * medicBonus;
            if (targetAlly) {
              targetAlly.reviveProgress = Math.min(1, targetAlly.reviveProgress + progressStep);
            } else if (this.playerDowned) {
              this.playerReviveProgress = Math.min(1, this.playerReviveProgress + progressStep);
              if (this.playerReviveProgress >= 1) {
                const restoredHp = Math.min(this.maxHp, getReviveRestoredHp(this.difficulty.id));
                this.completePlayerRevive(restoredHp, ally.name, ally.reviveTool);
              }
            }

            // Emit emerald + healing cross particles while bandaging/applying medkit
            ally.healParticleTimer -= dt;
            if (ally.healParticleTimer <= 0) {
              ally.healParticleTimer = 0.28;
              this.spawnParticle(
                tx + (Math.random() - 0.5) * 32,
                ty - 24,
                (Math.random() - 0.5) * 28,
                -45 - Math.random() * 35,
                6,
                ally.reviveTool === 'medkit' ? '#EF4444' : '#34D399',
                0.7,
                -15,
                'heal'
              );
            }
          } else {
            ally.wheelAngle += (this.speed * dt) / 22;
          }
          continue;
        }
      } else if (ally.state === 'reviving') {
        ally.state = 'riding';
        ally.dismounted = false;
        ally.reviveTargetId = null;
      }

      // Normal Riding, Escorting, Obstacle Avoidance & Active Firing to Help Us Clear the Stage!
      ally.wheelAngle += (this.speed * dt) / 22;
      const desiredX = this.playerX + ally.targetOffsetX + Math.sin(this.worldTime * 0.8 + ally.id) * 26;
      ally.x += (desiredX - ally.x) * Math.min(1, dt * 2.4) + ally.knockVx * dt;
      ally.knockVx *= Math.pow(0.03, dt);

      // Dodge oncoming vehicles in current lane
      const imminentHazard = this.obstacles.find(
        (o) =>
          !o.flying &&
          !o.exploded &&
          this.isVehicleKind(o.kind) &&
          o.x > ally.x - 20 &&
          o.x < ally.x + 210 &&
          Math.abs(o.y - ally.y) < 42
      );
      if (imminentHazard) {
        ally.targetLane = (Math.round((ally.y - this.roadTop) / this.laneHeight) + 1) % LANE_COUNT;
      } else if (Math.random() < dt * 0.45) {
        ally.targetLane = Math.floor(Math.random() * LANE_COUNT);
      }
      const targetY = this.laneCenterY(ally.targetLane);
      ally.y += (targetY - ally.y) * Math.min(1, dt * 3.2) + ally.knockVy * dt;
      ally.knockVy *= Math.pow(0.03, dt);
      ally.y = Math.max(this.roadTop + 20, Math.min(this.roadBottom - 20, ally.y));

      // Active Allied Gunfire against BOTH Enemy Dogs AND Road Obstacles to help us clear the stage!
      ally.fireCooldown -= dt;
      if (ally.fireCooldown <= 0) {
        const allyWep = getWeaponById(ally.weaponId);
        let aimTarget: { x: number; y: number } | null = null;

        // Priority 1: Enemy dogs ahead
        let bestEnemyDist = Infinity;
        for (const e of this.enemyDogs) {
          if (e.x > ally.x + 20 && e.x < this.width + 40) {
            const d = Math.hypot(e.x - ally.x, e.y - ally.y);
            if (d < bestEnemyDist) {
              bestEnemyDist = d;
              aimTarget = { x: e.x, y: e.y - 26 };
            }
          }
        }

        // Priority 2: Shootable obstacles/vehicles/drones/crates/barriers blocking the road!
        if (!aimTarget) {
          let bestObsDist = Infinity;
          for (const o of this.obstacles) {
            if (o.flying || o.exploded || ['mailbox', 'ramp', 'phone_booth', 'cone'].includes(o.kind)) continue;
            if (o.x > ally.x + 45 && o.x < this.width - 15) {
              const d = Math.hypot(o.x - ally.x, o.y - ally.y);
              if (d < bestObsDist) {
                bestObsDist = d;
                aimTarget = { x: o.x, y: o.y - 12 };
              }
            }
          }
        }

        if (aimTarget) {
          ally.fireCooldown = Math.max(0.55, (allyWep.isAuto ? 0.68 : 1.05) + Math.random() * 0.45);
          ally.muzzleFlashTimer = 0.08;
          const ang = Math.atan2(aimTarget.y - (ally.y - 28), Math.max(40, aimTarget.x - (ally.x + 38)));
          const clampedAng = Math.max(-0.52, Math.min(0.52, ang));
          const bSpeed = Math.max(980, allyWep.bulletSpeed * 0.85);
          this.bullets.push({
            id: this.nextEntityId++,
            fromPlayer: true,
            fromAlly: true,
            ownerAllyId: ally.id,
            x: ally.x + 40,
            y: ally.y - 28,
            vx: Math.cos(clampedAng) * bSpeed,
            vy: Math.sin(clampedAng) * bSpeed,
            damage: Math.max(20, Math.round(allyWep.damageValue * 0.88)),
            penetration: Math.max(1, allyWep.penetration),
            color: '#34D399',
            life: 1.5,
            isRifle: allyWep.weaponClass === 'rifle',
            hitIds: new Set(),
            trail: [{ x: ally.x + 40, y: ally.y - 28 }],
          });
        } else {
          ally.fireCooldown = 0.45;
        }
      }
    }

    // Update Enemy Dogs (Axis Invaders in Axis Invasion + Rival Enemy Cyclists in ALL other modes!)
    for (let i = this.enemyDogs.length - 1; i >= 0; i--) {
      const e = this.enemyDogs[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.taggedTimer > 0) e.taggedTimer = Math.max(0, e.taggedTimer - dt);
      e.wheelAngle += (this.speed * 0.9 * dt) / 22;

      // Keep enemy hound at dramatic stalking range on right half of road
      const desiredX = e.isBossInvader
        ? this.width * 0.74 + Math.sin(this.worldTime * 0.9 + e.id) * 95
        : this.width * 0.68 + Math.cos(this.worldTime * 1.1 + e.id) * 110;
      e.x += (desiredX - e.x) * Math.min(1, dt * 1.6 * frostSlow);

      // AI lane weaving
      if (Math.random() < dt * 0.65) {
        e.targetLane = Math.floor(Math.random() * LANE_COUNT);
      }
      const targetY = this.laneCenterY(e.targetLane);
      e.y += (targetY - e.y) * Math.min(1, dt * 2.8 * frostSlow);

      // EXCLUSIVE BLEEDING DoT ON ENEMY DOGS (Axis Invasion only!)
      if (this.mode === 'axis_invasion' && e.bleedStacks > 0) {
        e.bleedTimer -= dt;
        e.bleedDripTimer -= dt;
        if (e.bleedDripTimer <= 0) {
          e.bleedDripTimer = 0.34;
          const dobermanBonus = this.dog.id === 'axis_doberman' ? 1.45 : 1.0;
          const rifleBonus = 1 + Math.max(0, (this.talismanLevels.rifle || 1) - 1) * 0.06;
          const bleedDmg = 4.2 * e.bleedStacks * dobermanBonus * rifleBonus;
          e.hp -= bleedDmg;
          this.spawnParticle(e.x - 10, e.y - 24, -120, 30, 3.6, '#DC2626', 0.45, 420, 'blood');
          this.decals.push({
            x: e.x,
            y: e.y + 18,
            rx: 9,
            ry: 4,
            color: '#991B1B',
            alpha: 0.62,
            kind: 'blood',
          });
        }
        if (e.bleedTimer <= 0) e.bleedStacks = 0;
      }

      // Enemy firing back at player OR standing allied teammates!
      e.fireCooldown -= dt * frostSlow;
      if (e.fireCooldown <= 0 && e.x < this.width - 30) {
        e.fireCooldown = (e.isBossInvader ? 1.8 : 2.5) / Math.max(0.65, this.difficulty.enemyAccuracy + 0.3);
        const standingAllies = this.allyDogs.filter((a) => a.state !== 'downed');
        const targetAlly =
          standingAllies.length > 0 && (this.playerDowned || Math.random() < 0.38)
            ? standingAllies[Math.floor(Math.random() * standingAllies.length)]
            : null;
        const aimX = targetAlly ? targetAlly.x : this.playerX;
        const aimY = targetAlly ? targetAlly.y - 26 : this.playerY - 26;
        const baseAng = Math.atan2(aimY - (e.y - 26), aimX - e.x);
        const inaccuracy = (1 - this.difficulty.enemyAccuracy) * 0.24;
        const shotAng = baseAng + (Math.random() - 0.5) * inaccuracy;
        const bSpd = e.isBossInvader ? 860 : 680;
        this.bullets.push({
          id: this.nextEntityId++,
          fromPlayer: false,
          x: e.x - 38,
          y: e.y - 28,
          vx: Math.cos(shotAng) * bSpd,
          vy: Math.sin(shotAng) * bSpd,
          damage: e.isBossInvader ? 18 : 11,
          penetration: 1,
          color: '#EF4444',
          life: 2.0,
          isRifle: e.isBossInvader,
          hitIds: new Set(),
          trail: [],
        });
        audioEngine.playGunshot(e.isBossInvader ? 'rifle' : 'pistol', false);
      }

      if (e.hp <= 0) {
        this.handleEnemyDogKilled(e, false);
        this.enemyDogs.splice(i, 1);
      }
    }

    // Update Bullets & Ballistic Wind Drift
    const windDeflect =
      this.weather.windForce *
      14 *
      this.difficulty.windMult *
      (this.dog.id === 'ghost_greyhound' && this.scoped ? 0.6 : 1.0);
    const ffBulletDmg = getFriendlyFireBulletDamage(this.difficulty.id);

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      // Realistic crosswind + gentle ballistic drop
      b.vy += (windDeflect * Math.sin(this.worldTime * 0.9) + (b.isRifle ? 24 : 42)) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 7) b.trail.shift();

      let consumed = false;

      if (b.fromPlayer) {
        // 1. Check hit on Enemy Dogs in ALL 5 modes (full damage! Bleeding strictly exclusive to axis_invasion!)
        for (let j = this.enemyDogs.length - 1; j >= 0; j--) {
          const e = this.enemyDogs[j];
          if (b.hitIds.has(e.id)) continue;
          const dxE = Math.abs(b.x - e.x);
          const dyE = Math.abs(b.y - (e.y - 26));
          if (dxE < 46 && dyE < 44) {
            b.hitIds.add(e.id);
            const isHeadshot = b.y < e.y - 42;
            const critMult = isHeadshot ? 1.85 : 1.0;
            const totalDmg = Math.round(b.damage * critMult);
            e.hp -= totalDmg;
            e.hitFlash = 0.14;
            this.targetsHit += 1;
            audioEngine.playHitMarker(true);

            if (this.mode === 'axis_invasion') {
              // EXCLUSIVE BLEEDING ONLY IN AXIS INVASION!
              e.bleedStacks = Math.min(4, e.bleedStacks + (isHeadshot ? 2 : 1));
              e.bleedTimer = 6.5;
              this.spawnDogBloodEffect(b.x, b.y, isHeadshot || b.isRifle);
              if (e.isAlliedTarget && this.axisFaction === 'axis_invader' && !b.fromAlly) {
                this.alliedHuangHits += 1;
                funnyVoice.speakRandom('hit_allied_huang');
              } else if (!b.fromAlly) {
                funnyVoice.speakRandom('bleed');
              }
              this.spawnFloat(
                e.x,
                e.y - 74,
                isHeadshot ? `爆头流血! -${totalDmg}` : `${b.fromAlly ? '队友命中 ' : ''}流血 -${totalDmg}`,
                isHeadshot ? '#FCA5A5' : '#EF4444',
                isHeadshot ? 1.3 : 1.05
              );
            } else {
              this.spawnFloat(
                e.x,
                e.y - 74,
                isHeadshot ? `暴击! -${totalDmg}` : `${b.fromAlly ? '队友助攻 ' : ''}-${totalDmg}`,
                isHeadshot ? '#FDE047' : '#FB923C',
                isHeadshot ? 1.25 : 1.05
              );
            }

            if (e.hp <= 0) {
              if (b.fromAlly) {
                this.allyAssists += 1;
                this.squadFinishBoostTimer = Math.max(this.squadFinishBoostTimer, 2.2);
              }
              this.handleEnemyDogKilled(e, isHeadshot);
              this.enemyDogs.splice(j, 1);
            }

            b.penetration -= 1;
            if (b.penetration <= 0) {
              consumed = true;
              break;
            }
          }
        }

        // 2. Check Friendly Fire (ONLY when settings.friendlyFire is enabled: 0.5 normal / max 10 high difficulty!)
        if (!consumed && this.settings.friendlyFire) {
          // 2a. Player or another Ally bullet hitting standing AI teammates
          for (let a = this.allyDogs.length - 1; a >= 0; a--) {
            const ally = this.allyDogs[a];
            if (ally.state === 'downed') continue;
            if (b.ownerAllyId === ally.id) continue;
            if (b.hitIds.has(ally.id)) continue;
            if (Math.abs(b.x - ally.x) < 34 && Math.abs(b.y - (ally.y - 26)) < 34) {
              b.hitIds.add(ally.id);
              this.damageAllyDog(ally, a, ffBulletDmg, 'friendly_fire', '友伤');
              audioEngine.playHitMarker(false);
              this.spawnParticle(b.x, b.y, -40, -60, 3, '#FDE047', 0.25, 220, 'spark');
              b.penetration -= 1;
              if (b.penetration <= 0) {
                consumed = true;
                break;
              }
            }
          }

          // 2b. Ally bullet (AI or real human teammate) accidentally hitting the local player!
          if (
            !consumed &&
            b.fromAlly &&
            !this.playerDowned &&
            !b.hitIds.has(-999) &&
            Math.abs(b.x - this.playerX) < 34 * hitboxScale &&
            Math.abs(b.y - (this.playerY - 28 - this.playerZ)) < 34 * hitboxScale
          ) {
            b.hitIds.add(-999);
            this.applyFriendlyFireToPlayer(ffBulletDmg, b.isHumanAlly ? '真人友军误伤' : '人机队友误伤');
            consumed = true;
          }
        }

        // 2c. Check LAN Peers (Hostile invader = full damage; Friendly human peer = friendly fire ONLY if enabled!)
        if (!consumed && this.lanPeers.size > 0) {
          for (const peer of this.lanPeers.values()) {
            if (!peer.alive || peer.downed) continue;
            if (b.ownerAllyId === peer.id) continue;
            const pos = this.getPeerScreenPos(peer);
            if (Math.abs(b.x - pos.x) < 36 && Math.abs(b.y - (pos.y - 26 - (peer.z || 0))) < 36) {
              const friendly = this.isPeerFriendly(peer);
              if (friendly) {
                if (!this.settings.friendlyFire) continue;
                lanClient.sendInvasionHit(peer.id, ffBulletDmg, false, false, true);
                const ffStr = Number.isInteger(ffBulletDmg) ? `${ffBulletDmg}` : ffBulletDmg.toFixed(1);
                this.spawnFloat(pos.x, pos.y - 74, `友伤 -${ffStr}`, '#FDE047', 1.0);
                consumed = true;
                break;
              } else {
                const isHeadshot = b.y < pos.y - 42;
                const dmg = Math.round(b.damage * (isHeadshot ? 1.85 : 1.0));
                lanClient.sendInvasionHit(peer.id, dmg, this.mode === 'axis_invasion', isHeadshot, false);
                this.spawnFloat(pos.x, pos.y - 74, `命中敌方玩家 -${dmg}`, '#EF4444', 1.15);
                consumed = true;
                break;
              }
            }
          }
        }

        // 3. Check hit on shootable obstacles (crates, cones, barriers, drones, cars, trucks, buses)
        if (!consumed) {
          for (let j = this.obstacles.length - 1; j >= 0; j--) {
            const o = this.obstacles[j];
            if (o.flying || o.exploded || ['mailbox', 'ramp', 'phone_booth'].includes(o.kind)) continue;
            if (b.hitIds.has(o.id)) continue;
            if (Math.abs(b.x - o.x) < o.width * 0.55 && Math.abs(b.y - (o.y - 12)) < o.height * 0.72) {
              b.hitIds.add(o.id);
              o.hp -= b.damage;
              o.hitFlash = 0.12;
              this.targetsHit += 1;
              audioEngine.playHitMarker(false);
              for (let k = 0; k < 6; k++) {
                this.spawnParticle(
                  b.x,
                  b.y,
                  (Math.random() - 0.5) * 240,
                  -80 - Math.random() * 140,
                  3.2,
                  o.kind === 'crate' ? '#D97706' : '#FDE047',
                  0.32,
                  420,
                  o.kind === 'crate' ? 'debris' : 'spark'
                );
              }

              if (this.isVehicleKind(o.kind)) {
                o.bulletHits = (o.bulletHits || 0) + 1;
                const isOneShot = o.bulletHits === 1 && (b.damage >= o.maxHp || o.hp <= 0);
                const isThreeShot = o.bulletHits >= 3;
                if (isOneShot || isThreeShot || o.hp <= 0) {
                  if (b.fromAlly) {
                    this.allyAssists += 1;
                    this.squadFinishBoostTimer = Math.max(this.squadFinishBoostTimer, 1.4);
                  }
                  this.explodeVehicle(
                    o,
                    isOneShot ? '一击秒爆!' : isThreeShot ? '三枪引爆!' : '击毁爆炸!',
                    true,
                    false
                  );
                } else {
                  // Show tactile 1/3, 2/3 hit counter + smoking hood warning!
                  this.spawnFloat(
                    o.x,
                    o.y - 46,
                    o.bulletHits === 2 ? '即将爆炸! (2/3)' : `命中车辆 (${o.bulletHits}/3)`,
                    o.bulletHits === 2 ? '#F97316' : '#FDE047',
                    o.bulletHits === 2 ? 1.15 : 0.96
                  );
                  for (let s = 0; s < 3; s++) {
                    this.spawnParticle(
                      o.x + (Math.random() - 0.5) * 24,
                      o.y - 24,
                      -70 + (Math.random() - 0.5) * 50,
                      -65 - Math.random() * 45,
                      7,
                      '#475569',
                      0.55,
                      -30,
                      'smoke'
                    );
                  }
                }
              } else if (o.hp <= 0) {
                if (b.fromAlly) {
                  this.allyAssists += 1;
                  this.squadFinishBoostTimer = Math.max(this.squadFinishBoostTimer, 1.2);
                }
                this.score += o.kind === 'drone' ? 140 : 75;
                this.combo = Math.min(12, this.combo + 1);
                this.comboTimer = 4.2;
                this.awardBones(
                  o.kind === 'drone' ? 16 : o.kind === 'crate' ? 12 : 9,
                  o.x,
                  o.y - 24,
                  b.fromAlly ? '队友清障 +' : '+'
                );
                o.flying = true;
                o.flyVx = 260;
                o.flyVy = -260;
                o.vRot = 11;
              }
              b.penetration -= 1;
              if (b.penetration <= 0) {
                consumed = true;
                break;
              }
            }
          }
        }
      } else {
        // Enemy bullet hitting player -> gunshot death scream if lethal!
        if (
          !this.playerDowned &&
          Math.abs(b.x - this.playerX) < 38 * hitboxScale &&
          Math.abs(b.y - (this.playerY - 28 - this.playerZ)) < 36 * hitboxScale
        ) {
          this.applyPlayerDamage(
            b.damage,
            this.mode === 'axis_invasion',
            this.mode === 'axis_invasion' ? '轴心国狙击枪弹' : '敌方车手枪弹',
            'gunshot'
          );
          consumed = true;
        }
        // Enemy bullet hitting standing allied teammates -> downs them on 0 HP so others auto-dismount & revive!
        if (!consumed) {
          for (let a = this.allyDogs.length - 1; a >= 0; a--) {
            const ally = this.allyDogs[a];
            if (ally.state === 'downed') continue;
            if (Math.abs(b.x - ally.x) < 38 && Math.abs(b.y - (ally.y - 26)) < 36) {
              this.damageAllyDog(ally, a, b.damage * 1.4, 'gunshot', '队友中枪!');
              consumed = true;
              break;
            }
          }
        }
      }

      if (consumed || b.life <= 0 || b.x < -60 || b.x > this.width + 100 || b.y < 0 || b.y > this.height) {
        this.bullets.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.rot !== undefined && p.vRot !== undefined) p.rot += p.vRot * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'shock') p.size += 380 * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // Update floating texts
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }

    // Update weather drops & thunderstorm lightning
    for (const d of this.weatherDrops) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y > this.height + 20) {
        d.y = -20;
        d.x = Math.random() * (this.width + 240);
      }
      if (d.x < -60) {
        d.x = this.width + 40;
        d.y = Math.random() * this.height;
      }
    }

    if (this.weather.id === 'thunderstorm') {
      this.nextLightningSec -= dt;
      if (this.nextLightningSec <= 0) {
        this.lightningAlpha = 0.85;
        this.nextLightningSec = 4.5 + Math.random() * 6;
        audioEngine.playThunder();
      }
      if (this.lightningAlpha > 0) this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.4);
    }

    // Sync real-time state over WebSocket in LAN matches (15Hz)
    if (this.cfg.isLanMatch) {
      this.lanSyncTimer += dt;
      if (this.lanSyncTimer >= 0.066) {
        this.lanSyncTimer = 0;
        lanClient.sendPlayerState({
          x: this.distanceMeters,
          laneY: (this.playerY - this.roadTop) / this.laneHeight,
          z: this.playerZ,
          speed: this.speed,
          hp: this.hp,
          maxHp: this.maxHp,
          score: Math.round(this.score),
          bleeding: this.bleedingStacks > 0,
          alive: this.alive,
          downed: this.playerDowned,
          dismounted: this.playerDowned,
          revivingAlly: false,
          reviveTool: this.dog.id === 'medic_beagle' ? 'medkit' : 'bandage',
          dogId: this.dog.id,
          weaponId: this.weapon.id,
        });
      }
    }
  }

  private handleEnemyDogKilled(e: EnemyDogEntity, isHeadshot: boolean): void {
    this.invasionKills += 1;
    if (isHeadshot) {
      this.headshots += 1;
      funnyVoice.speakRandom('headshot', this.dog.name);
    }
    this.combo = Math.min(12, this.combo + 2);
    this.comboTimer = 5.5;
    this.score += (e.isBossInvader ? 650 : 280) * this.combo;
    this.awardBones(e.isBossInvader ? 65 : 28, e.x, e.y - 45, '猎杀赏金 +');

    // Heavy arterial splatter + Sniper Elite Slow-Mo Kill Cam (bleeding strictly exclusive to Axis Invasion!)
    if (this.mode === 'axis_invasion') {
      this.spawnDogBloodEffect(e.x, e.y - 24, true);
      if (e.isBossInvader || isHeadshot) {
        const distM = Math.max(18, Math.round(Math.abs(e.x - this.playerX) / 6.5));
        this.bulletCamTimer = 1.05;
        this.bulletCamText = `${isHeadshot ? '致命爆头' : '重创击杀'} · ${e.name} · ${distM}m · 动脉流血`;
        this.bulletCamLine = { x1: this.playerX + 46, y1: this.playerY - 34, x2: e.x, y2: e.y - 34 };
      }
    }
  }

  private getTutorialText(): string | null {
    if (!this.difficulty.isTutorial) return null;
    if (!this.tutSteered) return '教程 1/4：按 W / S（或 ↑ / ↓）控制巨型邮递小黄变道躲避车辆';
    if (!this.tutJumped) return '教程 2/4：按 Shift（或 K）控制自行车高高跃起，躲避路障！';
    if (!this.tutFired) return '教程 3/4：按 空格键 (Space) 放枪射击路障与木箱！按 B 可随时购枪';
    if (!this.tutSkill) return '教程 4/4：按 E 释放邮递小黄专属技能【特快急送超载】！';
    return '教程完成！继续狂飙冲向终点线，按 G 可敲响邮差车铃！';
  }

  private pushHudSnapshot(): void {
    const fpsTarget = this.settings.fpsLimit === 0 ? this.hardware?.measuredHz || 60 : this.settings.fpsLimit;
    const fpsLagWarning = fpsTarget >= 45 && this.measuredFps < fpsTarget * 0.74;
    const boss = this.enemyDogs.find((e) => e.isBossInvader) || this.enemyDogs[0] || null;
    const nearPhone =
      this.mode === 'axis_invasion' &&
      this.phoneCooldownSec <= 0 &&
      this.obstacles.some((o) => o.kind === 'phone_booth' && !o.used && Math.abs(o.x - this.playerX) < 150);
    const rank = getMilitaryRank(this.militaryRankLevel);
    const targetM = this.difficulty.targetDistanceMeters;
    const distM = Math.round(this.distanceMeters);
    const remainingM = Math.max(0, targetM - distM);
    const progressPct = Math.min(100, (this.distanceMeters / Math.max(1, targetM)) * 100);
    const allyDownedCount = this.allyDogs.filter((a) => a.state === 'downed').length;
    const allyRevivingCount = this.allyDogs.filter((a) => a.state === 'reviving').length;

    this.cfg.onHudUpdate({
      hp: Math.round(this.hp * 10) / 10,
      maxHp: this.maxHp,
      speedKmh: Math.round(this.speed * 0.145),
      distanceMeters: distM,
      targetDistanceMeters: targetM,
      remainingMeters: remainingM,
      progressPct,
      score: Math.round(this.score),
      runBones: this.runBones,
      combo: this.combo,
      ammo: this.ammo,
      maxAmmo: this.maxAmmo,
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - this.reloadTimer / Math.max(0.1, this.reloadDuration) : 1,
      skillCooldown: Number(this.skillCooldown.toFixed(1)),
      skillMaxCooldown: this.skillMaxCooldown,
      skillActiveSec: Number(this.skillActiveSec.toFixed(1)),
      deliveries: this.deliveries,
      wave: this.wave,
      fps: Math.round(this.measuredFps),
      frameTimeMs: Number(this.measuredFrameMs.toFixed(1)),
      fpsLagWarning,
      bleedingStacks: this.bleedingStacks,
      scoped: this.scoped,
      windSpeedMs: Number((this.weather.windForce * this.difficulty.windMult).toFixed(1)),
      suspensionCompression: Math.round(((Math.abs(this.frontSusp) + Math.abs(this.rearSusp)) / 22) * 100),
      pitchDeg: Math.round((-this.pitchAngle * 180) / Math.PI),
      airborne: this.playerZ > 4,
      invasionAlert: this.invasionAlert,
      invaderName: boss ? boss.name : null,
      invaderDistanceM: boss ? Math.max(5, Math.round(Math.abs(boss.x - this.playerX) / 6.5)) : null,
      invaderHp: boss ? Math.max(0, Math.round(boss.hp)) : null,
      invaderMaxHp: boss ? Math.round(boss.maxHp) : null,
      invaderBleeding: boss ? boss.bleedStacks > 0 : false,
      phoneAvailable: nearPhone,
      phoneCooldownSec: Number(this.phoneCooldownSec.toFixed(1)),
      bulletCamText: this.bulletCamText,
      tutorialStep: this.getTutorialText(),
      militaryRankLevel: rank.level,
      militaryRankName: rank.name,
      liveMultiplayerUnpausable: this.isLiveHumanMultiplayer(),
      realHumanCount: 1 + this.lanPeers.size,
      friendlyFireEnabled: Boolean(this.settings.friendlyFire),
      friendlyFireDmg: getFriendlyFireBulletDamage(this.difficulty.id),
      reviveHpAmount: getReviveRestoredHp(this.difficulty.id),
      allyTotalCount: this.allyDogs.length,
      allyDownedCount,
      allyRevivingCount,
      playerDowned: this.playerDowned,
      playerReviveProgress: this.playerReviveProgress,
      alive: this.alive,
      paused: this.paused,
    });
  }

  // ==================== RENDERING ====================
  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    // Camera screen shake
    if (this.shakeTime > 0) {
      const sx = (Math.random() - 0.5) * this.shakeMag * 2;
      const sy = (Math.random() - 0.5) * this.shakeMag * 2;
      ctx.translate(sx, sy);
    }

    // 1. Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, this.roadTop);
    skyGrad.addColorStop(0, this.weather.skyTop);
    skyGrad.addColorStop(1, this.weather.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.width, this.roadTop);

    // Sun / Moon / Stars
    if (this.weather.id === 'sunny' || this.weather.id === 'sunset') {
      ctx.fillStyle = this.weather.id === 'sunset' ? '#FB923C' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(this.width * 0.82, this.roadTop * 0.34, 38, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.weather.id === 'midnight' || this.weather.id === 'meteor_bones') {
      ctx.fillStyle = '#F8FAFC';
      for (let i = 0; i < 36; i++) {
        const sx = (i * 197) % this.width;
        const sy = (i * 83) % (this.roadTop - 30);
        ctx.globalAlpha = 0.35 + ((i % 4) * 0.18);
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }

    // 2. Parallax City Skyline & Shopfronts
    for (const layer of [0, 1] as const) {
      for (const b of this.buildings) {
        if (b.layer !== layer) continue;
        const baseY = this.roadTop - (layer === 0 ? 22 : 12);
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, baseY - b.h, b.w, b.h);
        // Lit windows
        ctx.fillStyle = this.weather.headlightsOn ? 'rgba(253, 224, 71, 0.55)' : 'rgba(226, 232, 240, 0.25)';
        const cols = Math.max(2, Math.floor(b.w / 24));
        const rows = Math.max(2, Math.floor(b.h / 26));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if ((r + c + b.windows) % 3 === 0) continue;
            ctx.fillRect(b.x + 8 + c * 22, baseY - b.h + 10 + r * 22, 11, 13);
          }
        }
        if (b.signText && layer === 1) {
          ctx.fillStyle = b.accent;
          ctx.fillRect(b.x + 8, baseY - 36, Math.min(b.w - 16, 76), 16);
          ctx.fillStyle = '#0F172A';
          ctx.font = 'bold 9px sans-serif';
          ctx.fillText(b.signText, b.x + 12, baseY - 25);
        }
      }
    }

    // 3. Sidewalk & Curb
    ctx.fillStyle = this.weather.id === 'snow' ? '#CBD5E1' : '#334155';
    ctx.fillRect(0, this.roadTop - 26, this.width, 26);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, this.roadTop - 5, this.width, 5);

    // Scrolling Streetlamps
    const lampSpacing = 260;
    const lampOffset = this.roadScroll % lampSpacing;
    for (let lx = this.width + lampSpacing - lampOffset; lx > -60; lx -= lampSpacing) {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(lx, this.roadTop - 105, 5, 86);
      ctx.fillRect(lx - 14, this.roadTop - 105, 22, 4);
      ctx.fillStyle = this.weather.headlightsOn ? '#FDE047' : '#94A3B8';
      ctx.beginPath();
      ctx.arc(lx - 10, this.roadTop - 99, 5, 0, Math.PI * 2);
      ctx.fill();
      if (this.weather.headlightsOn) {
        const cone = ctx.createLinearGradient(lx - 10, this.roadTop - 95, lx - 10, this.roadTop + 80);
        cone.addColorStop(0, 'rgba(253, 224, 71, 0.22)');
        cone.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(lx - 15, this.roadTop - 95);
        ctx.lineTo(lx - 5, this.roadTop - 95);
        ctx.lineTo(lx + 45, this.roadTop + 80);
        ctx.lineTo(lx - 65, this.roadTop + 80);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 4. Asphalt 4-Lane Road
    ctx.fillStyle = '#1E2532';
    ctx.fillRect(0, this.roadTop, this.width, this.roadBottom - this.roadTop);
    ctx.fillStyle = this.weather.roadTint;
    ctx.fillRect(0, this.roadTop, this.width, this.roadBottom - this.roadTop);

    // Bottom sidewalk
    ctx.fillStyle = this.weather.id === 'snow' ? '#94A3B8' : '#1E293B';
    ctx.fillRect(0, this.roadBottom, this.width, this.height - this.roadBottom);

    // Dashed lane lines
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.32)';
    ctx.lineWidth = 3;
    ctx.setLineDash([36, 32]);
    ctx.lineDashOffset = this.roadScroll;
    for (let l = 1; l < LANE_COUNT; l++) {
      const ly = this.roadTop + l * this.laneHeight;
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(this.width, ly);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 4b. Start Line, Distance Milestones & Finish Line Gantry (Active in ALL 5 Modes!)
    this.drawStartAndFinishLines(ctx);

    // 5. Road Decals (blood stains in Axis Invasion + tire skids)
    for (const d of this.decals) {
      ctx.save();
      ctx.globalAlpha = d.alpha;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Depth-sorted entities (Obstacles, Pickups, LAN Peers, Enemy Dogs, Player Giant Dog!)
    type DrawItem = { y: number; draw: () => void };
    const drawList: DrawItem[] = [];

    for (const o of this.obstacles) {
      drawList.push({ y: o.y, draw: () => this.drawObstacle(ctx, o) });
    }
    for (const p of this.pickups) {
      drawList.push({ y: p.y, draw: () => this.drawPickup(ctx, p) });
    }
    const activeDownedTarget =
      this.playerDowned
        ? { x: this.playerX, y: this.playerY }
        : this.allyDogs.find((a) => a.state === 'downed') || null;

    for (const peer of this.lanPeers.values()) {
      if (!peer.alive) continue;
      const peerY = this.laneCenterY(Math.max(0, Math.min(3, peer.laneY)));
      const relX = this.playerX + Math.max(-180, Math.min(this.width - 280, (peer.x - this.distanceMeters) * 14));
      const sameFaction =
        this.mode !== 'axis_invasion' || peer.faction === this.axisFaction;
      const peerAutoRescuing =
        sameFaction &&
        !peer.downed &&
        activeDownedTarget !== null &&
        Math.hypot(relX - activeDownedTarget.x, peerY - activeDownedTarget.y) < 140;
      drawList.push({
        y: peerY,
        draw: () => {
          const pdog = getDogById(peer.dogId);
          const pwep = getWeaponById(peer.weaponId);
          const peerLabel = `${peer.name}${peer.faction === 'axis_invader' ? ' [入侵者]' : ' [真人友军]'}`;
          if (peer.downed) {
            this.drawEmptyParkedBike(ctx, relX - 36, peerY + 8, pdog.bikeColor, true);
            this.drawDismountedDogOnFoot(ctx, {
              x: relX,
              y: peerY,
              dog: pdog,
              mode: 'downed',
              reviveProgress: 0.35,
              tool: peer.reviveTool || 'bandage',
              label: `${peerLabel} · 0 HP 倒地`,
            });
          } else if (peer.dismounted || peer.revivingAlly || peerAutoRescuing) {
            this.drawEmptyParkedBike(ctx, relX - 42, peerY - 6, pdog.bikeColor, false);
            this.drawDismountedDogOnFoot(ctx, {
              x: relX,
              y: peerY,
              dog: pdog,
              mode: 'reviving',
              reviveProgress: 0.5,
              tool: peer.reviveTool || (pdog.id === 'medic_beagle' ? 'medkit' : 'bandage'),
              label: peerLabel,
            });
          } else {
            this.drawGiantDogBike(ctx, {
              x: relX,
              y: peerY,
              z: peer.z || 0,
              dog: pdog,
              weapon: pwep,
              wheelAngle: this.wheelAngle,
              pitch: 0,
              lean: 0,
              frontSusp: 0,
              rearSusp: 0,
              recoilX: 0,
              muzzleFlash: false,
              shieldActive: false,
              nitroActive: false,
              bleeding: peer.bleeding,
              label: peerLabel,
              facingLeft: false,
              hpRatio: peer.hp / Math.max(1, peer.maxHp),
            });
          }
        },
      });
    }
    for (const ally of this.allyDogs) {
      drawList.push({ y: ally.y, draw: () => this.drawAllyDog(ctx, ally) });
    }
    for (const e of this.enemyDogs) {
      drawList.push({ y: e.y, draw: () => this.drawEnemyDog(ctx, e) });
    }
    drawList.push({
      y: this.playerY,
      draw: () => {
        if (this.playerDowned) {
          this.drawEmptyParkedBike(ctx, this.playerX - 42, this.playerY + 10, this.dog.bikeColor, true);
          this.drawDismountedDogOnFoot(ctx, {
            x: this.playerX,
            y: this.playerY,
            dog: this.dog,
            mode: 'downed',
            reviveProgress: this.playerReviveProgress,
            tool: 'medkit',
            label: `${this.dog.name} · 0 HP 倒地急救中`,
          });
          return;
        }
        const hasAnyDlcCustom =
          (this.dlc.installedPacks.includes('pack_cars') &&
            this.dlc.equippedVehicleType === 'car' &&
            Boolean(getDlcCarById(this.dlc.equippedCarId))) ||
          (this.dlc.installedPacks.includes('pack_riders') &&
            Boolean(getDlcRiderSkinById(this.dlc.equippedRiderSkinId))) ||
          (this.dlc.installedPacks.includes('pack_skins') &&
            Boolean(getDlcDogSkinById(this.dlc.equippedDogSkinId))) ||
          (this.dlc.installedPacks.includes('pack_bike_parts') &&
            (this.dlc.equippedBikeParts.frame !== 'frame_standard' ||
              this.dlc.equippedBikeParts.wheels !== 'wheels_standard' ||
              this.dlc.equippedBikeParts.front !== 'front_standard' ||
              this.dlc.equippedBikeParts.rear !== 'rear_standard'));

        if (hasAnyDlcCustom) {
          this.drawPlayerDlcShowcase(ctx);
          return;
        }

        this.drawGiantDogBike(ctx, {
          x: this.playerX,
          y: this.playerY,
          z: this.playerZ,
          dog: this.dog,
          weapon: this.weapon,
          wheelAngle: this.wheelAngle,
          pitch: this.pitchAngle,
          lean: this.leanAngle,
          frontSusp: this.frontSusp,
          rearSusp: this.rearSusp,
          recoilX: this.recoilOffsetX,
          muzzleFlash: this.muzzleFlashTimer > 0,
          shieldActive: this.dog.skill.kind === 'riot_barrier' && this.skillActiveSec > 0,
          nitroActive:
            (this.dog.skill.kind === 'nitro_rocket' || this.dog.skill.kind === 'postal_overdrive') &&
            this.skillActiveSec > 0,
          bleeding: this.bleedingStacks > 0,
          label: this.dog.name,
          facingLeft: false,
          hpRatio: this.hp / Math.max(1, this.maxHp),
        });
      },
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 7. Bullets & Tracers
    for (const b of this.bullets) {
      if (b.trail.length > 1) {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.isRifle ? 3 : 2;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.moveTo(b.trail[0].x, b.trail[0].y);
        for (const t of b.trail) ctx.lineTo(t.x, t.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.isRifle ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Particles (Blood, Sparks, Envelopes, Brass Casings, Frost, Shockwaves)
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (p.kind === 'shock') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'envelope') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(-p.size, -p.size * 0.65, p.size * 2, p.size * 1.3);
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 1;
        ctx.strokeRect(-p.size, -p.size * 0.65, p.size * 2, p.size * 1.3);
      } else if (p.kind === 'casing') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-3, -1.5, 6, 3);
      } else if (p.kind === 'fire') {
        const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.size);
        grad.addColorStop(0, '#FEF08A');
        grad.addColorStop(0.45, p.color);
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'heal') {
        const s = Math.max(4, p.size);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - s * 0.3, p.y - s, s * 0.6, s * 2);
        ctx.fillRect(p.x - s, p.y - s * 0.3, s * 2, s * 0.6);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 9. Weather Overlay & Particles
    this.drawWeatherOverlay(ctx);

    // 10. Floating Texts
    for (const f of this.floats) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = `700 ${Math.round(14 * f.scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0F172A';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    // 11. Sniper Scope Overlay (Press F or Right-Click)
    if (this.scoped) {
      this.drawSniperScope(ctx);
    }

    // 12. Axis Invasion Slow-Mo Bullet Cam Trace
    if (this.bulletCamTimer > 0 && this.bulletCamLine) {
      ctx.save();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(this.bulletCamLine.x1, this.bulletCamLine.y1);
      ctx.lineTo(this.bulletCamLine.x2, this.bulletCamLine.y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawPlayerDlcShowcase(ctx: CanvasRenderingContext2D): void {
    const activeCar =
      this.dlc.installedPacks.includes('pack_cars') && this.dlc.equippedVehicleType === 'car'
        ? getDlcCarById(this.dlc.equippedCarId)
        : null;
    const riderSkin = this.dlc.installedPacks.includes('pack_riders')
      ? getDlcRiderSkinById(this.dlc.equippedRiderSkinId)
      : null;
    const dogSkin =
      !riderSkin && this.dlc.installedPacks.includes('pack_skins')
        ? getDlcDogSkinById(this.dlc.equippedDogSkinId)
        : null;
    const useBikeParts = !activeCar && this.dlc.installedPacks.includes('pack_bike_parts');
    const framePart = getDlcBikePartById('frame', useBikeParts ? this.dlc.equippedBikeParts.frame : 'frame_standard');
    const wheelPart = getDlcBikePartById('wheels', useBikeParts ? this.dlc.equippedBikeParts.wheels : 'wheels_standard');
    const frontPart = getDlcBikePartById('front', useBikeParts ? this.dlc.equippedBikeParts.front : 'front_standard');
    const rearPart = getDlcBikePartById('rear', useBikeParts ? this.dlc.equippedBikeParts.rear : 'rear_standard');

    const shieldActive = this.dog.skill.kind === 'riot_barrier' && this.skillActiveSec > 0;
    const nitroActive =
      (this.dog.skill.kind === 'nitro_rocket' || this.dog.skill.kind === 'postal_overdrive') &&
      this.skillActiveSec > 0;

    ctx.save();
    // Contact shadow
    const shadowScale = Math.max(0.4, 1 - this.playerZ / 260);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(
      this.playerX,
      this.playerY + 16,
      (activeCar ? 68 : 50) * shadowScale,
      13 * shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.translate(this.playerX, this.playerY - this.playerZ);
    ctx.rotate(this.pitchAngle + this.leanAngle * 0.32);

    // Subtle DLC ambient sparkle / petal trail behind vehicle
    if (dogSkin || riderSkin || activeCar) {
      const trailCol = dogSkin?.trailColor || riderSkin?.patternAccent || activeCar?.glowColor || '#FDE047';
      for (let i = 0; i < 4; i++) {
        const phase = (this.worldTime * 3.8 + i * 0.25) % 1;
        ctx.save();
        ctx.globalAlpha = (1 - phase) * 0.72;
        ctx.fillStyle = trailCol;
        ctx.beginPath();
        ctx.arc(-44 - phase * 42, -12 + Math.sin(this.worldTime * 8 + i * 2) * 14, 3.2 * (1 - phase * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Headlight beam in dark/stormy weather
    if (this.weather.headlightsOn) {
      const grad = ctx.createLinearGradient(40, -24, 330, -8);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
      grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(42, -26);
      ctx.lineTo(320, -82);
      ctx.lineTo(320, 44);
      ctx.lineTo(42, -14);
      ctx.closePath();
      ctx.fill();
    }

    const frameDropR = this.rearSusp * 0.55;
    const frameDropF = this.frontSusp * 0.55;

    // 1. VEHICLE LAYER (Either Drivable Luxury DLC Car OR Custom Assembled DLC Bicycle)
    let seatY = -28 + frameDropR * 0.65;
    let gunBaseX = 18 + this.recoilOffsetX;
    let gunBaseY = -36 + frameDropF;

    if (activeCar) {
      // === DRIVABLE DLC CAR ===
      const hoverBob = activeCar.bodyStyle === 'hover' ? Math.sin(this.worldTime * 7) * 3.5 : 0;
      ctx.translate(0, hoverBob);
      const isLimo = activeCar.bodyStyle === 'limo';
      const isMonster = activeCar.bodyStyle === 'monster';
      const isVan = activeCar.bodyStyle === 'postal_van';
      const carLen = isLimo ? 132 : isVan ? 116 : 108;
      const halfL = carLen / 2;

      // Nitro flames from dual exhaust
      if (nitroActive || activeCar.bodyStyle === 'sports' || activeCar.bodyStyle === 'hover') {
        const fLen = nitroActive ? 42 : 18;
        ctx.fillStyle = activeCar.glowColor;
        ctx.beginPath();
        ctx.moveTo(-halfL, -4);
        ctx.lineTo(-halfL - fLen - Math.random() * 14, -10);
        ctx.lineTo(-halfL, -16);
        ctx.closePath();
        ctx.fill();
      }

      // Cyber hovercar neon underglow
      if (activeCar.bodyStyle === 'hover') {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 12, halfL * 0.9, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Main Car Chassis
      const bodyTop = isMonster ? -44 : isVan ? -50 : -34;
      const bodyH = isMonster ? 34 : isVan ? 42 : 28;
      ctx.fillStyle = activeCar.bodyColor;
      ctx.beginPath();
      ctx.roundRect(-halfL, bodyTop + frameDropR * 0.4, carLen, bodyH, activeCar.bodyStyle === 'hover' ? 14 : 9);
      ctx.fill();

      // Cabin / Windshield / Roof (Open-top convertible lets rider shine clearly!)
      if (activeCar.bodyStyle !== 'convertible') {
        ctx.fillStyle = activeCar.bodyColor;
        ctx.beginPath();
        ctx.roundRect(-halfL * 0.56, bodyTop - 20 + frameDropR * 0.4, carLen * 0.52, 24, 9);
        ctx.fill();
        // Tinted Windshield
        ctx.fillStyle = 'rgba(186, 230, 253, 0.65)';
        ctx.beginPath();
        ctx.roundRect(-halfL * 0.42, bodyTop - 16 + frameDropR * 0.4, carLen * 0.38, 15, 5);
        ctx.fill();
      } else {
        // Slanted convertible windshield glass
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(22, bodyTop + 2);
        ctx.lineTo(10, bodyTop - 18);
        ctx.stroke();
      }

      // Racing Stripe / Ornate Trim
      ctx.fillStyle = activeCar.stripeColor;
      ctx.fillRect(-halfL + 4, bodyTop + bodyH * 0.46, carLen - 8, 5);
      ctx.strokeStyle = activeCar.trimColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(-halfL + 2, bodyTop + 2 + frameDropR * 0.4, carLen - 4, bodyH - 4);

      // Car-Specific Signature Ornate Details
      if (activeCar.bodyStyle === 'sports') {
        // Rear GT wing
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-halfL - 6, bodyTop - 14, 18, 5);
        ctx.fillRect(-halfL + 2, bodyTop - 10, 4, 12);
      } else if (activeCar.bodyStyle === 'limo') {
        // Golden Roof Crown Emblem
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(-14, bodyTop - 20);
        ctx.lineTo(-10, bodyTop - 32);
        ctx.lineTo(-2, bodyTop - 24);
        ctx.lineTo(6, bodyTop - 32);
        ctx.lineTo(10, bodyTop - 20);
        ctx.closePath();
        ctx.fill();
      } else if (activeCar.bodyStyle === 'postal_van') {
        // Flashing Postal Roof Beacon + Stamp Emblem
        ctx.fillStyle = Math.sin(this.worldTime * 14) > 0 ? '#38BDF8' : '#F59E0B';
        ctx.fillRect(-6, bodyTop - 26, 16, 7);
        ctx.fillStyle = '#FEF9C3';
        ctx.fillRect(-30, bodyTop + 8, 22, 16);
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-28, bodyTop + 10, 18, 12);
      } else if (activeCar.bodyStyle === 'convertible') {
        // Sakura Blossom Decals on Side Door
        ctx.fillStyle = '#FFF1F2';
        for (const bx of [-22, -4, 16]) {
          ctx.beginPath();
          ctx.arc(bx, bodyTop + 14, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (activeCar.bodyStyle === 'monster') {
        // Roof dual spotlights & rollbar
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-26, bodyTop);
        ctx.lineTo(-20, bodyTop - 24);
        ctx.lineTo(10, bodyTop - 24);
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(10, bodyTop - 24, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Headlights & Taillights
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(halfL - 6, bodyTop + 6, 7, 10);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-halfL, bodyTop + 6, 6, 10);

      // Car Wheels (Hover rings OR Monster tires OR Sport alloy wheels)
      const wheelR = isMonster ? 22 : 16;
      const wheelY = isMonster ? 4 : 6;
      for (const wx of [-halfL * 0.58, halfL * 0.56]) {
        ctx.save();
        ctx.translate(wx, wheelY);
        if (activeCar.bodyStyle === 'hover') {
          ctx.strokeStyle = '#22D3EE';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = activeCar.trimColor;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, wheelR - 5, 0, Math.PI * 2);
          ctx.stroke();
          for (let s = 0; s < 5; s++) {
            const a = this.wheelAngle + (s * Math.PI * 2) / 5;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * (wheelR - 5), Math.sin(a) * (wheelR - 5));
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      seatY = bodyTop - 16 + frameDropR * 0.4;
      gunBaseX = 24 + this.recoilOffsetX;
      gunBaseY = bodyTop - 10;
    } else {
      // === CUSTOM ASSEMBLED DLC BICYCLE ===
      const rearX = -32;
      const frontX = 34;
      const wheelY = 4;
      const wheelR = 20;

      // Rear DLC Part (Wing / Twin Nitro / Rainbow Flags)
      if (rearPart.style === 'wing') {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-52, -38 + frameDropR, 24, 5);
        ctx.fillRect(-48, -32 + frameDropR, 20, 4);
        ctx.fillStyle = rearPart.accentColor;
        ctx.fillRect(-54, -40 + frameDropR, 4, 14);
        ctx.fillRect(-30, -40 + frameDropR, 4, 14);
      } else if (rearPart.style === 'nitro' || nitroActive) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(-46, -24 + frameDropR, 14, 12);
        ctx.fillStyle = rearPart.color;
        ctx.beginPath();
        ctx.moveTo(-46, -12 + frameDropR);
        ctx.lineTo(-82 - Math.random() * 20, -18 + frameDropR);
        ctx.lineTo(-46, -24 + frameDropR);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(-46, -15 + frameDropR);
        ctx.lineTo(-66 - Math.random() * 10, -18 + frameDropR);
        ctx.lineTo(-46, -21 + frameDropR);
        ctx.closePath();
        ctx.fill();
      } else if (rearPart.style === 'flags') {
        const wave = Math.sin(this.worldTime * 12) * 5;
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-34, -18 + frameDropR);
        ctx.lineTo(-42, -52 + frameDropR);
        ctx.stroke();
        const cols = ['#F472B6', '#FDE047', '#38BDF8'];
        cols.forEach((col, idx) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(-42, -52 + idx * 8 + frameDropR);
          ctx.lineTo(-62, -48 + idx * 8 + wave + frameDropR);
          ctx.lineTo(-42, -45 + idx * 8 + frameDropR);
          ctx.closePath();
          ctx.fill();
        });
      }

      // Custom DLC Wheels
      const drawCustomWheel = (wx: number, wy: number) => {
        ctx.save();
        ctx.translate(wx, wy);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = wheelPart.color;
        ctx.lineWidth = wheelPart.style === 'neon' ? 3.2 : 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, wheelR - 3, 0, Math.PI * 2);
        ctx.stroke();

        if (wheelPart.style === 'neon') {
          ctx.strokeStyle = wheelPart.accentColor;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, wheelR - 9, 0, Math.PI * 2);
          ctx.stroke();
        }

        const spokeCount = wheelPart.style === 'star' ? 5 : wheelPart.style === 'crystal' ? 6 : 6;
        ctx.strokeStyle = wheelPart.style === 'standard' ? 'rgba(226, 232, 240, 0.72)' : wheelPart.color;
        ctx.lineWidth = wheelPart.style === 'star' || wheelPart.style === 'flame' ? 2.4 : 1.4;
        for (let s = 0; s < spokeCount; s++) {
          const a = this.wheelAngle + (s * Math.PI * 2) / spokeCount;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * (wheelR - 4), Math.sin(a) * (wheelR - 4));
          ctx.stroke();
        }
        ctx.fillStyle = wheelPart.accentColor;
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawCustomWheel(rearX, wheelY);
      drawCustomWheel(frontX, wheelY);

      // Custom DLC Frame
      const frameColor = useBikeParts && framePart.style !== 'standard' ? framePart.color : this.dog.bikeColor;
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = framePart.style === 'aero' ? 6 : 4.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rearX, wheelY);
      ctx.lineTo(-4, 2 + frameDropR);
      ctx.lineTo(24, -26 + frameDropF);
      ctx.lineTo(-14, -24 + frameDropR);
      ctx.lineTo(rearX, wheelY);
      ctx.moveTo(-4, 2 + frameDropR);
      ctx.lineTo(-14, -24 + frameDropR);
      ctx.stroke();

      if (useBikeParts && framePart.style !== 'standard') {
        ctx.strokeStyle = framePart.accentColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-12, -22 + frameDropR);
        ctx.lineTo(22, -24 + frameDropF);
        ctx.stroke();
      }

      // Front Fork & Handlebar
      ctx.strokeStyle = frontPart.style === 'turbo' ? frontPart.color : '#94A3B8';
      ctx.lineWidth = frontPart.style === 'turbo' ? 5.5 : 4;
      ctx.beginPath();
      ctx.moveTo(24, -32 + frameDropF);
      ctx.lineTo(frontX, wheelY);
      ctx.stroke();

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(24, -32 + frameDropF);
      ctx.lineTo(18, -42 + frameDropF);
      ctx.lineTo(28, -44 + frameDropF);
      ctx.stroke();

      // Front DLC Ornament
      if (frontPart.style === 'dragon') {
        ctx.fillStyle = frontPart.color;
        ctx.beginPath();
        ctx.moveTo(26, -38 + frameDropF);
        ctx.lineTo(44, -44 + frameDropF);
        ctx.lineTo(40, -30 + frameDropF);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = frontPart.accentColor;
        ctx.fillRect(34, -45 + frameDropF, 6, 4);
      } else if (frontPart.style === 'cyber') {
        ctx.fillStyle = 'rgba(14, 165, 233, 0.45)';
        ctx.strokeStyle = frontPart.accentColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(20, -48 + frameDropF);
        ctx.quadraticCurveTo(38, -46 + frameDropF, 36, -24 + frameDropF);
        ctx.lineTo(24, -26 + frameDropF);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (this.dog.id === 'postal_huang' || frontPart.style === 'standard') {
        ctx.fillStyle = '#78350F';
        ctx.fillRect(28, -36 + frameDropF, 18, 13);
        ctx.fillStyle = '#FEF9C3';
        ctx.fillRect(30, -41 + frameDropF, 7, 6);
        ctx.fillRect(37, -42 + frameDropF, 7, 7);
      }
    }

    // 2. RIDER LAYER (Either Ornate Male/Female Human Rider Skin OR Giant Dog with Ornate DLC Skin)
    if (riderSkin) {
      const rx = activeCar ? -6 : -4;
      const ry = activeCar ? seatY + 2 : seatY;
      const bob = Math.sin(this.worldTime * 12) * 1.6;

      // Flowing Cape / Scarf
      if (riderSkin.capeColor) {
        const wave = Math.sin(this.worldTime * 11) * 6;
        ctx.fillStyle = riderSkin.capeColor;
        ctx.beginPath();
        ctx.moveTo(rx - 4, ry - 18);
        ctx.quadraticCurveTo(rx - 30, ry - 16 + wave, rx - 46, ry - 2 + wave);
        ctx.lineTo(rx - 36, ry + 8 + wave * 0.5);
        ctx.lineTo(rx - 6, ry - 2);
        ctx.closePath();
        ctx.fill();
      }

      // Pedaling Leg (only visible on bicycle)
      if (!activeCar) {
        const pedalX = -4 + Math.cos(this.wheelAngle) * 11;
        const pedalY = 2 + frameDropR + Math.sin(this.wheelAngle) * 11;
        ctx.strokeStyle = riderSkin.outfitSecondary;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rx - 4, ry + 2);
        ctx.lineTo(rx + 2, ry + 16);
        ctx.lineTo(pedalX, pedalY);
        ctx.stroke();
      }

      // Stylish Outfit Torso
      ctx.fillStyle = riderSkin.outfitPrimary;
      ctx.beginPath();
      ctx.roundRect(rx - 13, ry - 22 + bob * 0.4, 24, 26, 8);
      ctx.fill();

      // Ornate Outfit Pattern Accents
      ctx.fillStyle = riderSkin.patternAccent;
      if (riderSkin.patternType === 'sakura' || riderSkin.patternType === 'stars') {
        for (const [dx, dy] of [[-5, -14], [4, -10], [-2, -4]]) {
          ctx.beginPath();
          ctx.arc(rx + dx, ry + dy + bob * 0.4, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (riderSkin.patternType === 'plaid') {
        ctx.strokeStyle = riderSkin.patternAccent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rx - 10, ry - 12);
        ctx.lineTo(rx + 8, ry - 12);
        ctx.moveTo(rx - 2, ry - 20);
        ctx.lineTo(rx - 2, ry + 2);
        ctx.stroke();
      } else {
        ctx.fillRect(rx - 9, ry - 14 + bob * 0.4, 16, 4);
      }

      // Reaching Arm
      ctx.strokeStyle = riderSkin.outfitPrimary;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(rx + 6, ry - 14 + bob * 0.4);
      ctx.lineTo(activeCar ? rx + 22 : 20, activeCar ? ry - 6 : -40 + frameDropF);
      ctx.stroke();

      // Head & Face
      const hx = rx + 4;
      const hy = ry - 34 + bob * 0.4;
      // Back Hair (Twintails / High Ponytail / Royal Curls / Braids)
      const hairWave = Math.sin(this.worldTime * 13) * 4;
      ctx.fillStyle = riderSkin.hairColor;
      if (riderSkin.hairStyle === 'twintails') {
        ctx.beginPath();
        ctx.ellipse(hx - 15, hy + 4 + hairWave * 0.4, 11, 5, -0.35, 0, Math.PI * 2);
        ctx.ellipse(hx - 12, hy - 4 - hairWave * 0.3, 10, 4.5, -0.15, 0, Math.PI * 2);
        ctx.fill();
      } else if (riderSkin.hairStyle === 'high_ponytail' || riderSkin.hairStyle === 'royal_curls' || riderSkin.hairStyle === 'braids') {
        ctx.beginPath();
        ctx.moveTo(hx - 6, hy - 6);
        ctx.quadraticCurveTo(hx - 24, hy - 4 + hairWave, hx - 28, hy + 12 + hairWave);
        ctx.lineTo(hx - 14, hy + 10);
        ctx.closePath();
        ctx.fill();
      }

      // Face circle
      ctx.fillStyle = riderSkin.skinTone;
      ctx.beginPath();
      ctx.arc(hx, hy, 12, 0, Math.PI * 2);
      ctx.fill();

      // Hair Bangs / Crown
      ctx.fillStyle = riderSkin.hairColor;
      ctx.beginPath();
      ctx.arc(hx - 1, hy - 2, 12.5, Math.PI * 0.9, Math.PI * 2.05);
      ctx.fill();

      // Eyes & Cheerful Smile
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(hx + 5, hy - 1, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(hx + 5.7, hy - 1.7, 0.9, 0, Math.PI * 2);
      ctx.fill();
      if (riderSkin.gender === 'female') {
        ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
        ctx.beginPath();
        ctx.arc(hx + 4, hy + 3.5, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Signature Head Accessory
      if (riderSkin.accessory === 'bow_helmet') {
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.arc(hx, hy - 4, 13, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#FFF1F2';
        ctx.beginPath();
        ctx.arc(hx - 8, hy - 14, 4, 0, Math.PI * 2);
        ctx.arc(hx - 2, hy - 14, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (riderSkin.accessory === 'cat_visor') {
        ctx.fillStyle = '#22D3EE';
        ctx.beginPath();
        ctx.moveTo(hx - 9, hy - 11);
        ctx.lineTo(hx - 5, hy - 21);
        ctx.lineTo(hx - 1, hy - 11);
        ctx.moveTo(hx + 1, hy - 11);
        ctx.lineTo(hx + 5, hy - 21);
        ctx.lineTo(hx + 9, hy - 11);
        ctx.fill();
        ctx.fillStyle = 'rgba(232, 121, 249, 0.72)';
        ctx.fillRect(hx + 1, hy - 4, 11, 5);
      } else if (riderSkin.accessory === 'tiara') {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(hx - 7, hy - 12);
        ctx.lineTo(hx - 4, hy - 20);
        ctx.lineTo(hx, hy - 14);
        ctx.lineTo(hx + 4, hy - 20);
        ctx.lineTo(hx + 7, hy - 12);
        ctx.closePath();
        ctx.fill();
      } else if (riderSkin.accessory === 'shades' || riderSkin.accessory === 'cyber_mask') {
        ctx.fillStyle = riderSkin.accessory === 'cyber_mask' ? '#38BDF8' : '#0F172A';
        ctx.fillRect(hx + 1, hy - 4, 12, 5);
      } else if (riderSkin.accessory === 'top_hat') {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(hx - 14, hy - 13, 28, 3.5);
        ctx.fillRect(hx - 9, hy - 26, 18, 14);
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(hx - 9, hy - 16, 18, 3);
      } else if (riderSkin.accessory === 'dragon_goggles') {
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(hx - 6, hy - 12, 18, 5);
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(hx + 6, hy - 9, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Optional Adorable Mini 邮递小黄 Riding Along!
      if (this.dlc.companionMiniDog) {
        const mx = activeCar ? 18 : 34;
        const my = activeCar ? seatY + 2 : -44 + frameDropF;
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(mx, my, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.ellipse(mx + 6, my + 2, 5, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(mx + 9, my + 1, 1.8, 0, Math.PI * 2);
        ctx.arc(mx + 3, my - 1.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#15803D';
        ctx.fillRect(mx - 6, my - 10, 12, 3.5);
      }
    } else {
      // === GIANT DOG (With Ornate DLC Dog Skin Coat & Pattern!) ===
      const bodyY = activeCar ? seatY + 6 : seatY;
      const coatMain = dogSkin ? dogSkin.primaryColor : this.dog.coatColor;
      const coatSec = dogSkin ? dogSkin.secondaryColor : this.dog.secondaryColor;
      const tailWag = Math.sin(this.worldTime * 14) * 7;

      if (!activeCar) {
        ctx.strokeStyle = this.dog.coatColor;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(-26, bodyY - 4);
        ctx.quadraticCurveTo(-44, bodyY - 14 + tailWag, -48, bodyY - 26 + tailWag);
        ctx.stroke();

        const pedalX = -4 + Math.cos(this.wheelAngle) * 11;
        const pedalY = 2 + frameDropR + Math.sin(this.wheelAngle) * 11;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(-16, bodyY + 4);
        ctx.lineTo(-10, bodyY + 18);
        ctx.lineTo(pedalX, pedalY);
        ctx.stroke();
      }

      // Flowing Royal/Sakura/Cyber Cape for DLC Dog Skins
      if (dogSkin) {
        const wave = Math.sin(this.worldTime * 10) * 6;
        ctx.fillStyle = dogSkin.accentColor;
        ctx.beginPath();
        ctx.moveTo(-10, bodyY - 16);
        ctx.quadraticCurveTo(-36, bodyY - 18 + wave, -52, bodyY - 4 + wave);
        ctx.lineTo(-42, bodyY + 8 + wave * 0.5);
        ctx.lineTo(-14, bodyY + 2);
        ctx.closePath();
        ctx.fill();
      }

      // Dog Torso wearing Ornate Skin Outfit
      ctx.fillStyle = coatMain;
      ctx.beginPath();
      ctx.ellipse(-6, bodyY - 8, 22, 16, -0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = coatSec;
      ctx.beginPath();
      ctx.ellipse(6, bodyY - 8, 10, 12, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Ornate Pattern Details on Torso
      if (dogSkin) {
        ctx.fillStyle = dogSkin.accentColor;
        if (dogSkin.pattern === 'sakura' || dogSkin.pattern === 'galaxy' || dogSkin.pattern === 'crystal') {
          for (const [px, py] of [[-14, -10], [-4, -14], [-8, -2], [2, -6]]) {
            ctx.beginPath();
            ctx.arc(px, bodyY + py, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (dogSkin.pattern === 'plaid') {
          ctx.strokeStyle = dogSkin.secondaryColor;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-20, bodyY - 8);
          ctx.lineTo(10, bodyY - 8);
          ctx.moveTo(-6, bodyY - 20);
          ctx.lineTo(-6, bodyY + 4);
          ctx.stroke();
        } else {
          ctx.strokeStyle = dogSkin.trailColor;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-18, bodyY - 12);
          ctx.lineTo(8, bodyY - 4);
          ctx.stroke();
        }
      }

      // Front Paw
      ctx.strokeStyle = this.dog.coatColor;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(8, bodyY - 12);
      ctx.lineTo(activeCar ? 20 : 22, activeCar ? bodyY - 6 : -40 + frameDropF);
      ctx.stroke();

      // Giant Dog Head
      const headX = 12;
      const headY = bodyY - 28;
      ctx.fillStyle = this.dog.coatColor;
      ctx.beginPath();
      ctx.arc(headX, headY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this.dog.secondaryColor;
      ctx.beginPath();
      ctx.ellipse(headX + 12, headY + 3, 10, 7, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(headX + 20, headY + 1, 3.6, 0, Math.PI * 2);
      ctx.arc(headX + 6, headY - 3, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(headX + 6.8, headY - 3.8, 1, 0, Math.PI * 2);
      ctx.fill();

      // Floppy Ear
      const earFlap = Math.sin(this.worldTime * 18) * 3.5;
      ctx.fillStyle = this.dog.earColor;
      ctx.beginPath();
      ctx.ellipse(headX - 8, headY + 2 + earFlap * 0.4, 6.5, 11, 0.35 + earFlap * 0.04, 0, Math.PI * 2);
      ctx.fill();

      // Skin-Matched Head Ornament (Crown / Cyber Visor / Sakura Blossom / Classic Cap)
      if (dogSkin?.pattern === 'cyber') {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.78)';
        ctx.fillRect(headX + 1, headY - 7, 14, 6);
      } else if (dogSkin?.pattern === 'dragon') {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(headX - 8, headY - 14);
        ctx.lineTo(headX - 4, headY - 24);
        ctx.lineTo(headX + 2, headY - 17);
        ctx.lineTo(headX + 7, headY - 24);
        ctx.lineTo(headX + 10, headY - 14);
        ctx.closePath();
        ctx.fill();
      } else if (dogSkin?.pattern === 'sakura') {
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.arc(headX - 2, headY - 14, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(headX - 2, headY - 14, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.dog.accessory === 'postal_cap') {
        ctx.fillStyle = '#15803D';
        ctx.beginPath();
        ctx.ellipse(headX + 1, headY - 13, 14, 6, -0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(headX + 6, headY - 11, 13, 3.2);
      }
    }

    // 3. MOUNTED WEAPON & MUZZLE FLASH
    ctx.fillStyle = this.weapon.color;
    ctx.fillRect(gunBaseX, gunBaseY - 4, this.weapon.barrelLength * 0.72, 7);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(gunBaseX + 4, gunBaseY + 2, 7, 8);
    if (this.weapon.weaponClass === 'rifle') {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(gunBaseX + 6, gunBaseY - 9, 16, 4);
    }
    if (this.muzzleFlashTimer > 0) {
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(gunBaseX + this.weapon.barrelLength * 0.72 + 5, gunBaseY - 1, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(gunBaseX + this.weapon.barrelLength * 0.72 + 9, gunBaseY - 1, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (shieldActive) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.arc(26, -24, 52, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.fill();
    }

    ctx.restore();

    // Nameplate (shows equipped DLC rider/skin/car name!)
    const activeLabel = riderSkin
      ? `${riderSkin.name}${activeCar ? ` · ${activeCar.name}` : ''}`
      : `${this.dog.name}${dogSkin ? ` [${dogSkin.name}]` : ''}${activeCar ? ` · ${activeCar.name}` : ''}`;
    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = this.bleedingStacks > 0 ? '#FCA5A5' : '#FDE68A';
    ctx.fillText(
      this.bleedingStacks > 0 ? `${activeLabel} · 流血中` : activeLabel,
      this.playerX,
      this.playerY - this.playerZ - (activeCar ? 94 : 86)
    );
    ctx.restore();
  }

  private drawGiantDogBike(
    ctx: CanvasRenderingContext2D,
    opt: {
      x: number;
      y: number;
      z: number;
      dog: DogProfile;
      weapon: WeaponDef;
      wheelAngle: number;
      pitch: number;
      lean: number;
      frontSusp: number;
      rearSusp: number;
      recoilX: number;
      muzzleFlash: boolean;
      shieldActive: boolean;
      nitroActive: boolean;
      bleeding: boolean;
      label: string;
      facingLeft: boolean;
      hpRatio: number;
    }
  ): void {
    ctx.save();
    // Ground contact shadow
    const shadowScale = Math.max(0.4, 1 - opt.z / 260);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(opt.x, opt.y + 16, 48 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(opt.x, opt.y - opt.z);
    if (opt.facingLeft) ctx.scale(-1, 1);
    ctx.rotate(opt.pitch + opt.lean * 0.35);

    const scale = opt.dog.id === 'titan_mastiff' ? 1.15 : opt.dog.id === 'turbo_corgi' ? 0.92 : 1.04;
    ctx.scale(scale, scale);

    // Headlight beam in dark/stormy weather
    if (this.weather.headlightsOn && !opt.facingLeft) {
      const grad = ctx.createLinearGradient(34, -28, 320, -10);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
      grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(34, -30);
      ctx.lineTo(310, -82);
      ctx.lineTo(310, 42);
      ctx.lineTo(34, -18);
      ctx.closePath();
      ctx.fill();
    }

    // Nitro flames
    if (opt.nitroActive) {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-44, -8);
      ctx.lineTo(-82 - Math.random() * 24, -14);
      ctx.lineTo(-44, -22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(-44, -11);
      ctx.lineTo(-64 - Math.random() * 14, -14);
      ctx.lineTo(-44, -18);
      ctx.closePath();
      ctx.fill();
    }

    const rearX = -32;
    const frontX = 34;
    const wheelY = 4;
    const wheelR = 20;

    // Draw spoked wheels
    const drawWheel = (wx: number, wy: number) => {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, wheelR - 3, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating spokes
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.lineWidth = 1.2;
      for (let s = 0; s < 6; s++) {
        const a = opt.wheelAngle + (s * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (wheelR - 4), Math.sin(a) * (wheelR - 4));
        ctx.lineTo(-Math.cos(a) * (wheelR - 4), -Math.sin(a) * (wheelR - 4));
        ctx.stroke();
      }
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawWheel(rearX, wheelY);
    drawWheel(frontX, wheelY);

    // Suspended Chassis Frame
    const frameDropR = opt.rearSusp * 0.6;
    const frameDropF = opt.frontSusp * 0.6;

    ctx.strokeStyle = opt.dog.bikeColor;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // Rear stays -> bottom bracket -> down tube -> head tube
    ctx.moveTo(rearX, wheelY);
    ctx.lineTo(-4, 2 + frameDropR);
    ctx.lineTo(24, -26 + frameDropF);
    ctx.lineTo(-14, -24 + frameDropR);
    ctx.lineTo(rearX, wheelY);
    ctx.moveTo(-4, 2 + frameDropR);
    ctx.lineTo(-14, -24 + frameDropR);
    ctx.stroke();

    // Front telescopic suspension fork
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(24, -32 + frameDropF);
    ctx.lineTo(frontX, wheelY);
    ctx.stroke();

    // Handlebar & Front Postal Basket (Signature for 邮递小黄!)
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, -32 + frameDropF);
    ctx.lineTo(18, -42 + frameDropF);
    ctx.lineTo(28, -44 + frameDropF);
    ctx.stroke();

    if (opt.dog.id === 'postal_huang') {
      // Front basket with letters
      ctx.fillStyle = '#78350F';
      ctx.fillRect(28, -36 + frameDropF, 18, 13);
      ctx.fillStyle = '#FEF9C3';
      ctx.fillRect(30, -41 + frameDropF, 7, 6);
      ctx.fillRect(37, -42 + frameDropF, 7, 7);
    }

    // Animated crank pedal
    const pedalX = -4 + Math.cos(opt.wheelAngle) * 11;
    const pedalY = 2 + frameDropR + Math.sin(opt.wheelAngle) * 11;

    // GIANT DOG BODY (Rich character rendering!)
    const bodyY = -28 + frameDropR * 0.7;

    // Wagging fluffy tail
    const tailWag = Math.sin(this.worldTime * 14) * 7;
    ctx.strokeStyle = opt.dog.coatColor;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-26, bodyY - 4);
    ctx.quadraticCurveTo(-44, bodyY - 14 + tailWag, -48, bodyY - 26 + tailWag);
    ctx.stroke();

    // Muscular pedaling hind leg
    ctx.strokeStyle = opt.dog.coatColor;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-16, bodyY + 4);
    ctx.lineTo(-10, bodyY + 18);
    ctx.lineTo(pedalX, pedalY);
    ctx.stroke();

    // Torso
    ctx.fillStyle = opt.dog.coatColor;
    ctx.beginPath();
    ctx.ellipse(-6, bodyY - 8, 22, 16, -0.32, 0, Math.PI * 2);
    ctx.fill();
    // Chest fluff
    ctx.fillStyle = opt.dog.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(6, bodyY - 8, 10, 12, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Leather Mail Satchel for 邮递小黄
    if (opt.dog.id === 'postal_huang') {
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(4, bodyY - 20);
      ctx.lineTo(-22, bodyY + 2);
      ctx.stroke();
      ctx.fillStyle = '#92400E';
      ctx.fillRect(-30, bodyY - 6, 16, 14);
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-28, bodyY - 9, 10, 5);
    }

    // Front paws holding handlebar
    ctx.strokeStyle = opt.dog.coatColor;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(8, bodyY - 12);
    ctx.lineTo(22, -40 + frameDropF);
    ctx.stroke();

    // Giant Dog Head
    const headX = 12;
    const headY = bodyY - 28;
    ctx.fillStyle = opt.dog.coatColor;
    ctx.beginPath();
    ctx.arc(headX, headY, 15, 0, Math.PI * 2);
    ctx.fill();

    // Snout
    ctx.fillStyle = opt.dog.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(headX + 12, headY + 3, 10, 7, 0.08, 0, Math.PI * 2);
    ctx.fill();
    // Black nose
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(headX + 20, headY + 1, 3.6, 0, Math.PI * 2);
    ctx.fill();
    // Happy/fierce eye
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(headX + 6, headY - 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(headX + 6.8, headY - 3.8, 1, 0, Math.PI * 2);
    ctx.fill();

    // Flapping Ear
    const earFlap = Math.sin(this.worldTime * 18) * 3.5;
    ctx.fillStyle = opt.dog.earColor;
    if (opt.dog.id === 'axis_doberman' || opt.dog.id === 'frost_husky' || opt.dog.id === 'iron_shepherd') {
      // Pointed upright ears
      ctx.beginPath();
      ctx.moveTo(headX - 8, headY - 10);
      ctx.lineTo(headX - 3, headY - 25);
      ctx.lineTo(headX + 3, headY - 11);
      ctx.closePath();
      ctx.fill();
    } else {
      // Floppy courier ears
      ctx.beginPath();
      ctx.ellipse(headX - 8, headY + 2 + earFlap * 0.4, 6.5, 11, 0.35 + earFlap * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dog Signature Accessory (Postal Cap, Goggles, Axis Cap, etc.)
    if (opt.dog.accessory === 'postal_cap') {
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.ellipse(headX + 1, headY - 13, 14, 6, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(headX + 6, headY - 11, 13, 3.2);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(headX + 2, headY - 16, 6, 4);
      // Aviator goggles
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.arc(headX + 7, headY - 4, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (opt.dog.accessory === 'axis_cap') {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(headX - 11, headY - 17, 22, 7);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(headX + 5, headY - 11, 12, 3);
      // Red rangefinder monocle
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(headX + 7, headY - 3, 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (opt.dog.accessory === 'riot_helmet') {
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(headX, headY - 4, 15, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(147, 197, 253, 0.65)';
      ctx.fillRect(headX + 4, headY - 9, 12, 8);
    } else if (opt.dog.accessory === 'medic_cap') {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(headX - 9, headY - 18, 18, 8);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(headX - 2, headY - 17, 4, 6);
      ctx.fillRect(headX - 4, headY - 15, 8, 2);
    }

    // Mounted Gun Model (scales barrel & style to equipped gun + recoils!)
    const gunBaseX = 18 + opt.recoilX;
    const gunBaseY = -36 + frameDropF;
    ctx.fillStyle = opt.weapon.color;
    ctx.fillRect(gunBaseX, gunBaseY - 4, opt.weapon.barrelLength * 0.72, 7);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(gunBaseX + 4, gunBaseY + 2, 7, 8); // Grip/mag
    if (opt.weapon.weaponClass === 'rifle') {
      // Optical scope on top of rifles
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(gunBaseX + 6, gunBaseY - 9, 16, 4);
    }

    // Muzzle flash
    if (opt.muzzleFlash) {
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(gunBaseX + opt.weapon.barrelLength * 0.72 + 5, gunBaseY - 1, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(gunBaseX + opt.weapon.barrelLength * 0.72 + 9, gunBaseY - 1, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Riot Barrier energy shield
    if (opt.shieldActive) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.arc(26, -24, 48, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.fill();
    }

    ctx.restore();

    // Nameplate & Bleeding Warning (non-flipped)
    ctx.save();
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = opt.bleeding ? '#FCA5A5' : '#E2E8F0';
    ctx.fillText(opt.bleeding ? `${opt.label} · 流血中` : opt.label, opt.x, opt.y - opt.z - 84);
    ctx.restore();
  }

  private drawEnemyDog(ctx: CanvasRenderingContext2D, e: EnemyDogEntity): void {
    const enemyProfile: DogProfile = {
      ...this.dog,
      id: e.isAlliedTarget ? 'postal_huang' : 'axis_doberman',
      name: e.name,
      coatColor: e.hitFlash > 0 ? '#FCA5A5' : e.coatColor,
      secondaryColor: e.isAlliedTarget ? '#FDE68A' : '#B45309',
      earColor: '#0F172A',
      bikeColor: e.bikeColor,
      accessory: e.isAlliedTarget ? 'postal_cap' : 'axis_cap',
    };
    const enemyWeapon = getWeaponById(e.isBossInvader ? 'kar98_hunter_rifle' : 'alley_mp40_smg');

    this.drawGiantDogBike(ctx, {
      x: e.x,
      y: e.y,
      z: 0,
      dog: enemyProfile,
      weapon: enemyWeapon,
      wheelAngle: -e.wheelAngle,
      pitch: 0,
      lean: 0,
      frontSusp: 0,
      rearSusp: 0,
      recoilX: 0,
      muzzleFlash: false,
      shieldActive: false,
      nitroActive: false,
      bleeding: e.bleedStacks > 0,
      label: e.name,
      facingLeft: true,
      hpRatio: e.hp / Math.max(1, e.maxHp),
    });

    // Enemy HP bar + Sniper Elite Tagged Diamond
    const barW = e.isBossInvader ? 76 : 54;
    const bx = e.x - barW / 2;
    const by = e.y - 78;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(bx, by, barW, 6);
    ctx.fillStyle = e.bleedStacks > 0 ? '#DC2626' : '#F97316';
    ctx.fillRect(bx, by, barW * Math.max(0, e.hp / e.maxHp), 6);

    if (e.taggedTimer > 0) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(e.x, by - 22);
      ctx.lineTo(e.x + 8, by - 14);
      ctx.lineTo(e.x, by - 6);
      ctx.lineTo(e.x - 8, by - 14);
      ctx.closePath();
      ctx.stroke();
    }
  }

  private drawStartAndFinishLines(ctx: CanvasRenderingContext2D): void {
    const targetM = Math.max(100, this.difficulty.targetDistanceMeters);
    const pxPerMeter = 16.5;
    const roadH = this.roadBottom - this.roadTop;

    // 1. Start Line (0m)
    const startX = this.playerX - this.distanceMeters * pxPerMeter;
    if (startX > -120 && startX < this.width + 120) {
      ctx.save();
      const cell = 14;
      const rows = Math.ceil(roadH / cell);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#10B981' : '#F8FAFC';
          ctx.fillRect(startX - cell + c * cell, this.roadTop + r * cell, cell, Math.min(cell, this.roadBottom - (this.roadTop + r * cell)));
        }
      }
      // Start Gantry Posts & Overhead Banner
      ctx.fillStyle = '#065F46';
      ctx.fillRect(startX - 6, this.roadTop - 86, 12, 88);
      ctx.fillRect(startX - 6, this.roadBottom, 12, 34);
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.roundRect(startX - 78, this.roadTop - 98, 156, 30, 8);
      ctx.fill();
      ctx.strokeStyle = '#ECFDF5';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#022C22';
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('起点 START · 0m', startX, this.roadTop - 78);
      ctx.restore();
    }

    // 2. Painted Asphalt Distance Milestones (every 250m, or 100m on short tutorial tracks)
    const stepM = targetM <= 900 ? 100 : 250;
    const firstMark = Math.max(stepM, Math.floor((this.distanceMeters - 40) / stepM) * stepM);
    const lastMark = Math.min(targetM - stepM, Math.ceil((this.distanceMeters + this.width / pxPerMeter + 40) / stepM) * stepM);
    for (let m = firstMark; m <= lastMark; m += stepM) {
      if (m <= 0 || m >= targetM) continue;
      const mx = this.playerX + (m - this.distanceMeters) * pxPerMeter;
      if (mx < -80 || mx > this.width + 80) continue;
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(mx, this.roadTop + 4);
      ctx.lineTo(mx, this.roadBottom - 4);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${m}m · 距终点 ${Math.max(0, targetM - m)}m`, mx, this.roadTop + 18);
      ctx.restore();
    }

    // 3. Finish Line Checkered Strip & Golden Championship Arch (ALL 5 MODES!)
    const finishX = this.playerX + (targetM - this.distanceMeters) * pxPerMeter;
    if (finishX > -160 && finishX < this.width + 220) {
      ctx.save();
      const cell = 14;
      const cols = 3;
      const rows = Math.ceil(roadH / cell);
      // Golden glow halo along the finish strip
      const glow = ctx.createLinearGradient(finishX - 48, 0, finishX + 48, 0);
      glow.addColorStop(0, 'rgba(245, 158, 11, 0)');
      glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.34)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(finishX - 48, this.roadTop, 96, roadH);

      // Checkered black/white finish strip across all 4 lanes
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#F8FAFC' : '#0F172A';
          ctx.fillRect(
            finishX - (cols * cell) / 2 + c * cell,
            this.roadTop + r * cell,
            cell,
            Math.min(cell, this.roadBottom - (this.roadTop + r * cell))
          );
        }
      }
      // Gold trim borders
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(finishX - (cols * cell) / 2 - 4, this.roadTop, 4, roadH);
      ctx.fillRect(finishX + (cols * cell) / 2, this.roadTop, 4, roadH);

      // Towering Finish Line Gantry Pillars
      ctx.fillStyle = '#B45309';
      ctx.fillRect(finishX - 8, this.roadTop - 118, 16, 120);
      ctx.fillRect(finishX - 8, this.roadBottom, 16, 40);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(finishX - 3, this.roadTop - 114, 6, 112);

      // Overhead Championship Finish Arch Banner
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(finishX - 112, this.roadTop - 134, 224, 38, 10);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`终点 FINISH · ${targetM}m`, finishX, this.roadTop - 110);

      // Waving flags on top of the finish gantry
      const wave = Math.sin(this.worldTime * 8) * 5;
      for (const fx of [finishX - 96, finishX + 96]) {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(fx, this.roadTop - 134);
        ctx.lineTo(fx, this.roadTop - 160);
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.moveTo(fx, this.roadTop - 160);
        ctx.lineTo(fx + 22, this.roadTop - 153 + wave);
        ctx.lineTo(fx, this.roadTop - 146);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (finishX > this.width - 20) {
      const remainingM = Math.max(0, Math.ceil(targetM - this.distanceMeters));
      if (remainingM <= 350) {
        // Right-edge approaching finish line beacon
        ctx.save();
        const pulse = 0.78 + Math.sin(this.worldTime * 7) * 0.22;
        ctx.globalAlpha = pulse;
        const bx = this.width - 178;
        const by = this.roadTop + 14;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.roundRect(bx, by, 164, 34, 8);
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`终点前方 ${remainingM}m →`, bx + 82, by + 21);
        ctx.restore();
      }
    }
  }

  private drawEmptyParkedBike(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    bikeColor: string,
    tipped: boolean
  ): void {
    ctx.save();
    ctx.translate(x, y);
    if (tipped) {
      // Tipped bicycle lying sideways on the road beside a downed dog
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 42, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.scale(1, 0.56);
      ctx.rotate(-0.42);
    } else {
      // Parked upright bicycle on a kickstand behind a dismounted rescuer
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 38, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      // Kickstand
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.lineTo(-12, 16);
      ctx.stroke();
    }

    for (const wx of [-24, 26]) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(wx, 4, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(wx, 4, 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = bikeColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-24, 4);
    ctx.lineTo(-4, 2);
    ctx.lineTo(18, -18);
    ctx.lineTo(-10, -16);
    ctx.closePath();
    ctx.stroke();

    // Fork & handlebar
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(18, -22);
    ctx.lineTo(26, 4);
    ctx.moveTo(18, -22);
    ctx.lineTo(12, -29);
    ctx.lineTo(22, -31);
    ctx.stroke();

    ctx.restore();
  }

  private drawDismountedDogOnFoot(
    ctx: CanvasRenderingContext2D,
    opt: {
      x: number;
      y: number;
      dog: DogProfile;
      mode: 'downed' | 'reviving';
      reviveProgress: number;
      tool: 'bandage' | 'medkit';
      label: string;
    }
  ): void {
    const reviveHp = getReviveRestoredHp(this.difficulty.id);
    ctx.save();
    ctx.translate(opt.x, opt.y);

    if (opt.mode === 'downed') {
      // Pulsing emergency circle on asphalt
      const pulse = 0.55 + Math.sin(this.worldTime * 7) * 0.3;
      ctx.strokeStyle = `rgba(248, 113, 113, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 6, 42, 15, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 34, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dog lying flat on the asphalt
      ctx.fillStyle = opt.dog.coatColor;
      ctx.beginPath();
      ctx.ellipse(-4, 0, 26, 12, 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Legs sprawled out
      ctx.strokeStyle = opt.dog.coatColor;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-20, 4);
      ctx.lineTo(-32, 11);
      ctx.moveTo(10, 4);
      ctx.lineTo(24, 12);
      ctx.stroke();

      // Progressive white bandage wraps around torso as healing advances!
      if (opt.reviveProgress > 0.05) {
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 4;
        const wraps = Math.max(1, Math.min(4, Math.ceil(opt.reviveProgress * 4)));
        for (let w = 0; w < wraps; w++) {
          const wx = -14 + w * 7;
          ctx.beginPath();
          ctx.moveTo(wx, -10);
          ctx.lineTo(wx + 3, 10);
          ctx.stroke();
        }
      }

      // Head resting on road
      ctx.fillStyle = opt.dog.coatColor;
      ctx.beginPath();
      ctx.arc(20, -2, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = opt.dog.secondaryColor;
      ctx.beginPath();
      ctx.ellipse(30, 1, 8, 5.5, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(36, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Dizzy "X" eye
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(21, -7);
      ctx.lineTo(26, -2);
      ctx.moveTo(26, -7);
      ctx.lineTo(21, -2);
      ctx.stroke();

      // Floppy ear
      ctx.fillStyle = opt.dog.earColor;
      ctx.beginPath();
      ctx.ellipse(13, 3, 5, 9, 0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Downed Status & Emerald Revive Progress Bar
      ctx.save();
      const pct = Math.round(Math.max(0, Math.min(1, opt.reviveProgress)) * 100);
      const barW = 78;
      const bx = opt.x - barW / 2;
      const by = opt.y - 36;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(bx, by, barW, 8);
      ctx.fillStyle = pct > 0 ? '#10B981' : '#EF4444';
      ctx.fillRect(bx, by, barW * Math.max(0.06, opt.reviveProgress), 8);
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, barW, 8);

      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = pct > 0 ? '#6EE7B7' : '#FCA5A5';
      ctx.fillText(
        pct > 0 ? `${opt.label} (${pct}% → +${reviveHp}HP)` : `${opt.label} · 呼救中`,
        opt.x,
        by - 6
      );
      ctx.restore();
      return;
    }

    // Mode === 'reviving': Dismounted Rescuer Dog kneeling on foot using Bandage or Medkit!
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Kneeling torso
    const bob = Math.sin(this.worldTime * 10) * 2.2;
    ctx.fillStyle = opt.dog.coatColor;
    ctx.beginPath();
    ctx.ellipse(-2, -10 + bob * 0.4, 16, 13, 0.25, 0, Math.PI * 2);
    ctx.fill();
    // Kneeling legs
    ctx.strokeStyle = opt.dog.coatColor;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.lineTo(-14, 9);
    ctx.lineTo(-2, 9);
    ctx.stroke();

    // Head leaning forward to tend teammate
    ctx.fillStyle = opt.dog.coatColor;
    ctx.beginPath();
    ctx.arc(8, -24 + bob * 0.4, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = opt.dog.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(18, -21 + bob * 0.4, 7.5, 5, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(24, -22 + bob * 0.4, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(13, -26 + bob * 0.4, 2, 0, Math.PI * 2);
    ctx.fill();

    // Reaching front paw animating bandage / medkit
    const reachX = 22 + Math.sin(this.worldTime * 11) * 4;
    const reachY = -4 + Math.cos(this.worldTime * 11) * 2.5;
    ctx.strokeStyle = opt.dog.coatColor;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(6, -12);
    ctx.lineTo(reachX, reachY);
    ctx.stroke();

    if (opt.tool === 'medkit') {
      // White tactical Medkit box with bold Red Cross
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.roundRect(reachX - 2, reachY - 9, 18, 14, 3);
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(reachX + 5, reachY - 6, 4, 8);
      ctx.fillRect(reachX + 3, reachY - 4, 8, 4);
    } else {
      // White Bandage Gauze Roll + unspooling wrap ribbon
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(reachX + 4, reachY);
      ctx.quadraticCurveTo(reachX + 16, reachY - 7, reachX + 24, reachY + 4);
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(reachX + 3, reachY, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();

    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6EE7B7';
    ctx.fillText(
      `${opt.label} · 已下车(${opt.tool === 'medkit' ? '医疗包' : '绷带'}急救)`,
      opt.x,
      opt.y - 44
    );
    ctx.restore();
  }

  private drawAllyDog(ctx: CanvasRenderingContext2D, ally: AllyDogEntity): void {
    const baseDog = getDogById(ally.dogId);
    const allyProfile: DogProfile = {
      ...baseDog,
      coatColor: ally.hitFlash > 0 ? '#FCA5A5' : baseDog.coatColor,
    };

    // 1. Downed state (0 HP) -> tipped bike + lying flat with bandage progress bar
    if (ally.state === 'downed') {
      this.drawEmptyParkedBike(ctx, ally.bikeParkedX || ally.x - 38, (ally.bikeParkedY || ally.y) + 8, baseDog.bikeColor, true);
      this.drawDismountedDogOnFoot(ctx, {
        x: ally.x,
        y: ally.y,
        dog: allyProfile,
        mode: 'downed',
        reviveProgress: ally.reviveProgress,
        tool: ally.reviveTool,
        label: `${ally.name} · 0 HP 倒地`,
      });
      return;
    }

    // 2. Dismounted Reviving state -> empty bike parked on kickstand + kneeling rescuer with Bandage / Medkit!
    if (ally.state === 'reviving' && ally.dismounted) {
      this.drawEmptyParkedBike(ctx, ally.bikeParkedX || ally.x - 42, ally.bikeParkedY || ally.y - 6, baseDog.bikeColor, false);
      this.drawDismountedDogOnFoot(ctx, {
        x: ally.x,
        y: ally.y,
        dog: allyProfile,
        mode: 'reviving',
        reviveProgress: ally.reviveProgress,
        tool: ally.reviveTool,
        label: ally.name,
      });
      return;
    }

    // 3. Normal Riding & Shooting state
    const allyWeapon = getWeaponById(ally.weaponId);
    this.drawGiantDogBike(ctx, {
      x: ally.x,
      y: ally.y,
      z: 0,
      dog: allyProfile,
      weapon: allyWeapon,
      wheelAngle: ally.wheelAngle,
      pitch: 0,
      lean: 0,
      frontSusp: 0,
      rearSusp: 0,
      recoilX: ally.muzzleFlashTimer > 0 ? -4 : 0,
      muzzleFlash: ally.muzzleFlashTimer > 0,
      shieldActive: false,
      nitroActive: false,
      bleeding: false,
      label: ally.state === 'reviving' ? `${ally.name} · 赶往救援` : ally.name,
      facingLeft: false,
      hpRatio: ally.hp / Math.max(1, ally.maxHp),
    });

    // Emerald allied teammate HP bar
    const barW = 58;
    const bx = ally.x - barW / 2;
    const by = ally.y - 78;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(bx, by, barW, 6);
    ctx.fillStyle = ally.hp < ally.maxHp * 0.35 ? '#F59E0B' : '#10B981';
    ctx.fillRect(bx, by, barW * Math.max(0, ally.hp / ally.maxHp), 6);
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, o: ObstacleEntity): void {
    ctx.save();
    ctx.translate(o.x, o.y);
    if (o.rot) ctx.rotate(o.rot);

    const flash = o.hitFlash > 0;
    if (o.kind === 'truck') {
      // Heavy Tanker / Cargo Truck (Large Vehicle - explodes on impact or 3 shots / 1-shot!)
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(-o.width / 2 + 6, 12, o.width - 12, 12);
      // Cab on left (front facing left)
      ctx.fillStyle = flash ? '#FFFFFF' : '#B91C1C';
      ctx.beginPath();
      ctx.roundRect(-o.width / 2, -o.height / 2 - 4, 46, o.height - 2, 7);
      ctx.fill();
      // Windshield
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(-o.width / 2 + 5, -o.height / 2 + 2, 18, 18);
      // Big Tank/Cargo Trailer
      ctx.fillStyle = flash ? '#FEF08A' : '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(-o.width / 2 + 48, -o.height / 2 - 14, o.width - 50, o.height + 6, 8);
      ctx.fill();
      // Hazard Explosive Red/Amber Stripe
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-o.width / 2 + 50, -6, o.width - 54, 11);
      ctx.fillStyle = '#FACC15';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('易燃大型车', 20, -14);
      // Headlight & Taillight
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-o.width / 2, -6, 6, 12);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(o.width / 2 - 6, -8, 6, 14);
      // 3 Heavy Wheels
      ctx.fillStyle = '#0F172A';
      for (const wx of [-o.width * 0.34, o.width * 0.12, o.width * 0.36]) {
        ctx.beginPath();
        ctx.arc(wx, o.height * 0.38, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (o.kind === 'bus') {
      // Large City Bus (Large Vehicle - explodes on impact or 3 shots / 1-shot!)
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(-o.width / 2 + 6, 12, o.width - 12, 12);
      ctx.fillStyle = flash ? '#FFFFFF' : o.color;
      ctx.beginPath();
      ctx.roundRect(-o.width / 2, -o.height / 2 - 12, o.width, o.height + 4, 9);
      ctx.fill();
      // Roof stripe & AC pods
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-o.width / 2 + 6, -o.height / 2 - 12, o.width - 12, 8);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(-28, -o.height / 2 - 18, 28, 6);
      ctx.fillRect(16, -o.height / 2 - 18, 28, 6);
      // Passenger windows row
      ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
      for (let wx = -o.width / 2 + 12; wx < o.width / 2 - 22; wx += 26) {
        ctx.fillRect(wx, -o.height / 2 + 2, 19, 17);
      }
      // Yellow trim stripe
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-o.width / 2, 2, o.width, 6);
      // Headlight & Taillight
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-o.width / 2, -2, 6, 12);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(o.width / 2 - 6, -2, 6, 12);
      // Wheels
      ctx.fillStyle = '#0F172A';
      for (const wx of [-o.width * 0.32, o.width * 0.32]) {
        ctx.beginPath();
        ctx.arc(wx, o.height * 0.38, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (o.kind === 'car' || o.kind === 'taxi' || o.kind === 'van') {
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-o.width / 2 + 4, 10, o.width - 8, 10);
      // Chassis
      ctx.fillStyle = flash ? '#FFFFFF' : o.color;
      ctx.beginPath();
      ctx.roundRect(-o.width / 2, -o.height / 2 - 6, o.width, o.height, 8);
      ctx.fill();
      // Roof cabin
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(-o.width * 0.25, -o.height / 2 - 14, o.width * 0.5, 14);
      // Headlights / Taillights
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(o.width / 2 - 5, -12, 5, 10);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-o.width / 2, -12, 6, 10);
      // Wheels
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-o.width * 0.3, o.height * 0.35, 9, 0, Math.PI * 2);
      ctx.arc(o.width * 0.3, o.height * 0.35, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.kind === 'crate') {
      ctx.fillStyle = flash ? '#FEF08A' : '#B45309';
      ctx.fillRect(-o.width / 2, -o.height + 12, o.width, o.height);
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 3;
      ctx.strokeRect(-o.width / 2, -o.height + 12, o.width, o.height);
      ctx.beginPath();
      ctx.moveTo(-o.width / 2, -o.height + 12);
      ctx.lineTo(o.width / 2, 12);
      ctx.stroke();
    } else if (o.kind === 'cone') {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(13, 12);
      ctx.lineTo(-13, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-7, -2, 14, 5);
    } else if (o.kind === 'barrier') {
      ctx.fillStyle = flash ? '#FFFFFF' : '#DC2626';
      ctx.fillRect(-o.width / 2, -26, o.width, 22);
      ctx.fillStyle = '#F8FAFC';
      for (let sx = -o.width / 2 + 6; sx < o.width / 2 - 8; sx += 16) {
        ctx.fillRect(sx, -26, 7, 22);
      }
      ctx.fillStyle = '#475569';
      ctx.fillRect(-o.width / 2 + 4, -4, 6, 16);
      ctx.fillRect(o.width / 2 - 10, -4, 6, 16);
    } else if (o.kind === 'ramp') {
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-o.width / 2, 12);
      ctx.lineTo(o.width / 2, 12);
      ctx.lineTo(o.width / 2, -16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (o.kind === 'drone') {
      ctx.fillStyle = flash ? '#FFFFFF' : '#0EA5E9';
      ctx.beginPath();
      ctx.ellipse(0, -24, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(-10, -24, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-26, -36);
      ctx.lineTo(26, -36);
      ctx.stroke();
    } else if (o.kind === 'mailbox') {
      ctx.fillStyle = o.used ? '#475569' : '#15803D';
      ctx.fillRect(-14, -42, 28, 38);
      ctx.beginPath();
      ctx.arc(0, -42, 14, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-9, -34, 18, 4);
      if (!o.used) {
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('投递', 0, -58);
      }
    } else if (o.kind === 'phone_booth') {
      ctx.fillStyle = o.used ? '#475569' : '#B91C1C';
      ctx.fillRect(-18, -56, 36, 56);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      ctx.fillRect(-12, -48, 24, 28);
      if (!o.used) {
        ctx.fillStyle = '#FDE047';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('入侵电话 [E]', 0, -64);
      }
    }

    ctx.restore();
  }

  private drawPickup(ctx: CanvasRenderingContext2D, p: PickupEntity): void {
    const bob = Math.sin(p.bobPhase) * 4;
    ctx.save();
    ctx.translate(p.x, p.y - p.z + bob);

    if (p.kind === 'bone' || p.kind === 'golden_bone') {
      ctx.fillStyle = p.kind === 'golden_bone' ? '#FBBF24' : '#F8FAFC';
      ctx.strokeStyle = p.kind === 'golden_bone' ? '#B45309' : '#475569';
      ctx.lineWidth = 1.6;
      // Dog bone shape
      ctx.fillRect(-10, -4, 20, 8);
      for (const [bx, by] of [[-10, -4], [-10, 4], [10, -4], [10, 4]]) {
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (p.kind === 'medkit') {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-12, -10, 24, 20);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-3, -7, 6, 14);
      ctx.fillRect(-7, -3, 14, 6);
    } else {
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(-11, -9, 22, 18);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-6, -4, 3, 8);
      ctx.fillRect(-1, -4, 3, 8);
      ctx.fillRect(4, -4, 3, 8);
    }

    ctx.restore();
  }

  private drawWeatherOverlay(ctx: CanvasRenderingContext2D): void {
    // Fog / sandstorm veil
    if (this.weather.fogAlpha > 0) {
      ctx.fillStyle = this.weather.fogColor;
      ctx.globalAlpha = this.weather.fogAlpha;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }

    // Weather particles
    for (const d of this.weatherDrops) {
      ctx.save();
      ctx.globalAlpha = d.alpha;
      if (this.weather.particleType === 'rain' || this.weather.particleType === 'storm') {
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + d.vx * 0.025, d.y + d.len);
        ctx.stroke();
      } else if (this.weather.particleType === 'snow') {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.weather.particleType === 'wind' || this.weather.particleType === 'sand') {
        ctx.strokeStyle = this.weather.particleType === 'sand' ? '#FBBF24' : '#E2E8F0';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + 28, d.y + 3);
        ctx.stroke();
      } else if (this.weather.particleType === 'meteor') {
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + 36, d.y - 26);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Thunderstorm lightning flash
    if (this.lightningAlpha > 0) {
      ctx.fillStyle = `rgba(241, 245, 249, ${this.lightningAlpha * 0.55})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private drawSniperScope(ctx: CanvasRenderingContext2D): void {
    const cx = this.pointerActive ? this.mouseX : this.width * 0.65;
    const cy = this.pointerActive ? this.mouseY : this.playerY - 28;
    const radius = Math.min(this.width, this.height) * 0.27;

    ctx.save();
    // Dark tactical vignette outside lens
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.beginPath();
    ctx.rect(0, 0, this.width, this.height);
    ctx.arc(cx, cy, radius, 0, Math.PI * 2, true);
    ctx.fill();

    // Lens border
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Mil-dot crosshairs
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx, cy + radius);
    ctx.stroke();

    // Wind drift & bullet drop helper marker (Sniper Elite inspired!)
    const windOffset = this.weather.windForce * 2.2 * this.difficulty.windMult * Math.sin(this.worldTime * 0.9);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy + windOffset * 0.6 + 6, 5, 0, Math.PI * 2);
    ctx.stroke();

    // Wind readout on scope
    ctx.fillStyle = '#F59E0B';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.fillText(`WIND ${(this.weather.windForce * this.difficulty.windMult).toFixed(1)} m/s`, cx + 12, cy - 12);
    ctx.restore();
  }
}
