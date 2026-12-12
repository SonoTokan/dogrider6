import type { MilitaryRankDef } from '../game/types';

interface RankInsigniaProps {
  rank: MilitaryRankDef;
  size?: 'sm' | 'md' | 'lg';
}

function StarPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function RankInsignia({ rank, size = 'md' }: RankInsigniaProps) {
  const dim = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-16 h-16' : 'w-12 h-12';
  const color = rank.insigniaColor;
  const isMarshal = rank.category === '元帅';
  const isGeneral = rank.category === '将官';
  const isNco = rank.category === '士官';
  const isEnlisted = rank.category === '士兵';

  return (
    <div
      className={`${dim} rounded-xl flex items-center justify-center shrink-0 border`}
      style={{
        backgroundColor: `${color}18`,
        borderColor: `${color}55`,
      }}
      title={`${rank.name} (Lv.${rank.level})`}
    >
      <svg viewBox="0 0 64 64" className="w-[82%] h-[82%]" aria-hidden="true">
        {/* Shield / Epaulette Base */}
        <path
          d="M14 8 H50 L54 18 V44 L32 58 L10 44 V18 Z"
          fill="#0F172A"
          stroke={color}
          strokeWidth="2.4"
        />
        <path
          d="M17 12 H47 L50 20 V42 L32 53 L14 42 V20 Z"
          fill={`${color}18`}
          stroke={`${color}44`}
          strokeWidth="1"
        />

        {/* Enlisted (士兵): Horizontal bars */}
        {isEnlisted && (
          <g>
            {Array.from({ length: rank.bars }).map((_, i) => {
              const y = rank.bars === 1 ? 30 : 25 + i * 10;
              return <rect key={i} x="20" y={y} width="24" height="5" rx="1.5" fill={color} />;
            })}
          </g>
        )}

        {/* NCO (士官): Crisp Chevrons + optional top star */}
        {isNco && (
          <g fill="none" stroke={color} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
            {Array.from({ length: rank.bars }).map((_, i) => {
              const baseY = 39 - i * 8;
              return <polyline key={i} points={`19,${baseY + 5} 32,${baseY - 4} 45,${baseY + 5}`} />;
            })}
            {rank.stars > 0 && (
              <polygon points={StarPoints(32, 19, 5.2, 2.3)} fill={color} stroke="none" />
            )}
          </g>
        )}

        {/* Officers (尉官 / 校官): Vertical rank bars + stars */}
        {!isEnlisted && !isNco && !isGeneral && !isMarshal && (
          <g>
            {rank.bars === 1 && (
              <rect x="29.5" y="13" width="5" height="36" rx="1.5" fill={`${color}55`} />
            )}
            {rank.bars === 2 && (
              <>
                <rect x="24" y="13" width="4" height="36" rx="1.5" fill={`${color}55`} />
                <rect x="36" y="13" width="4" height="36" rx="1.5" fill={`${color}55`} />
              </>
            )}
            {Array.from({ length: rank.stars }).map((_, i) => {
              const total = rank.stars;
              const startY = total === 1 ? 31 : total === 2 ? 25 : total === 3 ? 20 : 18;
              const step = total === 4 ? 8.5 : 10.5;
              return (
                <polygon
                  key={i}
                  points={StarPoints(32, startY + i * step, 4.7, 2.1)}
                  fill={color}
                />
              );
            })}
          </g>
        )}

        {/* Generals (将官): Laurel wreath arc + Golden stars */}
        {isGeneral && (
          <g>
            <path
              d="M18 42 Q32 51 46 42"
              fill="none"
              stroke={color}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            {rank.stars === 1 && (
              <polygon points={StarPoints(32, 29, 9.5, 4.2)} fill={color} />
            )}
            {rank.stars === 2 && (
              <>
                <polygon points={StarPoints(24, 29, 6.8, 3.0)} fill={color} />
                <polygon points={StarPoints(40, 29, 6.8, 3.0)} fill={color} />
              </>
            )}
            {rank.stars === 3 && (
              <>
                <polygon points={StarPoints(32, 21, 5.8, 2.6)} fill={color} />
                <polygon points={StarPoints(23, 33, 5.8, 2.6)} fill={color} />
                <polygon points={StarPoints(41, 33, 5.8, 2.6)} fill={color} />
              </>
            )}
            {rank.stars === 4 && (
              <>
                <polygon points={StarPoints(24, 22, 5.2, 2.3)} fill={color} />
                <polygon points={StarPoints(40, 22, 5.2, 2.3)} fill={color} />
                <polygon points={StarPoints(24, 34, 5.2, 2.3)} fill={color} />
                <polygon points={StarPoints(40, 34, 5.2, 2.3)} fill={color} />
              </>
            )}
          </g>
        )}

        {/* Grand Marshal (元帅): Crossed golden batons + Imperial star crown */}
        {isMarshal && (
          <g>
            <line x1="19" y1="43" x2="45" y2="21" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
            <line x1="45" y1="43" x2="19" y2="21" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
            <polygon points={StarPoints(32, 29, 10.5, 4.8)} fill={color} stroke="#FDE047" strokeWidth="1.2" />
            <polygon points={StarPoints(32, 16, 4.2, 1.9)} fill="#FDE047" />
            <polygon points={StarPoints(21, 18, 3.2, 1.5)} fill="#FDE047" />
            <polygon points={StarPoints(43, 18, 3.2, 1.5)} fill="#FDE047" />
          </g>
        )}
      </svg>
    </div>
  );
}
