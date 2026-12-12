import type {
  DlcBikePartDef,
  DlcBikePartSlot,
  DlcCarDef,
  DlcDogSkinDef,
  DlcHumanRiderSkinDef,
  DlcPackId,
  DlcState,
} from './types';

export const OFFICIAL_DLC_WEBSITE_URL = 'https://dlc.bigdogbike6.official';
export const OFFICIAL_DLC_WEBSITE_ALIASES = [
  'dlc.bigdogbike6.official',
  'https://dlc.bigdogbike6.official',
  'http://dlc.bigdogbike6.official',
  'bigdogbike6.com',
  'www.bigdogbike6.com',
  'https://bigdogbike6.com',
  'bigdog6.official',
  'dlc.bigdog6.cn',
  '大狗骑自行车6官网',
  '官网',
];

export const OFFICIAL_DLC_ACTIVATION_CODE = `// 《大狗骑自行车6》官方免费 DLC 激活代码（全部免费 · 0 骨头）
BIGDOG6_OFFICIAL_DLC.install({
  website: "${OFFICIAL_DLC_WEBSITE_URL}",
  edition: "DELUXE_ALL_FREE_2026",
  packs: ["pack_skins", "pack_cars", "pack_bike_parts", "pack_riders"],
  price: 0,
  token: "BD6-FREE-DLC-2026-ALL"
});`;

export interface DlcPackMeta {
  id: DlcPackId;
  name: string;
  tagline: string;
  version: string;
  sizeLabel: string;
  itemCountLabel: string;
  accent: 'pink' | 'amber' | 'sky' | 'violet';
}

export const DLC_PACKS: DlcPackMeta[] = [
  {
    id: 'pack_skins',
    name: '华彩大狗涂装皮肤包',
    tagline: '樱花和风、赛博霓虹、金龙祥云、星河幻彩、英伦格纹、极光冰晶 6 款精美花样涂装',
    version: 'v6.2.0',
    sizeLabel: '18.4 MB (免费)',
    itemCountLabel: '6 款精美大狗皮肤',
    accent: 'pink',
  },
  {
    id: 'pack_cars',
    name: '极速豪华汽车载具包',
    tagline: '超跑 GT、黄金加长礼宾车、赛博悬浮车、特快邮递装甲车、樱花敞篷车、狂野大脚越野车',
    version: 'v6.2.0',
    sizeLabel: '26.8 MB (免费)',
    itemCountLabel: '6 款炫酷汽车载具',
    accent: 'amber',
  },
  {
    id: 'pack_bike_parts',
    name: '精密自行车组装件工坊包',
    tagline: '自由拼装车架、炫彩轮毂、前叉龙头装饰、碳纤尾翼与彩虹礼花排气管，花样拉满',
    version: 'v6.2.0',
    sizeLabel: '14.2 MB (免费)',
    itemCountLabel: '16 款精密组装件',
    accent: 'sky',
  },
  {
    id: 'pack_riders',
    name: '精美男女车手皮肤典藏包',
    tagline: '收录 4 位精美女车手与 4 位帅气男车手，和风樱花、赛博机甲、星光洛丽塔、龙纹战袍等丰富花样',
    version: 'v6.2.0',
    sizeLabel: '22.6 MB (免费)',
    itemCountLabel: '8 款精美男/女车手',
    accent: 'violet',
  },
];

