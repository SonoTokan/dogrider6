export type GameMode =
  | 'singleplayer'
  | 'survival'
  | 'multiplayer'
  | 'coop'
  | 'axis_invasion';

export type AxisFaction = 'allied_defender' | 'axis_invader';

export type DifficultyId =
  | 'tutorial'
  | 'easy'
  | 'novice'
  | 'initiate'
  | 'cyclist'
  | 'veteran'
  | 'master'
  | 'realistic'
  | 'realistic_demon';

export type WeatherId =
  | 'sunny'
  | 'rain'
  | 'thunderstorm'
  | 'snow'
  | 'typhoon'
  | 'fog'
  | 'sandstorm'
  | 'sunset'
  | 'midnight'
  | 'meteor_bones';

export type WeaponClass = 'pistol' | 'smg' | 'rifle';

export type TalismanType = 'dog_exp' | 'pistol' | 'smg' | 'rifle';

export type AppView =
  | 'home'
  | 'dogs'
  | 'armory'
  | 'talismans'
  | 'lan'
  | 'settings'
  | 'playing';

export type FpsLimitOption = 24 | 30 | 45 | 60 | 75 | 90 | 120 | 144 | 240 | 0; // 0 = Unlimited

export interface WeaponGrades {
  damage: number;    // 1 - 100
  fireRate: number;  // 1 - 100
  mobility: number;  // 1 - 100
  control: number;   // 1 - 100
  recoil: number;    // 1 - 100 (higher = better recoil control / less kick)
}

export interface WeaponDef {
  id: string;
  name: string;
  enName: string;
  weaponClass: WeaponClass;
  cost: number; // Cheapest is strictly 100 Bones
  tierLabel: string;
  description: string;
  grades: WeaponGrades;
  overallGrade: number; // Strictly monotonic with cost
  // Derived gameplay physics parameters
  damageValue: number;
  rpm: number;
  magSize: number;
  reloadSec: number;
  bulletSpeed: number;
  recoilKick: number;      // Physics impulse backward/upward
  spreadAngle: number;     // Radians
  mobilityFactor: number;  // Bike speed multiplier
  penetration: number;     // Obstacles/armor pierce count
  isAuto: boolean;
  color: string;
  barrelLength: number;
}

export interface DogSkill {
  name: string;
  enName: string;
  description: string;
  cooldownSec: number;
  durationSec: number;
  kind:
    | 'postal_overdrive'
    | 'riot_barrier'
    | 'frost_drift'
    | 'eagle_deadeye'
    | 'behemoth_slam'
    | 'med_airdrop'
    | 'jager_ping'
    | 'nitro_rocket';
}

export interface DogProfile {
  id: string;
  name: string;
  enName: string;
  title: string;
  breed: string;
  age: string;
  heightMeters: number;
  weightKg: number;
  bikeModel: string;
  personality: string;
  favoriteTreat: string;
  barkStyle: string;
  intro: string;
  passiveName: string;
  passiveDesc: string;
  skill: DogSkill;
  cost: number; // 0 for 邮递小黄
  portraitUrl?: string;
  coatColor: string;
  secondaryColor: string;
  earColor: string;
  bikeColor: string;
  accessory: 'postal_cap' | 'riot_helmet' | 'snow_goggles' | 'sniper_hood' | 'war_collar' | 'medic_cap' | 'axis_cap' | 'turbo_visor';
  stats: {
    speed: number;      // 1-100
    armor: number;      // 1-100
    agility: number;    // 1-100
    stamina: number;    // 1-100
    firepower: number;  // 1-100
  };
}

export interface TalismanDef {
  id: TalismanType;
  name: string;
  enName: string;
  description: string;
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
  accentColor: string;
  perLevelSummary: (level: number) => string[];
}

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  enName: string;
  tagline: string;
  speedMult: number;
  trafficDensity: number;
  enemyHpMult: number;
  enemyDamageMult: number;
  enemyAccuracy: number;
  playerHpMult: number;
  recoilMult: number;
  windMult: number;
  boneMult: number;
  xpMult: number;
  targetDistanceMeters: number; // Finish line distance: farther at higher difficulty
  minimalHud: boolean;
  isTutorial?: boolean;
  dangerColor: string;
}

export interface WeatherDef {
  id: WeatherId;
  name: string;
  enName: string;
  description: string;
  skyTop: string;
  skyBottom: string;
  roadTint: string;
  fogAlpha: number;
  fogColor: string;
  friction: number;        // 1.0 = dry asphalt, 0.55 = icy snow
  windForce: number;       // Lateral push on bike & bullet deflection
  gravityMult: number;     // 1.0 normal, 0.82 meteor low-grav
  visibilityMult: number;  // 1.0 clear, 0.52 dense fog
  headlightsOn: boolean;
  particleType: 'none' | 'rain' | 'storm' | 'snow' | 'wind' | 'fog' | 'sand' | 'meteor';
  bonusBoneChance: number;
}

