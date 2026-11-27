/**
 * 勿停 · 挡风玻璃上趴着的东西：爬动口径 + 帧间平滑（纯逻辑）
 */
import { describe, expect, it } from 'vitest';
import { CLINGER_FACE_SPEED, CLINGER_STAY_SPEED, clingerCreep } from '../src/drive/clinger';
import { DriveFx } from '../src/drive/fx';
import { drvView, T0 } from './driveFixture';

describe('挡风玻璃上趴着的东西 · 该爬到哪', () => {
  it('开快了趴在左边，越慢越往驾驶员脸前爬，停稳时整个贴在脸前', () => {
    expect(clingerCreep(CLINGER_STAY_SPEED)).toBe(0);
    expect(clingerCreep(120)).toBe(0);
    expect(clingerCreep(CLINGER_FACE_SPEED)).toBe(1);
    expect(clingerCreep(0)).toBe(1);
    expect(clingerCreep((CLINGER_STAY_SPEED + CLINGER_FACE_SPEED) / 2)).toBeCloseTo(0.5, 10);
  });

  it('非法车速（NaN/负数）不会算出 NaN', () => {
    expect(Number.isNaN(clingerCreep(Number.NaN))).toBe(false);
    expect(clingerCreep(-5)).toBe(1);
  });
});

describe('挡风玻璃上趴着的东西 · 帧间平滑', () => {
  /** 以 16ms 一帧推进 ms 毫秒（T0 起算，调用前先用 T0 热身一帧——首帧会走「长时间没有帧→直接对齐」的分支） */
  const run = (fx: DriveFx, view: ReturnType<typeof drvView>, ms: number): void => {
    for (let t = 16; t <= ms; t += 16) fx.frame(T0 + t, 16, view);
  };

  it('开局车速为 0：它一开始就贴在脸前；车开起来两秒多退回左边', () => {
    const fx = new DriveFx();
    fx.onView(drvView({ speed: 0 }), T0);
    fx.frame(T0, 16, drvView({ speed: 0 })); // 热身
    expect(fx.creep).toBe(1);
    const cruising = drvView({ speed: 70 });
    fx.onView(cruising, T0 + 10);
    run(fx, cruising, 1000);
    const after1s = fx.creep;
    expect(after1s).toBeGreaterThan(0.1);
    expect(after1s).toBeLessThan(0.3);
    run(fx, cruising, 3000);
    expect(fx.creep).toBeLessThan(0.01);
  });

  it('松油门刹停：两秒多爬到脸前，爬的时候有刮玻璃声；停住不动后不再响', () => {
    const fx = new DriveFx();
    const cruising = drvView({ speed: 80 });
    fx.onView(cruising, T0);
    fx.frame(T0, 16, cruising); // 热身
    expect(fx.creep).toBe(0);
    const stopped = drvView({ speed: 0 });
    fx.onView(stopped, T0 + 10);
    let scratches = 0;
    for (let t = 16; t <= 6000; t += 16) {
      fx.frame(T0 + t, 16, stopped);
      if (fx.takeCrawlPulse()) scratches++;
    }
    expect(fx.creep).toBeGreaterThan(0.99);
    expect(scratches).toBeGreaterThanOrEqual(1);
    expect(scratches).toBeLessThanOrEqual(4); // 刮玻璃声有间隔，不是每帧都响
    expect(fx.takeCrawlPulse()).toBe(false);
  });

  it('新一局直接对齐，不带着上一局的爬动进度', () => {
    const fx = new DriveFx();
    fx.onView(drvView({ speed: 0 }), T0);
    fx.onView(drvView({ speed: 60, startedAt: T0 + 50_000 }), T0 + 100);
    expect(fx.creep).toBe(0);
  });
});
