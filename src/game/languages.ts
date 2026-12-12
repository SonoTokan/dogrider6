export interface LanguageEntry {
  code: string;
  nativeName: string;
  englishName: string;
  region: 'east_asia' | 'southeast_asia' | 'south_asia' | 'europe' | 'americas' | 'middle_east_africa' | 'oceania';
  commonOnHome?: boolean;
  rtl?: boolean;
}

// Exactly 6 common languages shown on the Main Page; all 66 world languages available in Settings
export const WORLD_LANGUAGES: LanguageEntry[] = [
  // East Asia
  { code: 'zh-CN', nativeName: '简体中文', englishName: 'Chinese (Simplified)', region: 'east_asia', commonOnHome: true },
  { code: 'zh-TW', nativeName: '繁體中文', englishName: 'Chinese (Traditional)', region: 'east_asia', commonOnHome: true },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', region: 'east_asia', commonOnHome: true },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean', region: 'east_asia', commonOnHome: true },
  { code: 'mn', nativeName: 'Монгол хэл', englishName: 'Mongolian', region: 'east_asia' },
  { code: 'bo', nativeName: 'བོད་ཡིག', englishName: 'Tibetan', region: 'east_asia' },
  { code: 'yue', nativeName: '粵語', englishName: 'Cantonese', region: 'east_asia' },

  // Europe
  { code: 'en', nativeName: 'English', englishName: 'English', region: 'europe', commonOnHome: true },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', region: 'europe', commonOnHome: true },
  { code: 'fr', nativeName: 'Français', englishName: 'French', region: 'europe' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', region: 'europe' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian', region: 'europe' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', region: 'europe' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian', region: 'europe' },
  { code: 'uk', nativeName: 'Українська', englishName: 'Ukrainian', region: 'europe' },
  { code: 'pl', nativeName: 'Polski', englishName: 'Polish', region: 'europe' },
  { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch', region: 'europe' },
  { code: 'sv', nativeName: 'Svenska', englishName: 'Swedish', region: 'europe' },
  { code: 'no', nativeName: 'Norsk', englishName: 'Norwegian', region: 'europe' },
  { code: 'da', nativeName: 'Dansk', englishName: 'Danish', region: 'europe' },
  { code: 'fi', nativeName: 'Suomi', englishName: 'Finnish', region: 'europe' },
  { code: 'is', nativeName: 'Íslenska', englishName: 'Icelandic', region: 'europe' },
  { code: 'cs', nativeName: 'Čeština', englishName: 'Czech', region: 'europe' },
  { code: 'sk', nativeName: 'Slovenčina', englishName: 'Slovak', region: 'europe' },
  { code: 'hu', nativeName: 'Magyar', englishName: 'Hungarian', region: 'europe' },
  { code: 'ro', nativeName: 'Română', englishName: 'Romanian', region: 'europe' },
  { code: 'bg', nativeName: 'Български', englishName: 'Bulgarian', region: 'europe' },
  { code: 'el', nativeName: 'Ελληνικά', englishName: 'Greek', region: 'europe' },
  { code: 'hr', nativeName: 'Hrvatski', englishName: 'Croatian', region: 'europe' },
  { code: 'sr', nativeName: 'Српски', englishName: 'Serbian', region: 'europe' },
  { code: 'sl', nativeName: 'Slovenščina', englishName: 'Slovenian', region: 'europe' },
  { code: 'lt', nativeName: 'Lietuvių', englishName: 'Lithuanian', region: 'europe' },
  { code: 'lv', nativeName: 'Latviešu', englishName: 'Latvian', region: 'europe' },
  { code: 'et', nativeName: 'Eesti', englishName: 'Estonian', region: 'europe' },
  { code: 'ga', nativeName: 'Gaeilge', englishName: 'Irish', region: 'europe' },
  { code: 'cy', nativeName: 'Cymraeg', englishName: 'Welsh', region: 'europe' },
  { code: 'ca', nativeName: 'Català', englishName: 'Catalan', region: 'europe' },
  { code: 'eu', nativeName: 'Euskara', englishName: 'Basque', region: 'europe' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', region: 'europe' },
  { code: 'ka', nativeName: 'ქართული', englishName: 'Georgian', region: 'europe' },
  { code: 'hy', nativeName: 'Հայերեն', englishName: 'Armenian', region: 'europe' },

  // Southeast Asia
  { code: 'vi', nativeName: 'Tiếng Việt', englishName: 'Vietnamese', region: 'southeast_asia' },
  { code: 'th', nativeName: 'ไทย', englishName: 'Thai', region: 'southeast_asia' },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', region: 'southeast_asia' },
  { code: 'ms', nativeName: 'Bahasa Melayu', englishName: 'Malay', region: 'southeast_asia' },
  { code: 'tl', nativeName: 'Tagalog', englishName: 'Filipino / Tagalog', region: 'southeast_asia' },
  { code: 'my', nativeName: 'မြန်မာဘာသာ', englishName: 'Burmese', region: 'southeast_asia' },
  { code: 'km', nativeName: 'ភាសាខ្មែរ', englishName: 'Khmer', region: 'southeast_asia' },
  { code: 'lo', nativeName: 'ພາສາລາວ', englishName: 'Lao', region: 'southeast_asia' },

  // South Asia
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', region: 'south_asia' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', region: 'south_asia' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', region: 'south_asia', rtl: true },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', region: 'south_asia' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', region: 'south_asia' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', region: 'south_asia' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', region: 'south_asia' },
  { code: 'ne', nativeName: 'नेपाली', englishName: 'Nepali', region: 'south_asia' },
  { code: 'si', nativeName: 'සිංහල', englishName: 'Sinhala', region: 'south_asia' },

  // Middle East & Africa
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', region: 'middle_east_africa', rtl: true },
  { code: 'fa', nativeName: 'فارسی', englishName: 'Persian', region: 'middle_east_africa', rtl: true },
  { code: 'he', nativeName: 'עברית', englishName: 'Hebrew', region: 'middle_east_africa', rtl: true },
  { code: 'sw', nativeName: 'Kiswahili', englishName: 'Swahili', region: 'middle_east_africa' },
  { code: 'am', nativeName: 'አማርኛ', englishName: 'Amharic', region: 'middle_east_africa' },
  { code: 'zu', nativeName: 'isiZulu', englishName: 'Zulu', region: 'middle_east_africa' },
  { code: 'af', nativeName: 'Afrikaans', englishName: 'Afrikaans', region: 'middle_east_africa' },
  { code: 'yo', nativeName: 'Yorùbá', englishName: 'Yoruba', region: 'middle_east_africa' },
  { code: 'ha', nativeName: 'Hausa', englishName: 'Hausa', region: 'middle_east_africa' },

  // Americas
  { code: 'pt-BR', nativeName: 'Português (Brasil)', englishName: 'Portuguese (Brazil)', region: 'americas' },
  { code: 'es-MX', nativeName: 'Español (México)', englishName: 'Spanish (Mexico)', region: 'americas' },
  { code: 'fr-CA', nativeName: 'Français (Canada)', englishName: 'French (Canada)', region: 'americas' },
  { code: 'qu', nativeName: 'Runasimi', englishName: 'Quechua', region: 'americas' },
  { code: 'gn', nativeName: 'Avañe’ẽ', englishName: 'Guarani', region: 'americas' },

  // Oceania
  { code: 'mi', nativeName: 'Te Reo Māori', englishName: 'Māori', region: 'oceania' },
  { code: 'sm', nativeName: 'Gagana Sāmoa', englishName: 'Samoan', region: 'oceania' },
  { code: 'haw', nativeName: 'ʻŌlelo Hawaiʻi', englishName: 'Hawaiian', region: 'oceania' },
];

export const HOME_COMMON_LANGUAGES = WORLD_LANGUAGES.filter((l) => l.commonOnHome);

export interface UiStrings {
  gameTitle: string;
  subtitle: string;
  navHome: string;
  navDogs: string;
  navArmory: string;
  navTalismans: string;
  navLan: string;
  navSettings: string;
  startRide: string;
  bones: string;
  modeSelect: string;
  difficultySelect: string;
  weatherControlTitle: string;
  weatherOnlyHomeNote: string;
  homeLanguageLabel: string;
  moreLanguagesInSettings: string;
  modeSingleplayer: string;
  modeSurvival: string;
  modeMultiplayer: string;
  modeCoop: string;
  modeAxisInvasion: string;
  axisRoleDefender: string;
  axisRoleInvader: string;
  axisBleedNote: string;
  armoryTitle: string;
  armoryPriceRule: string;
  buy: string;
  equip: string;
  equipped: string;
  unlock: string;
  upgrade: string;
  maxed: string;
  statDamage: string;
  statFireRate: string;
  statMobility: string;
  statControl: string;
  statRecoil: string;
  overallGrade: string;
  talismanTitle: string;
  dogsTitle: string;
  lanTitle: string;
  settingsTitle: string;
  fpsSectionTitle: string;
  worldLangSectionTitle: string;
  searchLanguage: string;
  audioSectionTitle: string;
  controlsGuide: string;
  fieldArmory: string;
  resume: string;
  restart: string;
  exitToHome: string;
  spaceFireHint: string;
  achievementsTitle: string;
  garageTitle: string;
}

const ZH_CN: UiStrings = {
  gameTitle: '大狗骑自行车6',
  subtitle: '主角邮递小黄都市狂飙 · 真实物理 · 狙击精英式轴心国入侵 · 局域网联机',
  navHome: '主页面',
  navDogs: '狗狗图鉴',
  navArmory: '军械库',
  navTalismans: '符文工坊',
  navLan: '局域网联机',
  navSettings: '设置',
  startRide: '开始疯狂骑行',
  bones: '骨头',
  modeSelect: '选择游玩模式',
  difficultySelect: '难度等级（9 档全阶梯）',
  weatherControlTitle: '趣味天气控制台（仅主页面可调节）',
  weatherOnlyHomeNote: '提示：天气仅限在主页面自由切换，会实时改变路面摩擦力、风偏弹道、能见度与重力物理。',
  homeLanguageLabel: '常用语言',
  moreLanguagesInSettings: '前往设置切换全世界 75 种语言',
  modeSingleplayer: '单人模式',
  modeSurvival: '生存模式',
  modeMultiplayer: '多人模式',
  modeCoop: '合作模式',
  modeAxisInvasion: '轴心国入侵',
  axisRoleDefender: '盟军骑手（邮递小黄防卫）',
  axisRoleInvader: '轴心国入侵者（狙击猎犬）',
  axisBleedNote: '专属机制：仅在“轴心国入侵”中开枪击中敌狗狗会触发真实流血、路面血迹与流血持续掉血。',
  armoryTitle: '全模式通用军械库',
  armoryPriceRule: '最低 100 骨头起售 · 骨头价格越低性能等级越低，涵盖伤害 / 射速 / 机动性 / 控制性 / 后坐力五大性能等级',
  buy: '购买',
  equip: '装备',
  equipped: '已装备',
  unlock: '解锁',
  upgrade: '升级',
  maxed: '已满级',
  statDamage: '伤害',
  statFireRate: '射速',
  statMobility: '机动性',
  statControl: '控制性',
  statRecoil: '后坐力',
  overallGrade: '综合性能等级',
  talismanTitle: '狗狗与枪械符文工坊',
  dogsTitle: '巨型骑士狗狗全图鉴',
  lanTitle: '局域网实时联机大厅',
  settingsTitle: '系统设置与硬件帧率调优',
  fpsSectionTitle: '帧率上限与现实硬件配置检测',
  worldLangSectionTitle: '全世界语言中心（75 种语言）',
  searchLanguage: '搜索全世界任意语言（中文 / English / 原生名称）...',
  audioSectionTitle: '音效与车铃声学引擎',
  controlsGuide: '操控键位说明',
  fieldArmory: '战地商店 (B)',
  resume: '继续骑行',
  restart: '重新开始',
  exitToHome: '返回主页面',
  spaceFireHint: '按空格键放枪 · W/S 变道 · A/D 加减速 · Shift/↑ 跳跃 · E 技能/电话亭 · F/右键 狙击镜',
  achievementsTitle: '城市骑行成就勋章',
  garageTitle: '重型自行车物理改装库',
};

const ZH_TW: UiStrings = {
  ...ZH_CN,
  gameTitle: '大狗騎自行車6',
  subtitle: '主角郵遞小黃都市狂飆 · 真實物理 · 狙擊菁英式軸心國入侵 · 區域網路連線',
  navHome: '主頁面',
  navDogs: '狗狗圖鑑',
  navArmory: '軍械庫',
  navTalismans: '符文工坊',
  navLan: '區域網連線',
  navSettings: '設定',
  startRide: '開始瘋狂騎行',
  bones: '骨頭',
  modeSelect: '選擇遊玩模式',
  difficultySelect: '難度等級（9 檔全階梯）',
  weatherControlTitle: '趣味天氣控制台（僅主頁面可調節）',
  weatherOnlyHomeNote: '提示：天氣僅限在主頁面自由切換，會即時改變路面摩擦力、風偏彈道與重力物理。',
  homeLanguageLabel: '常用語言',
  moreLanguagesInSettings: '前往設定切換全世界 75 種語言',
  modeSingleplayer: '單人模式',
  modeSurvival: '生存模式',
  modeMultiplayer: '多人模式',
  modeCoop: '合作模式',
  modeAxisInvasion: '軸心國入侵',
  armoryTitle: '全模式通用軍械庫',
  buy: '購買',
  equip: '裝備',
  equipped: '已裝備',
  unlock: '解鎖',
  upgrade: '升級',
  maxed: '已滿級',
  statDamage: '傷害',
  statFireRate: '射速',
  statMobility: '機動性',
  statControl: '控制性',
  statRecoil: '後座力',
  overallGrade: '綜合性能等級',
  talismanTitle: '狗狗與槍械符文工坊',
  dogsTitle: '巨型騎士狗狗全圖鑑',
  lanTitle: '區域網路即時連線大廳',
  settingsTitle: '系統設定與硬體幀率調優',
  fpsSectionTitle: '幀率上限與現實硬體配置檢測',
  worldLangSectionTitle: '全世界語言中心（75 種語言）',
  searchLanguage: '搜尋全世界任意語言...',
  audioSectionTitle: '音效與車鈴聲學引擎',
  controlsGuide: '操控鍵位說明',
  fieldArmory: '戰地商店 (B)',
  resume: '繼續騎行',
  restart: '重新開始',
  exitToHome: '返回主頁面',
  achievementsTitle: '城市騎行成就勳章',
  garageTitle: '重型自行車物理改裝庫',
};

const EN: UiStrings = {
  gameTitle: 'Big Dog Cycling 6',
  subtitle: 'Postal Huang Urban Chaos · Real Bike Physics · Sniper Elite Axis Invasion · LAN Co-op',
  navHome: 'Home',
  navDogs: 'Dog Roster',
  navArmory: 'Armory',
  navTalismans: 'Talismans',
  navLan: 'LAN Lobby',
  navSettings: 'Settings',
  startRide: 'Start Wild Ride',
  bones: 'Bones',
  modeSelect: 'Select Game Mode',
  difficultySelect: 'Difficulty Tier (9 Levels)',
  weatherControlTitle: 'Dynamic Weather Control (Main Page Only)',
  weatherOnlyHomeNote: 'Weather can only be changed here on the Main Page and directly alters road grip, crosswind ballistics, visibility, and gravity.',
  homeLanguageLabel: 'Common Languages',
  moreLanguagesInSettings: 'Open Settings for 75 World Languages',
  modeSingleplayer: 'Singleplayer',
  modeSurvival: 'Survival',
  modeMultiplayer: 'Multiplayer',
  modeCoop: 'Co-op',
  modeAxisInvasion: 'Axis Invasion',
  axisRoleDefender: 'Allied Cyclist (Postal Huang)',
  axisRoleInvader: 'Axis Invader (Jäger Hound)',
  axisBleedNote: 'Exclusive Rule: Shooting enemy dogs causes bleeding, road blood trails & bleed DoT ONLY in Axis Invasion mode.',
  armoryTitle: 'Universal Weapon Armory',
  armoryPriceRule: 'Starts at 100 Bones · Lower Bone price = lower performance across Damage, Fire Rate, Mobility, Control & Recoil',
  buy: 'Buy',
  equip: 'Equip',
  equipped: 'Equipped',
  unlock: 'Unlock',
  upgrade: 'Upgrade',
  maxed: 'Maxed',
  statDamage: 'Damage',
  statFireRate: 'Fire Rate',
  statMobility: 'Mobility',
  statControl: 'Control',
  statRecoil: 'Recoil',
  overallGrade: 'Overall Rating',
  talismanTitle: 'Dog & Weapon Talisman Workshop',
  dogsTitle: 'Giant Cyclist Dog Dossier',
  lanTitle: 'LAN & Real-Time Multiplayer Hub',
  settingsTitle: 'Settings & Hardware FPS Tuning',
  fpsSectionTitle: 'Frame Rate Cap & Real Hardware Detection',
  worldLangSectionTitle: 'Global Languages (75 World Languages)',
  searchLanguage: 'Search any language worldwide...',
  audioSectionTitle: 'Audio & Bicycle Bell Synthesizer',
  controlsGuide: 'Controls & Keybindings',
  fieldArmory: 'Field Armory (B)',
  resume: 'Resume Ride',
  restart: 'Restart',
  exitToHome: 'Back to Home',
  spaceFireHint: 'SPACE: Fire Gun · W/S: Lane · A/D: Speed/Wheelie · Shift/Up: Jump · E: Skill/Phone · F/RMB: Scope',
  achievementsTitle: 'City Cycling Achievements',
  garageTitle: 'Heavy Bicycle Physics Garage',
};

const JA: UiStrings = {
  ...EN,
  gameTitle: 'デカ犬チャリ暴走6',
  subtitle: '主人公・配達キイロの都市疾走 · リアル物理 · 枢軸国侵攻モード · LANマルチ',
  navHome: 'ホーム',
  navDogs: '犬図鑑',
  navArmory: '武器庫',
  navTalismans: '護符工房',
  navLan: 'LAN対戦',
  navSettings: '設定',
  startRide: '暴走スタート',
  bones: 'ボーン',
  modeSelect: 'ゲームモード選択',
  difficultySelect: '難易度（全9段階）',
  weatherControlTitle: '天候システム（メイン画面専用）',
  weatherOnlyHomeNote: '天候はメイン画面でのみ変更でき、路面摩擦・横風弾道・視界・重力にリアルタイム影響します。',
  homeLanguageLabel: 'よく使う言語',
  moreLanguagesInSettings: '設定で世界75言語に切り替え',
  modeSingleplayer: 'シングル',
  modeSurvival: 'サバイバル',
  modeMultiplayer: 'マルチ対戦',
  modeCoop: '協力プレイ',
  modeAxisInvasion: '枢軸国侵攻',
  buy: '購入',
  equip: '装備',
  equipped: '装備中',
  unlock: '解放',
  upgrade: '強化',
  maxed: '最大',
  statDamage: '威力',
  statFireRate: '連射速度',
  statMobility: '機動力',
  statControl: '制御性',
  statRecoil: '反動制御',
  overallGrade: '総合性能',
  talismanTitle: '犬＆銃器の護符強化',
  dogsTitle: '巨大サイクリスト犬図鑑',
  lanTitle: 'LANリアルタイム対戦ロビー',
  settingsTitle: 'システム設定・フレームレート調整',
  fpsSectionTitle: 'フレームレート上限＆PC性能検出',
  worldLangSectionTitle: '世界の言語（全75言語）',
  searchLanguage: '言語を検索...',
  resume: '再開',
  restart: 'リスタート',
  exitToHome: 'ホームへ戻る',
  fieldArmory: '戦場ショップ (B)',
};

const KO: UiStrings = {
  ...EN,
  gameTitle: '대형견 자전거 질주 6',
  subtitle: '주인공 우편 노랑이 도시 질주 · 리얼 물리 · 추축국 침공 모드 · LAN 멀티',
  navHome: '홈',
  navDogs: '강아지 도감',
  navArmory: '무기고',
  navTalismans: '부적 공방',
  navLan: 'LAN 멀티',
  navSettings: '설정',
  startRide: '질주 시작',
  bones: '뼈다귀',
  modeSelect: '게임 모드 선택',
  difficultySelect: '난이도 선택 (9단계)',
  weatherControlTitle: '날씨 제어 (메인 화면 전용)',
  weatherOnlyHomeNote: '날씨는 메인 화면에서만 조절 가능하며 노면 마찰, 풍향 탄도, 시야와 중력에 영향을 줍니다.',
  homeLanguageLabel: '주요 언어',
  moreLanguagesInSettings: '설정에서 전 세계 75개 언어 선택',
  modeSingleplayer: '싱글 플레이',
  modeSurvival: '서바이벌',
  modeMultiplayer: '멀티플레이',
  modeCoop: '협동 모드',
  modeAxisInvasion: '추축국 침공',
  buy: '구매',
  equip: '장착',
  equipped: '장착됨',
  unlock: '잠금 해제',
  upgrade: '업그레이드',
  maxed: '최대 레벨',
  statDamage: '피해량',
  statFireRate: '연사력',
  statMobility: '기동성',
  statControl: '제어력',
  statRecoil: '반동 제어',
  overallGrade: '종합 성능',
  talismanTitle: '강아지 및 총기 부적 강화',
  dogsTitle: '거대 라이더 강아지 도감',
  lanTitle: 'LAN 실시간 멀티플레이 로비',
  settingsTitle: '환경 설정 및 프레임 최적화',
  fpsSectionTitle: 'FPS 제한 및 하드웨어 사양 감지',
  worldLangSectionTitle: '전 세계 언어 선택 (75개 언어)',
  searchLanguage: '언어 검색...',
  resume: '계속하기',
  restart: '다시 시작',
  exitToHome: '메인으로',
  fieldArmory: '전장 상점 (B)',
};

const ES: UiStrings = {
  ...EN,
  gameTitle: 'Perro Gigante en Bici 6',
  subtitle: 'Postal Amarillo en la Ciudad · Física Real · Invasión del Eje · Multijugador LAN',
  navHome: 'Inicio',
  navDogs: 'Perros',
  navArmory: 'Armería',
  navTalismans: 'Talismanes',
  navLan: 'Sala LAN',
  navSettings: 'Ajustes',
  startRide: 'Empezar Carrera',
  bones: 'Huesos',
  modeSelect: 'Seleccionar Modo',
  difficultySelect: 'Dificultad (9 Niveles)',
  weatherControlTitle: 'Control de Clima (Solo Página Principal)',
  homeLanguageLabel: 'Idiomas Comunes',
  moreLanguagesInSettings: 'Abre Ajustes para 75 idiomas del mundo',
  modeSingleplayer: 'Un Jugador',
  modeSurvival: 'Supervivencia',
  modeMultiplayer: 'Multijugador',
  modeCoop: 'Cooperativo',
  modeAxisInvasion: 'Invasión del Eje',
  buy: 'Comprar',
  equip: 'Equipar',
  equipped: 'Equipado',
  unlock: 'Desbloquear',
  upgrade: 'Mejorar',
  statDamage: 'Daño',
  statFireRate: 'Cadencia',
  statMobility: 'Movilidad',
  statControl: 'Control',
  statRecoil: 'Retroceso',
  settingsTitle: 'Ajustes y Optimización de FPS',
  worldLangSectionTitle: 'Idiomas del Mundo (75 Idiomas)',
  resume: 'Reanudar',
  restart: 'Reiniciar',
  exitToHome: 'Volver al Inicio',
};

const FR: UiStrings = {
  ...EN,
  gameTitle: 'Gros Chien à Vélo 6',
  navHome: 'Accueil',
  navDogs: 'Chiens',
  navArmory: 'Armurerie',
  navTalismans: 'Talismans',
  navLan: 'Réseau LAN',
  navSettings: 'Paramètres',
  startRide: 'Démarrer la Course',
  bones: 'Os',
  modeSingleplayer: 'Solo',
  modeSurvival: 'Survie',
  modeMultiplayer: 'Multijoueur',
  modeCoop: 'Coopération',
  modeAxisInvasion: 'Invasion de l’Axe',
  buy: 'Acheter',
  equip: 'Équiper',
  equipped: 'Équipé',
  upgrade: 'Améliorer',
  statDamage: 'Dégâts',
  statFireRate: 'Cadence',
  statMobility: 'Mobilité',
  statControl: 'Contrôle',
  statRecoil: 'Recul',
  settingsTitle: 'Paramètres & Fréquence FPS',
  worldLangSectionTitle: 'Langues du Monde (75 Langues)',
};

const DE: UiStrings = {
  ...EN,
  gameTitle: 'Riesenhund Radrennen 6',
  navHome: 'Startseite',
  navDogs: 'Hunde',
  navArmory: 'Waffenkammer',
  navTalismans: 'Talismane',
  navLan: 'LAN-Lobby',
  navSettings: 'Einstellungen',
  startRide: 'Fahrt Starten',
  bones: 'Knochen',
  modeSingleplayer: 'Einzelspieler',
  modeSurvival: 'Überleben',
  modeMultiplayer: 'Mehrspieler',
  modeCoop: 'Koop',
  modeAxisInvasion: 'Achsen-Invasion',
  buy: 'Kaufen',
  equip: 'Ausrüsten',
  equipped: 'Ausgerüstet',
  upgrade: 'Verbessern',
  statDamage: 'Schaden',
  statFireRate: 'Feuerrate',
  statMobility: 'Mobilität',
  statControl: 'Kontrolle',
  statRecoil: 'Rückstoß',
  settingsTitle: 'Einstellungen & FPS-Optimierung',
  worldLangSectionTitle: 'Weltsprachen (75 Sprachen)',
};

const RU: UiStrings = {
  ...EN,
  gameTitle: 'Большой Пёс на Велосипеде 6',
  navHome: 'Главная',
  navDogs: 'Собаки',
  navArmory: 'Арсенал',
  navTalismans: 'Талисманы',
  navLan: 'Сеть LAN',
  navSettings: 'Настройки',
  startRide: 'Начать Заезд',
  bones: 'Кости',
  modeSingleplayer: 'Одиночный',
  modeSurvival: 'Выживание',
  modeMultiplayer: 'Мультиплеер',
  modeCoop: 'Кооператив',
  modeAxisInvasion: 'Вторжение Оси',
  buy: 'Купить',
  equip: 'Экипировать',
  equipped: 'Экипировано',
  upgrade: 'Улучшить',
  statDamage: 'Урон',
  statFireRate: 'Скорострельность',
  statMobility: 'Мобильность',
  statControl: 'Контроль',
  statRecoil: 'Отдача',
  settingsTitle: 'Настройки и Оптимизация FPS',
  worldLangSectionTitle: 'Языки Мира (75 Языков)',
};

const AR: UiStrings = {
  ...EN,
  gameTitle: 'الكلب العملاق على الدراجة 6',
  navHome: 'الرئيسية',
  navDogs: 'الكلاب',
  navArmory: 'الأسلحة',
  navTalismans: 'التعاويذ',
  navLan: 'شبكة LAN',
  navSettings: 'الإعدادات',
  startRide: 'ابدأ القيادة',
  bones: 'عظام',
  modeSingleplayer: 'فردي',
  modeSurvival: 'البقاء',
  modeMultiplayer: 'متعدد اللاعبين',
  modeCoop: 'تعاوني',
  modeAxisInvasion: 'غزو المحور',
  buy: 'شراء',
  equip: 'تجهيز',
  equipped: 'مجهز',
  upgrade: 'ترقية',
  settingsTitle: 'الإعدادات وضبط الإطارات FPS',
  worldLangSectionTitle: 'لغات العالم (75 لغة)',
};

const PT: UiStrings = {
  ...EN,
  gameTitle: 'Cachorrão de Bicicleta 6',
  navHome: 'Início',
  navDogs: 'Cães',
  navArmory: 'Arsenal',
  navTalismans: 'Talismãs',
  navLan: 'Sala LAN',
  navSettings: 'Configurações',
  startRide: 'Iniciar Pedalada',
  bones: 'Ossos',
  modeAxisInvasion: 'Invasão do Eixo',
  buy: 'Comprar',
  equip: 'Equipar',
  upgrade: 'Melhorar',
};

const IT: UiStrings = {
  ...EN,
  gameTitle: 'Cane Gigante in Bici 6',
  navHome: 'Home',
  navDogs: 'Cani',
  navArmory: 'Armeria',
  navTalismans: 'Talismani',
  navLan: 'Lobby LAN',
  navSettings: 'Impostazioni',
  startRide: 'Inizia Corsa',
  bones: 'Ossa',
  modeAxisInvasion: 'Invasione dell’Asse',
};

const VI: UiStrings = {
  ...EN,
  gameTitle: 'Chó Khổng Lồ Đạp Xe 6',
  navHome: 'Trang chủ',
  navDogs: 'Hồ sơ Chó',
  navArmory: 'Kho vũ khí',
  navTalismans: 'Bùa chú',
  navLan: 'Mạng LAN',
  navSettings: 'Cài đặt',
  startRide: 'Bắt đầu đạp xe',
  bones: 'Xương',
  modeAxisInvasion: 'Xâm Lược Phe Trục',
};

const TH: UiStrings = {
  ...EN,
  gameTitle: 'หมายักษ์ปั่นจักรยาน 6',
  navHome: 'หน้าหลัก',
  navDogs: 'ทำเนียบสุนัข',
  navArmory: 'คลังอาวุธ',
  navTalismans: 'ยันต์เสริมพลัง',
  navLan: 'ห้อง LAN',
  navSettings: 'ตั้งค่า',
  startRide: 'เริ่มปั่นสุดมันส์',
  bones: 'กระดูก',
};

const HI: UiStrings = {
  ...EN,
  gameTitle: 'बड़ा कुत्ता साइकिल रेस 6',
  navHome: 'मुख्य पृष्ठ',
  navDogs: 'डॉग रोस्टर',
  navArmory: 'शस्त्रागार',
  navTalismans: 'तावीज़',
  navLan: 'LAN लॉबी',
  navSettings: 'सेटिंग्स',
  startRide: 'सवारी शुरू करें',
  bones: 'हड्डियाँ',
};

const TR: UiStrings = {
  ...EN,
  gameTitle: 'Dev Köpek Bisiklet 6',
  navHome: 'Ana Sayfa',
  navDogs: 'Köpekler',
  navArmory: 'Cephanelik',
  navTalismans: 'Tılsımlar',
  navLan: 'LAN Lobisi',
  navSettings: 'Ayarlar',
  startRide: 'Sürüşe Başla',
  bones: 'Kemik',
};

const DICTIONARIES: Record<string, UiStrings> = {
  'zh-CN': ZH_CN,
  'zh-TW': ZH_TW,
  yue: ZH_TW,
  en: EN,
  ja: JA,
  ko: KO,
  es: ES,
  'es-MX': ES,
  fr: FR,
  'fr-CA': FR,
  de: DE,
  ru: RU,
  uk: RU,
  ar: AR,
  fa: AR,
  ur: AR,
  pt: PT,
  'pt-BR': PT,
  it: IT,
  vi: VI,
  th: TH,
  hi: HI,
  tr: TR,
};

export function getUiStrings(langCode: string): UiStrings {
  if (DICTIONARIES[langCode]) return DICTIONARIES[langCode];
  const entry = WORLD_LANGUAGES.find((l) => l.code === langCode);
  if (!entry) return ZH_CN;
  // For other world languages, adapt EN base with native language indicator in subtitle
  return {
    ...EN,
    subtitle: `${entry.nativeName} (${entry.englishName}) · ${EN.subtitle}`,
  };
}

export function getLanguageEntry(langCode: string): LanguageEntry {
  return WORLD_LANGUAGES.find((l) => l.code === langCode) || WORLD_LANGUAGES[0];
}