export const DLC_DOG_SKINS: DlcDogSkinDef[] = [
  {
    id: 'sakura_kimono',
    name: '樱花和风锦缎',
    subtitle: '绯红丝带 + 粉白樱瓣纹样 + 樱花飘落光效',
    pattern: 'sakura',
    primaryColor: '#F472B6',
    secondaryColor: '#FCE7F3',
    accentColor: '#BE185D',
    trailColor: '#F9A8D4',
    badgeText: '和风花样',
  },
  {
    id: 'cyber_neon',
    name: '赛博霓虹机甲',
    subtitle: '电光青紫棱角纹 + 全息护目镜 + 霓虹流光',
    pattern: 'cyber',
    primaryColor: '#06B6D4',
    secondaryColor: '#0F172A',
    accentColor: '#A855F7',
    trailColor: '#22D3EE',
    badgeText: '赛博机甲',
  },
  {
    id: 'royal_dragon',
    name: '金龙祥云锦袍',
    subtitle: '玄黑鎏金云纹 + 龙鳞金边 + 皇家金星拖尾',
    pattern: 'dragon',
    primaryColor: '#1E1B4B',
    secondaryColor: '#F59E0B',
    accentColor: '#EF4444',
    trailColor: '#FDE047',
    badgeText: '鎏金祥云',
  },
  {
    id: 'starry_galaxy',
    name: '星河幻彩流光',
    subtitle: '深空紫蓝星云 + 闪耀星辰点缀 + 银河光晕',
    pattern: 'galaxy',
    primaryColor: '#4F46E5',
    secondaryColor: '#312E81',
    accentColor: '#38BDF8',
    trailColor: '#C084FC',
    badgeText: '星河幻彩',
  },
  {
    id: 'vintage_plaid',
    name: '英伦格纹绅士',
    subtitle: '经典苏格兰红黑格纹披风 + 复古金扣细节',
    pattern: 'plaid',
    primaryColor: '#991B1B',
    secondaryColor: '#FEF3C7',
    accentColor: '#1E293B',
    trailColor: '#F59E0B',
    badgeText: '英伦格纹',
  },
  {
    id: 'ice_crystal',
    name: '极光冰晶战衣',
    subtitle: '冰蓝菱形雪花晶格 + 极光微闪霜雾披风',
    pattern: 'crystal',
    primaryColor: '#38BDF8',
    secondaryColor: '#E0F2FE',
    accentColor: '#0284C7',
    trailColor: '#BAE6FD',
    badgeText: '极光冰晶',
  },
];

export const DLC_CARS: DlcCarDef[] = [
  {
    id: 'retro_sports',
    name: '绯红复古超跑 GT',
    subtitle: '流线赛车宽体 + 双白竞速拉花 + 炽焰双排气管',
    bodyStyle: 'sports',
    bodyColor: '#DC2626',
    trimColor: '#1E293B',
    stripeColor: '#F8FAFC',
    glowColor: '#FB923C',
    speedBonusPct: 12,
    armorBonusHp: 25,
  },
  {
    id: 'golden_limo',
    name: '黄金礼宾加长车',
    subtitle: '奢华香槟金长车身 + 镀铬进气格栅 + 车顶皇冠饰标',
    bodyStyle: 'limo',
    bodyColor: '#D97706',
    trimColor: '#FEF3C7',
    stripeColor: '#FDE047',
    glowColor: '#FACC15',
    speedBonusPct: 8,
    armorBonusHp: 45,
  },
  {
    id: 'cyber_hovercar',
    name: '霓虹赛博悬浮车',
    subtitle: '楔形未来机身 + 青紫霓虹底盘光带 + 反重力光轮',
    bodyStyle: 'hover',
    bodyColor: '#1E1B4B',
    trimColor: '#06B6D4',
    stripeColor: '#C084FC',
    glowColor: '#22D3EE',
    speedBonusPct: 15,
    armorBonusHp: 30,
  },
  {
    id: 'postal_van',
    name: '特快邮递装甲车',
    subtitle: '墨绿鎏金邮车涂装 + 车顶闪烁警灯 + 巨型邮票花纹',
    bodyStyle: 'postal_van',
    bodyColor: '#15803D',
    trimColor: '#FACC15',
    stripeColor: '#FEF9C3',
    glowColor: '#4ADE80',
    speedBonusPct: 9,
    armorBonusHp: 55,
  },
  {
    id: 'sakura_convertible',
    name: '樱花敞篷跑车',
    subtitle: '珠光粉白敞篷轿跑 + 侧身樱花彩绘 + 花瓣疾风尾迹',
    bodyStyle: 'convertible',
    bodyColor: '#F472B6',
    trimColor: '#FFF1F2',
    stripeColor: '#FDE047',
    glowColor: '#F9A8D4',
    speedBonusPct: 13,
    armorBonusHp: 20,
  },
  {
    id: 'offroad_monster',
    name: '狂野大脚越野车',
    subtitle: '巨型越野泥地胎 + 钢制防滚架 + 车顶双探照灯',
    bodyStyle: 'monster',
    bodyColor: '#0F766E',
    trimColor: '#F97316',
    stripeColor: '#FDE047',
    glowColor: '#FB923C',
    speedBonusPct: 10,
    armorBonusHp: 65,
  },
];

