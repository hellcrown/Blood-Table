/**
 * 咒术师取回选择框 · 组件测试（jsdom）：钉住交互口径——
 * 1. 角色牌下全部【5】逐张列出，默认一张没选，「取回选中的 0 张」禁用；
 * 2. 点选任意几张后按「取回选中的 N 张」回调所选的牌；「全选 / 全不选」整批切换；「不取回」回调空数组；
 * 3. 必须二选一：Esc 与点遮罩都不回调——服务端 60 秒超时按全部保留处理，而关掉框之后没有入口重新打开。
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CurseTakeModal } from '../../src/components/CurseTakeModal';
import type { BloodCardView } from '@shared/bloodProtocol';

const CARDS: BloodCardView[] = [
  { id: 'c1', r: 5, s: 's', chipIds: [], effR: 5 },
  { id: 'c2', r: 5, s: 'h', chipIds: [], effR: 5 },
  { id: 'c3', r: 5, s: 'd', chipIds: [], effR: 5 },
];
const DEADLINE = Date.now() + 30_000;

function setup(cards: BloodCardView[] = CARDS) {
  const onTake = vi.fn();
  const { container } = render(<CurseTakeModal cards={cards} deadline={DEADLINE} timeOffset={0} onTake={onTake} />);
  const wraps = () => Array.from(container.querySelectorAll<HTMLElement>('.curse-take-cards .bcard-wrap'));
  const takeBtn = () => screen.getByRole('button', { name: /^取回选中的 \d+ 张$/ }) as HTMLButtonElement;
  return { onTake, container, wraps, takeBtn };
}

describe('CurseTakeModal · 咒术师取回', () => {
  it('列出角色牌下全部【5】；默认一张没选，「取回选中的 0 张」禁用；显示超时提示', () => {
    const { wraps, takeBtn } = setup();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('✨ 是否取回置于游戏外的【5】？')).toBeTruthy();
    expect(wraps()).toHaveLength(3);
    expect(screen.getByText(/角色牌下共有 3 张【5】/)).toBeTruthy();
    expect(takeBtn().disabled).toBe(true);
    expect(screen.getByRole('timer').textContent).toMatch(/^⏳ \d+ 秒内未选择，将全部保留在角色牌下$/);
  });

  it('点选任意几张后，「取回选中的 N 张」回调所选的牌；再点已选的牌是取消选择', () => {
    const { onTake, wraps, takeBtn } = setup();
    fireEvent.click(wraps()[0]);
    fireEvent.click(wraps()[2]);
    expect(wraps()[0].className).toContain('sel');
    expect(wraps()[1].className).not.toContain('sel');
    expect(takeBtn().textContent).toBe('取回选中的 2 张');
    expect(takeBtn().disabled).toBe(false);
    fireEvent.click(takeBtn());
    expect(onTake).toHaveBeenCalledTimes(1);
    expect(onTake).toHaveBeenCalledWith(['c1', 'c3']);
    fireEvent.click(wraps()[0]);
    expect(wraps()[0].className).not.toContain('sel');
    expect(takeBtn().textContent).toBe('取回选中的 1 张');
  });

  it('「全选 / 全不选」整批切换', () => {
    const { takeBtn } = setup();
    fireEvent.click(screen.getByRole('button', { name: '全选' }));
    expect(takeBtn().textContent).toBe('取回选中的 3 张');
    expect(screen.getByRole('button', { name: '全不选' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '全不选' }));
    expect(takeBtn().disabled).toBe(true);
  });

  it('只有一张藏牌时不显示「全选」', () => {
    setup(CARDS.slice(0, 1));
    expect(screen.queryByRole('button', { name: /全选|全不选/ })).toBeNull();
  });

  it('「不取回」回调空数组（全部留在角色牌下）', () => {
    const { onTake } = setup();
    fireEvent.click(screen.getByRole('button', { name: '不取回' }));
    expect(onTake).toHaveBeenCalledTimes(1);
    expect(onTake).toHaveBeenCalledWith([]);
  });

  it('必须二选一：Esc 与点遮罩都不回调', () => {
    const { onTake, container } = setup();
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(container.querySelector('.overlay')!);
    fireEvent.click(container.querySelector('.curse-take-panel')!);
    expect(onTake).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
