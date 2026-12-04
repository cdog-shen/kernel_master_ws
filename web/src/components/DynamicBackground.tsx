import { useEffect, useRef } from 'react';
import { appConfig } from '@/app.config';
import { useTheme } from '@/providers/ThemeProvider';

/**
 * 全局动态背景: Canvas 曲线动画,参数全部读 appConfig.background。
 * - curveCount 条曲线,超出调色板长度循环取色
 * - chaos 控制振幅/相位/频率的随机化强度(按曲线序号确定性播种,画面稳定)
 * - DPR 适配 / resize 重建 / 页面隐藏时暂停
 */

/** 确定性伪随机(同一条曲线每帧参数一致) */
function seeded(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export default function DynamicBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedMode } = useTheme();
  const modeRef = useRef(resolvedMode);
  modeRef.current = resolvedMode;

  useEffect(() => {
    const cfg = appConfig.background;
    if (!cfg.enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return; // jsdom 等无 canvas 环境直接跳过

    let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (t: number) => {
      const palette = cfg.colors[modeRef.current];
      const width = window.innerWidth;
      const height = window.innerHeight;
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = cfg.opacity;
      ctx.lineWidth = cfg.lineWidth;

      const count: number = cfg.curveCount;
      for (let i = 0; i < count; i++) {
        const color = palette[i % palette.length];
        // chaos: 0 = 均匀规则曲线; 1 = 振幅/相位/频率大幅随机
        const chaos = cfg.chaos;
        const amp = height * (0.1 + i * 0.04) * (1 - chaos / 2 + seeded(i * 3 + 1) * chaos);
        const baseY =
          height * (0.25 + 0.5 * (count === 1 ? 0.5 : i / (count - 1))) +
          (seeded(i * 5 + 2) - 0.5) * height * 0.2 * chaos;
        const freq1 = 240 * (1 - chaos / 2 + seeded(i * 7 + 3) * chaos);
        const freq2 = 640 * (1 - chaos / 2 + seeded(i * 11 + 4) * chaos);
        const phase = seeded(i * 13 + 5) * Math.PI * 2 * chaos;
        const speed = cfg.speed;

        ctx.beginPath();
        ctx.strokeStyle = color;
        for (let x = 0; x <= width; x += 8) {
          const y =
            baseY +
            Math.sin(x / freq1 + (t / 1800) * speed + i * 2 + phase) *
              amp *
              Math.sin(x / freq2 + (t / 3000) * speed);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      raf = requestAnimationFrame(draw);
    };

    const start = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };
    const stop = () => cancelAnimationFrame(raf);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (!appConfig.background.enabled) return null;
  return <canvas ref={canvasRef} aria-hidden className="fixed inset-0 -z-10" />;
}