export const DLC_BIKE_PARTS: DlcBikePartDef[] = [
  // Frame (车架花样)
  {
    id: 'frame_standard',
    slot: 'frame',
    name: '原厂经典车架',
    subtitle: '经典邮递小黄原装高碳钢车架',
    color: '#F59E0B',
    accentColor: '#FEF3C7',
    style: 'standard',
  },
  {
    id: 'frame_carbon_aero',
    slot: 'frame',
    name: '碳纤维气动竞速架',
    subtitle: '破风流线管型 + 红黑赛车条纹',
    color: '#1E293B',
    accentColor: '#EF4444',
    style: 'aero',
  },
  {
    id: 'frame_gilded_royal',
    slot: 'frame',
    name: '鎏金雕花皇家车架',
    subtitle: '24K 鎏金双梁 + 复古花纹饰板',
    color: '#F59E0B',
    accentColor: '#FEF08A',
    style: 'royal',
  },
  {
    id: 'frame_cyber_prism',
    slot: 'frame',
    name: '赛博霓虹棱镜车架',
    subtitle: '全息发光骨架 + 电光青紫脉冲灯条',
    color: '#06B6D4',
    accentColor: '#A855F7',
    style: 'cyber',
  },
  {
    id: 'frame_sakura_art',
    slot: 'frame',
    name: '樱花彩绘艺匠车架',
    subtitle: '珠光粉白车架 + 手绘和风樱花缠枝纹',
    color: '#F472B6',
    accentColor: '#FFF1F2',
    style: 'sakura',
  },

  // Wheels (轮毂花样)
  {
    id: 'wheels_standard',
    slot: 'wheels',
    name: '原厂钢丝轮毂',
    subtitle: '耐用经典交叉钢丝轮',
    color: '#CBD5E1',
    accentColor: '#F59E0B',
    style: 'standard',
  },
  {
    id: 'wheels_neon_ring',
    slot: 'wheels',
    name: '炫彩霓虹光环轮',
    subtitle: '高速旋转呈现双圈发光电光环',
    color: '#22D3EE',
    accentColor: '#E879F9',
    style: 'neon',
  },
  {
    id: 'wheels_golden_star',
    slot: 'wheels',
    name: '黄金五芒星轮毂',
    subtitle: '奢华锻造金色星形辐条',
    color: '#FACC15',
    accentColor: '#B45309',
    style: 'star',
  },
  {
    id: 'wheels_flame_blade',
    slot: 'wheels',
    name: '炽焰刀锋竞速轮',
    subtitle: '烈焰锯齿轮圈 + 碳纤气动轮罩',
    color: '#EF4444',
    accentColor: '#FDE047',
    style: 'flame',
  },
  {
    id: 'wheels_ice_snowflake',
    slot: 'wheels',
    name: '冰晶雪花镂空轮',
    subtitle: '六角雪花晶格辐条 + 寒冰荧光圈',
    color: '#7DD3FC',
    accentColor: '#FFFFFF',
    style: 'crystal',
  },

  // Front (前叉与车头装饰)
  {
    id: 'front_standard',
    slot: 'front',
    name: '经典邮差藤编信篮',
    subtitle: '塞满急件信封的标志性车篮',
    color: '#92400E',
    accentColor: '#FEF9C3',
    style: 'standard',
  },
  {
    id: 'front_turbo_fork',
    slot: 'front',
    name: '双筒涡轮减震前叉',
    subtitle: '粗壮倒置金色减震 + 赛级碳纤挡泥板',
    color: '#F59E0B',
    accentColor: '#38BDF8',
    style: 'turbo',
  },
  {
    id: 'front_dragon_crest',
    slot: 'front',
    name: '赤金龙首车头饰件',
    subtitle: '威风凛凛的立体金龙车头徽章与红缨',
    color: '#FACC15',
    accentColor: '#DC2626',
    style: 'dragon',
  },
  {
    id: 'front_cyber_visor',
    slot: 'front',
    name: '赛博激光整流罩',
    subtitle: '未来风透明流线导风罩 + 激光定位灯',
    color: '#0EA5E9',
    accentColor: '#C084FC',
    style: 'cyber',
  },

  // Rear (车尾与加速套件)
  {
    id: 'rear_standard',
    slot: 'rear',
    name: '原厂简洁车尾',
    subtitle: '轻便灵巧的标准后货架',
    color: '#64748B',
    accentColor: '#E2E8F0',
    style: 'standard',
  },
  {
    id: 'rear_carbon_wing',
    slot: 'rear',
    name: '碳纤双层GT大尾翼',
    subtitle: '赛车级下压力尾翼 + 红色端板',
    color: '#0F172A',
    accentColor: '#EF4444',
    style: 'wing',
  },
  {
    id: 'rear_twin_nitro',
    slot: 'rear',
    name: '双筒氮气推进喷口',
    subtitle: '持续喷射蓝金离子尾焰的狂暴助推器',
    color: '#38BDF8',
    accentColor: '#F97316',
    style: 'nitro',
  },
  {
    id: 'rear_rainbow_flags',
    slot: 'rear',
    name: '霓虹彩旗与礼花尾灯',
    subtitle: '随风狂舞的精美彩带旗帜 + 炫彩尾灯组',
    color: '#F472B6',
    accentColor: '#FDE047',
    style: 'flags',
  },
];