export type MilitaryRankCategory = '士兵' | '士官' | '尉官' | '校官' | '将官' | '元帅';

export interface MilitaryRankDef {
  level: number; // 1 - 18
  id: string;
  name: string;
  enName: string;
  category: MilitaryRankCategory;
  costBones: number; // 0 for Lv.1, then 1,000 up to 1,500,000,000 (千到亿)
  damageBonusPct: number;
  boneBonusPct: number;
  hpBonus: number;
  skillCdrPct: number;
  insigniaColor: string;
  stars: number;
  bars: number;
  motto: string;
}

export type AchievementCategory =
  | 'axis_invasion'
  | 'singleplayer'
  | 'coop'
  | 'multiplayer'
  | 'milestone';

export interface AchievementDef {
  id: string;
  category: AchievementCategory;
  title: string;
  description: string;
  rewardBones: number;
  funnyVoiceLine?: string;
}

export interface TopNotificationItem {
  uid: string;
  kind: 'achievement' | 'milestone' | 'takeover';
  categoryLabel: string;
  title: string;
  subtitle: string;
  rewardBones?: number;
  accent: 'amber' | 'red' | 'sky' | 'emerald';
  createdAt: number;
  durationMs: number;
}

export interface BikeUpgrades {
  tiresLevel: number;      // Improves grip & weather handling
  suspensionLevel: number; // Improves jump height & landing stability
  brakesLevel: number;     // Improves deceleration & control
  bellTone: 'classic' | 'brass' | 'airhorn' | 'postal';
}

export interface SettingsState {
  language: string;
  fpsLimit: FpsLimitOption;
  autoMatchHardwareFps: boolean;
  particleQuality: 'low' | 'medium' | 'high';
  screenShake: boolean;
  masterVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  funnyVoiceEnabled: boolean;
  voiceVolume: number;
  showPhysicsTelemetry: boolean;
  friendlyFire: boolean;
}

export interface HardwareInfo {
  cpuCores: number;
  memoryGb: number | null;
  gpuRenderer: string;
  measuredHz: number;
  tier: 'low' | 'mid' | 'high' | 'ultra';
  recommendedFps: FpsLimitOption;
  summary: string;
}

export type DlcPackId = 'pack_skins' | 'pack_cars' | 'pack_bike_parts' | 'pack_riders';

export type DlcBikePartSlot = 'frame' | 'wheels' | 'front' | 'rear';

export interface DlcDogSkinDef {
  id: string;
  name: string;
  subtitle: string;
  pattern: 'sakura' | 'cyber' | 'dragon' | 'galaxy' | 'plaid' | 'crystal';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  trailColor: string;
  badgeText: string;
}

export interface DlcCarDef {
  id: string;
  name: string;
  subtitle: string;
  bodyStyle: 'sports' | 'limo' | 'hover' | 'postal_van' | 'convertible' | 'monster';
  bodyColor: string;
  trimColor: string;
  stripeColor: string;
  glowColor: string;
  speedBonusPct: number;
  armorBonusHp: number;
}

export interface DlcBikePartDef {
  id: string;
  slot: DlcBikePartSlot;
  name: string;
  subtitle: string;
  color: string;
  accentColor: string;
  style: string;
}

export interface DlcHumanRiderSkinDef {
  id: string;
  gender: 'female' | 'male';
  name: string;
  title: string;
  outfitDescription: string;
  skinTone: string;
  hairColor: string;
  hairStyle: 'twintails' | 'high_ponytail' | 'royal_curls' | 'braids' | 'spiky' | 'gentleman' | 'warrior' | 'pilot';
  outfitPrimary: string;
  outfitSecondary: string;
  patternAccent: string;
  patternType: 'sakura' | 'neon' | 'stars' | 'flames' | 'plaid' | 'dragon' | 'stripes';
  accessory: 'bow_helmet' | 'cat_visor' | 'tiara' | 'shades' | 'cyber_mask' | 'top_hat' | 'dragon_goggles' | 'pilot_scarf';
  capeColor?: string;
}

export interface DlcState {
  codeUnlocked: boolean;
  installedPacks: DlcPackId[];
  equippedDogSkinId: string | null;
  equippedVehicleType: 'bike' | 'car';
  equippedCarId: string | null;
  equippedBikeParts: Record<DlcBikePartSlot, string>;
  equippedRiderSkinId: string | null; // null = classic giant dog; string = male/female human rider skin!
  companionMiniDog: boolean; // Keep cute mini 邮递小黄 riding along when using male/female skin
  lastInstalledAt: number;
}

