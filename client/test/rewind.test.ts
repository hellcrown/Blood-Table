import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// 发布页为支持 file:// 使用普通脚本。直接运行同一份无 DOM 的规则。
const source = readFileSync(new URL('../public/rewind/case.js', import.meta.url), 'utf8');
const rules = Function(source + '\nreturn Rewind')();
const fresh = () => ({ ...rules.initial(), seat: true });

describe('倒带 · 全员撤离', () => {
  it('只消耗实际倒带的距离，闭门不积压，重新关门不会推回访客', () => {
    const g = fresh();
    rules.seek(g, 4);
    expect(g.distance).toBe(28);
    rules.seek(g, 12);
    expect(g.distance).toBe(28);
    rules.seek(g, -3);
    expect(g.distance).toBe(16);
    g.reel = 1;
    rules.seek(g, 0);
    expect(g.distance).toBe(12);
    g.reel = 3;
    rules.seek(g, 11);
    expect(g.pos[3]).toBe(16);
    g.power = true;
    rules.seek(g, 11);
    expect(g.distance).toBe(7);
    g.reel = 2;
    g.power = false;
    rules.seek(g, 4);
    expect(g.distance).toBe(1);
    rules.seek(g, 3, true);
    expect(g.distance).toBe(1);
    g.window = true;
    rules.seek(g, 2, true);
    expect(rules.restore(g).distance).toBe(0);
  });

  it('四个读头分别记忆，两个声道不可混用，开门后不漏扣', () => {
    const g = fresh();
    for (const [i, position, tool, key] of [
      [0, 4, 1, 'cuff'], [1, 6, 1, 'coat'], [2, 4, 1, 'pump'],
      [3, 11, 2, 'order'], [3, 5, 1, 'check'],
    ] as const) {
      g.reel = i;
      g.power = i === 3;
      rules.seek(g, position);
      expect(rules.capture(g)).not.toBe(key);
      g.tool[i] = tool;
      expect(rules.capture(g)).toBe(key);
    }
    expect(g.distance).toBe(1);
    expect(rules.restore(g).pos).toEqual([4, 6, 4, 5]);
  });

  it('必须附对原件，交双轨须署名，关窗也能完成全部结局', () => {
    const g = fresh();
    expect(rules.result(g)).toBe(0);
    g.list = 'replace';
    g.draft = ['姚禾', 'B3 泵房', '林舟'];
    g.pins = [['slip', 'cuff'], ['pump', 'coat'], ['log', 'check', 'order']];
    expect(typeof rules.result(g)).toBe('string');
    g.evidence = g.pins.flat();
    expect(rules.result(g)).toBe(1);
    g.list = 'add';
    expect(rules.result(g)).toBe(2);
    g.share = true;
    expect(typeof rules.result(g)).toBe('string');
    g.signed = true;
    expect(rules.result(g)).toBe(3);
    g.pins[2][0] = 'slip';
    expect(typeof rules.result(g)).toBe('string');
  });

  it('损坏的本地记录不会把读头、证物或身份字段带入无效状态', () => {
    const g = rules.restore({version:1,reel:3,distance:-90,pos:[55,-9],evidence:['foo','slip','slip'],draft:['foo'],pins:[['slip','bad']]});
    expect(g.reel).toBe(0);
    expect(g.distance).toBe(1);
    expect(g.pos).toEqual([12,0,14,16]);
    expect(g.evidence).toEqual(['slip']);
    expect(g.pins[0]).toEqual(['slip']);
    expect(g.draft[0]).toBe('');
  });
});
