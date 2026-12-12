import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import { audioEngine } from './game/audio';
import {
  ACHIEVEMENT_CATEGORY_LABELS,
  DEFAULT_MATCH_PREFS,
  DEFAULT_SAVE,
  getAchievementById,
  getNextMilitaryRank,
  getTalismanUpgradeCost,
} from './game/data';
import { detectHardwareProfile } from './game/hardware';
import { getLanguageEntry, getUiStrings } from './game/languages';
import {
  flushBundleOnUnload,
  hydrateFromAsyncStores,
  loadLocalBundleSync,
  persistBundleEverywhere,
  persistLocalBundleSync,
  type FullGameBundle,
} from './game/storage';
import { funnyVoice } from './game/voice';
import type {
  AppView,
  AxisFaction,
  BikeUpgrades,
  DifficultyId,
  DlcPackId,
  DlcState,
  DogProfile,
  GameMode,
  HardwareInfo,
  LanRoomSummary,
  MatchPrefs,
  RunSummary,
  SaveData,
  SettingsState,
  TalismanDef,
  TopNotificationItem,
  WeaponDef,
  WeatherId,
} from './game/types';
import { ArmoryView } from './components/ArmoryView';
import { DlcCenterModal, type DlcModalTab } from './components/DlcCenterModal';
import { DogsView } from './components/DogsView';
import { FeedbackModal, type FeedbackModalTab } from './components/FeedbackModal';
import { FloatingNotifications } from './components/FloatingNotifications';
import { GameCanvas } from './components/GameCanvas';
import { HomeView } from './components/HomeView';
import { LanLobbyView } from './components/LanLobbyView';
import { ScorecardModal } from './components/ScorecardModal';
import { SettingsView } from './components/SettingsView';
import { TalismansView, type WorkshopTab } from './components/TalismansView';
import { UpdateAnnouncementModal } from './components/UpdateAnnouncementModal';