export const DLC_HUMAN_RIDER_SKINS: DlcHumanRiderSkinDef[] = [
  // 4 款精美女性车手皮肤
  {
    id: 'female_sakura_racer',
    gender: 'female',
    name: '樱花机车少女·小樱',
    title: '和风花瓣竞速少女',
    outfitDescription: '粉白樱花纹赛车夹克 + 飘逸樱粉双马尾 + 蕾丝蝴蝶结头盔 + 樱花披肩',
    skinTone: '#FDE6D8',
    hairColor: '#F472B6',
    hairStyle: 'twintails',
    outfitPrimary: '#FB7185',
    outfitSecondary: '#FFF1F2',
    patternAccent: '#FDE047',
    patternType: 'sakura',
    accessory: 'bow_helmet',
    capeColor: '#F9A8D4',
  },
  {
    id: 'female_cyber_valkyrie',
    gender: 'female',
    name: '霓虹女武神·凌霜',
    title: '未来都市电光女骑手',
    outfitDescription: '紫青霓虹发光紧身机甲衣 + 发光猫耳全息目镜 + 银白高马尾',
    skinTone: '#FCE7DC',
    hairColor: '#E2E8F0',
    hairStyle: 'high_ponytail',
    outfitPrimary: '#312E81',
    outfitSecondary: '#06B6D4',
    patternAccent: '#E879F9',
    patternType: 'neon',
    accessory: 'cat_visor',
    capeColor: '#22D3EE',
  },
  {
    id: 'female_royal_princess',
    gender: 'female',
    name: '星光洛丽塔·星月',
    title: '星河花边礼服车手',
    outfitDescription: '深蓝星河蕾丝洋装花纹 + 鎏金小皇冠 + 璀璨星空丝带披风',
    skinTone: '#FDE8DC',
    hairColor: '#FDE047',
    hairStyle: 'royal_curls',
    outfitPrimary: '#4338CA',
    outfitSecondary: '#E0E7FF',
    patternAccent: '#FACC15',
    patternType: 'stars',
    accessory: 'tiara',
    capeColor: '#818CF8',
  },
  {
    id: 'female_street_queen',
    gender: 'female',
    name: '街头火焰女王·火舞',
    title: '潮流烈焰机车女将',
    outfitDescription: '炽焰拼色街头潮牌夹克 + 酷炫反光墨镜 + 潮流脏辫 + 金色潮链',
    skinTone: '#F1C5A8',
    hairColor: '#991B1B',
    hairStyle: 'braids',
    outfitPrimary: '#EA580C',
    outfitSecondary: '#0F172A',
    patternAccent: '#FACC15',
    patternType: 'flames',
    accessory: 'shades',
  },

  // 4 款精美男性车手皮肤
  {
    id: 'male_cyber_knight',
    gender: 'male',
    name: '赛博幻影骑士·影刃',
    title: '未来夜行战术男骑手',
    outfitDescription: '黑金赛博机能长风衣 + 蓝光战术全息面罩 + 凌厉银色短发',
    skinTone: '#F5D0BC',
    hairColor: '#CBD5E1',
    hairStyle: 'spiky',
    outfitPrimary: '#0F172A',
    outfitSecondary: '#0284C7',
    patternAccent: '#38BDF8',
    patternType: 'neon',
    accessory: 'cyber_mask',
    capeColor: '#0369A1',
  },
  {
    id: 'male_royal_gent',
    gender: 'male',
    name: '英伦格纹绅士·阿瑟',
    title: '复古礼帽格纹男车手',
    outfitDescription: '经典酒红苏格兰格纹燕尾西装 + 黑色高顶礼帽 + 金边单片眼镜 + 红领结',
    skinTone: '#F9D8C4',
    hairColor: '#78350F',
    hairStyle: 'gentleman',
    outfitPrimary: '#7F1D1D',
    outfitSecondary: '#FEF3C7',
    patternAccent: '#F59E0B',
    patternType: 'plaid',
    accessory: 'top_hat',
  },
  {
    id: 'male_dragon_marshal',
    gender: 'male',
    name: '赤焰龙纹战将·赤霄',
    title: '鎏金龙鳞战袍男英雄',
    outfitDescription: '玄黑金龙刺绣战袍 + 烈焰赤红大披风 + 黄金战损护目镜',
    skinTone: '#EFC2A6',
    hairColor: '#1E293B',
    hairStyle: 'warrior',
    outfitPrimary: '#1E1B4B',
    outfitSecondary: '#DC2626',
    patternAccent: '#FACC15',
    patternType: 'dragon',
    accessory: 'dragon_goggles',
    capeColor: '#DC2626',
  },
  {
    id: 'male_street_pilot',
    gender: 'male',
    name: '王牌飞行员·凌风',
    title: '复古空军夹克男骑手',
    outfitDescription: '复古棕皮飞行夹克 + 暖白羊羔绒领 + 飞行员风镜 + 迎风飘扬红白围巾',
    skinTone: '#F3CBB2',
    hairColor: '#451A03',
    hairStyle: 'pilot',
    outfitPrimary: '#92400E',
    outfitSecondary: '#FEF3C7',
    patternAccent: '#EF4444',
    patternType: 'stripes',
    accessory: 'pilot_scarf',
    capeColor: '#EF4444',
  },
];

