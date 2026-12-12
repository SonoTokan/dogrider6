import type { FpsLimitOption, HardwareInfo } from './types';

function detectGpuRenderer(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return 'Software / Integrated Renderer';
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      if (typeof renderer === 'string' && renderer.trim()) {
        return renderer.trim();
      }
    }
    const vendor = gl.getParameter(gl.RENDERER);
    return typeof vendor === 'string' && vendor ? vendor : 'Standard WebGL GPU';
  } catch {
    return 'Standard WebGL GPU';
  }
}

function measureDisplayHz(durationMs = 420): Promise<number> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.requestAnimationFrame) {
      resolve(60);
      return;
    }
    const timestamps: number[] = [];
    let start = 0;
    const step = (now: number) => {
      if (!start) start = now;
      timestamps.push(now);
      if (now - start < durationMs && timestamps.length < 120) {
        window.requestAnimationFrame(step);
      } else {
        if (timestamps.length < 4) {
          resolve(60);
          return;
        }
        const deltas: number[] = [];
        for (let i = 1; i < timestamps.length; i++) {
          const d = timestamps[i] - timestamps[i - 1];
          if (d > 2 && d < 100) deltas.push(d);
        }
        if (deltas.length === 0) {
          resolve(60);
          return;
        }
        deltas.sort((a, b) => a - b);
        const median = deltas[Math.floor(deltas.length / 2)];
        const rawHz = Math.round(1000 / median);
        // Snap near standard refresh rates
        const standards = [30, 48, 60, 75, 90, 120, 144, 165, 240];
        let snapped = rawHz;
        for (const s of standards) {
          if (Math.abs(rawHz - s) <= 5) {
            snapped = s;
            break;
          }
        }
        resolve(Math.max(30, Math.min(240, snapped)));
      }
    };
    window.requestAnimationFrame(step);
  });
}

export async function detectHardwareProfile(): Promise<HardwareInfo> {
  const cpuCores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency
    ? navigator.hardwareConcurrency
    : 4;
  const navAny = navigator as Navigator & { deviceMemory?: number };
  const memoryGb = typeof navAny.deviceMemory === 'number' ? navAny.deviceMemory : null;
  const gpuRenderer = detectGpuRenderer();
  const measuredHz = await measureDisplayHz();

  const lowerGpu = gpuRenderer.toLowerCase();
  const isDiscreteHigh =
    /rtx|gtx 16|gtx 108|rx 6|rx 7|radeon pro|apple m[2-4]|m1 pro|m1 max|arc a7/i.test(lowerGpu);
  const isSoftwareOrLow =
    /swiftshader|llvmpipe|software|mali-4|adreno 3|intel hd 4|uhd 600|celeron/i.test(lowerGpu);

  let score = 0;
  if (cpuCores >= 12) score += 3;
  else if (cpuCores >= 8) score += 2;
  else if (cpuCores >= 4) score += 1;

  if (memoryGb !== null) {
    if (memoryGb >= 8) score += 2;
    else if (memoryGb >= 4) score += 1;
  } else {
    score += 1;
  }

  if (isDiscreteHigh) score += 3;
  else if (isSoftwareOrLow) score -= 2;
  else score += 1;

  let tier: HardwareInfo['tier'] = 'mid';
  let recommendedFps: FpsLimitOption = 60;

  if (score <= 1) {
    tier = 'low';
    recommendedFps = 30;
  } else if (score <= 3) {
    tier = 'mid';
    recommendedFps = Math.min(60, measuredHz) >= 60 ? 60 : 45;
  } else if (score <= 5) {
    tier = 'high';
    if (measuredHz >= 120) recommendedFps = 120;
    else if (measuredHz >= 90) recommendedFps = 90;
    else if (measuredHz >= 75) recommendedFps = 75;
    else recommendedFps = 60;
  } else {
    tier = 'ultra';
    if (measuredHz >= 144) recommendedFps = 144;
    else if (measuredHz >= 120) recommendedFps = 120;
    else if (measuredHz >= 90) recommendedFps = 90;
    else recommendedFps = 60;
  }

  const memText = memoryGb ? `${memoryGb} GB RAM` : 'RAM Auto';
  const summary = `${cpuCores} 核 CPU · ${memText} · ${measuredHz}Hz · ${gpuRenderer.slice(0, 42)}`;

  return {
    cpuCores,
    memoryGb,
    gpuRenderer,
    measuredHz,
    tier,
    recommendedFps,
    summary,
  };
}

export function evaluateFpsSafety(
  selectedFps: FpsLimitOption,
  hardware: HardwareInfo | null,
  liveFps?: number
): { level: 'optimal' | 'caution' | 'overload'; message: string } {
  if (!hardware) {
    return { level: 'optimal', message: '正在检测设备硬件配置...' };
  }
  const effectiveTarget = selectedFps === 0 ? hardware.measuredHz : selectedFps;
  const maxSafe = hardware.recommendedFps === 0 ? hardware.measuredHz : hardware.recommendedFps;

  if (liveFps !== undefined && effectiveTarget >= 45 && liveFps < effectiveTarget * 0.72) {
    return {
      level: 'overload',
      message: `实测仅 ${Math.round(liveFps)} FPS，低于目标 ${effectiveTarget} FPS，设备负载偏高，建议调低至 ${maxSafe} FPS 防卡顿。`,
    };
  }

  if (selectedFps === 0 && hardware.tier === 'low') {
    return {
      level: 'overload',
      message: `当前设备偏低配，无限制帧率易导致发热卡顿，强烈建议锁定 ${maxSafe} FPS。`,
    };
  }

  if (effectiveTarget > maxSafe * 1.4 || (effectiveTarget > hardware.measuredHz + 15 && selectedFps !== 0)) {
    return {
      level: 'overload',
      message: `设定 ${effectiveTarget} FPS 超过当前硬件/屏幕建议值 (${maxSafe} FPS / ${hardware.measuredHz}Hz)，极易掉帧卡顿！`,
    };
  }

  if (effectiveTarget > maxSafe) {
    return {
      level: 'caution',
      message: `设定 ${effectiveTarget} FPS 高于推荐值 (${maxSafe} FPS)，复杂天气或多人同屏时可能偶发卡顿。`,
    };
  }

  return {
    level: 'optimal',
    message: `与当前电脑配置匹配良好（推荐 ${maxSafe} FPS，屏幕 ${hardware.measuredHz}Hz），流畅稳定。`,
  };
}