export default function App() {
  const initialBundleRef = useRef<FullGameBundle | null>(null);
  if (!initialBundleRef.current) {
    initialBundleRef.current = loadLocalBundleSync();
  }

  const [view, setView] = useState<AppView>('home');
  const [workshopTab, setWorkshopTab] = useState<WorkshopTab>('talismans');
  const [save, setSave] = useState<SaveData>(() => initialBundleRef.current!.save);
  const [settings, setSettings] = useState<SettingsState>(() => initialBundleRef.current!.settings);
  const [matchPrefs, setMatchPrefs] = useState<MatchPrefs>(() => initialBundleRef.current!.matchPrefs);
  const [hardware, setHardware] = useState<HardwareInfo | null>(null);
  const [isLanMatch, setIsLanMatch] = useState(false);
  const [notifications, setNotifications] = useState<TopNotificationItem[]>([]);
  const [scorecardState, setScorecardState] = useState<{ open: boolean; run: RunSummary | null }>({
    open: false,
    run: null,
  });
  const [showUpdatePopup, setShowUpdatePopup] = useState(true);
  const [dlcModal, setDlcModal] = useState<{ open: boolean; tab: DlcModalTab }>({
    open: false,
    tab: 'official_site',
  });
  const [feedbackModal, setFeedbackModal] = useState<{ open: boolean; tab: FeedbackModalTab }>({
    open: false,
    tab: 'submit',
  });

  // Guard so initial boot never overwrites server/IDB progress before hydration finishes
  const hydratedRef = useRef(false);
  const latestBundleRef = useRef<FullGameBundle>(initialBundleRef.current);
  const saveDebounceRef = useRef<number | null>(null);
  const notifTimersRef = useRef<Map<string, number>>(new Map());

  const selectedMode = matchPrefs.selectedMode;
  const selectedDifficulty = matchPrefs.selectedDifficulty;
  const selectedWeather = matchPrefs.selectedWeather;
  const axisFaction = matchPrefs.axisFaction;

  const strings = useMemo(() => getUiStrings(settings.language), [settings.language]);
  const langEntry = useMemo(() => getLanguageEntry(settings.language), [settings.language]);

  const touchTimestamp = () => Date.now();

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData | null) => {
    setSave((prev) => {
      const next = updater(prev);
      if (!next || next === prev) return prev;
      const stamped: SaveData = { ...next, updatedAt: Math.max(Date.now(), (prev.updatedAt || 0) + 1) };
      const bundle: FullGameBundle = {
        save: stamped,
        settings: latestBundleRef.current.settings,
        matchPrefs: latestBundleRef.current.matchPrefs,
        updatedAt: stamped.updatedAt,
      };
      latestBundleRef.current = bundle;
      persistLocalBundleSync(bundle);
      return stamped;
    });
  }, []);

  const updateMatchPrefs = useCallback((patch: Partial<MatchPrefs>) => {
    setMatchPrefs((prev) => {
      const next = { ...prev, ...patch };
      const ts = Math.max(Date.now(), (latestBundleRef.current.updatedAt || 0) + 1);
      const stampedSave = { ...latestBundleRef.current.save, updatedAt: ts };
      const bundle: FullGameBundle = {
        save: stampedSave,
        settings: latestBundleRef.current.settings,
        matchPrefs: next,
        updatedAt: ts,
      };
      latestBundleRef.current = bundle;
      persistLocalBundleSync(bundle);
      setSave((s) => ({ ...s, updatedAt: ts }));
      return next;
    });
  }, []);

  // Hydrate from IndexedDB & Express Server (/api/save) on boot so refresh NEVER loses data
  useEffect(() => {
    let active = true;
    void hydrateFromAsyncStores(latestBundleRef.current).then((best) => {
      if (!active) return;
      if (best.updatedAt > latestBundleRef.current.updatedAt) {
        latestBundleRef.current = best;
        setSave(best.save);
        setSettings(best.settings);
        setMatchPrefs(best.matchPrefs);
      } else if (latestBundleRef.current.updatedAt > 0) {
        // Sync newer local save up to server immediately
        void persistBundleEverywhere(latestBundleRef.current, false);
      }
      hydratedRef.current = true;
    });

    const handleFlush = () => {
      if (!hydratedRef.current && latestBundleRef.current.updatedAt <= 0) return;
      flushBundleOnUnload(latestBundleRef.current);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') handleFlush();
    };

    window.addEventListener('pagehide', handleFlush);
    window.addEventListener('beforeunload', handleFlush);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.removeEventListener('pagehide', handleFlush);
      window.removeEventListener('beforeunload', handleFlush);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Persist save + settings + matchPrefs to localStorage, IndexedDB, and Server /api/save
  useEffect(() => {
    audioEngine.syncSettings(settings);
    funnyVoice.syncSettings(settings);
    document.documentElement.dir = langEntry.rtl ? 'rtl' : 'ltr';

    const updatedAt = Math.max(save.updatedAt || 0, latestBundleRef.current.updatedAt || 0);
    const bundle: FullGameBundle = {
      save: { ...save, updatedAt },
      settings,
      matchPrefs,
      updatedAt,
    };
    latestBundleRef.current = bundle;

    if (updatedAt > 0) {
      persistLocalBundleSync(bundle);
    }

    if (!hydratedRef.current || updatedAt <= 0) return;

    if (saveDebounceRef.current !== null) {
      window.clearTimeout(saveDebounceRef.current);
    }
    saveDebounceRef.current = window.setTimeout(() => {
      saveDebounceRef.current = null;
      void persistBundleEverywhere(latestBundleRef.current, false);
    }, 180);

    return () => {
      if (saveDebounceRef.current !== null) {
        window.clearTimeout(saveDebounceRef.current);
        saveDebounceRef.current = null;
      }
    };
  }, [save, settings, matchPrefs, langEntry.rtl]);

  // Detect real computer hardware & auto-tune safe FPS on boot
  useEffect(() => {
    let active = true;
    void detectHardwareProfile().then((info) => {
      if (!active) return;
      setHardware(info);
      setSettings((prev) =>
        prev.autoMatchHardwareFps ? { ...prev, fpsLimit: info.recommendedFps } : prev
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const dismissNotification = useCallback((uid: string) => {
    const t = notifTimersRef.current.get(uid);
    if (t !== undefined) {
      window.clearTimeout(t);
      notifTimersRef.current.delete(uid);
    }
    setNotifications((prev) => prev.filter((item) => item.uid !== uid));
  }, []);

  const pushTopNotification = useCallback(
    (payload: Omit<TopNotificationItem, 'uid' | 'createdAt' | 'durationMs'> & { durationMs?: number }) => {
      const uid = `n_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const durationMs = payload.durationMs ?? 4800;
      const item: TopNotificationItem = {
        ...payload,
        uid,
        createdAt: Date.now(),
        durationMs,
      };
      setNotifications((prev) => [item, ...prev].slice(0, 5));
      const timerId = window.setTimeout(() => {
        notifTimersRef.current.delete(uid);
        setNotifications((prev) => prev.filter((n) => n.uid !== uid));
      }, durationMs);
      notifTimersRef.current.set(uid, timerId);
    },
    []
  );

  const notifyAchievementUnlocked = useCallback(
    (achId: string, speakVoice = true) => {
      const def = getAchievementById(achId);
      if (!def) return;
      const accent: TopNotificationItem['accent'] =
        def.category === 'axis_invasion'
          ? 'red'
          : def.category === 'coop'
          ? 'emerald'
          : def.category === 'multiplayer'
          ? 'sky'
          : 'amber';
      pushTopNotification({
        kind: achId === 'axis_real_protagonist' ? 'takeover' : 'achievement',
        categoryLabel: `解锁${ACHIEVEMENT_CATEGORY_LABELS[def.category]}`,
        title: def.title,
        subtitle: def.description,
        rewardBones: def.rewardBones,
        accent,
        durationMs: achId === 'axis_real_protagonist' ? 6200 : 5000,
      });
      audioEngine.playMailDelivery();
      if (speakVoice && achId !== 'axis_real_protagonist') {
        funnyVoice.speak({
          speaker: '成就搞笑播报员',
          line: def.funnyVoiceLine || `叮咚！恭喜解锁新成就：${def.title}！快去领骨头吧汪！`,
          tone: def.category === 'axis_invasion' ? 'axis_villain' : 'achievement',
          cooldownKey: `ach_${achId}`,
          cooldownMs: 3000,
        });
      }
    },
    [pushTopNotification]
  );

  const unlockAchievement = useCallback(
    (id: string, speakVoice = true) => {
      const current = latestBundleRef.current.save;
      if (current.unlockedAchievements.includes(id)) return;
      updateSave((prev) =>
        prev.unlockedAchievements.includes(id)
          ? null
          : { ...prev, unlockedAchievements: [...prev.unlockedAchievements, id] }
      );
      notifyAchievementUnlocked(id, speakVoice);
    },
    [updateSave, notifyAchievementUnlocked]
  );

  const handleUpdateSettings = useCallback((patch: Partial<SettingsState>) => {
    const ts = Math.max(touchTimestamp(), (latestBundleRef.current.updatedAt || 0) + 1);
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      const stampedSave = { ...latestBundleRef.current.save, updatedAt: ts };
      const bundle: FullGameBundle = {
        save: stampedSave,
        settings: next,
        matchPrefs: latestBundleRef.current.matchPrefs,
        updatedAt: ts,
      };
      latestBundleRef.current = bundle;
      persistLocalBundleSync(bundle);
      return next;
    });
    setSave((prev) => ({ ...prev, updatedAt: ts }));
  }, []);

  const handleBonesGained = useCallback(
    (delta: number) => {
      updateSave((prev) => ({
        ...prev,
        bones: prev.bones + delta,
        totalBonesEarned: prev.totalBonesEarned + delta,
      }));
    },
    [updateSave]
  );

  const handleBuyWeapon = useCallback(
    (weapon: WeaponDef) => {
      const current = latestBundleRef.current.save;
      if (current.unlockedWeapons.includes(weapon.id) || current.bones < weapon.cost) return;
      const unlockedFirstGun = !current.unlockedAchievements.includes('first_gun');
      updateSave((prev) => {
        if (prev.unlockedWeapons.includes(weapon.id) || prev.bones < weapon.cost) return null;
        const nextAchievements = prev.unlockedAchievements.includes('first_gun')
          ? prev.unlockedAchievements
          : [...prev.unlockedAchievements, 'first_gun'];
        return {
          ...prev,
          bones: prev.bones - weapon.cost,
          unlockedWeapons: [...prev.unlockedWeapons, weapon.id],
          equippedWeaponId: weapon.id,
          unlockedAchievements: nextAchievements,
        };
      });
      audioEngine.playReload();
      if (unlockedFirstGun) {
        notifyAchievementUnlocked('first_gun', true);
      }
    },
    [updateSave, notifyAchievementUnlocked]
  );

  const handleEquipWeapon = useCallback(
    (weaponId: string) => {
      updateSave((prev) =>
        prev.unlockedWeapons.includes(weaponId) ? { ...prev, equippedWeaponId: weaponId } : null
      );
    },
    [updateSave]
  );

  const handleUnlockDog = useCallback(
    (dog: DogProfile) => {
      updateSave((prev) => {
        if (prev.unlockedDogs.includes(dog.id) || prev.bones < dog.cost) return null;
        return {
          ...prev,
          bones: prev.bones - dog.cost,
          unlockedDogs: [...prev.unlockedDogs, dog.id],
          selectedDogId: dog.id,
        };
      });
      audioEngine.playDogBark(1.0);
    },
    [updateSave]
  );

  const handleSelectDog = useCallback(
    (dogId: string) => {
      updateSave((prev) => (prev.unlockedDogs.includes(dogId) ? { ...prev, selectedDogId: dogId } : null));
    },
    [updateSave]
  );

  const handleUpgradeTalisman = useCallback(
    (tal: TalismanDef) => {
      const current = latestBundleRef.current.save;
      const curLv = current.talismanLevels[tal.id] || 1;
      if (curLv >= tal.maxLevel) return;
      const curCost = getTalismanUpgradeCost(tal, curLv);
      if (current.bones < curCost) return;
      const unlockedTalismanAch =
        curLv + 1 >= 5 && !current.unlockedAchievements.includes('talisman_adept');

      updateSave((prev) => {
        const currentLv = prev.talismanLevels[tal.id] || 1;
        if (currentLv >= tal.maxLevel) return null;
        const cost = getTalismanUpgradeCost(tal, currentLv);
        if (prev.bones < cost) return null;
        const nextLv = currentLv + 1;
        const nextAch =
          nextLv >= 5 && !prev.unlockedAchievements.includes('talisman_adept')
            ? [...prev.unlockedAchievements, 'talisman_adept']
            : prev.unlockedAchievements;
        return {
          ...prev,
          bones: prev.bones - cost,
          talismanLevels: {
            ...prev.talismanLevels,
            [tal.id]: nextLv,
          },
          unlockedAchievements: nextAch,
        };
      });
      audioEngine.playBonePickup();
      if (unlockedTalismanAch) {
        notifyAchievementUnlocked('talisman_adept', true);
      }
    },
    [updateSave, notifyAchievementUnlocked]
  );

  const handlePromoteRank = useCallback(() => {
    const current = latestBundleRef.current.save;
    const nextRank = getNextMilitaryRank(current.militaryRankLevel);
    if (!nextRank || current.bones < nextRank.costBones) return;

    updateSave((prev) => {
      const nr = getNextMilitaryRank(prev.militaryRankLevel);
      if (!nr || prev.bones < nr.costBones) return null;
      return {
        ...prev,
        bones: prev.bones - nr.costBones,
        militaryRankLevel: nr.level,
      };
    });
    audioEngine.playMailDelivery();
    pushTopNotification({
      kind: 'milestone',
      categoryLabel: '铁骑军阶晋升',
      title: `晋升为 Lv.${nextRank.level} ${nextRank.name}！`,
      subtitle: '全武器伤害、骨头收益、生命上限与技能冷却缩减已同步生效',
      accent: 'amber',
      durationMs: 5000,
    });
    funnyVoice.speak({
      speaker: '军阶授勋司仪',
      line: `恭喜晋升${nextRank.name}！全体大狗敬礼汪汪汪！`,
      tone: 'victory',
      interrupt: true,
    });
  }, [updateSave, pushTopNotification]);

  const handleOpenMilitaryRanks = useCallback(() => {
    setWorkshopTab('ranks');
    setView('talismans');
  }, []);

  const handleUpgradeBike = useCallback(
    (part: 'tiresLevel' | 'suspensionLevel' | 'brakesLevel') => {
      updateSave((prev) => {
        const cur = prev.bikeUpgrades[part];
        if (cur >= 8) return null;
        const base = part === 'tiresLevel' ? 120 : part === 'suspensionLevel' ? 140 : 130;
        const cost = base * cur;
        if (prev.bones < cost) return null;
        return {
          ...prev,
          bones: prev.bones - cost,
          bikeUpgrades: {
            ...prev.bikeUpgrades,
            [part]: cur + 1,
          },
        };
      });
      audioEngine.playMailDelivery();
    },
    [updateSave]
  );

  const handleChangeBellTone = useCallback(
    (tone: BikeUpgrades['bellTone']) => {
      updateSave((prev) => ({
        ...prev,
        bikeUpgrades: { ...prev.bikeUpgrades, bellTone: tone },
      }));
    },
    [updateSave]
  );

  const handleClaimAchievement = useCallback(
    (achId: string, reward: number) => {
      updateSave((prev) => {
        if (!prev.unlockedAchievements.includes(achId) || prev.claimedAchievements.includes(achId)) {
          return null;
        }
        return {
          ...prev,
          bones: prev.bones + reward,
          totalBonesEarned: prev.totalBonesEarned + reward,
          claimedAchievements: [...prev.claimedAchievements, achId],
        };
      });
      audioEngine.playMailDelivery();
    },
    [updateSave]
  );

  const handleRunFinished = useCallback(
    (summary: RunSummary) => {
      const current = latestBundleRef.current.save;
      const existing = new Set(current.unlockedAchievements);
      const newlyUnlocked: string[] = [];
      const checkUnlock = (id: string) => {
        if (!existing.has(id)) {
          existing.add(id);
          newlyUnlocked.push(id);
        }
      };

      // Singleplayer achievements
      checkUnlock('first_ride');
      if (summary.mode === 'singleplayer' && summary.victory) checkUnlock('solo_finish_line');
      if (summary.mode === 'singleplayer' && summary.invasionKills >= 2) checkUnlock('solo_rival_buster');

      const nextDeliveries = current.totalDeliveries + summary.deliveries;
      const nextInvasionKills = current.totalInvasionKills + summary.invasionKills;
      if (nextDeliveries >= 10) checkUnlock('mail_master');

      // Axis Invasion achievements
      if (summary.axisProtagonistTakeover) checkUnlock('axis_real_protagonist');
      if (
        summary.mode === 'axis_invasion' &&
        summary.axisFaction === 'allied_defender' &&
        summary.victory
      ) {
        checkUnlock('axis_allied_defense');
      }
      if (summary.mode === 'axis_invasion' && nextInvasionKills >= 3) checkUnlock('axis_hunter');

      // Co-op achievements
      if (summary.mode === 'coop') {
        checkUnlock('coop_partner');
        if (summary.targetsHit >= 12) checkUnlock('coop_fire_support');
        if (summary.victory) checkUnlock('coop_victory');
        if (summary.bonesEarned >= 260) checkUnlock('coop_bone_haul');
      }

      // Multiplayer achievements
      if (summary.mode === 'multiplayer') {
        checkUnlock('multi_racer');
        if (summary.victory) checkUnlock('multi_victory');
        if (summary.targetsHit >= 10) checkUnlock('multi_sharpshooter');
      }

      // General milestones
      if (['thunderstorm', 'typhoon', 'meteor_bones'].includes(summary.weather)) {
        checkUnlock('storm_rider');
      }
      if (
        (summary.difficulty === 'realistic' || summary.difficulty === 'realistic_demon') &&
        summary.distanceMeters >= 500
      ) {
        checkUnlock('demon_survivor');
      }

      updateSave((prev) => {
        const mergedAch = Array.from(new Set([...prev.unlockedAchievements, ...newlyUnlocked]));
        return {
          ...prev,
          totalDistanceMeters: prev.totalDistanceMeters + summary.distanceMeters,
          totalDeliveries: prev.totalDeliveries + summary.deliveries,
          totalInvasionKills: prev.totalInvasionKills + summary.invasionKills,
          bestScoreByMode: {
            ...prev.bestScoreByMode,
            [summary.mode]: Math.max(prev.bestScoreByMode[summary.mode] || 0, summary.score),
          },
          dogXp: {
            ...prev.dogXp,
            [summary.dogId]: (prev.dogXp[summary.dogId] || 0) + summary.xpEarned,
          },
          unlockedAchievements: mergedAch,
          recentRuns: [summary, ...(prev.recentRuns || [])].slice(0, 8),
        };
      });

      // Display sleek top-screen floating notification cards for newly unlocked achievements
      newlyUnlocked.forEach((id, idx) => {
        window.setTimeout(() => {
          notifyAchievementUnlocked(id, idx === 0 && !summary.axisProtagonistTakeover);
        }, idx * 420);
      });
    },
    [updateSave, notifyAchievementUnlocked]
  );

  const handleStartSoloOrLocal = useCallback(() => {
    setIsLanMatch(false);
    setView('playing');
  }, []);

  const handleLaunchLanMatch = useCallback(
    (room: LanRoomSummary) => {
      updateMatchPrefs({
        selectedMode: room.mode,
        selectedDifficulty: room.difficulty,
        selectedWeather: room.weather,
      });
      setIsLanMatch(true);
      setView('playing');
    },
    [updateMatchPrefs]
  );

  const handleAutoLowerFps = useCallback(() => {
    const rec = hardware?.recommendedFps ?? 30;
    handleUpdateSettings({ fpsLimit: rec, autoMatchHardwareFps: true });
  }, [hardware, handleUpdateSettings]);

  const handleUnlockDlcByCode = useCallback(() => {
    updateSave((prev) => ({
      ...prev,
      dlc: {
        ...prev.dlc,
        codeUnlocked: true,
      },
    }));
    pushTopNotification({
      kind: 'milestone',
      categoryLabel: '官方免费 DLC 已打开',
      title: '官网代码验证通过！',
      subtitle: '全部 4 套官方免费 DLC（皮肤/汽车/组装件/男女车手）已开放免费安装',
      accent: 'emerald',
      durationMs: 4800,
    });
  }, [updateSave, pushTopNotification]);

  const handleInstallDlcPacks = useCallback(
    (packs: DlcPackId[]) => {
      updateSave((prev) => {
        const merged = Array.from(new Set([...prev.dlc.installedPacks, ...packs]));
        return {
          ...prev,
          dlc: {
            ...prev.dlc,
            codeUnlocked: true,
            installedPacks: merged,
            lastInstalledAt: Date.now(),
          },
        };
      });
      pushTopNotification({
        kind: 'milestone',
        categoryLabel: 'DLC 安装成功',
        title: `已免费安装 ${packs.length} 套官方 DLC 到《大狗骑自行车6》！`,
        subtitle: '现在可在装扮工坊自由切换皮肤、豪华汽车、自行车组装件与男女车手皮肤',
        accent: 'sky',
        durationMs: 5000,
      });
    },
    [updateSave, pushTopNotification]
  );

  const handleUpdateDlc = useCallback(
    (patch: Partial<DlcState>) => {
      updateSave((prev) => ({
        ...prev,
        dlc: {
          ...prev.dlc,
          ...patch,
          equippedBikeParts: patch.equippedBikeParts
            ? { ...prev.dlc.equippedBikeParts, ...patch.equippedBikeParts }
            : prev.dlc.equippedBikeParts,
        },
      }));
    },
    [updateSave]
  );

  const handleOpenDlcCenter = useCallback((tab: DlcModalTab = 'official_site') => {
    setShowUpdatePopup(false);
    setDlcModal({ open: true, tab });
  }, []);

  const handleOpenFeedback = useCallback((tab: FeedbackModalTab = 'submit') => {
    setShowUpdatePopup(false);
    setFeedbackModal({ open: true, tab });
  }, []);

  const handleResetSave = useCallback(() => {
    const ts = Date.now();
    const freshSave: SaveData = { ...structuredClone(DEFAULT_SAVE), updatedAt: ts };
    const freshPrefs = structuredClone(DEFAULT_MATCH_PREFS);
    const freshBundle: FullGameBundle = {
      save: freshSave,
      settings: latestBundleRef.current.settings,
      matchPrefs: freshPrefs,
      updatedAt: ts,
    };
    latestBundleRef.current = freshBundle;
    setSave(freshSave);
    setMatchPrefs(freshPrefs);
    void persistBundleEverywhere(freshBundle, true);
  }, []);

  const navItems: { id: AppView; label: string }[] = [
    { id: 'home', label: strings.navHome },
    { id: 'dogs', label: strings.navDogs },
    { id: 'armory', label: strings.navArmory },
    { id: 'talismans', label: strings.navTalismans },
    { id: 'lan', label: strings.navLan },
  ];

  return (
    <div className="min-h-screen bg-[#090F1D] text-slate-100 flex flex-col">
      {/* STRICT 3-ZONE TOP BAR CONTRACT: [Brand] — [5 single-line nav links] — [1 primary action] */}
      <header className="sticky top-0 z-40 h-16 bg-slate-950/92 backdrop-blur-md border-b border-slate-800/90 px-4 md:px-6 flex items-center justify-between gap-8 shadow-sm shadow-slate-950/60">
        {/* Zone 1: Single text wordmark */}
        <button
          onClick={() => setView('home')}
          className="font-display text-xl font-bold tracking-wide text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
        >
          {strings.gameTitle}
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="flex items-center gap-4 md:gap-7 overflow-x-auto text-sm font-medium">
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'text-white border-amber-400 font-semibold'
                    : 'text-slate-400 border-transparent hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action (Settings) */}
        <div className="shrink-0">
          <button
            onClick={() => setView(view === 'settings' ? 'home' : 'settings')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              view === 'settings'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800/90 border border-slate-700/80 text-slate-100 hover:bg-slate-700'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            {strings.navSettings}
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <main className="flex-1">
        {view === 'home' && (
          <HomeView
            save={save}
            strings={strings}
            currentLanguage={settings.language}
            selectedMode={selectedMode}
            selectedDifficulty={selectedDifficulty}
            selectedWeather={selectedWeather}
            axisFaction={axisFaction}
            onSelectMode={(mode: GameMode) => updateMatchPrefs({ selectedMode: mode })}
            onSelectDifficulty={(diff: DifficultyId) => updateMatchPrefs({ selectedDifficulty: diff })}
            onSelectWeather={(weather: WeatherId) => updateMatchPrefs({ selectedWeather: weather })}
            onSelectAxisFaction={(faction: AxisFaction) => updateMatchPrefs({ axisFaction: faction })}
            onSelectCommonLanguage={(code) => handleUpdateSettings({ language: code })}
            onStartGame={handleStartSoloOrLocal}
            onNavigate={setView}
            onOpenMilitaryRanks={handleOpenMilitaryRanks}
            onPromoteRank={handlePromoteRank}
            onUpgradeBike={handleUpgradeBike}
            onClaimAchievement={handleClaimAchievement}
            onOpenScorecard={(run) => setScorecardState({ open: true, run })}
            onOpenDlcCenter={handleOpenDlcCenter}
            onOpenUpdatePopup={() => setShowUpdatePopup(true)}
            onOpenFeedback={handleOpenFeedback}
          />
        )}

        {view === 'dogs' && (
          <DogsView
            save={save}
            strings={strings}
            onUnlockDog={handleUnlockDog}
            onSelectDog={handleSelectDog}
          />
        )}

        {view === 'armory' && (
          <ArmoryView
            save={save}
            strings={strings}
            onBuyWeapon={handleBuyWeapon}
            onEquipWeapon={handleEquipWeapon}
          />
        )}

        {view === 'talismans' && (
          <TalismansView
            save={save}
            strings={strings}
            activeTab={workshopTab}
            onChangeTab={setWorkshopTab}
            onUpgradeTalisman={handleUpgradeTalisman}
            onPromoteRank={handlePromoteRank}
          />
        )}

        {view === 'lan' && (
          <LanLobbyView
            save={save}
            strings={strings}
            selectedDifficulty={selectedDifficulty}
            selectedWeather={selectedWeather}
            axisFaction={axisFaction}
            onUpdatePlayerName={(name) => updateSave((prev) => ({ ...prev, playerName: name }))}
            onLaunchLanMatch={handleLaunchLanMatch}
            onLanJoinedAchievement={() => unlockAchievement('lan_pioneer')}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            settings={settings}
            hardware={hardware}
            bikeUpgrades={save.bikeUpgrades}
            dlc={save.dlc}
            strings={strings}
            onUpdateSettings={handleUpdateSettings}
            onChangeBellTone={handleChangeBellTone}
            onOpenDlcCenter={handleOpenDlcCenter}
            onOpenFeedback={handleOpenFeedback}
            onResetSave={handleResetSave}
          />
        )}

        {view === 'playing' && (
          <GameCanvas
            mode={selectedMode}
            difficultyId={selectedDifficulty}
            weatherId={selectedWeather}
            axisFaction={axisFaction}
            isLanMatch={isLanMatch}
            save={save}
            settings={settings}
            hardware={hardware}
            strings={strings}
            onBonesGained={handleBonesGained}
            onBuyWeapon={handleBuyWeapon}
            onEquipWeapon={handleEquipWeapon}
            onRunFinished={handleRunFinished}
            onAchievementUnlock={(id) => unlockAchievement(id, true)}
            onMilestoneNotify={(evt) =>
              pushTopNotification({
                kind: evt.kind,
                categoryLabel: evt.categoryLabel,
                title: evt.title,
                subtitle: evt.subtitle,
                accent: evt.accent,
                durationMs: evt.kind === 'takeover' ? 6000 : 4200,
              })
            }
            onOpenScorecard={(run) => setScorecardState({ open: true, run })}
            onExitToHome={() => {
              setIsLanMatch(false);
              setView('home');
            }}
            onAutoLowerFps={handleAutoLowerFps}
            onToggleFriendlyFire={(enabled) => handleUpdateSettings({ friendlyFire: enabled })}
            onOpenFeedback={handleOpenFeedback}
          />
        )}
      </main>

      {/* FLOATING TOP-CENTER ACHIEVEMENT & MILESTONE NOTIFICATION CARDS + COMIC VOICE SUBTITLES */}
      <FloatingNotifications items={notifications} onDismiss={dismissNotification} />

      {/* STARTUP UPDATE ANNOUNCEMENT MODAL (Pops up immediately on opening 《大狗骑自行车6》) */}
      {showUpdatePopup && (
        <UpdateAnnouncementModal
          dlc={save.dlc}
          onOpenDlcSite={() =>
            handleOpenDlcCenter(save.dlc.installedPacks.length > 0 ? 'wardrobe' : 'official_site')
          }
          onGoToSettings={() => {
            setShowUpdatePopup(false);
            setView('settings');
          }}
          onClose={() => setShowUpdatePopup(false)}
        />
      )}

      {/* OFFICIAL FREE DLC WEBSITE, CODE ACTIVATOR, INSTALLER & WARDROBE MODAL */}
      {dlcModal.open && (
        <DlcCenterModal
          dlc={save.dlc}
          initialTab={dlcModal.tab}
          onUnlockByCode={handleUnlockDlcByCode}
          onInstallPacks={handleInstallDlcPacks}
          onUpdateDlc={handleUpdateDlc}
          onClose={() => setDlcModal((prev) => ({ ...prev, open: false }))}
        />
      )}

      {/* PLAYER FEEDBACK & OFFICIAL CHANNEL / WECHAT / QQ DISPATCH MODAL */}
      {feedbackModal.open && (
        <FeedbackModal
          save={save}
          selectedMode={selectedMode}
          selectedDifficulty={selectedDifficulty}
          selectedWeather={selectedWeather}
          initialTab={feedbackModal.tab}
          onFeedbackSubmitted={(rec) =>
            pushTopNotification({
              kind: 'milestone',
              categoryLabel: '官方频道已收到反馈',
              title: `反馈单 #${rec.id} 发送成功！`,
              subtitle: '已同步至官方频道与开发者收件箱，并支持一键转发至微信/QQ/其他链接',
              accent: 'emerald',
              durationMs: 4800,
            })
          }
          onClose={() => setFeedbackModal((prev) => ({ ...prev, open: false }))}
        />
      )}

      {/* OFFICIAL SCORECARD GENERATOR MODAL */}
      {scorecardState.open && (
        <ScorecardModal
          save={save}
          run={scorecardState.run}
          onClose={() => setScorecardState({ open: false, run: null })}
        />
      )}
    </div>
  );
}