export const DEFAULT_DLC_STATE: DlcState = {
  codeUnlocked: false,
  installedPacks: [],
  equippedDogSkinId: null,
  equippedVehicleType: 'bike',
  equippedCarId: null,
  equippedBikeParts: {
    frame: 'frame_standard',
    wheels: 'wheels_standard',
    front: 'front_standard',
    rear: 'rear_standard',
  },
  equippedRiderSkinId: null,
  companionMiniDog: true,
  lastInstalledAt: 0,
};

export function normalizeDlcState(raw: Partial<DlcState> | null | undefined): DlcState {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_DLC_STATE);
  const validPackIds = new Set<DlcPackId>(['pack_skins', 'pack_cars', 'pack_bike_parts', 'pack_riders']);
  const installedPacks = Array.isArray(raw.installedPacks)
    ? Array.from(new Set(raw.installedPacks.filter((p): p is DlcPackId => validPackIds.has(p as DlcPackId))))
    : [];

  return {
    codeUnlocked: Boolean(raw.codeUnlocked) || installedPacks.length > 0,
    installedPacks,
    equippedDogSkinId: typeof raw.equippedDogSkinId === 'string' ? raw.equippedDogSkinId : null,
    equippedVehicleType: raw.equippedVehicleType === 'car' ? 'car' : 'bike',
    equippedCarId: typeof raw.equippedCarId === 'string' ? raw.equippedCarId : null,
    equippedBikeParts: {
      frame: raw.equippedBikeParts?.frame || 'frame_standard',
      wheels: raw.equippedBikeParts?.wheels || 'wheels_standard',
      front: raw.equippedBikeParts?.front || 'front_standard',
      rear: raw.equippedBikeParts?.rear || 'rear_standard',
    },
    equippedRiderSkinId: typeof raw.equippedRiderSkinId === 'string' ? raw.equippedRiderSkinId : null,
    companionMiniDog: raw.companionMiniDog !== false,
    lastInstalledAt: typeof raw.lastInstalledAt === 'number' && Number.isFinite(raw.lastInstalledAt) ? raw.lastInstalledAt : 0,
  };
}

