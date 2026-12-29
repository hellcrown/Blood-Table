import { useEffect, useState } from 'react';
import type { BloodCardView } from '@shared/bloodProtocol';
import { BCard } from './BloodCard';

/**
 * 咒术师取回：换牌阶段结束时弹出。角色牌下所有置于游戏外的【5】都在这里，
 * 点选任意几张置入手牌，没选的继续留在角色牌下（下个回合换牌结束时再问）。
 *
 * 必须二选一：不挂 Esc 关闭、点遮罩也不关——服务端的取回挂起有 60 秒时限，
 * 超时按「全部保留」处理；而关掉框之后没有重新打开的入口，玩家会以为没被问到。
 */
export function CurseTakeModal({
  cards,
  deadline,
  timeOffset,
  onTake,
}: {
  cards: BloodCardView[];
  /** 服务端截止时间；归零由服务端超时托管推进，这里只负责显示 */
  deadline: number | null;
  timeOffset: number;
  onTake: (cardIds: string[]) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const allPicked = picked.length > 0 && picked.length === cards.length;
  const toggle = (id: string) =>
    setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  // 倒计时：自己每秒 tick，把重渲染限制在这一个组件里（服务端 deadline 权威）
  const [, forceTick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => forceTick((x) => x + 1), 1000);
    return () => window.clearInterval(t);
  }, []);
  const remainSec =
    deadline != null ? Math.max(0, Math.ceil((deadline - (Date.now() + timeOffset)) / 1000)) : 0;

  return (
    <div className="overlay curse-take">
      <div className="panel curse-take-panel" role="dialog" aria-modal="true" aria-labelledby="curse-take-title">
        <h3 id="curse-take-title">✨ 是否取回置于游戏外的【5】？</h3>
        <p className="hint curse-take-desc">
          换牌阶段已结束。角色牌下共有 {cards.length} 张【5】，点选要置入手牌的牌；没选的继续留在角色牌下，下个回合换牌结束时再问一次。
        </p>
        <div className="my-hand curse-take-cards">
          {cards.map((c) => (
            <div key={c.id} className="hand-cell">
              <BCard c={c} size="lg" selected={picked.includes(c.id)} onClick={() => toggle(c.id)} />
            </div>
          ))}
        </div>
        <div className="act-row curse-take-actions">
          {cards.length > 1 && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => setPicked(allPicked ? [] : cards.map((c) => c.id))}
            >
              {allPicked ? '全不选' : '全选'}
            </button>
          )}
          <button type="button" className="btn primary" disabled={picked.length === 0} onClick={() => onTake(picked)}>
            取回选中的 {picked.length} 张
          </button>
          <button type="button" className="btn" onClick={() => onTake([])}>
            不取回
          </button>
        </div>
        <p className="hint curse-take-timer" role="timer">
          ⏳ {remainSec} 秒内未选择，将全部保留在角色牌下
        </p>
      </div>
    </div>
  );
}