export interface SaveData {
  bones: number;
  totalBonesEarned: number;
  totalDistanceMeters: number;
  totalShotsFired: number;
  totalInvasionKills: number;
  totalDeliveries: number;
  bestScoreByMode: Record<GameMode, number>;
  unlockedDogs: string[];
  selectedDogId: string;
  dogXp: Record<string, number>;
  unlockedWeapons: string[];
  equippedWeaponId: string;
  talismanLevels: Record<TalismanType, number>;
  bikeUpgrades: BikeUpgrades;
  claimedAchievements: string[];
  unlockedAchievements: string[];
  militaryRankLevel: number;
  playerName: string;
  recentRuns: RunSummary[];
  dlc: DlcState;
  updatedAt: number;
}

export interface MatchPrefs {
  selectedMode: GameMode;
  selectedDifficulty: DifficultyId;
  selectedWeather: WeatherId;
  axisFaction: AxisFaction;
}

export interface LanPlayerState {
  id: string;
  name: string;
  dogId: string;
  weaponId: string;
  faction: AxisFaction;
  ready: boolean;
  x: number;
  laneY: number;
  z: number;
  speed: number;
  hp: number;
  maxHp: number;
  score: number;
  bleeding: boolean;
  alive: boolean;
  downed?: boolean;
  dismounted?: boolean;
  revivingAlly?: boolean;
  reviveTool?: 'bandage' | 'medkit';
  lastUpdated: number;
}

export interface LanRoomSummary {
  code: string;
  name: string;
  hostId: string;
  hostName: string;
  mode: GameMode;
  difficulty: DifficultyId;
  weather: WeatherId;
  status: 'lobby' | 'playing';
  playerCount: number;
  maxPlayers: number;
  players: LanPlayerState[];
}

export interface LanChatMessage {
  id: string;
  sender: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface RunSummary {
  mode: GameMode;
  difficulty: DifficultyId;
  weather: WeatherId;
  dogId: string;
  weaponId?: string;
  axisFaction?: AxisFaction;
  score: number;
  distanceMeters: number;
  targetDistanceMeters: number;
  bonesEarned: number;
  xpEarned: number;
  deliveries: number;
  targetsHit: number;
  invasionKills: number;
  headshots: number;
  survivedSec: number;
  victory: boolean;
  reason: string;
  hitAlliedHuangSquad?: boolean;
  alliedHuangHits?: number;
  axisProtagonistTakeover?: boolean;
  axisVictoryQuote?: string;
  completedAt?: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  speedKmh: number;
  distanceMeters: number;
  targetDistanceMeters: number;
  remainingMeters: number;
  progressPct: number;
  score: number;
  runBones: number;
  combo: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  skillActiveSec: number;
  deliveries: number;
  wave: number;
  fps: number;
  frameTimeMs: number;
  fpsLagWarning: boolean;
  bleedingStacks: number;
  scoped: boolean;
  windSpeedMs: number;
  suspensionCompression: number;
  pitchDeg: number;
  airborne: boolean;
  invasionAlert: string | null;
  invaderName: string | null;
  invaderDistanceM: number | null;
  invaderHp: number | null;
  invaderMaxHp: number | null;
  invaderBleeding: boolean;
  phoneAvailable: boolean;
  phoneCooldownSec: number;
  bulletCamText: string | null;
  tutorialStep: string | null;
  militaryRankLevel: number;
  militaryRankName: string;
  liveMultiplayerUnpausable: boolean;
  realHumanCount: number;
  friendlyFireEnabled: boolean;
  friendlyFireDmg: number;
  reviveHpAmount: number;
  allyTotalCount: number;
  allyDownedCount: number;
  allyRevivingCount: number;
  playerDowned: boolean;
  playerReviveProgress: number;
  alive: boolean;
  paused: boolean;
}

export type FeedbackCategory = 'bug' | 'suggestion' | 'dlc_wish' | 'balance' | 'praise';

export type FeedbackChannelId = 'official_channel' | 'wechat' | 'qq' | 'custom_link';

export interface FeedbackDispatchStatus {
  channel: FeedbackChannelId;
  label: string;
  mode: 'webhook_sent' | 'dev_inbox_captured' | 'ready_to_share' | 'webhook_error';
  detail: string;
}

export interface FeedbackRecord {
  id: string;
  createdAt: number;
  playerName: string;
  category: FeedbackCategory;
  title: string;
  content: string;
  contact: string;
  channels: FeedbackChannelId[];
  customLink: string;
  gameContext: {
    mode: string;
    difficulty: string;
    weather: string;
    dogName: string;
    weaponName: string;
    militaryRank: string;
    dlcInstalledCount: number;
  };
  dispatches: FeedbackDispatchStatus[];
}