export function isOfficialDlcWebsite(input: string): boolean {
  const normalized = input.trim().toLowerCase().replace(/\/+$/, '');
  if (!normalized) return false;
  if (OFFICIAL_DLC_WEBSITE_ALIASES.some((alias) => alias.toLowerCase() === normalized)) {
    return true;
  }
  return (
    normalized.includes('bigdogbike6') ||
    normalized.includes('bigdog6') ||
    normalized.includes('大狗骑自行车6')
  );
}

export function validateDlcActivationCode(input: string): { valid: boolean; reason: string } {
  const text = input.trim();
  if (!text) {
    return { valid: false, reason: '请先在官网设置中复制免费 DLC 代码，再粘贴到上方代码框中。' };
  }
  const upper = text.toUpperCase();
  const hasSignature =
    upper.includes('BIGDOG6_OFFICIAL_DLC') ||
    upper.includes('BD6-FREE-DLC-2026-ALL') ||
    upper.includes('DELUXE_ALL_FREE_2026') ||
    (upper.includes('DLC') && upper.includes('BIGDOG'));

  if (!hasSignature) {
    return {
      valid: false,
      reason: '代码校验未通过：请确认已完整复制官网设置中的《大狗骑自行车6》官方免费 DLC 代码。',
    };
  }
  return {
    valid: true,
    reason: '官方免费 DLC 代码验证成功！全部 4 套免费扩展包（皮肤、汽车、自行车组装件、精美男女车手皮肤）已解锁，可立即安装！',
  };
}

export function getDlcDogSkinById(id: string | null | undefined): DlcDogSkinDef | null {
  if (!id) return null;
  return DLC_DOG_SKINS.find((s) => s.id === id) || null;
}

export function getDlcCarById(id: string | null | undefined): DlcCarDef | null {
  if (!id) return null;
  return DLC_CARS.find((c) => c.id === id) || null;
}

export function getDlcBikePartById(slot: DlcBikePartSlot, id: string | null | undefined): DlcBikePartDef {
  return (
    DLC_BIKE_PARTS.find((p) => p.slot === slot && p.id === id) ||
    DLC_BIKE_PARTS.find((p) => p.slot === slot)!
  );
}

export function getDlcRiderSkinById(id: string | null | undefined): DlcHumanRiderSkinDef | null {
  if (!id) return null;
  return DLC_HUMAN_RIDER_SKINS.find((r) => r.id === id) || null;
}
