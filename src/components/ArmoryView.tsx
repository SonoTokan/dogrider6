import { useState } from 'react';
import { Crosshair, ShieldCheck, ShoppingBag, Check } from 'lucide-react';
import { computeEffectiveWeaponStats, formatBonesCompact, TALISMANS, WEAPONS } from '../game/data';
import type { UiStrings } from '../game/languages';
import type { SaveData, WeaponClass, WeaponDef } from '../game/types';

interface ArmoryViewProps {
  save: SaveData;
  strings: UiStrings;
  onBuyWeapon: (weapon: WeaponDef) => void;
  onEquipWeapon: (weaponId: string) => void;
  compact?: boolean;
  onCloseCompact?: () => void;
}

const CLASS_LABELS: Record<'all' | WeaponClass, string> = {
  all: '全部枪械',
  pistol: '手枪',
  smg: '冲锋枪',
  rifle: '步枪 / 狙击枪',
};

export function ArmoryView({
  save,
  strings,
  onBuyWeapon,
  onEquipWeapon,
  compact = false,
  onCloseCompact,
}: ArmoryViewProps) {
  const [filter, setFilter] = useState<'all' | WeaponClass>('all');

  const filtered = WEAPONS.filter((w) => (filter === 'all' ? true : w.weaponClass === filter));

  return (
    <div className={compact ? 'space-y-4' : 'max-w-[1200px] mx-auto px-6 py-8 space-y-6'}>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="font-display text-2xl md:text-3xl font-bold tracking-wide text-slate-50">
            {compact ? '战地军械商店（全模式即时购枪）' : strings.armoryTitle}
          </h2>
          <p className="text-sm text-slate-400 mt-1">{strings.armoryPriceRule}</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-slate-400">当前骨头余额</div>
            <div className="font-mono-num text-xl font-bold text-amber-400">
              {formatBonesCompact(save.bones)} {strings.bones}
            </div>
            {save.bones >= 10000 && (
              <div className="font-mono-num text-[11px] text-slate-500">{save.bones.toLocaleString()}</div>
            )}
          </div>
          {compact && onCloseCompact && (
            <button
              onClick={onCloseCompact}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              返回战斗
            </button>
          )}
        </div>
      </div>

      {/* Category Filter + Talisman Active Level Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
          {(['all', 'pistol', 'smg', 'rifle'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === cat
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              {CLASS_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 font-mono-num">
          {TALISMANS.filter((t) => t.id !== 'dog_exp').map((t) => (
            <span key={t.id}>
              {t.name} Lv.{save.talismanLevels[t.id] || 1}
            </span>
          ))}
        </div>
      </div>

      {/* Weapons Grid — Sorted strictly by Bone Cost (100 -> 10,000) */}
      <div className={`grid gap-4 ${compact ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'}`}>
        {filtered.map((weapon) => {
          const owned = save.unlockedWeapons.includes(weapon.id);
          const equipped = save.equippedWeaponId === weapon.id;
          const canAfford = save.bones >= weapon.cost;
          const eff = computeEffectiveWeaponStats(weapon, save.talismanLevels);
          const talismanLv = save.talismanLevels[weapon.weaponClass] || 1;

          const statRows = [
            { label: strings.statDamage, value: weapon.grades.damage, color: 'bg-rose-500' },
            { label: strings.statFireRate, value: weapon.grades.fireRate, color: 'bg-amber-500' },
            { label: strings.statMobility, value: weapon.grades.mobility, color: 'bg-sky-500' },
            { label: strings.statControl, value: weapon.grades.control, color: 'bg-emerald-500' },
            { label: strings.statRecoil, value: weapon.grades.recoil, color: 'bg-indigo-400' },
          ];

          return (
            <div
              key={weapon.id}
              className={`rounded-xl border p-5 flex flex-col justify-between transition-colors ${
                equipped
                  ? 'bg-slate-800/90 border-amber-500/80'
                  : 'bg-slate-900/85 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div>
                {/* Header & Price */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-400">
                      {CLASS_LABELS[weapon.weaponClass]} · {weapon.tierLabel} · {strings.overallGrade} {weapon.overallGrade}
                    </div>
                    <h3 className="text-base font-bold text-slate-50 mt-0.5">{weapon.name}</h3>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-base font-bold text-amber-400">
                      {weapon.cost.toLocaleString()} {strings.bones}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {weapon.isAuto ? '全自动' : '单发精准'} · {eff.magSize}发
                    </div>
                  </div>
                </div>

                {/* Procedural Vector Gun Silhouette */}
                <div className="my-3 h-14 rounded-lg bg-slate-950/80 border border-slate-800/80 flex items-center justify-between px-4">
                  <svg viewBox="0 0 180 48" className="h-10 w-40">
                    <rect
                      x="22"
                      y="17"
                      width={Math.min(130, 52 + weapon.barrelLength * 1.45)}
                      height={weapon.weaponClass === 'pistol' ? 11 : 10}
                      rx="2"
                      fill={weapon.color}
                    />
                    <rect x="30" y="27" width="12" height="16" rx="2" fill="#475569" transform="rotate(10 36 32)" />
                    {weapon.weaponClass === 'smg' && (
                      <rect x="64" y="26" width="9" height="18" rx="1.5" fill="#94A3B8" />
                    )}
                    {weapon.weaponClass === 'rifle' && (
                      <>
                        <rect x="4" y="19" width="22" height="12" rx="2" fill="#78350F" />
                        <rect x="46" y="9" width="34" height="6" rx="2" fill="#CBD5E1" />
                      </>
                    )}
                  </svg>
                  <div className="text-right font-mono-num text-[11px] text-slate-400">
                    <div>实伤 {Math.round(eff.damage)}</div>
                    <div>符文 Lv.{talismanLv}</div>
                  </div>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed mb-3">{weapon.description}</p>

                {/* 5 Performance Grades */}
                <div className="space-y-1.5">
                  {statRows.map((s) => (
                    <div key={s.label} className="grid grid-cols-[58px_1fr_32px] items-center gap-2 text-xs">
                      <span className="text-slate-300">{s.label}</span>
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${s.color}`} style={{ width: `${s.value}%` }} />
                      </div>
                      <span className="font-mono-num text-right text-slate-200">{s.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Footer */}
              <div className="mt-4 pt-3 border-t border-slate-800/90 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400 font-mono-num">
                  射速 {Math.round(eff.rpm)} RPM · 换弹 {eff.reloadSec.toFixed(2)}s
                </span>

                {equipped ? (
                  <button
                    disabled
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 whitespace-nowrap shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {strings.equipped}
                  </button>
                ) : owned ? (
                  <button
                    onClick={() => onEquipWeapon(weapon.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-950 hover:bg-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    {strings.equip}
                  </button>
                ) : (
                  <button
                    onClick={() => onBuyWeapon(weapon)}
                    disabled={!canAfford}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      canAfford
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    {strings.buy} ({weapon.cost})
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {!compact && (
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4 flex items-center gap-3 text-xs text-slate-300">
          <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            全模式通用：在单人、生存、多人、合作、轴心国入侵任意模式骑行途中，随时按 <strong className="text-amber-300">B</strong> 键打开战地商店购买或切换上述所有武器；按 <strong className="text-amber-300">空格键</strong> 立即开火放枪！
          </span>
        </div>
      )}
    </div>
  );
}
