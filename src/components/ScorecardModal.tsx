import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Volume2, X } from 'lucide-react';
import {
  ACHIEVEMENTS,
  formatBonesCompact,
  GAME_MODES_META,
  getDifficultyById,
  getDogById,
  getMilitaryRank,
  getWeaponById,
  getWeatherById,
} from '../game/data';
import { funnyVoice } from '../game/voice';
import type { RunSummary, SaveData } from '../game/types';

interface ScorecardModalProps {
  save: SaveData;
  run: RunSummary | null;
  onClose: () => void;
}

interface ComputedGrade {
  letter: 'SSS' | 'SS' | 'S' | 'A' | 'B' | 'C';
  color: string;
  title: string;
  remark: string;
}

function computeScorecardGrade(save: SaveData, run: RunSummary | null): ComputedGrade {
  if (run?.axisProtagonistTakeover) {
    return {
      letter: 'SSS',
      color: '#EF4444',
      title: '主角篡位·狙击传奇',
      remark: '轴心国狙击猎犬一战封神！评语：“邮递小黄已经连夜扛着自行车跑路，啊哈，你才是主角！”',
    };
  }
  if (!run) {
    const achRatio = save.unlockedAchievements.length / Math.max(1, ACHIEVEMENTS.length);
    if (save.militaryRankLevel >= 8 || achRatio >= 0.7) {
      return {
        letter: 'SSS',
        color: '#F59E0B',
        title: '汪星帝国王牌车神',
        remark: '综合履历堪称狗界神话！教务处评语：“建议直接给这只大狗发城市特快免检牌照！”',
      };
    }
    if (achRatio >= 0.35 || save.totalDistanceMeters >= 3000) {
      return {
        letter: 'S',
        color: '#38BDF8',
        title: '全城金牌特快骑手',
        remark: '车技稳健、枪法犀利！教务处评语：“连路边邮筒见了你都会主动张嘴收信！”',
      };
    }
    return {
      letter: 'A',
      color: '#10B981',
      title: '都市潜力大狗车手',
      remark: '正在疯狂积累骨头与军阶！教务处评语：“脚蹬再踩快点，下一个全城霸主就是你汪！”',
    };
  }

  const ratio = run.distanceMeters / Math.max(1, run.targetDistanceMeters);
  if (run.victory && (run.score >= 8000 || run.difficulty === 'realistic' || run.difficulty === 'realistic_demon')) {
    return {
      letter: 'SSS',
      color: '#F59E0B',
      title: '神话级冲线战神',
      remark: '评语：“二八大杠骑出超跑推背感，狗界吉尼斯纪录直接为你改写！”',
    };
  }
  if (run.victory) {
    return {
      letter: 'S',
      color: '#38BDF8',
      title: '全城冲线冠军',
      remark: '评语：“完美冲线！车铃响彻整条街，今晚加餐十根黄金大排骨！”',
    };
  }
  if (ratio >= 0.65 || run.score >= 3000) {
    return {
      letter: 'A',
      color: '#10B981',
      title: '铁血街头骑兵',
      remark: '评语：“距离终点只差临门一脚，换把好枪下局直接轰穿路障！”',
    };
  }
  if (ratio >= 0.35) {
    return {
      letter: 'B',
      color: '#FBBF24',
      title: '勇敢狂飙汪',
      remark: '评语：“车技不错但刹车片有点冒烟，多升级狗狗符文会更丝滑！”',
    };
  }
  return {
    letter: 'C',
    color: '#94A3B8',
    title: '实习骑车汪',
    remark: '评语：“车链子掉了不要慌！先把空格放枪练熟，明天再战！”',
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function ScorecardModal({ save, run, onClose }: ScorecardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  const grade = useMemo(() => computeScorecardGrade(save, run), [save, run]);
  const rank = getMilitaryRank(save.militaryRankLevel);
  const dog = getDogById(run?.dogId || save.selectedDogId);
  const weapon = getWeaponById(run?.weaponId || save.equippedWeaponId);
  const modeMeta = run ? GAME_MODES_META.find((m) => m.id === run.mode) : null;
  const diff = run ? getDifficultyById(run.difficulty) : null;
  const weather = run ? getWeatherById(run.weather) : null;
  const hasProtagonistSeal =
    Boolean(run?.axisProtagonistTakeover) || save.unlockedAchievements.includes('axis_real_protagonist');

  useEffect(() => {
    funnyVoice.speakRandom('scorecard', dog.name);
  }, [dog.name]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1200;
    const H = 760;
    canvas.width = W;
    canvas.height = H;

    // Background rich tactical slate gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#070D19');
    bg.addColorStop(0.55, '#0F172A');
    bg.addColorStop(1, run?.axisProtagonistTakeover ? '#2A0B12' : '#111827');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric grid texture
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 40; y < H; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Outer metallic frame
    drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 22);
    ctx.strokeStyle = run?.axisProtagonistTakeover ? 'rgba(239, 68, 68, 0.65)' : 'rgba(245, 158, 11, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Header band
    ctx.fillStyle = '#F59E0B';
    ctx.font = '700 18px "Plus Jakarta Sans", "PingFang SC", sans-serif';
    ctx.fillText('《大狗骑自行车 6》 · 官方骑行成绩单', 64, 82);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 44px "Plus Jakarta Sans", "PingFang SC", sans-serif';
    ctx.fillText(
      run ? (run.victory ? '冲线通关荣誉成绩单' : '都市骑行实战战报') : '大狗骑行生涯总成绩单',
      64,
      138
    );

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 20px "Plus Jakarta Sans", "PingFang SC", sans-serif';
    const subLine = run
      ? `${modeMeta?.name || run.mode}  ·  ${diff?.name || run.difficulty} (${run.targetDistanceMeters}m)  ·  ${weather?.name || run.weather}  ·  耗时 ${run.survivedSec} 秒`
      : `军阶 ${rank.name} (Lv.${rank.level})  ·  累计成就 ${save.unlockedAchievements.length}/${ACHIEVEMENTS.length}  ·  总里程 ${Math.round(save.totalDistanceMeters).toLocaleString()}m`;
    ctx.fillText(subLine, 64, 176);

    // Grade Stamp Circle on top-right
    const gx = W - 165;
    const gy = 135;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(-0.12);
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = grade.color;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.stroke();
    ctx.fillStyle = grade.color;
    ctx.font = '900 52px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(grade.letter, 0, -4);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 13px "PingFang SC", sans-serif';
    ctx.fillText(grade.title.slice(0, 8), 0, 38);
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Divider line
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(64, 212);
    ctx.lineTo(W - 64, 212);
    ctx.stroke();

    // Player & Loadout Info Strip
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 20px "PingFang SC", sans-serif';
    ctx.fillText(
      `车手代号：${save.playerName}    |    军阶：${rank.name}    |    出战大狗：${dog.name}    |    佩枪：${weapon.name}`,
      64,
      252
    );

    // 4 Big KPI Metric Boxes
    const metrics = run
      ? [
          { label: '本局最终得分', value: run.score.toLocaleString(), color: '#F8FAFC' },
          { label: '骑行进度 / 终点', value: `${run.distanceMeters} / ${run.targetDistanceMeters}m`, color: '#38BDF8' },
          { label: '本局收获骨头', value: `+${formatBonesCompact(run.bonesEarned)}`, color: '#FBBF24' },
          {
            label: run.mode === 'axis_invasion' ? '猎杀敌犬 / 爆头' : '击退敌手 / 投递邮筒',
            value:
              run.mode === 'axis_invasion'
                ? `${run.invasionKills} 杀 / ${run.headshots} 爆头`
                : `${run.invasionKills} 敌 / ${run.deliveries} 邮筒`,
            color: '#34D399',
          },
        ]
      : [
          { label: '累计收获骨头', value: formatBonesCompact(save.totalBonesEarned), color: '#FBBF24' },
          { label: '累计骑行里程', value: `${Math.round(save.totalDistanceMeters).toLocaleString()} m`, color: '#38BDF8' },
          { label: '解锁成就总数', value: `${save.unlockedAchievements.length} / ${ACHIEVEMENTS.length}`, color: '#34D399' },
          { label: '累计猎杀 / 投递', value: `${save.totalInvasionKills} 敌 / ${save.totalDeliveries} 邮筒`, color: '#F8FAFC' },
        ];

    const boxW = (W - 128 - 48) / 4;
    metrics.forEach((m, idx) => {
      const bx = 64 + idx * (boxW + 16);
      const by = 282;
      drawRoundedRect(ctx, bx, by, boxW, 122, 14);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 16px "PingFang SC", sans-serif';
      ctx.fillText(m.label, bx + 20, by + 40);

      ctx.fillStyle = m.color;
      ctx.font = '800 30px "JetBrains Mono", "PingFang SC", sans-serif';
      ctx.fillText(m.value, bx + 20, by + 88);
    });

    // Axis Invader Protagonist Takeover Special Banner OR Secondary Stats Band
    if (run?.axisProtagonistTakeover || hasProtagonistSeal) {
      drawRoundedRect(ctx, 64, 430, W - 128, 92, 16);
      const bannerGrad = ctx.createLinearGradient(64, 430, W - 64, 522);
      bannerGrad.addColorStop(0, 'rgba(153, 27, 27, 0.85)');
      bannerGrad.addColorStop(1, 'rgba(120, 53, 15, 0.82)');
      ctx.fillStyle = bannerGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.font = '700 16px "PingFang SC", sans-serif';
      ctx.fillText('轴心国入侵者·狙击猎犬 专属主角篡位认证', 90, 464);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 28px "PingFang SC", sans-serif';
      ctx.fillText('“啊哈，我才是主角！” —— 已射中盟军小黄防卫队并冲线通关', 90, 502);
    } else {
      drawRoundedRect(ctx, 64, 430, W - 128, 92, 16);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 16px "PingFang SC", sans-serif';
      ctx.fillText('全模式最高分纪录', 90, 464);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 20px "JetBrains Mono", "PingFang SC", sans-serif';
      ctx.fillText(
        `单人 ${save.bestScoreByMode.singleplayer.toLocaleString()}   ·   生存 ${save.bestScoreByMode.survival.toLocaleString()}   ·   合作 ${save.bestScoreByMode.coop.toLocaleString()}   ·   多人 ${save.bestScoreByMode.multiplayer.toLocaleString()}   ·   轴心国入侵 ${save.bestScoreByMode.axis_invasion.toLocaleString()}`,
        90,
        500
      );
    }

    // Teacher / Commander Funny Remark Box
    drawRoundedRect(ctx, 64, 548, W - 128, 108, 16);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.font = '700 17px "PingFang SC", sans-serif';
    ctx.fillText('汪星教务处搞笑评语', 90, 582);

    ctx.fillStyle = '#F1F5F9';
    ctx.font = '600 21px "PingFang SC", sans-serif';
    ctx.fillText(grade.remark, 90, 624);

    // Footer timestamp & authenticity note
    const nowStr = new Date(run?.completedAt || Date.now()).toLocaleString('zh-CN');
    ctx.fillStyle = '#64748B';
    ctx.font = '500 15px "JetBrains Mono", "PingFang SC", sans-serif';
    ctx.fillText(`签发时间：${nowStr}  ·  已解锁武器 ${save.unlockedWeapons.length}/15  ·  已招募大狗 ${save.unlockedDogs.length}/8`, 64, 704);
  }, [save, run, grade, rank, dog, weapon, modeMeta, diff, weather, hasProtagonistSeal]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `大狗骑自行车6_成绩单_${grade.letter}_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyText = async () => {
    const lines = [
      `【《大狗骑自行车6》官方成绩单 · 评级 ${grade.letter} (${grade.title})】`,
      `车手：${save.playerName} | 军阶：${rank.name} (Lv.${rank.level}) | 大狗：${dog.name} | 武器：${weapon.name}`,
      run
        ? `战绩：${modeMeta?.name} · ${diff?.name} · ${run.distanceMeters}/${run.targetDistanceMeters}m · 得分 ${run.score.toLocaleString()} · 骨头 +${formatBonesCompact(run.bonesEarned)}`
        : `生涯总计：里程 ${Math.round(save.totalDistanceMeters).toLocaleString()}m · 累计骨头 ${formatBonesCompact(save.totalBonesEarned)} · 成就 ${save.unlockedAchievements.length}/${ACHIEVEMENTS.length}`,
      hasProtagonistSeal ? `特别认证：轴心国入侵者狙击猎犬「啊哈，我才是主角！」` : '',
      grade.remark,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in some iframes
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl bg-slate-900 border border-slate-700 p-5 md:p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-bold text-white">生成官方成绩单</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              高清战绩海报已实时绘制完毕，可直接保存图片、复制文字或用搞笑配音朗读评语
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="关闭成绩单"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* High-DPI Rendered Scorecard Canvas Preview */}
        <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
          <canvas ref={canvasRef} className="w-full h-auto block" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            onClick={() => {
              if (run?.axisProtagonistTakeover) {
                funnyVoice.speakAxisProtagonistTakeover();
              } else {
                funnyVoice.speak({
                  speaker: '汪星教务处主任',
                  line: `评级 ${grade.letter}！${grade.remark}`,
                  tone: 'achievement',
                  interrupt: true,
                  durationMs: 4600,
                });
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Volume2 className="w-4 h-4" />
            搞笑配音朗读评语
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleCopyText}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copied ? '已复制文字成绩单' : '复制文字成绩单'}
            </button>
            <button
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              下载高清成绩单图片 (.PNG)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
