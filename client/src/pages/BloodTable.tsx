import { useEffect, useMemo, useRef, useState } from 'react';
import { playSfx } from '../audio/sound';
import type { FxEvent } from '../net/socket';
import { BLOOD_MARKET_BY_ID, BLOOD_MARKET_BY_NAME } from '@shared/bloodCards';
import { BLOOD_TURN_MS } from '@shared/bloodConstants';
import { applyCharEval } from '@shared/bloodChars';
import { applyImitate, evalBloodHand, toEvalCard, type EvalCard } from '@shared/bloodEval';
import type { BloodCardView, BloodView } from '@shared/bloodProtocol';
import { net } from '../net/socket';
import { FeedbackModal } from '../components/FeedbackModal';
import { ChatModal } from '../components/ChatModal';
import { RoomHistoryModal } from '../components/RoomHistoryModal';
import { CodexModal } from '../components/CodexModal';
import { SettingsModal } from '../components/SettingsModal';
import { BLOOD_CHAR_BY_ID } from '@shared/bloodChars';
import { CharDetail, CharPortrait } from '../components/CharCard';
import { CardView } from '../components/Card';
import { BCard, cardEffRank, cardLabel, effLabel, effRankOf, sortHandByType } from '../components/BloodCard';
import { Showdown, type ShowdownRow } from '../components/Showdown';
import { PhaseBar } from '../components/PhaseBar';

/** 鲜花/鸡蛋飞行动画：从 from 座位面板中心飞向 to 座位面板中心；鸡蛋落地震动+糊脸 */
function playFlyFx(kind: 'flower' | 'egg', fromSeat: number, toSeat: number): void {
  const fromEl = document.querySelector<HTMLElement>(`[data-seat="${fromSeat}"]`);
  const toEl = document.querySelector<HTMLElement>(`[data-seat="${toSeat}"]`);
  if (!fromEl || !toEl) return;
  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();
  playSfx('tap');
  const el = document.createElement('div');
  el.className = 'fx-fly';
  el.textContent = kind === 'flower' ? '🌸' : '🥚';
  el.style.left = `${a.left + a.width / 2 - 16}px`;
  el.style.top = `${a.top + a.height / 2 - 16}px`;
  document.body.appendChild(el);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const arc = kind === 'flower' ? -60 : -40; // 上抛弧线
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    el.remove();
    if (kind === 'egg') {
      playSfx('lock');
      toEl.classList.remove('fx-shake');
      void toEl.offsetWidth; // 重启动画
      toEl.classList.add('fx-shake');
      window.setTimeout(() => toEl.classList.remove('fx-shake'), 600);
      const splat = document.createElement('span');
      splat.className = 'fx-splat';
      splat.textContent = '💥';
      toEl.appendChild(splat);
      window.setTimeout(() => splat.remove(), 1000);
      // 蛋液滑落：数道蛋黄滴痕从撞击点向下滑，错峰拖尾
      const drips = [-30, -12, 8, 28];
      drips.forEach((off, i) => {
        const d = document.createElement('span');
        d.className = 'fx-drip';
        d.style.left = `calc(50% + ${off + (Math.random() * 10 - 5)}px)`;
        d.style.setProperty('--fall', `${70 + Math.random() * 55}px`);
        d.style.setProperty('--dur', `${1.1 + Math.random() * 0.5}s`);
        d.style.setProperty('--delay', `${0.1 + i * 0.08}s`);
        toEl.appendChild(d);
        window.setTimeout(() => d.remove(), 2200);
      });
    } else {
      const pop = document.createElement('span');
      pop.className = 'fx-pop';
      pop.textContent = '🌸';
      toEl.appendChild(pop);
      window.setTimeout(() => pop.remove(), 900);
    }
  }
  const anim = el.animate(
    [
      { transform: 'translate(0,0) scale(1)' },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 + arc}px) scale(1.15)`, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.9)` },
    ],
    { duration: 650, easing: 'ease-in-out' },
  );
  anim.onfinish = finish;
  window.setTimeout(finish, 900); // 后台标签页个别 WebView 不派发 onfinish：兜底清理
}

/** 牌型天梯（高→低），与规则书牌型提示卡一致 */
const HAND_LADDER: { name: string; desc: string; chipOnly?: boolean }[] = [  { name: '七条', desc: '7 张点数相同的牌', chipOnly: true },
  { name: '同花六条', desc: '6 张点数、花色皆相同', chipOnly: true },
  { name: '六条', desc: '6 张点数相同的牌', chipOnly: true },
  { name: '同花五条', desc: '5 张点数、花色皆相同', chipOnly: true },
  { name: '同花葫芦', desc: '3+2 同点数，且 5 张同花色', chipOnly: true },
  { name: '同花顺', desc: '连续点数的 5 张牌，且同一花色' },
  { name: '五条', desc: '5 张点数相同的牌', chipOnly: true },
  { name: '四条', desc: '4 张点数相同的牌' },
  { name: '葫芦', desc: '3 张同点 + 另 2 张同点' },
  { name: '同花', desc: '同一花色的 5 张牌（不连续）' },
  { name: '顺子', desc: '连续点数的 5 张牌（23456 最小，10JQKA 最大）' },
  { name: '三条', desc: '3 张点数相同的牌' },
  { name: '两对', desc: '2 组不同点数的对子' },
  { name: '一对', desc: '2 张点数相同的牌' },
  { name: '高牌', desc: '不构成以上任何牌型' },
];

/** 骰子点数面（对赌协议特效） */
const DICE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

/** 黑市牌动画资源（client/src/assets/fx/<defId>.webp|gif，存在则替代 emoji 水印） */
const FX_MODULES = import.meta.glob('../assets/fx/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
Object.assign(
  FX_MODULES,
  import.meta.glob('../assets/fx/*.gif', { eager: true, query: '?url', import: 'default' }) as Record<
    string,
    string
  >,
);
const fxUrlOf = (defId: string): string | undefined =>
  FX_MODULES[`../assets/fx/${defId}.webp`] ?? FX_MODULES[`../assets/fx/${defId}.gif`];

/** 拓展牌目标选择提示（点击对方面板执行） */
const TARGET_LABELS: Record<string, string> = {
  poisonTarget: '投毒（下回合换牌-2）',
  freezeTarget: '冻结（跳过本回合重整）',
  amnesiaTarget: '失忆（下回合技能失效）',
  boxRobTarget: '黑厢抢夺（掷骰）',
  signalTarget: '随机弃1抽1',
  demagTarget: '消磁其一张芯片',
};

/** 已有专属特效的宣告效果类型 */
const ANNOUNCE_FX_KINDS = new Set([
  'rollDice',
  'deleteUpTo',
  'violentDelete',
  'topOfMarket',
  'privilegeBonus',
  'refreshMarket',
  'dealerLicense',
]);

/** 其它效果的通用宣告动画 emoji */
const ANNOUNCE_FX_EMOJI: Record<string, string> = {
  closingGift: '🩸',
  bloodShare: '🩸',
  stealPrivilege: '👑',
  settleWinTicket: '🎫',
  selfDestruct: '💥',
  magCoil: '🧲',
  imitate: '🔖',
  copyChip: '🧬',
  settleWin: '👑',
  settleLose: '🩸',
  revealGain: '🩸',
  revealSteal: '🏴‍☠️',
  rankMod: '🔧',
  suit: '♦️',
  suitWild: '🎨',
  rankWild: '🎯',
  wild: '🃏',
  dupe: '🪞',
  todo: '✨',
};

type SortMode = 'none' | 'suit' | 'rank';

/** 手牌排序：花色 = 同花色数量多者在前、王牌恒最左，组内按点数从小到大；点数 = 从小到大 */
function sortHand(cards: BloodCardView[], mode: SortMode): BloodCardView[] {
  const arr = [...cards];
  if (mode === 'rank') {
    return arr.sort((a, b) => {
      const ar = a.s == null || a.r === 0 ? -1 : a.r;
      const br = b.s == null || b.r === 0 ? -1 : b.r;
      return ar - br;
    });
  }
  if (mode === 'suit') {
    const groups = new Map<string, BloodCardView[]>();
    for (const c of arr) {
      const key = c.s ?? '★';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(c);
    }
    for (const g of groups.values()) {
      g.sort((a, b) => (a.s == null || a.r === 0 ? -1 : b.s == null || b.r === 0 ? 1 : a.r - b.r));
    }
    const suitOrder = ['s', 'h', 'd', 'c'];
    const keys = [...groups.keys()].sort((x, y) => {
      if (x === '★') return -1;
      if (y === '★') return 1;
      const d = groups.get(y)!.length - groups.get(x)!.length;
      if (d !== 0) return d;
      return suitOrder.indexOf(x) - suitOrder.indexOf(y);
    });
    return keys.flatMap((k) => groups.get(k)!);
  }
  return arr;
}

/** 粒子飞出方向（暴力删除特效）：6 个方向 */
function sparkStyle(k: number): React.CSSProperties {
  const a = (k * 60 * Math.PI) / 180;
  return { '--dx': `${Math.cos(a) * 52}px`, '--dy': `${Math.sin(a) * 52}px` } as React.CSSProperties;
}

/** 倒计时：rAF 直接写 DOM，设备端逐帧计算，不受 React 渲染影响 */
function Countdown({
  deadline,
  offsetRef,
}: {
  deadline: number | null;
  offsetRef: React.MutableRefObject<number>;
}) {
  const numRef = useRef<HTMLSpanElement | null>(null);
  const barRef = useRef<HTMLSpanElement | null>(null);
  /** 上次写入的进度百分比：整局常驻的 rAF 不该每帧都改布局属性 */
  const lastPctRef = useRef(-1);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      if (deadline != null) {
        const remain = Math.max(0, deadline - (Date.now() + offsetRef.current));
        const txt = `${Math.ceil(remain / 1000)}s`;
        if (numRef.current && numRef.current.textContent !== txt) numRef.current.textContent = txt;
        // 只在进度变化 ≥0.5% 时写 width：width 不进合成器（触发样式/布局），
        // 而这个 rAF 在整局里从不停止 —— 60fps 的无效写入在手机上纯属耗电。
        // 0.5% 粒度约合 0.3 秒一跳，视觉上依旧平滑。
        const pct = Math.min(100, (remain / BLOOD_TURN_MS) * 100);
        if (barRef.current && Math.abs(pct - lastPctRef.current) >= 0.5) {
          barRef.current.style.width = `${pct}%`;
          lastPctRef.current = pct;
        }
      } else {
        if (numRef.current && numRef.current.textContent !== '') numRef.current.textContent = '';
        if (barRef.current && lastPctRef.current !== 0) {
          barRef.current.style.width = '0%';
          lastPctRef.current = 0;
        }
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => cancelAnimationFrame(raf);
  }, [deadline, offsetRef]);
  return (
    <div className="countdown-row">
      <div className="timer-bar blood">
        <span ref={barRef} />
      </div>
      <span className="timer-mini" ref={numRef} />
    </div>
  );
}

/** 由手牌视图构建评估输入（含芯片效果） */
function toEval(cv: BloodCardView): EvalCard {
  return toEvalCard(
    cv.id,
    cv.r,
    cv.s,
    cv.chipIds.map((id) => BLOOD_MARKET_BY_ID.get(id)!.effect),
  );
}

type ZoneModal = null | { kind: 'discard' | 'removed' | 'items' };

/** 牌区展示排序：点数从小到大（王排最后，同点按花色稳定）——仅影响显示顺序，不动服务端牌区真实顺序 */
function byRankAsc(a: { r: number; s: string | null }, b: { r: number; s: string | null }): number {
  if ((a.r === 0) !== (b.r === 0)) return a.r === 0 ? 1 : -1; // 王（r=0）置底
  return a.r - b.r || (a.s ?? '').localeCompare(b.s ?? '');
}

export function BloodTable({ view }: { view: BloodView }) {
  const me = view.players.find((p) => p.seat === view.me.seat) ?? view.players[0];
  // 对手按相对座位排序：下家→左、对家→上、上家→右（环绕牌桌）
  const n = view.players.length;
  const opponents = view.players
    .filter((p) => p.seat !== view.me.seat)
    .slice()
    .sort((a, b) => {
      const rel = (s: number): number => ((s - view.me.seat + n) % n);
      return rel(a.seat) - rel(b.seat);
    });
  // 环绕布局方位：下家→左、对家→上、上家→右（2 人局对家在上）*/
  // 观战中：自己不是对局玩家（me.seat === -1），只收视图
  const spectating = view.me.seat < 0;
  const oppRingArea = (oppSeat: number, v: BloodView): string => {
    const nn = v.players.length;
    if (v.me.seat < 0) {
      // 观战者：四个方位全用来展示玩家（含底部）
      const rel = (oppSeat + 1) % nn;
      return rel === 1 ? 'ring-left' : rel === 2 ? 'ring-top' : rel === 3 ? 'ring-right' : 'ring-bottom';
    }
    const rel = (oppSeat - v.me.seat + nn) % nn;
    if (nn >= 4) return rel === 1 ? 'ring-left' : rel === 2 ? 'ring-top' : rel === 3 ? 'ring-right' : 'ring-right';
    if (nn === 3) return rel === 1 ? 'ring-left' : 'ring-top';
    return 'ring-top';
  };
  const isHost = view.hostId === net.playerId;

  // 阶段/回合切换时清空各阶段的选择状态（防止上一阶段的残留占用选择上限）
  useEffect(() => {
    setSelSetup([]);
    setSelSwap([]);
    setSelPlay([]);
    setSelRemove([]);
    setDelPick([]);
    setRefreshPick([]);
    setPinSeat(-1);
    setIrisSeat(-1);
    setPrecisePick([]);
    setSmugSlot(-1);
    setDetPick([]);
    setDesignerPick([]);
    setGamblerSeat(-1);
    setGenSeat(-1);
    setCleanSeat(-1);
    setCeoSeat(-1);
    setBlufferDecl({});
    setInspectorPick('');
    setCursePick([]);
  }, [view.round, view.phase]);

  const offsetRef = useRef(0);
  // 只在收到新视图（携带新的服务器时间）时校准时钟偏移。
  // 不能在每次渲染时计算：点击界面等重渲染会用“过期视图时间”污染偏移，导致倒计时跳变。
  useEffect(() => {
    offsetRef.current = view.serverTime - Date.now();
  }, [view]);

  const [selSetup, setSelSetup] = useState<string[]>([]);
  const [selSwap, setSelSwap] = useState<string[]>([]);
  const [selPlay, setSelPlay] = useState<string[]>([]);
  const [selRemove, setSelRemove] = useState<string[]>([]);
  /** 特权证暗标：自己已提交的出价（出价保密，仅本地回显「已出价」；离开竞拍阶段自动清除） */
  const [myCrownBid, setMyCrownBid] = useState<number | null>(null);
  const [pinSeat, setPinSeat] = useState(-1);
  const [irisSeat, setIrisSeat] = useState(-1);
  const [irisCat, setIrisCat] = useState(1);
  const [eraserCat, setEraserCat] = useState(1);
  const [precisePick, setPrecisePick] = useState<string[]>([]);
  const [delPick, setDelPick] = useState<string[]>([]);
  const [refreshPick, setRefreshPick] = useState<number[]>([]);
  /* ---- 拓展角色交互状态 ---- */
  const [smugSlot, setSmugSlot] = useState(-1);
  const [detMode, setDetMode] = useState<'top' | 'bottom'>('top');
  const [detPick, setDetPick] = useState<string[]>([]);
  const [designerPick, setDesignerPick] = useState<string[]>([]);
  const [gamblerSeat, setGamblerSeat] = useState(-1);
  const [genSeat, setGenSeat] = useState(-1);
  const [cleanSeat, setCleanSeat] = useState(-1);
  const [ceoSeat, setCeoSeat] = useState(-1);
  const [ceoAmt, setCeoAmt] = useState(1);
  const [auctionAmt, setAuctionAmt] = useState(1);
  const [mynameCatSel, setMynameCatSel] = useState(1);
  const [mynameText, setMynameText] = useState('');
  const [blufferDecl, setBlufferDecl] = useState<Record<string, { r: number; s: string }>>({});
  // 每次进入宣告提示都从「照实」起步：上一轮的手改覆写不得跨回合残留
  useEffect(() => {
    if (view.prompt.k === 'blufferDeclare') setBlufferDecl({});
  }, [view.prompt.k]);
  const [inspectorPick, setInspectorPick] = useState('');
  const [cursePick, setCursePick] = useState<string[]>([]);
  /** 芯片购买：{defId, slot} —— 点购买后立即弹出弃牌区选牌 */
  const [chipBuying, setChipBuying] = useState<{ defId: string; slot: number } | null>(null);
  // 插入芯片二次确认：点选目标牌后弹出（防误触），确认才真正发送插入
  const [insertConfirm, setInsertConfirm] = useState<{ cardId: string; defId: string; buySlot?: number } | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** 鲜花/鸡蛋互动：选中的互动类型（再点对方面板发送） */
  const [reactMode, setReactMode] = useState<'flower' | 'egg' | null>(null);
  /** 连砸节流：点击间隔 <250ms 的投掷静默丢弃（与服务端 200ms 限频同量级，避免 RATE_LIMITED 报错刷屏） */
  const lastReactRef = useRef(0);
  const [infoCard, setInfoCard] = useState<string | null>(null); // 牌局记录中点击的牌 def id
  const [oppItems, setOppItems] = useState<{ name: string; defs: string[] } | null>(null);
  const [zoneModal, setZoneModal] = useState<ZoneModal>(null);
  /** 角色技能详情弹层（选将确认 / 座位徽章查看共用） */
  const [charDetail, setCharDetail] = useState<string | null>(null);
  const [detail, setDetail] = useState<BloodCardView | null>(null);
  const [ladderOpen, setLadderOpen] = useState(false);
  const [rewardOpen, setRewardOpen] = useState(false);
  /** 复制/屏蔽目标决策：发送后锁定到下一次 view 更新（防 >250ms 连点落在追加决策上误伤无辜芯片） */
  const [decisionBusy, setDecisionBusy] = useState(false);
  /** 牌局记录侧栏：宽屏默认展开，手机端默认收起（左缘小箭头切换） */
  const [logOpen, setLogOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 900);
  const [annHiddenAt, setAnnHiddenAt] = useState<number | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('none');
  const lockRef = useRef(0);
  const lastMsgRef = useRef('');
  const logRef = useRef<HTMLDivElement | null>(null);

  // ---- 音效钩子（克制挂点：亮牌/结算/终局/购买宣告，音量面板可全局关闭） ----
  const prevPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = view.phase;
    if (!prev || prev === view.phase) return;
    if (view.phase === 'reveal') playSfx('reveal');
    if (view.phase !== 'crownBid') setMyCrownBid(null); // 离开竞拍阶段清除本地出价回显
  }, [view.phase]);

  // 服务端确认「我还没出价」（断线期间点过出价但消息丢了 / 重连后）：清掉本地回显，重新可出价。
  // 依赖整个 view：断线重连后 phase/prompt.k 与断线前完全相同（Object.is 相等），只依赖它们会让 effect 不触发、
  // 按钮永久锁死而实际按 0 托管。prompt.k === 'crownBid' ⇔ 服务端无本座位出价（出价一经写入永不清除），语义权威。
  // 代价：点击与服务端入账之间若他人广播先到，高亮短暂闪烁后自愈（服务端对重复出价静默忽略）。
  useEffect(() => {
    if (view.phase === 'crownBid' && view.prompt.k === 'crownBid') setMyCrownBid(null);
  }, [view]);

  // 结算音：以「结算数据出现」为准（比阶段切换更可靠——settle 视图可能被快速确认跳过渲染）
  const prevResultRoundRef = useRef<number | null>(null);
  useEffect(() => {
    const key = view.result ? view.round : null;
    const prev = prevResultRoundRef.current;
    prevResultRoundRef.current = key;
    if (key == null || key === prev) return;
    playSfx('ticket');
  }, [view.result, view.round]);

  const prevFinalRef = useRef<string | null>(null);
  useEffect(() => {
    const key = view.final ? `w${view.final.winnerSeat}@r${view.round}` : null;
    const prev = prevFinalRef.current;
    prevFinalRef.current = key;
    if (!key || key === prev) return;
    if (view.me.seat < 0) return; // 观战者不播胜负音
    playSfx(view.final!.winnerSeat === view.me.seat ? 'win' : 'lose');
  }, [view.final]);

  const prevAnnAtRef = useRef(0);
  useEffect(() => {
    const at = view.announce?.at ?? 0;
    const prev = prevAnnAtRef.current;
    prevAnnAtRef.current = at;
    if (at && at !== prev) playSfx('coin');
  }, [view.announce]);

  // ---- 鲜花/鸡蛋飞行特效：全桌广播，从发送者面板飞向目标面板；鸡蛋落地震动 + 糊脸 ----
  useEffect(() => {
    return net.onFx(({ kind, from, to }) => {
      playFlyFx(kind, from, to);
    });
  }, []);

  // 连砸模式被打断即重置：打开任意弹层视为退出（要继续砸需再点 🥚/🌸），防关弹层后面板仍在热区误砸
  useEffect(() => {
    if (reactMode && (feedbackOpen || codexOpen || settingsOpen || infoCard || zoneModal || charDetail || detail || chatOpen)) {
      setReactMode(null);
    }
  }, [reactMode, feedbackOpen, codexOpen, settingsOpen, infoCard, zoneModal, charDetail, detail, chatOpen]);


  // 连砸模式：Esc 退出（弹层打开时把 Esc 让给弹层，避免一次按键叠加关闭两处）
  useEffect(() => {
    if (!reactMode) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.overlay')) return;
      setReactMode(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reactMode]);

  useEffect(() => {
    setDecisionBusy(false);
  }, [view]);

  // 黑市宣告特效数据（按效果类型定制）
  const annDef = view.announce ? BLOOD_MARKET_BY_ID.get(view.announce.defId) : undefined;
  const annFx = annDef?.effect.k ?? null;
  const annRoll = Number(/掷出\s*(\d)/.exec(view.announce?.extra ?? '')?.[1] ?? 0);

  // 对决演示：结算数据 → 双方摊牌（魁首在前，同一桌面依次翻牌展开，同屏对比牌型与点数）
  const [showdown, setShowdown] = useState<{
    rows: ShowdownRow[];
    winnerSeat: number;
    comparePipsFirst: boolean;
  } | null>(null);
  const lastShowdownRound = useRef<number | null>(null);

  useEffect(() => {
    if (!view.result) return;
    // 新对局 round 归零（重开/再来一场）：倒退即重置防重 key，否则新局首轮演示被吞、
    // sdConfirm 无浮层可关，只能干等服务端 30s 超时托管
    if (lastShowdownRound.current != null && view.round < lastShowdownRound.current) {
      lastShowdownRound.current = null;
    }
    if (lastShowdownRound.current === view.round) return;
    lastShowdownRound.current = view.round;
    const rows: ShowdownRow[] = view.result.rows.map((r) => {
      // 每张牌上挂载的强化芯片（同种合并显示 ×n；含未来“复制对手芯片”类效果的扩展点）
      const effects: ShowdownRow['effects'] = [];
      const seen = new Map<string, number>();
      for (const c of r.cards ?? []) {
        for (const id of c.chipIds) seen.set(id, (seen.get(id) ?? 0) + 1);
      }
      for (const [id, n] of seen) {
        const d = BLOOD_MARKET_BY_ID.get(id);
        if (d) effects.push({ chipName: n > 1 ? `${d.name}×${n}` : d.name, chipText: d.text });
      }
      return {
        seat: r.seat,
        name: r.name,
        cards: r.cards ?? [],
        catName: r.catName,
        pips: r.pips,
        cat: r.cat, // 服务端权威牌型（含角色技能修正）
        rank: r.rank,
        gainTickets: r.gainTickets,
        gainBlood: r.gainBlood,
        effects,
      };
    });
    setShowdown({
      rows,
      winnerSeat: view.result.winnerSeat,
      comparePipsFirst: view.result.comparePipsFirst,
    });
  }, [view.result, view.round, view.phase]);

  // 对决展示结束（全员确认 / 演示播完后 30s 超时推进）→ 弹窗自动关闭；终局模式由用户手动关闭
  useEffect(() => {
    if (showdown && !view.showdownWait && view.phase !== 'gameover') setShowdown(null);
  }, [view.showdownWait, view.phase, showdown]);

  // 我的结算互动（魅魔/票贩子/炸鸡店老板）就绪时自动收起演示浮层：
  // 互动按钮在 blood-actions 里，被 z-40 全屏演示浮层盖住点不到（此前魅魔技能看起来「无法发动」）
  useEffect(() => {
    if (
      showdown &&
      view.phase === 'settle' &&
      (view.prompt.k === 'succubusSteal' || view.prompt.k === 'scalperDeal' || view.prompt.k === 'fryerDel')
    ) {
      setShowdown(null);
    }
  }, [showdown, view.phase, view.prompt.k]);

  // 日志滚动：仅当停留在底部附近时自动滚到最新，向上翻阅历史不被顶走
  const logPinned = useRef(true);
  useEffect(() => {
    const el = logRef.current;
    if (el && logPinned.current) el.scrollTop = el.scrollHeight;
  }, [view.logSeq]);

  // 拔除芯片：自动打开弃牌区选择带芯片的牌；定点爆破受害者：自动打开弃牌区选牌
  // 阶段切换：清掉上一个阶段遗留的弹窗与插入状态（防残留 chipBuying 在后续阶段误发购买）
  useEffect(() => {
    if (view.prompt.k !== 'insertChip' && !chipBuying) return;
    if (view.prompt.k === 'insertChip') {
      // 免费/赠送芯片的插入挂起到来时，清掉购买流程残留——否则确认时误发旧 bBuy
      setChipBuying(null);
      setInsertConfirm(null);
      return;
    }
    if (view.prompt.k !== 'buy') {
      setChipBuying(null);
      setInsertConfirm(null);
      setZoneModal(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.prompt.k]);
  useEffect(() => {
    if (view.prompt.k === 'pullChip' || view.prompt.k === 'pinpointVictim') setZoneModal({ kind: 'discard' });
    if (view.prompt.k === 'secretDelete') setDelPick([]); // 同回合第二次廉价删除：清上次已删牌的选中残留
  }, [view.prompt.k]);

  const send = (msg: Parameters<typeof net.send>[0]) => {
    // 250ms 内相同 payload 去重（防双击重复发送）；不同操作不再一刀切丢弃——
    // 旧逻辑曾把捣蛋鬼逐目标连抽、itemAsk 链的连续应答静默吞掉且无任何 UI 反馈
    const key = JSON.stringify(msg);
    const t = Date.now();
    if (key === lastMsgRef.current && t - lockRef.current < 250) return;
    lastMsgRef.current = key;
    lockRef.current = t;
    net.send(msg);
  };

  const toggle = (list: string[], setList: (v: string[]) => void, id: string, max: number) => {
    if (list.includes(id)) {
      setList(list.filter((x) => x !== id));
      playSfx('tap');
    } else if (list.length < max) {
      setList([...list, id]);
      playSfx('tap');
    }
  };

  // 自己的角色技能对评估的修正（特型演员/枪手/杂技演员/女仆）
  const mySeatView = view.players.find((p) => p.seat === view.me.seat);
  const myCharId = mySeatView?.charOff ? null : view.me.tempChar || mySeatView?.charId || null;
  const toEvalMe = (cv: BloodCardView): EvalCard => applyCharEval([toEval(cv)], myCharId)[0];

  /**
   * 按引擎 evalCardsFor 同序评估一组（将组成出牌区的）牌：基础候选 → 仿制印章并集 → 角色技能改写。
   * 出牌选牌预览与确认排序都必须走这条管线——印章牌的最终牌型取决于它在出牌区内可「视为」的其他牌面，
   * 只做单牌候选会让预览/排序与结算口径背离（用户可见为：选了印章但预览不显示最终效果）。
   */
  const evalMyPlay = (cards: BloodCardView[]): EvalCard[] => {
    const evals = cards.map(toEval);
    const imitate = cards.map((cv) => cv.chipIds.some((id) => BLOOD_MARKET_BY_ID.get(id)?.effect.k === 'imitate'));
    return applyCharEval(applyImitate(evals, cards.map((c) => ({ r: c.r, s: c.s })), imitate), myCharId);
  };

  // 瞎掰王宣告默认值：取「含芯片/角色修正后的候选首项」——与引擎质疑核对口径一致（诚实宣告无需手改）
  const declareDefault = (cv: BloodCardView): { r: number; s: BloodCardView['s'] } => {
    // 仿制印章：候选替换为出牌区其他牌基础面的并集（与引擎 applyImitate 口径一致）
    if (cv.chipIds.some((id) => BLOOD_MARKET_BY_ID.get(id)?.effect.k === 'imitate')) {
      const ranks = new Set<number>();
      const suits = new Set<BloodCardView['s']>();
      (view.me.playCards ?? []).forEach((o) => {
        if (o.id === cv.id || o.s == null) return;
        ranks.add(o.r);
        suits.add(o.s);
      });
      if (ranks.size > 0) {
        return {
          r: Math.max(...ranks),
          s: [...suits].includes('s') ? 's' : [...suits][0],
        };
      }
    }
    const ev = applyCharEval([toEval(cv)], myCharId)[0];
    const suit = cv.s != null && ev.suits.includes(cv.s) ? cv.s : ev.suits[0];
    return { r: ev.ranks[0], s: suit };
  };

  const playHint = useMemo(() => {
    if (view.prompt.k !== 'play') return null;
    const chosen = view.me.hand.filter((c) => selPlay.includes(c.id));
    if (chosen.length === 0) return null;
    const hasStamp = chosen.some((cv) => cv.chipIds.some((id) => BLOOD_MARKET_BY_ID.get(id)?.effect.k === 'imitate'));
    return { ev: evalBloodHand(evalMyPlay(chosen)), hasStamp };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.prompt.k, view.me.hand, selPlay, myCharId]);

  /** 牌局记录中的【牌名】渲染为可点击（打开牌面详情）；非牌名（技能名等）保持纯文本 */
  const renderLogText = (text: string): React.ReactNode => {
    const parts = text.split(/(【[^】]+】)/g);
    return parts.map((part, i) => {
      const m = /^【([^】]+)】$/.exec(part);
      const def = m ? BLOOD_MARKET_BY_NAME.get(m[1]) : undefined;
      if (!m || !def) return <span key={i}>{part}</span>;
      return (
        <span
          key={i}
          className="log-card"
          title="点击查看牌面"
          onClick={() => setInfoCard(def.id)}
        >
          {part}
        </span>
      );
    });
  };

  const myTurnText = (): string => {
    switch (view.prompt.k) {
      case 'crownBid':
        return '特权证暗标：秘密出价（0弃/1稳/2进/3搏），出价最高者获得特权证';
      case 'pick':
        return '选将：点击角色牌放大查看技能，选择其一（超时自动选择）';
      case 'setup':
        return '初始构筑：选择至多 4 张删除（也可以全保留）';
      case 'swap': {
        // 塔罗师分步换牌：先抽（可选）→ 点选手牌弃置完成
        if (myCharId === 'tarot') {
          const drawn = view.me.swapDrawnIds.length;
          return drawn > 0
            ? `已先抽 ${drawn} 张（高亮）：须弃置恰好 ${drawn} 张完成换牌（可与原手牌混合选择）`
            : `换牌：可先抽 1-2 张再弃等量的牌，或直接选牌弃置（剩 ${view.me.swapLeft} 次，未用次数按 1次=1血筹 返还）`;
        }
        return `换牌：选至多 3 张弃置并抽满（剩 ${view.me.swapLeft} 次，未用次数按 1次=1血筹 返还）`;
      }
      case 'play':
        return '出牌：恰好选 5 张暗扣';
      case 'steal':
        return '血幕镀层（夺）：点击对方面板掠夺 1 血筹';
      case 'revealItem':
        return '对决宣告：是否使用道具';
      case 'itemAsk': {
        const def = BLOOD_MARKET_BY_ID.get(view.prompt.defId ?? '');
        const boundary = view.phase === 'revealPre' ? '对决阶段前' : '换牌阶段结束';
        return `${boundary}：是否使用【${def?.name ?? '道具'}】？（${def?.text ?? ''}）`;
      }
      case 'sdConfirm':
        return '对决展示：关闭演示浮层即确认，全员确认后统一进入购买阶段';
      case 'buy':
        return '购买：点击黑市牌购买（芯片会弹出弃牌区选插入目标），或跳过';
      case 'insertChip':
        return '强化芯片：从弃牌区选一张牌插入，点选后需二次确认（每张牌限 1 枚，点数范围 2-14）';
      case 'secretDelete':
        return `廉价删除：从弃牌区选至多 ${view.prompt.max ?? 0} 张删除`;
      case 'violentTarget':
        return '暴力删除：选择一方抽牌堆顶 3 张删除（需至少 3 张）';
      case 'refreshPick':
        return `再来一批：点选至多 ${view.prompt.max ?? 2} 张黑市牌换掉，之后可立即再买一次`;
      case 'remove':
        return `删牌：免费删 ${view.prompt.free ?? 1} 张，之后每张 ${view.prompt.cost ?? 2} 血筹（点开弃牌区选择）`;
      case 'reorg':
        return '重整：二选一';
      case 'poisonTarget':
        return '餐车投毒：点击对方面板选择目标';
      case 'freezeTarget':
        return '冻结车厢：点击对方面板选择目标';
      case 'amnesiaTarget':
        return '暂时失忆：点击对方面板选择目标';
      case 'boxRobTarget':
        return '黑厢抢夺：点击对方面板进行掷骰对决';
      case 'signalTarget':
        return '信号干扰器：点击对方面板，其随机弃1抽1';
      case 'demagTarget':
        return '消磁枪：点击对方面板，使其一张强化芯片失效';
      case 'pinpointClaim':
        return '定点爆破：点击对方面板选目标，再选点数确认';
      case 'irisGuess':
        return '赌徒虹膜：选择竞猜目标与牌型后确认';
      case 'eraserClaim':
        return '魔术橡皮：选择一种牌型，本回合其视为高牌';
      case 'pullChip':
        return '拔除芯片：点击弃牌区中带芯片的牌（+4🩸）';
      case 'preciseDel':
        return '精准删除：从抽到的 3 张中选择 0-2 张删除';
      case 'revealDecide':
        if (view.prompt.decision?.t === 'spring') return '弹簧夹层：选择花费 X 血筹令该牌临时 ±X 点';
        if (view.prompt.decision?.t === 'copy') return '复制芯片：点击一名玩家的芯片复制其效果（双生镜片除外）';
        return '屏蔽器：点击一名玩家的芯片令其本次对决失效';
      case 'barrierAsk':
        return `防护屏障：${view.prompt.eff ?? '有效果即将对你生效'} —— 是否抵消？`;
      /* ---- 拓展角色 ---- */
      case 'gamblerGuess':
        return '职业赌徒：选择本回合夺魁者（可猜自己，猜中 +（人数+2）🩸）';
      case 'bomberClaim':
        return '炸弹客：宣告 0-2 中的一个数字 X，获得 X 血筹（结算时将随机删牌）';
      case 'succubusSteal':
        return `魅魔：选择抢夺目标（${view.prompt.blood ?? 1}🩸），或直接获得等量血筹`;
      case 'scalperDeal':
        return '票贩子：支付 3 血筹向夺魁者强购 1 车票？';
      case 'studentDump':
        return '高中生：可弃光出牌区（视为高牌 0 点）获得 2 血筹并执行一次删牌';
      case 'studentRemove':
        return '高中生：打开弃牌区点击一张牌删除（支付 2 血筹），或放弃';
      case 'designerDiscard':
        return '桌游设计师：从出牌区选 1 张得 2 血筹，或 2 张得 4 血筹';
      case 'dogTarget':
        return '赌狗：选择一名玩家掷骰，删除其抽牌堆顶 X-1 张（X 为点数）';
      case 'generalChoice':
        return '将军：令一名玩家随机弃1摸1，或自己额外换牌一次';
      case 'vagrantDraw':
        return '无业游民：从一名对手的抽牌堆顶抽 2 张入手牌';
      case 'fryerDel':
        return '炸鸡店老板：点击本回合打出的牌，花 1 血筹删除 1 张（至多 3 张）';
      case 'curseTake':
        return '咒术师：选择取回角色牌下的哪些【5】入手牌';
      case 'godPeek':
        return '赌神：查看所有玩家手牌后，选择额外换牌一次或获得 1 血筹';
      case 'detectivePick':
        return '私家侦探：弃牌区 1 张置顶 / 至多 3 张置底 / 放弃得 1 血筹';
      case 'hackerSetup':
        return '黑客：初始构筑——从全牌库中恰好选 8 张删除';
      case 'smugglerMark':
        return '走私客：点击黑市一张牌标记（自己买-2，他人买须先付你 2 血筹）';
      case 'pirateRob':
        return '海盗：选择抢劫目标';
      case 'pirateDecide':
        return '海盗抢劫：【放弃】交 2 血筹，或【抵抗】掷骰对决';
      case 'auctionPick':
        return '瞎掰帝：查看黑市牌堆顶 2 张，暗置其中 1 张开始叫价';
      case 'auctionBid':
        return `瞎掰帝叫价：当前最高 ${view.prompt.amount ?? 0}🩸，出价须更高且不超过持有血筹（0 = 不叫价）`;
      case 'impDraw':
        return '捣蛋鬼：点击抽牌来源（对手抽牌堆），抽至手牌上限';
      case 'impRedeem':
        return '支付 1 血筹，从捣蛋鬼牌区赎回属于自己的所有牌？';
      case 'facelessPick':
        return '无面人：从两张角色牌中选择 1 张获得其技能（或永久转化）';
      case 'blufferDeclare':
        return '瞎掰王：默认照实宣告一键完成；想撒谎再逐张改点数花色后按下方宣告（随后依次询问质疑）';
      case 'blufferChallenge':
        return '瞎掰王宣告完毕：你是否质疑？';
      case 'ceoGive':
        return `霸道总裁：选择玩家与给予血筹（已累计 ${view.prompt.given ?? 0}🩸 给出），完成后点「结束给予」`;
      case 'ceoDecide':
        return `霸道总裁给予你 ${view.prompt.given ?? 0} 血筹：收下并弃光手牌重抽，或拒绝并支付双倍`;
      case 'agentAsk':
        return '特工：询问一名玩家交换出牌区（拒绝须付你 2 血筹）';
      case 'agentDecide':
        return '特工询问：是否交换出牌区？拒绝须支付 2 血筹';
      case 'mynameSet':
        return '我的名字？：选择一种牌型并为其自定义名称（任何人打出它你 +2🩸）';
      case 'cleanerDel':
        return '清洁工：选择目标玩家，从其弃牌区选牌删除（或随机删其抽牌堆一张，删自抽牌堆则重洗）';
      case 'pinpointVictim':
        // 服务端没有玩家侧跳过入口（超时托管兜底），不承诺「可跳过」
        return `定点爆破：从你的弃牌区点击一张 ${view.prompt.rank ?? 0} 点的牌删除（无匹配的牌则等待超时落空）`;
      default:
        return '等待其他玩家操作…';
    }
  };

  const handList = useMemo(() => {
    const base = view.prompt.k === 'setup' ? view.me.setupHand : view.me.hand;
    return sortHand(base, sortMode);
  }, [view.prompt.k, view.me.setupHand, view.me.hand, sortMode]);
  const handClickable = view.prompt.k === 'setup' || view.prompt.k === 'swap' || view.prompt.k === 'play';
  const handSel = view.prompt.k === 'setup' ? selSetup : view.prompt.k === 'play' ? selPlay : selSwap;
  const handSetSel = view.prompt.k === 'setup' ? setSelSetup : view.prompt.k === 'play' ? setSelPlay : setSelSwap;
  // 塔罗师分步换牌：本步「先抽」到手的牌（高亮显示，提示刚到手可弃）
  const justDrawnIds =
    view.prompt.k === 'swap' && myCharId === 'tarot' ? view.me.swapDrawnIds ?? [] : [];
  const handMax =
    view.prompt.k === 'setup'
      ? 4
      : view.prompt.k === 'play'
        ? 5
        : view.prompt.k === 'swap' && myCharId === 'idol'
          ? view.me.hand.length // 偶像：一次可弃任意数量（≥4 张 +1🩸，客户端此前写死 3 导致奖励不可达）
          : myCharId === 'tarot'
            ? 2
            : 3;

  /** 购买实付价（与服务端计价同口径）：吉祥物首次半价 / 魏王芯片-2 / 走私客标记位自己-2、他人+2。
   *  此前禁用按原价——折扣角色的合法购买被 UI 挡死且无任何提示。
   *  smugglerSlot 是全局标记栏位（服务端下发给所有人）：只有走私客本人买标记牌才 -2，其余人 +2。 */
  const effBuyCost = (slotIdx: number, m: { cost: number; defId: string | null; marked?: boolean }): number => {
    const def = BLOOD_MARKET_BY_ID.get(m.defId ?? '');
    let cost = m.cost;
    if (myCharId === 'mascot' && !view.me.firstBuyUsed) cost = Math.floor(cost / 2);
    if (myCharId === 'wei' && def?.kind === 'chip') cost = Math.max(0, cost - 2);
    if (myCharId === 'smuggler' && view.me.smugglerSlot === slotIdx) cost = Math.max(0, cost - 2);
    else if (m.marked) cost += 2;
    return cost;
  };

  // 与引擎 isChipInsertable 同规则：弃牌区目标牌能否插入指定芯片
  const chipInsertable = (c: BloodCardView, defId: string): boolean => {
    const def = BLOOD_MARKET_BY_ID.get(defId);
    if (!def) return false;
    if (c.chipIds.length > 0) return false;
    if (def.noJoker && (c.s == null || c.r === 0)) return false;
    if (def.effect.k === 'rankMod') {
      // 点数芯片不得插王（服务端同规则）：否则王失去万能性
      if (c.s == null || c.r === 0) return false;
      const v = c.r + def.effect.mod;
      if (v < 2 || v > 14) return false;
    }
    return true;
  };
  // 当前待插入的芯片（购买选目标 / 免费芯片待插入）
  const activeChipDefId = view.prompt.k === 'insertChip' ? view.prompt.defId : chipBuying?.defId;

  // 芯片插入模式下弃牌区点击
  const onDiscardClick = (c: BloodCardView) => {
    if (chipBuying) {
      // 不合法目标（已带芯片 / JOKER / 点数越界）：打开牌面详情而不是发送
      if (!chipInsertable(c, chipBuying.defId)) {
        setDetail(c);
        return;
      }
      // 先弹确认框，确认后才发送购买+插入
      setInsertConfirm({ cardId: c.id, defId: chipBuying.defId, buySlot: chipBuying.slot });
      return;
    }
    // 待插入芯片状态（如货箱盲掏免费获得的芯片）：点选目标牌后弹确认框
    if (view.prompt.k === 'insertChip') {
      if (!chipInsertable(c, view.prompt.defId ?? '')) {
        setDetail(c);
        return;
      }
      setInsertConfirm({ cardId: c.id, defId: view.prompt.defId ?? '' });
      return;
    }
    if (view.prompt.k === 'secretDelete') {
      toggle(delPick, setDelPick, c.id, view.prompt.max ?? 2);
      return;
    }
    if (view.prompt.k === 'pullChip') {
      if (c.chipIds.length === 0) return; // dim 仅样式：无芯片牌本地拦截，不发无效请求
      send({ t: 'bPullChip', cardId: c.id });
      setZoneModal(null);
      return;
    }
    if (view.prompt.k === 'pinpointVictim') {
      if (cardEffRank(c) !== (view.prompt.rank ?? 0)) return; // 点数不符不可选（服务端口径）
      send({ t: 'bPinpointVictimPick', cardId: c.id });
      setZoneModal(null);
      return;
    }
    if (view.prompt.k === 'remove') {
      toggle(selRemove, setSelRemove, c.id, 99);
      return;
    }
    if (view.prompt.k === 'studentRemove') {
      send({ t: 'bStudentDump', accept: true, cardId: c.id });
      setZoneModal(null);
      return;
    }
    if (view.prompt.k === 'detectivePick') {
      if (detMode === 'top') {
        send({ t: 'bDetectivePick', mode: 'top', cardIds: [c.id] });
        setZoneModal(null);
      } else {
        toggle(detPick, setDetPick, c.id, 3);
      }
    }
  };

  /** 通用座位选择按钮（目标类交互） */
  const seatButtons = (
    sel: number,
    setSel: (n: number) => void,
    opts: { includeSelf?: boolean; minDraw?: number } = {},
  ) =>
    view.players
      .filter(
        (p) =>
          (opts.includeSelf || p.seat !== view.me.seat) &&
          (opts.minDraw == null || p.drawCount >= opts.minDraw),
      )
      .map((p) => (
        <button
          key={p.seat}
          className={`btn tiny ${sel === p.seat ? 'primary' : ''}`}
          onClick={() => setSel(p.seat)}
        >
          {p.seat === view.me.seat ? '自己' : p.name}
        </button>
      ));

  const zoneTitle =
    zoneModal?.kind === 'discard'
      ? view.prompt.k === 'insertChip'
        ? `弃牌区（${view.me.discard.length}）· 点击一张牌插入芯片`
        : view.prompt.k === 'secretDelete'
          ? `弃牌区（${view.me.discard.length}）· 点击选择要删除的牌`
          : view.prompt.k === 'pullChip'
            ? (() => {
                const hasChipCard = view.me.discard.some((c) => c.chipIds.length > 0);
                return hasChipCard
                  ? `弃牌区（${view.me.discard.length}）· 点击带芯片的牌拔除（+4🩸）`
                  : '弃牌区没有带芯片的牌 · 可点下方放弃发动';
              })()
            : view.prompt.k === 'pinpointVictim'
              ? `弃牌区（${view.me.discard.length}）· 定点爆破：点击一张 ${view.prompt.rank} 点的牌删除`
              : view.prompt.k === 'studentRemove'
                ? `弃牌区（${view.me.discard.length}）· 点击一张牌删除（支付 2 血筹）`
                : view.prompt.k === 'detectivePick'
                  ? `弃牌区（${view.me.discard.length}）· ${detMode === 'top' ? '点击一张牌公示置顶' : '点击选择至多 3 张置底'}`
                  : `弃牌区（${view.me.discard.length}）`
      : zoneModal?.kind === 'removed'
        ? `删牌区（${view.me.removed.length}）`
        : '道具区';
  const zoneCards: BloodCardView[] =
    zoneModal?.kind === 'discard'
      ? [...view.me.discard].sort(byRankAsc)
      : zoneModal?.kind === 'removed'
        ? [...view.me.removed].sort(byRankAsc)
        : [];

  return (
    <div className="blood-shell">
      {/* 左侧：牌局记录列（小箭头可收起/展开；手机端为左侧抽屉） */}
      <aside className={`blood-side ${logOpen ? 'open' : ''}`}>
        <div className="box-title">牌局记录</div>
        <div
          className="blood-loglist"
          ref={logRef}
          onScroll={() => {
            const el = logRef.current;
            if (!el) return;
            logPinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
          }}
        >
          {view.log.map((l) => (
            <div key={l.seq} className={`log-line k-${l.kind}`}>
              {renderLogText(l.text)}
            </div>
          ))}
        </div>
      </aside>
      <button
        className={`blood-side-toggle ${logOpen ? 'open' : ''}`}
        title={logOpen ? '收起牌局记录' : '展开牌局记录'}
        onClick={() => setLogOpen((v) => !v)}
      >
        {logOpen ? '‹' : '›'}
      </button>

      {/* 右侧：竖屏牌桌 */}
      <div className="blood-main">
        <header className="page-bar">
          <span className="brand">血色牌局</span>
          <span>
            房间 <b>{view.code}</b> · 第 {view.round + 1} 回合 · 目标 {view.target} 车票
            {!spectating && (
              <button
                className="tag goal"
                title="查看名次奖励"
                style={{ marginLeft: 8 }}
                onClick={() => setRewardOpen(true)}
              >
                距目标 {Math.max(0, view.target - view.me.tickets)} 票 🏆
              </button>
            )}
            <button className="btn tiny ghost" style={{ marginLeft: 8 }} onClick={() => setCodexOpen(true)}>
              📖 图鉴
            </button>
            <button className="btn tiny ghost" style={{ marginLeft: 8 }} onClick={() => setSettingsOpen(true)}>
              ⚙
            </button>
            {!spectating && (
              <>
                <button
                  className={`btn tiny ${reactMode === 'flower' ? 'primary' : 'ghost'}`}
                  title="给对局中的玩家送鲜花：点后可连点对方面板连送，再点一次或按 Esc 退出"
                  onClick={() => setReactMode((m) => (m === 'flower' ? null : 'flower'))}
                >
                  🌸
                </button>
                <button
                  className={`btn tiny ${reactMode === 'egg' ? 'primary' : 'ghost'}`}
                  title="向对局中的玩家砸鸡蛋：点后可连点对方面板连砸，越点越快，再点一次或按 Esc 退出"
                  onClick={() => setReactMode((m) => (m === 'egg' ? null : 'egg'))}
                >
                  🥚
                </button>
                {reactMode && (
                  <span className="hint react-hint">
                    {reactMode === 'egg' ? '🥚 连砸模式：连点玩家面板 · 再点🥚或 Esc 退出' : '🌸 连送模式：连点玩家面板 · 再点🌸或 Esc 退出'}
                  </span>
                )}
              </>
            )}
            <button className="btn tiny ghost" style={{ marginLeft: 8 }} onClick={() => setFeedbackOpen(true)}>
              📨 反馈
            </button>
            <button className="btn tiny ghost" onClick={() => setHistoryOpen(true)} title="对局记录：本房间打完的每一局">
              📜
            </button>
            <button className="btn tiny ghost" onClick={() => setChatOpen(true)} title="聊天：房间成员 / 全服在线玩家">
              💬
            </button>
          </span>
          <span className="spacer" />
          {!spectating && view.phase !== 'gameover' && (
            <button
              className="btn small danger"
              onClick={() => {
                if (window.confirm('确定投降？本局判负并立即结束对局。')) send({ t: 'bResign' });
              }}
            >
              投降
            </button>
          )}
          <button
            className="btn small ghost"
            onClick={() => {
              if (window.confirm('确定退出房间？')) net.leaveRoom();
            }}
          >
            退出房间
          </button>
        </header>

        <PhaseBar phase={view.phase}>
          <Countdown deadline={view.deadline} offsetRef={offsetRef} />
        </PhaseBar>

        {/* 对决展示确认等待条：全员确认后服务端统一进入购买，倒计时同步 */}
        {view.showdownWait && (
          <div className="sd-wait">
            <span className="sd-wait-text">
              ⚔️ 等待所有玩家确认对决展示…
              <b>
                {view.showdownWait.done}/{view.showdownWait.total}
              </b>
            </span>
            <div className="sd-wait-track">
              <span style={{ width: `${(view.showdownWait.done / Math.max(1, view.showdownWait.total)) * 100}%` }} />
            </div>
          </div>
        )}

        {spectating && (
          <div className="spectate-banner">🔭 观战中 —— 对局结束后退出房间再重新加入即可入座</div>
        )}
        <div className="blood-area table-ring">
          {opponents.map((opp) => (
            <div
              key={opp.seat}
              data-seat={opp.seat}
              className={`bp-panel seat-${opp.seat % 4} ${oppRingArea(opp.seat, view)} ${view.turnSeat === opp.seat ? 'to-act' : ''} ${
                reactMode ? 'react-target' : ''
              }`}
              onClick={
                reactMode && !spectating
                  ? (e) => {
                      // 互动模式下点面板内操作按钮（掠夺/指定目标等）只走按钮自身动作，不同时误发互动
                      if ((e.target as HTMLElement).closest('button,.log-card')) return;
                      // 连砸：模式保持粘性，快速连点同一面板连续投掷；超速点击静默丢弃
                      const now = Date.now();
                      if (now - lastReactRef.current < 250) return;
                      lastReactRef.current = now;
                      send({ t: 'react', seat: opp.seat, kind: reactMode });
                    }
                  : undefined
              }
            >
              <div className="bp-head">
                <span className="bp-name">
                  {opp.name}
                  {!opp.connected && <span className="tag off">掉线</span>}
                </span>
                {opp.privilege && <span className="tag priv">👑特权证</span>}
                {opp.charId && (
                  <button
                    className="tag char"
                    title={opp.tempChar ? `当前技能：${BLOOD_CHAR_BY_ID.get(opp.tempChar)?.text ?? ''}` : undefined}
                    onClick={() => setCharDetail(opp.tempChar || opp.charId)}
                  >
                    🎭 {opp.tempChar
                      ? `无面人·当前【${BLOOD_CHAR_BY_ID.get(opp.tempChar)?.name ?? '?'}】`
                      : BLOOD_CHAR_BY_ID.get(opp.charId)?.name}
                  </button>
                )}
                <span className="spacer" />
                <span className="bp-res">
                  🩸{opp.blood} · 🎫{opp.tickets}
                </span>
              </div>
              <div className="bp-body">
                <div className="bp-cards">
                  {opp.played && view.phase === 'reveal'
                    ? opp.played.map((c) => <BCard key={c.id} c={c} size="sm" />)
                    : Array.from({ length: opp.locked ? 5 : 0 }, (_, i) => <CardView key={i} faceDown size="sm" />)}
                </div>
                <div className="bp-stats">
                  手牌 {opp.handCount} · 牌库 {opp.drawCount} ·{' '}
                  {opp.itemCount > 0 ? (
                    <span
                      className="log-card"
                      title="点击查看道具"
                      onClick={() => setOppItems({ name: opp.name, defs: opp.items ?? [] })}
                    >
                      道具 {opp.itemCount}
                    </span>
                  ) : (
                    <>道具 {opp.itemCount}</>
                  )}
                  {view.phase === 'swap' && !opp.swapDone && ` · 还可换 ${opp.swapLeft} 次`}
                  {opp.lastAction && <div className="bp-action">{opp.lastAction}</div>}
                  {opp.handName && (
                    <div className="bp-handname">
                      {opp.handName} {opp.pips}点
                    </div>
                  )}
                  {opp.impDiscard && opp.impDiscard.length > 0 && (
                    <div className="bp-impdiscard">
                      <span className="hint">🃏 公开弃牌区：</span>
                      {[...opp.impDiscard].sort(byRankAsc).map((c) => (
                        <BCard key={c.id} c={c} size="sm" />
                      ))}
                    </div>
                  )}
                  {view.prompt.k === 'steal' && (
                    <button
                      className="btn small danger"
                      disabled={opp.blood < (view.prompt.blood ?? 1)}
                      title={opp.blood < (view.prompt.blood ?? 1) ? '该对手血筹不足' : undefined}
                      onClick={() => send({ t: 'bSteal', seat: opp.seat })}
                    >
                      掠夺 {view.prompt.blood ?? 1} 血筹
                    </button>
                  )}
                  {TARGET_LABELS[view.prompt.k] && (
                    <button
                      className="btn small danger"
                      onClick={() => send({ t: 'bSecretTarget', seat: opp.seat })}
                    >
                      {TARGET_LABELS[view.prompt.k]}
                    </button>
                  )}
                  {view.prompt.k === 'pinpointClaim' && (
                    <button
                      className={`btn small ${pinSeat === opp.seat ? 'primary' : 'danger'}`}
                      onClick={() => setPinSeat(opp.seat)}
                    >
                      {pinSeat === opp.seat ? '✓ 爆破目标' : '选为爆破目标'}
                    </button>
                  )}
                  {view.prompt.k === 'irisGuess' && (
                    <button
                      className={`btn small ${irisSeat === opp.seat ? 'primary' : 'danger'}`}
                      onClick={() => setIrisSeat(opp.seat)}
                    >
                      {irisSeat === opp.seat ? '✓ 竞猜目标' : '选为竞猜目标'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          <div className="market-strip ring-center">
            <div className="market-title">
              黑市 <span className="hint">供应堆 {view.supplyCount} · 回收站 {view.recycleCount}</span>
            </div>
            <div className="market-slots">
              {view.market.map((m, i) => {
                const pickable = view.prompt.k === 'refreshPick';
                const smugPickable = view.prompt.k === 'smugglerMark' && m.defId != null;
                const selected = (pickable && refreshPick.includes(i)) || (smugPickable && smugSlot === i);
                return (
                  <div
                    key={i}
                    className={`market-card ${i >= 3 ? 'hot' : ''} ${selected ? 'sel' : ''} ${(pickable || smugPickable) && m.defId ? 'clickable' : ''}`}
                    onClick={
                      pickable && m.defId
                        ? () =>
                            setRefreshPick((s) =>
                              s.includes(i) ? s.filter((x) => x !== i) : s.length < (view.prompt.max ?? 2) ? [...s, i] : s,
                            )
                        : smugPickable
                          ? () => setSmugSlot(i)
                          : undefined
                    }
                  >
                    {m.defId ? (
                      <>
                        <div className="mc-head">
                          <b>{m.name}</b>
                          <span className={`mc-kind k-${m.kind}`}>
                            {m.kind === 'chip' ? '芯片' : m.kind === 'item' ? '道具' : '交易'}
                          </span>
                        </div>
                        <div className="mc-text">{m.text}</div>
                        <div className="mc-foot">
                          <span className="mc-cost">🩸{m.cost}</span>
                          {m.bonus > 0 && (
                            <span
                              className="mc-gain"
                              title="购买此牌时，栏位上累积的血筹随牌一起带走（是奖励，不加价）；每轮购买阶段结束最右两格各叠 1 血筹，牌被换掉则血筹一同弃置"
                            >
                              带走 🩸{m.bonus}
                            </span>
                          )}
                          {(view.me.smugglerSlot === i || m.marked) && <span className="mc-bonus">🚚已标记</span>}
                          <span className="spacer" />
                          {view.prompt.k === 'buy' && (
                            <button
                              className="btn tiny"
                              disabled={
                                view.me.blood < effBuyCost(i, m) ||
                                (BLOOD_MARKET_BY_ID.get(m.defId)?.kind === 'chip' && view.me.discard.length === 0)
                              }
                              title={
                                BLOOD_MARKET_BY_ID.get(m.defId)?.kind === 'chip' && view.me.discard.length === 0
                                  ? '弃牌区没有可插芯片的牌'
                                  : undefined
                              }
                              onClick={() => {
                                const def = BLOOD_MARKET_BY_ID.get(m.defId!);
                                if (def?.kind === 'chip') {
                                  setChipBuying({ defId: m.defId!, slot: i });
                                  setZoneModal({ kind: 'discard' });
                                } else {
                                  send({ t: 'bBuy', slot: i });
                                }
                              }}
                            >
                              购买
                            </button>
                          )}
                          {selected && <span className="mc-bonus">已选</span>}
                        </div>
                      </>
                    ) : (
                      <div className="mc-empty">已售空</div>
                    )}
                  </div>
                );
              })}
            </div>
            {view.prompt.k === 'smugglerMark' && (
              <div className="act-row" style={{ marginTop: 8 }}>
                <button
                  className="btn primary"
                  disabled={smugSlot < 0}
                  onClick={() => {
                    send({ t: 'bSmugglerMark', slot: smugSlot });
                    setSmugSlot(-1);
                  }}
                >
                  🚚 标记选中的黑市牌
                </button>
                <button className="btn" onClick={() => send({ t: 'bSmugglerMark', slot: -1 })}>
                  不标记
                </button>
              </div>
            )}
            {view.prompt.k === 'refreshPick' && (
              <div className="act-row" style={{ marginTop: 8 }}>
                <button
                  className="btn primary"
                  onClick={() => {
                    send({ t: 'bRefreshPick', slots: refreshPick });
                    setRefreshPick([]);
                  }}
                >
                  确认换一批（{refreshPick.length} 张），之后可再买一次
                </button>
              </div>
            )}
          </div>

          {!spectating && (
          <div className={`bp-panel mine ring-bottom seat-${view.me.seat % 4} self ${view.turnSeat === view.me.seat ? 'to-act' : ''}`} data-seat={view.me.seat}>
            <div className="bp-head">
              <span className="bp-name">
                {me.name}
                <em>（你）</em>
              </span>
              {me.privilege && <span className="tag priv">👑特权证</span>}
              {me.charId && !view.me.tempChar && (
                <button className="tag char" onClick={() => setCharDetail(me.charId)}>
                  🎭 {BLOOD_CHAR_BY_ID.get(me.charId)?.name}
                </button>
              )}
              {view.me.tempChar && (
                <button className="tag char" onClick={() => setCharDetail(view.me.tempChar!)}>
                  🎭 无面人·当前【{BLOOD_CHAR_BY_ID.get(view.me.tempChar)?.name ?? '?'}】
                </button>
              )}
              <span className="spacer" />
              {!spectating && (
                <button className="tag goal" title="查看名次奖励" onClick={() => setRewardOpen(true)}>
                  距目标 {Math.max(0, view.target - me.tickets)} 票 🏆
                </button>
              )}
              <span className="bp-res">
                🩸{view.me.blood} · 🎫{me.tickets}
              </span>
            </div>
            <div className="zone-buttons">
              <button className="btn small" onClick={() => setZoneModal({ kind: 'discard' })}>
                弃牌区 {view.me.discard.length}
              </button>
              <button className="btn small" onClick={() => setZoneModal({ kind: 'removed' })}>
                删牌区 {view.me.removed.length}
              </button>
              <button className="btn small" onClick={() => setZoneModal({ kind: 'items' })}>
                道具区 {view.me.items.length}
              </button>
              <span className="hint">牌库 {view.me.drawCount}</span>
            </div>
            <div className="hand-sort-row">
              <span className="hint">手牌排序</span>
              <button
                className={`btn tiny ${sortMode === 'suit' ? 'on' : ''}`}
                onClick={() => setSortMode((m) => (m === 'suit' ? 'none' : 'suit'))}
              >
                花色
              </button>
              <button
                className={`btn tiny ${sortMode === 'rank' ? 'on' : ''}`}
                onClick={() => setSortMode((m) => (m === 'rank' ? 'none' : 'rank'))}
              >
                点数
              </button>
            </div>
            <div className="my-hand">
              {handList.map((c) => (
                <div
                  key={c.id}
                  className={`hand-cell ${justDrawnIds.includes(c.id) ? 'just-drawn' : ''}`}
                >
                  <BCard
                    c={c}
                    size="lg"
                    selected={handClickable && handSel.includes(c.id)}
                    onClick={handClickable ? () => toggle(handSel, handSetSel, c.id, handMax) : undefined}
                  />
                  {justDrawnIds.includes(c.id) && <span className="drawn-tag">先抽</span>}
                  {c.chipIds.length > 0 && (
                    <div className="zone-chips">
                      {c.chipIds.map((id) => (
                        <span key={id}>【{BLOOD_MARKET_BY_ID.get(id)?.name}】</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {handList.length === 0 && <span className="hint">…</span>}
            </div>

            <div className="blood-actions">
              <div className="act-hint">{myTurnText()}</div>
              {view.prompt.k === 'play' && playHint && (
                <div className="play-hint">
                  当前选择：
                  {selPlay.length < 5 ? `还需 ${5 - selPlay.length} 张` : `【${playHint.ev.name}】· ${playHint.ev.pips} 点`}
                  {playHint.hasStamp && selPlay.length >= 5 && ' · 🪴 印章按出牌区内其他牌面取最优'}
                </div>
              )}
              {myCharId === 'faceless' && view.me.tempChar && (
                <button
                  className="btn"
                  onClick={() => send({ t: 'bFacelessConvert' })}
                  title="将当前持有的临时技能永久转化（不可逆转，之后不再抽角色牌）"
                >
                  🎭 永久转化为【{BLOOD_CHAR_BY_ID.get(view.me.tempChar)?.name}】
                </button>
              )}
              <div className="act-row">
                {view.prompt.k === 'setup' && (
                  <button
                    className="btn primary"
                    onClick={() => {
                      send({ t: 'bSetup', removed: selSetup });
                      setSelSetup([]);
                    }}
                  >
                    {selSetup.length > 0 ? `删除 ${selSetup.length} 张并保留其余` : '全部保留'}
                  </button>
                )}
                {view.prompt.k === 'swap' && (
                  <>
                    {myCharId === 'tarot' && view.me.swapDrawnIds.length === 0 && (
                      <div className="act-row wrap">
                        <span className="hint">塔罗师 · 先抽（可选）：</span>
                        {[1, 2].map((n) => (
                          <button
                            key={n}
                            className="btn tiny"
                            disabled={view.me.swapLeft <= 0}
                            onClick={() => {
                              // 抽立即生效：新牌到手后（高亮）再点选要弃置的牌
                              send({ t: 'bSwapDraw', count: n });
                              setSelSwap([]);
                            }}
                          >
                            🔮 先抽 {n} 张
                          </button>
                        ))}
                      </div>
                    )}
                    {(() => {
                      // 塔罗师等量置换：先抽 N 张就必须弃 N 张（可与手牌混合选择），完成时手牌数不变
                      const stagedTarot = myCharId === 'tarot' && view.me.swapDrawnIds.length > 0;
                      const need = view.me.swapDrawnIds.length;
                      return (
                        <>
                          <button
                            className="btn primary"
                            disabled={stagedTarot ? selSwap.length !== need : selSwap.length === 0}
                            title={
                              stagedTarot && selSwap.length !== need
                                ? `须弃置与先抽数量相同的牌（${need} 张）`
                                : undefined
                            }
                            onClick={() => {
                              send({ t: 'bSwap', cardIds: selSwap, drawCount: 0 });
                              playSfx('deal');
                              setSelSwap([]);
                            }}
                          >
                            {stagedTarot
                              ? `弃置 ${selSwap.length}/${need} 张 · 完成换牌`
                              : `换掉选中的 ${selSwap.length} 张`}
                          </button>
                          <button
                            className="btn"
                            disabled={stagedTarot}
                            title={stagedTarot ? `先完成本次换牌：弃置 ${need} 张` : undefined}
                            onClick={() => send({ t: 'bSwapStop' })}
                          >
                            停止换牌（剩余 {view.me.swapLeft} 次兑 {view.me.swapLeft}🩸）
                          </button>
                        </>
                      );
                    })()}
                    {myCharId === 'fryer' && (
                      <button
                        className="btn"
                        disabled={view.me.blood < 1}
                        onClick={() => send({ t: 'bFryerDraw' })}
                      >
                        🍗 支付 1 血筹抽 1 张牌
                      </button>
                    )}
                    {view.phase === 'swap' && myCharId === 'curse' &&
                      view.me.hand
                        // 「5」按最终点数判定（服务端 effR 含校准器/限流阀等芯片修正），与引擎口径一致
                        .filter((c) => (c.effR ?? c.r) === 5 && c.s != null)
                        .map((c) => (
                          <button
                            key={c.id}
                            className="btn"
                            title="咒术师：换牌阶段内随时可藏（换牌次数用尽也不影响）"
                            onClick={() => {
                              send({ t: 'bCurseHide', cardId: c.id });
                              setSelSwap((l) => l.filter((x) => x !== c.id)); // 牌已离手：从换牌选择中剔除
                            }}
                          >
                            ✨ 藏入{effLabel(c)}（抽1张+1🩸）
                          </button>
                        ))}

                    {myCharId === 'undertaker' && (
                      <button
                        className="btn"
                        disabled={selSwap.length === 0 || view.me.swapLeft <= 0}
                        onClick={() => {
                          send({ t: 'bUndertakerSwap', cardIds: selSwap });
                          setSelSwap([]);
                        }}
                      >
                        ⚰️ 特殊换牌：置 {selSwap.length} 张于角色牌上，从弃牌区随机取回
                      </button>
                    )}
                    {view.me.items.some((it) => it.name === '皮下密信') && (
                      <span className="hint">📜 皮下密信：换牌结束后会单独询问是否使用</span>
                    )}
                    {view.me.items.some((it) => it.name === '信号干扰器') && (
                      <span className="hint">📡 信号干扰器：换牌结束后会单独询问是否使用</span>
                    )}
                  </>
                )}
                {view.prompt.k === 'play' && (
                  <button
                    className="btn primary"
                    disabled={selPlay.length !== Math.min(5, view.me.hand.length)}
                    onClick={() => {
                      // 按牌型排序后发送，对决亮牌时自然有序（三条在前、顺子按序等）；含印章时按最终牌型排序
                      const chosen = handList.filter((c) => selPlay.includes(c.id));
                      const ev = evalBloodHand(evalMyPlay(chosen));
                      const ordered = sortHandByType(chosen, ev.cat);
                      send({ t: 'bPlay', cardIds: ordered.map((c) => c.id) });
                      playSfx('lock');
                      setSelPlay([]);
                    }}
                  >
                    确认出牌
                  </button>
                )}
                {view.prompt.k === 'play' &&
                  view.me.items.some((it) => it.name === '魔术橡皮') && (
                    <span className="hint">【魔术橡皮】：换牌结束后会单独询问是否使用</span>
                  )}
                {view.prompt.k === 'play' &&
                  ['广播喇叭', '赌徒虹膜', '荷官证'].map((nm) =>
                    view.me.items.some((it) => it.name === nm) ? (
                      <span key={nm} className="hint">
                        【{nm}】：全员出牌后会单独询问是否使用
                      </span>
                    ) : null,
                  )}
                {view.prompt.k === 'itemAsk' && (() => {
                  const def = BLOOD_MARKET_BY_ID.get(view.prompt.defId ?? '');
                  const needBlood = def?.effect.k === 'secretNoteFx' ? 2 : 0;
                  const boundary = view.phase === 'revealPre' ? '对决阶段前' : '换牌阶段结束';
                  return (
                    <>
                      <span className="hint">
                        {boundary}：是否使用【{def?.name ?? '道具'}】？（{def?.text ?? ''}）
                      </span>
                      <button
                        className="btn primary"
                        disabled={view.me.blood < needBlood}
                        onClick={() => send({ t: 'bItemAsk', use: true })}
                      >
                        使用【{def?.name ?? '道具'}】
                      </button>
                      <button className="btn" onClick={() => send({ t: 'bItemAsk', use: false })}>
                        不使用
                      </button>
                    </>
                  );
                })()}
                {view.prompt.k === 'revealItem' && (
                  <>
                    {view.me.items
                      .filter((it) => BLOOD_MARKET_BY_ID.get(it.defId)?.effect.k === 'demagNullify')
                      .map((it) => (
                        <button key={it.id} className="btn primary" onClick={() => send({ t: 'bUseItem', itemId: it.id })}>
                          使用【{it.name}】
                        </button>
                      ))}
                    <button className="btn" onClick={() => send({ t: 'bUseItem', itemId: null })}>
                      跳过宣告
                    </button>
                  </>
                )}
                {view.prompt.k === 'buy' && (
                  <>
                    <button className="btn" onClick={() => send({ t: 'bPassBuy' })}>
                      跳过购买
                    </button>
                    {myCharId === 'seer' && (view.me.seerZone ?? []).length > 0 && (
                      <span className="act-row wrap">
                        <span className="hint">🔮 天意（价格-2）：</span>
                        {view.me.seerZone!.map((z, i) => (
                          <button
                            key={`${z.defId}-${i}`}
                            className="btn tiny"
                            disabled={view.me.blood < z.cost}
                            onClick={() => send({ t: 'bBuySeer', idx: i })}
                          >
                            {z.name}（{z.cost}🩸）
                          </button>
                        ))}
                      </span>
                    )}
                  </>
                )}
                {view.prompt.k === 'insertChip' && (
                  <button
                    className="btn"
                    onClick={() => {
                      send({ t: 'bInsertSkip' });
                      setChipBuying(null);
                    }}
                  >
                    放弃（芯片进回收站）
                  </button>
                )}
                {view.prompt.k === 'secretDelete' && (
                  <>
                    <button
                      className="btn primary"
                      onClick={() => {
                        send({ t: 'bSecretDelete', cardIds: delPick });
                        setDelPick([]);
                      }}
                    >
                      确认删除（{delPick.length} 张）
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bSecretDelete', cardIds: [] })}>
                      不删
                    </button>
                  </>
                )}
                {view.prompt.k === 'violentTarget' && (
                  <>
                    <button
                      className="btn primary"
                      disabled={view.me.drawCount < 3}
                      title={view.me.drawCount < 3 ? '自己抽牌堆不足 3 张' : undefined}
                      onClick={() => send({ t: 'bViolent', seat: view.me.seat })}
                    >
                      删自己牌堆顶3张（{view.me.drawCount} 张）
                    </button>
                    {opponents.map((o) => (
                      <button
                        key={o.seat}
                        className="btn danger"
                        disabled={o.drawCount < 3}
                        onClick={() => send({ t: 'bViolent', seat: o.seat })}
                      >
                        删{o.name}牌堆顶3张（{o.drawCount} 张）
                      </button>
                    ))}
                    <button className="btn" onClick={() => send({ t: 'bViolent', seat: -1 })}>
                      放弃
                    </button>
                  </>
                )}
                {view.prompt.k === 'remove' && (
                  <>
                    <button
                      className="btn primary"
                      disabled={
                        selRemove.length === 0 ||
                        // 血筹不足必报 NO_BLOOD：与购买按钮同口径，超预算直接禁用
                        Math.max(0, selRemove.length - (view.prompt.free ?? 1)) * (view.prompt.cost ?? 2) >
                          view.me.blood
                      }
                      onClick={() => {
                        send({ t: 'bRemove', cardIds: selRemove });
                        setSelRemove([]);
                      }}
                    >
                      删除 {selRemove.length} 张（费用{' '}
                      {Math.max(0, selRemove.length - (view.prompt.free ?? 1)) * (view.prompt.cost ?? 2)}🩸）
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bRemoveDone' })}>
                      结束（不删牌）
                    </button>
                  </>
                )}
                {view.prompt.k === 'pinpointClaim' && (
                  <div className="act-row wrap">
                    <span className="hint">
                      爆破目标：{pinSeat >= 0 ? view.players.find((p) => p.seat === pinSeat)?.name : '先点击对方面板选择'}
                    </span>
                    {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((r) => (
                      <button
                        key={r}
                        className="btn tiny"
                        disabled={pinSeat < 0}
                        onClick={() => {
                          send({ t: 'bPinpoint', seat: pinSeat, rank: r });
                          setPinSeat(-1);
                        }}
                      >
                        {r === 14 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : r}
                      </button>
                    ))}
                  </div>
                )}
                {view.prompt.k === 'eraserClaim' && (
                  <div className="act-row wrap">
                    <span className="hint">宣告视为高牌的牌型：</span>
                    <select value={eraserCat} onChange={(e) => setEraserCat(Number(e.target.value))}>
                      {HAND_LADDER.map((h, i) => (
                        <option key={h.name} value={14 - i}>
                          {h.name}
                          {h.chipOnly ? '（芯片）' : ''}
                        </option>
                      ))}
                    </select>
                    <button className="btn primary" onClick={() => send({ t: 'bEraserClaim', cat: eraserCat })}>
                      宣告
                    </button>
                  </div>
                )}
                {view.prompt.k === 'irisGuess' && (
                  <>
                    <div className="act-row wrap">
                      <span className="hint">竞猜目标：</span>
                      {view.players
                        .filter((p) => p.seat !== view.me.seat)
                        .map((p) => (
                          <button
                            key={p.seat}
                            className={`btn tiny ${irisSeat === p.seat ? 'primary' : ''}`}
                            onClick={() => setIrisSeat(p.seat)}
                          >
                            {p.name}
                          </button>
                        ))}
                      <button
                        className={`btn tiny ${irisSeat === view.me.seat ? 'primary' : ''}`}
                        onClick={() => setIrisSeat(view.me.seat)}
                      >
                        自己
                      </button>
                    </div>
                    <div className="act-row wrap">
                      <span className="hint">猜测牌型：</span>
                      <select value={irisCat} onChange={(e) => setIrisCat(Number(e.target.value))}>
                        {HAND_LADDER.map((h, i) => (
                          <option key={h.name} value={14 - i}>
                            {h.name}
                          </option>
                        ))}
                      </select>
                      <button
                        className="btn primary"
                        disabled={irisSeat < 0}
                        onClick={() => {
                          send({ t: 'bIrisGuess', seat: irisSeat, cat: irisCat });
                          setIrisSeat(-1);
                        }}
                      >
                        确认竞猜（猜中+3🩸，其车票-4）
                      </button>
                    </div>
                  </>
                )}
                {view.prompt.k === 'preciseDel' && (
                  <>
                    <div className="my-hand">
                      {(view.prompt.cards ?? []).map((c) => (
                        <div key={c.id} className="hand-cell">
                          <BCard
                            c={{ ...c, s: c.s as BloodCardView['s'], chipIds: [] }}
                            size="lg"
                            selected={precisePick.includes(c.id)}
                            onClick={() =>
                              setPrecisePick((s2) =>
                                s2.includes(c.id) ? s2.filter((x) => x !== c.id) : s2.length < 2 ? [...s2, c.id] : s2,
                              )
                            }
                          />
                        </div>
                      ))}
                    </div>
                    <div className="act-row">
                      <button
                        className="btn primary"
                        onClick={() => {
                          send({ t: 'bPreciseDel', cardIds: precisePick });
                          setPrecisePick([]);
                        }}
                      >
                        删除选中的 {precisePick.length} 张（其余弃置）
                      </button>
                    </div>
                  </>
                )}
                {view.prompt.k === 'revealDecide' && view.prompt.decision?.t === 'spring' && (
                  <div className="act-row wrap">
                    <span className="hint">弹簧夹层 · 该牌临时 ±X（X=血筹）：</span>
                    {[-10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((m) => {
                      const springCard = view.players
                        .find((p) => p.seat === view.me.seat)
                        ?.played?.find((c) => c.id === view.prompt.decision?.cardId);
                      const base = springCard ? cardEffRank(springCard) : 0;
                      const out = base + m < 2 || base + m > 14;
                      return (
                        <button
                          key={m}
                          className="btn tiny"
                          disabled={view.me.blood < Math.abs(m) || out}
                          title={out ? `超出 2-14（当前有效点数 ${base}）` : undefined}
                          onClick={() => send({ t: 'bSpringUse', chipId: view.prompt.chipId ?? '', mod: m })}
                        >
                          {m > 0 ? `+${m}` : m}
                        </button>
                      );
                    })}
                    <button className="btn" onClick={() => send({ t: 'bSkipDecision' })}>
                      跳过
                    </button>
                  </div>
                )}
                {view.prompt.k === 'revealDecide' && (view.prompt.decision?.t === 'copy' || view.prompt.decision?.t === 'shield') && (
                  <div className="act-row wrap">
                    <span className="hint">
                      {view.prompt.decision?.t === 'copy' ? '复制目标（点击复制其效果）：' : '屏蔽目标（点击令其失效）：'}
                    </span>
                    {view.players.flatMap((pl) =>
                      (pl.played ?? []).flatMap((c) =>
                        c.chipIds.map((defId) => (
                          <button
                            key={`${pl.seat}-${c.id}-${defId}`}
                            className="btn tiny"
                            disabled={
                              decisionBusy ||
                              (view.prompt.decision?.t === 'copy' && (defId === 'twinLens' || pl.seat === view.me.seat))
                            }
                            title={view.prompt.decision?.t === 'copy' && pl.seat === view.me.seat ? '不能复制自己的芯片' : undefined}
                            onClick={() => {
                              if (decisionBusy) return;
                              setDecisionBusy(true);
                              send({ t: 'bRevealChipTarget', seat: pl.seat, cardId: c.id, defId });
                            }}
                          >
                            {pl.seat === view.me.seat ? '自己' : pl.name}·{BLOOD_MARKET_BY_ID.get(defId)?.name}
                          </button>
                        )),
                      ),
                    )}
                    <button className="btn" onClick={() => send({ t: 'bSkipDecision' })}>
                      跳过
                    </button>
                  </div>
                )}
                {view.prompt.k === 'barrierAsk' && (
                  <div className="act-row">
                    <span className="hint">{view.prompt.eff}</span>
                    <button className="btn primary" onClick={() => send({ t: 'bBarrierDecide', use: true })}>
                      🛡️ 使用防护屏障抵消
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bBarrierDecide', use: false })}>
                      允许生效
                    </button>
                  </div>
                )}
                {view.prompt.k === 'demagPick' && (() => {
                  const tp = view.players.find((p) => p.seat === view.prompt.targetSeat);
                  const chips = (tp?.played ?? []).flatMap((c) => c.chipIds.map((defId) => ({ cardId: c.id, defId })));
                  return (
                    <div className="act-row wrap">
                      <span className="hint">消磁枪 · 选择 {tp?.name ?? '目标'} 出牌区要失效的芯片：</span>
                      {chips.length === 0 && <span className="hint">无芯片</span>}
                      {chips.map(({ cardId, defId }) => (
                        <button
                          key={`${cardId}-${defId}`}
                          className="btn tiny"
                          onClick={() => send({ t: 'bDemagPick', cardId, defId })}
                        >
                          {tp?.name}·{BLOOD_MARKET_BY_ID.get(defId)?.name}
                        </button>
                      ))}
                    </div>
                  );
                })()}
                {view.prompt.k === 'pinpointVictim' && (
                  <div className="act-row wrap">
                    <span className="hint">
                      定点爆破：你的弃牌区将打开，点击一张{' '}
                      <b>{view.prompt.rank === 14 ? 'A' : view.prompt.rank === 13 ? 'K' : view.prompt.rank === 12 ? 'Q' : view.prompt.rank === 11 ? 'J' : view.prompt.rank}</b>{' '}
                      点的牌删除
                    </span>
                  </div>
                )}
                {view.prompt.k === 'reorg' && (
                  <>
                    <button className="btn primary" onClick={() => send({ t: 'bReorg', choice: 'reshuffle' })}>
                      重洗牌库（弃牌堆+牌库合成新牌库）
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bReorg', choice: 'blood', pickCardId: inspectorPick || undefined })}>
                      获得 2 血筹
                    </button>
                  </>
                )}
                {view.prompt.k === 'reorg' && myCharId === 'inspector' && view.me.discard.length > 0 && (
                  <div className="act-row wrap">
                    <span className="hint">质检员 · 不重洗时可公示 1 张弃牌置顶：</span>
                    {[...view.me.discard].sort(byRankAsc).map((c) => (
                      <button
                        key={c.id}
                        className={`btn tiny ${inspectorPick === c.id ? 'primary' : ''}`}
                        onClick={() => setInspectorPick(inspectorPick === c.id ? '' : c.id)}
                      >
                        {cardLabel(c)}
                      </button>
                    ))}
                    {inspectorPick && (
                      <button className="btn tiny" onClick={() => setInspectorPick('')}>
                        不选
                      </button>
                    )}
                  </div>
                )}
                {/* ---- 拓展角色交互 ---- */}
                {view.prompt.k === 'gamblerGuess' && (
                  <div className="act-row wrap">
                    {seatButtons(gamblerSeat, setGamblerSeat, { includeSelf: true })}
                    <button
                      className="btn primary"
                      disabled={gamblerSeat < 0}
                      onClick={() => {
                        send({ t: 'bGamblerGuess', seat: gamblerSeat });
                        setGamblerSeat(-1);
                      }}
                    >
                      确认竞猜
                    </button>
                  </div>
                )}
                {view.prompt.k === 'bomberClaim' && (
                  <div className="act-row wrap">
                    {[0, 1, 2].map((x) => (
                      <button key={x} className="btn primary" onClick={() => send({ t: 'bBomberClaim', x })}>
                        宣告 X={x}{x > 0 ? `（+${x}🩸）` : ''}
                      </button>
                    ))}
                  </div>
                )}
                {view.prompt.k === 'succubusSteal' && (
                  <div className="act-row wrap">
                    <span className="hint">抢夺目标（{view.prompt.blood ?? 1}🩸）：</span>
                    {seatButtons(gamblerSeat, setGamblerSeat)}
                    <button
                      className="btn primary"
                      disabled={gamblerSeat < 0}
                      onClick={() => {
                        send({ t: 'bSuccubusSteal', seat: gamblerSeat });
                        setGamblerSeat(-1);
                      }}
                    >
                      抢夺
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bSuccubusSteal', seat: -1 })}>
                      直接获得 {view.prompt.blood ?? 1}🩸
                    </button>
                  </div>
                )}
                {view.prompt.k === 'scalperDeal' && (
                  <div className="act-row">
                    <button className="btn primary" onClick={() => send({ t: 'bScalperDeal', accept: true })}>
                      支付 3🩸 强购 1 车票
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bScalperDeal', accept: false })}>
                      放弃
                    </button>
                  </div>
                )}
                {view.prompt.k === 'studentDump' && (
                  <div className="act-row">
                    <button className="btn primary" onClick={() => send({ t: 'bStudentDump', accept: true })}>
                      弃光出牌区（+2🩸 + 一次删牌）
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bStudentDump', accept: false })}>
                      保留出牌区
                    </button>
                  </div>
                )}
                {view.prompt.k === 'studentRemove' && (
                  <div className="act-row">
                    <button className="btn primary" onClick={() => setZoneModal({ kind: 'discard' })}>
                      打开弃牌区选牌删除（2🩸）
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bStudentDump', accept: false })}>
                      放弃删牌
                    </button>
                  </div>
                )}
                {view.prompt.k === 'designerDiscard' && (
                  <>
                    <div className="my-hand">
                      {(view.me.playCards ?? []).map((c) => (
                        <div key={c.id} className="hand-cell">
                          <BCard
                            c={c}
                            size="lg"
                            selected={designerPick.includes(c.id)}
                            onClick={() => toggle(designerPick, setDesignerPick, c.id, 2)}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="act-row">
                      <button
                        className="btn primary"
                        onClick={() => {
                          send({ t: 'bDesignerDiscard', cardIds: designerPick });
                          setDesignerPick([]);
                        }}
                      >
                        弃置 {designerPick.length} 张（+{designerPick.length * 2}🩸）
                      </button>
                    </div>
                  </>
                )}
                {view.prompt.k === 'dogTarget' && (
                  <div className="act-row wrap">
                    {seatButtons(gamblerSeat, setGamblerSeat, { includeSelf: true })}
                    <button
                      className="btn primary"
                      disabled={gamblerSeat < 0}
                      onClick={() => {
                        send({ t: 'bDogTarget', seat: gamblerSeat });
                        setGamblerSeat(-1);
                      }}
                    >
                      掷骰
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bDogTarget', seat: -1 })}>
                      放弃发动
                    </button>
                  </div>
                )}
                {view.prompt.k === 'generalChoice' && (
                  <>
                    <div className="act-row wrap">
                      <span className="hint">弃1摸1目标：</span>
                      {seatButtons(genSeat, setGenSeat)}
                    </div>
                    <div className="act-row">
                      <button
                        className="btn primary"
                        disabled={genSeat < 0}
                        onClick={() => {
                          send({ t: 'bGeneralChoice', mode: 'gift', seat: genSeat });
                          setGenSeat(-1);
                        }}
                      >
                        令其随机弃1摸1
                      </button>
                      <button className="btn" onClick={() => send({ t: 'bGeneralChoice', mode: 'extra' })}>
                        自己额外换牌一次
                      </button>
                      <button className="btn" onClick={() => send({ t: 'bGeneralChoice', mode: 'skip' })}>
                        放弃
                      </button>
                    </div>
                  </>
                )}
                {view.prompt.k === 'vagrantDraw' && (
                  <div className="act-row wrap">
                    {seatButtons(gamblerSeat, setGamblerSeat, { minDraw: 2 })}
                    <button
                      className="btn primary"
                      disabled={gamblerSeat < 0}
                      onClick={() => {
                        send({ t: 'bVagrantDraw', seat: gamblerSeat });
                        setGamblerSeat(-1);
                      }}
                    >
                      抽 2 张
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bVagrantDraw', seat: -1 })}>
                      放弃
                    </button>
                  </div>
                )}
                {view.prompt.k === 'fryerDel' &&
                  (() => {
                    // 牌源不能取 view.me.playCards：引擎在挂起 fryerDel **之前**就把出牌区并入了弃牌区
                    // （engine: p.discard.push(...p.play); p.play = []），于是面板恒为空、技能只能放弃。
                    // 结算结果里保留着本座位这一行打出的牌，与自己的弃牌区相交即服务端校验的
                    //「本回合打出的牌 ∩ 弃牌堆」，重连后也能恢复。
                    const mine = new Set((view.me.discard ?? []).map((c) => c.id));
                    const row = (view.result?.rows ?? []).find((r) => r.seat === view.me.seat);
                    const cards = (row?.cards ?? []).filter((c) => mine.has(c.id));
                    return (
                      <>
                        <div className="my-hand">
                          {cards.map((c) => (
                            <div key={c.id} className="hand-cell">
                              {/* 预算 = min(剩余次数, 血筹)：超预算点击必报 TOO_MANY/NO_BLOOD，禁点并给提示 */}
                              <BCard
                                c={c}
                                size="lg"
                                onClick={
                                  view.me.blood >= 1 && (view.prompt.max ?? 3) >= 1
                                    ? () => send({ t: 'bFryerDel', cardIds: [c.id], done: false })
                                    : undefined
                                }
                              />
                            </div>
                          ))}
                        </div>
                        <div className="act-row">
                          <span className="hint">
                            剩余可删 {Math.min(view.prompt.max ?? 3, view.me.blood)} 张（每张 1🩸）
                          </span>
                          <button className="btn" onClick={() => send({ t: 'bFryerDel', cardIds: [], done: true })}>
                            结束删牌
                          </button>
                        </div>
                      </>
                    );
                  })()}
                {view.prompt.k === 'curseTake' && (
                  <>
                    <div className="my-hand">
                      {(view.me.stash?.curse ?? []).map((c) => (
                        <div key={c.id} className="hand-cell">
                          <BCard
                            c={c}
                            size="lg"
                            selected={cursePick.includes(c.id)}
                            onClick={() => toggle(cursePick, setCursePick, c.id, 99)}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="act-row">
                      <button
                        className="btn primary"
                        onClick={() => {
                          send({ t: 'bCurseTake', cardIds: cursePick });
                          setCursePick([]);
                        }}
                      >
                        取回选中的 {cursePick.length} 张
                      </button>
                      <button className="btn" onClick={() => send({ t: 'bCurseTake', cardIds: [] })}>
                        全部保留在角色牌下
                      </button>
                    </div>
                  </>
                )}
                {view.prompt.k === 'godPeek' && (
                  <>
                    <div className="act-row wrap">
                      {view.me.peekHands?.map((ph) => (
                        <span key={ph.seat} className="hint">
                          {view.players.find((p) => p.seat === ph.seat)?.name}：{ph.cards.map(cardLabel).join(' ') || '（空）'}
                        </span>
                      ))}
                    </div>
                    <div className="act-row">
                      <button className="btn primary" onClick={() => send({ t: 'bGodPeekChoice', mode: 'extra' })}>
                        额外换牌一次
                      </button>
                      <button className="btn" onClick={() => send({ t: 'bGodPeekChoice', mode: 'blood' })}>
                        获得 1 血筹
                      </button>
                    </div>
                  </>
                )}
                {view.prompt.k === 'detectivePick' && (
                  <div className="act-row wrap">
                    <button
                      className={`btn tiny ${detMode === 'top' ? 'primary' : ''}`}
                      onClick={() => setDetMode('top')}
                    >
                      置顶模式（1张）
                    </button>
                    <button
                      className={`btn tiny ${detMode === 'bottom' ? 'primary' : ''}`}
                      onClick={() => setDetMode('bottom')}
                    >
                      置底模式（至多3张）
                    </button>
                    <button className="btn" onClick={() => setZoneModal({ kind: 'discard' })}>
                      打开弃牌区
                    </button>
                    {detMode === 'bottom' && detPick.length > 0 && (
                      <button
                        className="btn primary"
                        onClick={() => {
                          send({ t: 'bDetectivePick', mode: 'bottom', cardIds: detPick });
                          setDetPick([]);
                          setZoneModal(null);
                        }}
                      >
                        确认置底 {detPick.length} 张
                      </button>
                    )}
                    <button
                      className="btn"
                      onClick={() => {
                        send({ t: 'bDetectivePick', mode: 'skip', cardIds: [] });
                        setDetPick([]);
                        setZoneModal(null);
                      }}
                    >
                      放弃（+1🩸）
                    </button>
                  </div>
                )}
                {view.prompt.k === 'hackerSetup' && (
                  <>
                    <div className="my-hand">
                      {(view.prompt.cards ?? []).map((c) => (
                        <div key={c.id} className="hand-cell">
                          <BCard
                            c={{ ...c, s: c.s as BloodCardView['s'], chipIds: [] }}
                            size="lg"
                            selected={delPick.includes(c.id)}
                            onClick={() => toggle(delPick, setDelPick, c.id, 8)}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="act-row">
                      <button
                        className="btn primary"
                        disabled={delPick.length !== 8}
                        onClick={() => {
                          send({ t: 'bHackerSetup', removed: delPick });
                          setDelPick([]);
                        }}
                      >
                        删除选中的 {delPick.length}/8 张
                      </button>
                    </div>
                  </>
                )}
                {view.prompt.k === 'pirateRob' && (
                  <div className="act-row wrap">
                    {seatButtons(gamblerSeat, setGamblerSeat)}
                    <button
                      className="btn primary"
                      disabled={gamblerSeat < 0}
                      onClick={() => {
                        send({ t: 'bPirateRob', seat: gamblerSeat });
                        setGamblerSeat(-1);
                      }}
                    >
                      抢劫
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bPirateRob', seat: -1 })}>
                      放弃
                    </button>
                  </div>
                )}
                {view.prompt.k === 'pirateDecide' && (
                  <div className="act-row">
                    <button className="btn primary" onClick={() => send({ t: 'bPirateDecide', resist: false })}>
                      放弃（交 2🩸，不足全给）
                    </button>
                    <button className="btn danger" onClick={() => send({ t: 'bPirateDecide', resist: true })}>
                      抵抗（轮流掷骰）
                    </button>
                  </div>
                )}
                {view.prompt.k === 'auctionPick' && (
                  <div className="act-row wrap">
                    {(view.prompt.options ?? []).map((defId, i) => (
                      <button
                        key={`${defId}-${i}`}
                        className="btn primary"
                        onClick={() => send({ t: 'bAuctionPick', idx: i })}
                      >
                        暗置【{BLOOD_MARKET_BY_ID.get(defId)?.name}】并开始叫价
                      </button>
                    ))}
                    <button className="btn" onClick={() => send({ t: 'bAuctionPick', idx: -1 })}>
                      不发动拍卖
                    </button>
                  </div>
                )}
                {view.prompt.k === 'auctionBid' && (
                  <div className="act-row wrap">
                    <span className="hint">出价（当前最高 {view.prompt.amount ?? 0}🩸，持有 {view.me.blood}🩸）：</span>
                    <input
                      type="number"
                      min={0}
                      max={view.me.blood}
                      value={auctionAmt}
                      onChange={(e) => setAuctionAmt(Number(e.target.value))}
                      style={{ width: 72 }}
                    />
                    <button
                      className="btn primary"
                      disabled={
                        !Number.isFinite(auctionAmt) ||
                        !Number.isInteger(auctionAmt) ||
                        auctionAmt <= (view.prompt.amount ?? 0) ||
                        auctionAmt > view.me.blood
                      }
                      onClick={() => send({ t: 'bAuctionBid', amount: auctionAmt })}
                    >
                      叫价
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bAuctionBid', amount: 0 })}>
                      不叫价
                    </button>
                  </div>
                )}
                {view.prompt.k === 'impDraw' && (
                  <div className="act-row wrap">
                    <span className="hint">点击抽牌来源（抽至手牌上限）：</span>
                    {view.players
                      .filter((p) => p.seat !== view.me.seat && p.drawCount > 0)
                      .map((p) => (
                        <button
                          key={p.seat}
                          className="btn primary tiny"
                          onClick={() => send({ t: 'bImpDraw', seat: p.seat })}
                        >
                          从 {p.name} 抽 1 张（剩 {p.drawCount}）
                        </button>
                      ))}
                  </div>
                )}
                {view.prompt.k === 'impRedeem' && (
                  <div className="act-row">
                    <button className="btn primary" onClick={() => send({ t: 'bImpRedeem', accept: true })}>
                      支付 1🩸 赎回自己的牌
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bImpRedeem', accept: false })}>
                      不赎回
                    </button>
                  </div>
                )}
                {view.prompt.k === 'facelessPick' && (
                  <div className="act-row wrap">
                    {(view.prompt.options ?? []).map((cid) => (
                      <span key={cid} className="act-row wrap">
                        <button className="btn primary" onClick={() => send({ t: 'bFacelessPick', charId: cid })}>
                          临时获得【{BLOOD_CHAR_BY_ID.get(cid)?.name}】
                        </button>
                        <button className="btn tiny" onClick={() => setCharDetail(cid)}>
                          看技能
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                {view.prompt.k === 'blufferDeclare' && (
                  <>
                    <div className="act-row wrap">
                      {(view.me.playCards ?? []).map((c) => (
                        <span key={c.id} className="act-row wrap">
                          <span className="hint">{cardLabel(c)} →</span>
                          <select
                            value={blufferDecl[c.id]?.r ?? declareDefault(c).r}
                            onChange={(e) =>
                              setBlufferDecl((m) => ({
                                ...m,
                                [c.id]: { r: Number(e.target.value), s: blufferDecl[c.id]?.s ?? declareDefault(c).s },
                              }))
                            }
                          >
                            {Array.from({ length: 13 }, (_, i) => i + 2).map((r) => (
                              <option key={r} value={r}>
                                {r === 14 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : r}
                              </option>
                            ))}
                          </select>
                          <select
                            value={blufferDecl[c.id]?.s ?? declareDefault(c).s}
                            onChange={(e) =>
                              setBlufferDecl((m) => ({
                                ...m,
                                [c.id]: { r: blufferDecl[c.id]?.r ?? declareDefault(c).r, s: e.target.value },
                              }))
                            }
                          >
                            <option value="s">♠</option>
                            <option value="h">♥</option>
                            <option value="d">♦</option>
                            <option value="c">♣</option>
                          </select>
                        </span>
                      ))}
                    </div>
                    <div className="act-row">
                      <button
                        className="btn primary"
                        title="全部按真实有效牌面宣告（诚实宣告占多数，无需逐张改）"
                        onClick={() =>
                          send({
                            t: 'bBlufferDeclare',
                            declared: (view.me.playCards ?? []).map((c) => ({
                              id: c.id,
                              r: declareDefault(c).r,
                              s: declareDefault(c).s as BloodCardView['s'],
                            })),
                          })
                        }
                      >
                        ✅ 照实宣告
                      </button>
                      <button
                        className="btn"
                        onClick={() =>
                          send({
                            t: 'bBlufferDeclare',
                            declared: (view.me.playCards ?? []).map((c) => ({
                              id: c.id,
                              r: blufferDecl[c.id]?.r ?? declareDefault(c).r,
                              s: (blufferDecl[c.id]?.s ?? declareDefault(c).s) as BloodCardView['s'],
                            })),
                          })
                        }
                      >
                        按上方选择宣告（进入质疑）
                      </button>
                    </div>
                  </>
                )}
                {view.prompt.k === 'blufferChallenge' && (
                  <div className="act-row">
                    <button className="btn danger" onClick={() => send({ t: 'bBlufferChallenge', challenge: true })}>
                      质疑！
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bBlufferChallenge', challenge: false })}>
                      不质疑
                    </button>
                  </div>
                )}
                {view.prompt.k === 'ceoGive' && (
                  <>
                    <div className="act-row wrap">
                      <span className="hint">给予对象：</span>
                      {seatButtons(ceoSeat, setCeoSeat)}
                    </div>
                    <div className="act-row wrap">
                      <span className="hint">金额（持有 {view.me.blood}🩸）：</span>
                      <input
                        type="number"
                        min={1}
                        max={view.me.blood}
                        value={ceoAmt}
                        onChange={(e) => setCeoAmt(Number(e.target.value))}
                        style={{ width: 72 }}
                      />
                      <button
                        className="btn primary"
                        disabled={!Number.isFinite(ceoAmt) || !Number.isInteger(ceoAmt) || ceoSeat < 0 || ceoAmt < 1 || ceoAmt > view.me.blood}
                        onClick={() => send({ t: 'bCeoGive', seat: ceoSeat, amount: ceoAmt })}
                      >
                        给予并等待回应
                      </button>
                      <button className="btn" onClick={() => send({ t: 'bCeoDone' })}>
                        结束给予
                      </button>
                    </div>
                  </>
                )}
                {view.prompt.k === 'ceoDecide' && (
                  <div className="act-row">
                    <button className="btn primary" onClick={() => send({ t: 'bCeoDecide', accept: true })}>
                      收下（弃光手牌重抽等量）
                    </button>
                    <button className="btn danger" onClick={() => send({ t: 'bCeoDecide', accept: false })}>
                      拒绝（支付双倍 {((view.prompt.given ?? 0) * 2)}🩸）
                    </button>
                  </div>
                )}
                {view.prompt.k === 'agentAsk' && (
                  <div className="act-row wrap">
                    {seatButtons(gamblerSeat, setGamblerSeat)}
                    <button
                      className="btn primary"
                      disabled={gamblerSeat < 0}
                      onClick={() => {
                        send({ t: 'bAgentAsk', seat: gamblerSeat });
                        setGamblerSeat(-1);
                      }}
                    >
                      询问交换
                    </button>
                    <button className="btn" onClick={() => send({ t: 'bAgentAsk', seat: -1 })}>
                      放弃
                    </button>
                  </div>
                )}
                {view.prompt.k === 'agentDecide' && (
                  <div className="act-row">
                    <button className="btn primary" onClick={() => send({ t: 'bAgentDecide', accept: true })}>
                      接受交换出牌区
                    </button>
                    <button className="btn danger" onClick={() => send({ t: 'bAgentDecide', accept: false })}>
                      拒绝（付 2🩸）
                    </button>
                  </div>
                )}
                {view.prompt.k === 'mynameSet' && (
                  <div className="act-row wrap">
                    <select value={mynameCatSel} onChange={(e) => setMynameCatSel(Number(e.target.value))}>
                      {HAND_LADDER.map((h, i) => (
                        <option key={h.name} value={14 - i}>
                          {h.name}
                          {h.chipOnly ? '（芯片）' : ''}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      maxLength={12}
                      placeholder="自定义名称"
                      value={mynameText}
                      onChange={(e) => setMynameText(e.target.value)}
                      style={{ width: 140 }}
                    />
                    <button
                      className="btn primary"
                      disabled={!mynameText.trim()}
                      onClick={() => {
                        send({ t: 'bMynameSet', cat: mynameCatSel, name: mynameText.trim() });
                        setMynameText('');
                      }}
                    >
                      命名
                    </button>
                  </div>
                )}
                {view.prompt.k === 'cleanerDel' && (
                  <>
                    <div className="act-row wrap">
                      <span className="hint">目标：</span>
                      {view.players.map((p) => (
                        <button
                          key={p.seat}
                          className={`btn tiny ${cleanSeat === p.seat ? 'primary' : ''}`}
                          onClick={() => setCleanSeat(p.seat)}
                        >
                          {p.seat === view.me.seat ? '自己' : p.name}
                        </button>
                      ))}
                    </div>
                    {cleanSeat >= 0 && (
                      <div className="act-row wrap">
                        <button
                          className="btn"
                          onClick={() => {
                            send({ t: 'bCleanerDel', seat: cleanSeat, cardId: '' });
                            setCleanSeat(-1);
                          }}
                        >
                          随机删其抽牌堆 1 张（并重洗）
                        </button>
                        {(view.prompt.zones ?? [])
                          .filter((z) => z.seat === cleanSeat)
                          .flatMap((z) =>
                            [...z.cards].sort(byRankAsc).map((c) => (
                              <button
                                key={c.id}
                                className="btn tiny"
                                onClick={() => {
                                  send({ t: 'bCleanerDel', seat: cleanSeat, cardId: c.id });
                                  setCleanSeat(-1);
                                }}
                              >
                                删除其弃牌区的{cardLabel({ ...c, s: c.s as BloodCardView['s'], chipIds: [] })}
                              </button>
                            )),
                          )}
                      </div>
                    )}
                  </>
                )}
              </div>
              {view.prompt.k === 'remove' && selRemove.length > 0 && (
                <div className="hint" style={{ marginTop: 6 }}>
                  已选：{view.me.discard.filter((c) => selRemove.includes(c.id)).map(cardLabel).join(' ')}
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* 名次奖励（居中弹窗） */}
      {rewardOpen && (
        <div className="overlay" onClick={() => setRewardOpen(false)}>
          <div className="panel" style={{ width: 'min(420px, calc(100% - 40px))' }} onClick={(e) => e.stopPropagation()}>
            <h3>🏆 名次奖励</h3>
            <div className="result-row"><span className="r-name">🥇 第 1 名</span><span className="r-hand">+4 🎫</span></div>
            <div className="result-row"><span className="r-name">🥈 第 2 名</span><span className="r-hand">{view.players.length === 2 ? '+4 🩸' : '+2 🎫 +2 🩸'}</span></div>
            {view.players.length >= 4 && (
              <div className="result-row"><span className="r-name">🥉 第 3 名</span><span className="r-hand">+1 🎫 +3 🩸</span></div>
            )}
            <div className="result-row"><span className="r-name">末位</span><span className="r-hand">+4 🩸</span></div>
            {view.players.length === 2 && (
              <div className="result-row"><span className="r-name">⚡ 速攻</span><span className="r-hand">首夺魁 +1🎫 · 连胜再 +1🎫</span></div>
            )}
            <p className="hint">连胜：连续回合夺魁时每次再 +1🎫（仅 2 人局）</p>
          </div>
        </div>
      )}
      {/* 牌型天梯（右下角） */}
      <button className={`ladder-toggle ${ladderOpen ? 'open' : ''}`} onClick={() => setLadderOpen(!ladderOpen)}>
        {ladderOpen ? '收起天梯' : '牌型天梯'}
      </button>
      {ladderOpen && (
        <div className="ladder-panel">
          <div className="ladder-row ladder-head">
            <span>牌型（高 → 低）</span>
            <span>说明</span>
          </div>
          {HAND_LADDER.map((h, i) => (
            <div key={h.name} className={`ladder-row ${h.chipOnly ? 'chip-row' : ''}`}>
              <span>
                {h.name}
                {h.chipOnly && <em>芯片</em>}
              </span>
              <span className="ladder-desc">{h.desc}</span>
            </div>
          ))}
          <div className="hint" style={{ marginTop: 6 }}>
            同牌型比较出牌区所有牌点数总和；A 恒为 14 点
          </div>
        </div>
      )}

      {/* 牌区弹窗 */}
      {zoneModal && (
        <div
          className="overlay"
          onClick={() => {
            // 遮罩关闭与显式取消同口径：清掉待插入的芯片购买意图，
            // 否则残留的 chipBuying 会把下一次浏览弃牌区变成插入模式，按旧栏位号误发购买
            if (chipBuying) setChipBuying(null);
            setInsertConfirm(null);
            setZoneModal(null);
          }}
        >
          <div className="panel zone-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{zoneTitle}</h3>
            {zoneModal.kind === 'items' ? (
              <div className="item-list">
                {view.me.items.length === 0 && <span className="hint">空</span>}
                {view.me.items.map((it) => (
                  <div key={it.id} className="result-row">
                    <span className="r-name">{it.name}</span>
                    <span className="r-hand">{it.text}</span>
                  </div>
                ))}
              </div>
            ) : (
              <>
              {detail && (
                <div className="card-detail">
                  <BCard c={detail} size="lg" />
                  <div className="detail-info">
                    <div className="detail-line">
                      牌面：<b>{effLabel(detail)}</b>
                      {(detail.s == null || detail.r === 0) && '（对决阶段可视为任意点数与花色）'}
                    {(() => {
                      const { mod } = effRankOf(detail);
                      return mod !== null && mod !== 0 ? (
                        <span className={mod > 0 ? 'mod-note up' : 'mod-note down'}>
                          （原 {cardLabel(detail)}，{mod > 0 ? '+' : ''}
                          {mod}）
                        </span>
                      ) : null;
                    })()}
                    </div>
                    {detail.chipIds.length === 0 && <div className="detail-line hint">未插入强化芯片</div>}
                    {detail.chipIds.map((id) => {
                      const d = BLOOD_MARKET_BY_ID.get(id)!;
                      return (
                        <div key={id} className="detail-chip">
                          <b>【{d.name}】</b>
                          <span>{d.text}</span>
                        </div>
                      );
                    })}
                    <button className="btn small" onClick={() => setDetail(null)}>
                      收起详情
                    </button>
                  </div>
                </div>
              )}
              <div className="zone-grid">
                {zoneCards.map((c) => {
                  const pickMode =
                    (zoneModal.kind === 'discard' && !!chipBuying) ||
                    (zoneModal.kind === 'discard' && view.prompt.k === 'secretDelete') ||
                    (zoneModal.kind === 'discard' && view.prompt.k === 'remove') ||
                    (zoneModal.kind === 'discard' && view.prompt.k === 'insertChip') ||
                    (zoneModal.kind === 'discard' && view.prompt.k === 'pullChip') ||
                    (zoneModal.kind === 'discard' && view.prompt.k === 'pinpointVictim') ||
                    (zoneModal.kind === 'discard' && view.prompt.k === 'studentRemove') ||
                    (zoneModal.kind === 'discard' && view.prompt.k === 'detectivePick');
                  const list =
                    view.prompt.k === 'secretDelete'
                      ? delPick
                      : view.prompt.k === 'detectivePick'
                        ? detPick
                        : selRemove;
                  const selected = pickMode && !chipBuying && list.includes(c.id);
                  const dimmed =
                    (chipBuying != null && c.chipIds.length > 0) ||
                    (view.prompt.k === 'pullChip' && c.chipIds.length === 0) ||
                    (view.prompt.k === 'pinpointVictim' && cardEffRank(c) !== (view.prompt.rank ?? 0)) ||
                    (zoneModal.kind === 'discard' &&
                      !!activeChipDefId &&
                      (view.prompt.k === 'insertChip' || !!chipBuying) &&
                      !chipInsertable(c, activeChipDefId));
                  return (
                    <div key={c.id} className="zone-cell">
                      <BCard
                        c={c}
                        size="md"
                        selected={selected}
                        dim={dimmed}
                        onClick={() => (pickMode ? onDiscardClick(c) : setDetail(c))}
                      />
                      {c.chipIds.length > 0 && (
                        <div className="zone-chips">
                          {c.chipIds.map((id) => (
                            <span key={id}>【{BLOOD_MARKET_BY_ID.get(id)?.name}】</span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                {zoneCards.length === 0 && <span className="hint">空</span>}
              </div>
              </>
            )}
            <div className="panel-actions" style={{ marginTop: 12 }}>
              {(zoneModal.kind === 'discard' && view.prompt.k === 'secretDelete') && (
                <button
                  className="btn primary"
                  onClick={() => {
                    send({ t: 'bSecretDelete', cardIds: delPick });
                    setDelPick([]);
                    setZoneModal(null);
                  }}
                >
                  确认删除（{delPick.length} 张）
                </button>
              )}
              {(zoneModal.kind === 'discard' && view.prompt.k === 'remove') && (
                <button
                  className="btn primary"
                  disabled={
                    selRemove.length === 0 ||
                    Math.max(0, selRemove.length - (view.prompt.free ?? 1)) * (view.prompt.cost ?? 2) >
                      view.me.blood
                  }
                  onClick={() => {
                    send({ t: 'bRemove', cardIds: selRemove });
                    setSelRemove([]);
                    setZoneModal(null);
                  }}
                >
                  确认删除 {selRemove.length} 张（费用{' '}
                  {Math.max(0, selRemove.length - (view.prompt.free ?? 1)) * (view.prompt.cost ?? 2)}🩸）
                </button>
              )}
              {view.prompt.k === 'pullChip' && zoneModal.kind === 'discard' && (
                <button
                  className="btn"
                  onClick={() => {
                    send({ t: 'bPullChip', cardId: '' }); // 跳过：道具按已消耗处理
                    setZoneModal(null);
                  }}
                >
                  放弃发动（道具消耗）
                </button>
              )}
              {(chipBuying || view.prompt.k === 'insertChip') && zoneModal.kind === 'discard' && (
                <p className="hint" style={{ marginTop: 6 }}>
                  💡 点上方弃牌区中的一张牌，即可把 <b>{activeChipDefId ? BLOOD_MARKET_BY_ID.get(activeChipDefId)?.name : '芯片'}</b> 插入（该牌点数/花色将被改写）
                </p>
              )}
              {chipBuying && zoneModal.kind === 'discard' && (
                <button
                  className="btn"
                  onClick={() => {
                    // 仅真实 insertChip 挂起可发 skip；购买选目标阶段的「放弃」只是本地关闭（服务端没有 pending）
                    if (view.prompt.k === 'insertChip') send({ t: 'bInsertSkip' });
                    setChipBuying(null);
                    setZoneModal(null);
                  }}
                >
                  {view.prompt.k === 'insertChip' ? '放弃插入（芯片进回收站）' : '取消购买（未扣费）'}
                </button>
              )}
              <button className="btn small" onClick={() => setZoneModal(null)}>
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 插入芯片二次确认框：展示芯片效果与目标牌，确认才发送 */}
      {insertConfirm && (() => {
        const target = view.me.discard.find((c) => c.id === insertConfirm.cardId);
        const def = BLOOD_MARKET_BY_ID.get(insertConfirm.defId);
        const mod = def?.effect.k === 'rankMod' ? def.effect.mod : null;
        const baseRank = target ? cardEffRank(target) : 0;
        const newRank = mod != null ? Math.min(14, Math.max(2, baseRank + mod)) : baseRank;
        return (
          <div className="overlay" onClick={() => setInsertConfirm(null)}>
            <div className="panel insert-confirm" onClick={(e) => e.stopPropagation()}>
              <h3>确认插入强化芯片？</h3>
              <div className="insert-confirm-body">
                {target && <BCard c={target} size="lg" />}
                <div className="detail-info">
                  <div className="detail-line">
                    芯片：<b>【{def?.name ?? '?'}】</b>
                    {def && <span className="mc-kind k-chip">强化芯片</span>}
                  </div>
                  <div className="detail-line">效果：{def?.text ?? ''}</div>
                  {target && (
                    <div className="detail-line">
                      插入目标：<b>{cardLabel(target)}</b>
                      {mod != null && mod !== 0 && target.r !== 0 && (
                        <span className={mod > 0 ? 'mod-note up' : 'mod-note down'}>
                          （点数 {baseRank} → {newRank}）
                        </span>
                      )}
                    </div>
                  )}
                  {insertConfirm.buySlot != null && (
                    <div className="detail-line hint">插入后立即生效并随牌移动；芯片一旦插入不可主动取下（拔除芯片道具除外）</div>
                  )}
                </div>
              </div>
              <div className="panel-actions" style={{ marginTop: 14 }}>
                <button
                  className="btn primary"
                  disabled={!target}
                  title={!target ? '目标牌已不在弃牌区，请取消后重选' : undefined}
                  onClick={() => {
                    if (insertConfirm.buySlot != null) {
                      send({ t: 'bBuy', slot: insertConfirm.buySlot, insertInto: insertConfirm.cardId });
                      setChipBuying(null);
                    } else {
                      send({ t: 'bInsertChip', cardId: insertConfirm.cardId });
                    }
                    setInsertConfirm(null);
                    setZoneModal(null);
                  }}
                >
                  ✅ 确认插入
                </button>
                <button className="btn" onClick={() => setInsertConfirm(null)}>
                  取消（重选目标牌）
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 黑市牌宣告浮窗：全员可见（按效果类型定制特效） */}
      {view.announce && annHiddenAt !== view.announce.at && (
        <div key={view.announce.at} className={`announce-float fx-${annFx ?? 'none'}`} onClick={() => setAnnHiddenAt(view.announce!.at)}>
          <div className="announce-head">
            <b>【{view.announce.name}】</b>
            <span className={`mc-kind k-${view.announce.kind}`}>
              {view.announce.kind === 'chip' ? '强化芯片' : view.announce.kind === 'item' ? '备用道具' : '秘密交易'}
            </span>
            <span className="announce-buyer">
              {view.announce.buyerName}
              {view.announce.cost > 0 ? ` · 支付 ${view.announce.cost}🩸` : ' · 免费获得'}
            </span>
          </div>
          <div className="announce-text">{view.announce.text}</div>
          {view.announce.extra && <div className="announce-extra">{view.announce.extra}</div>}
          <div className="announce-tip">已向所有人宣告 · 点击关闭</div>

          {/* 自定义动画（assets/fx/<defId>）：全亮度显示在右侧，文字自动让位 */}
          {view.announce && fxUrlOf(view.announce.defId) && (
            <img className="fx-img" src={fxUrlOf(view.announce.defId)} alt="" />
          )}

          {/* 效果特效层（emoji 水印，仅无自定义动画的牌显示） */}
          <div className="announce-fx">
            {annFx === 'rollDice' && (
              <div className="fx-dice">
                <span className="fx-dice-face">{DICE_FACES[annRoll - 1] ?? '⚄'}</span>
              </div>
            )}
            {annFx === 'deleteUpTo' && (
              <div className="fx-ash">
                {Array.from({ length: 6 }, (_, k) => (
                  <span key={k} className="ash-bit" style={{ '--i': k } as React.CSSProperties} />
                ))}
              </div>
            )}
            {annFx === 'violentDelete' && (
              <div className="fx-blast">
                <span className="blast-emoji">💥</span>
                {Array.from({ length: 6 }, (_, k) => (
                  <span key={k} className="blast-bit" style={sparkStyle(k)} />
                ))}
              </div>
            )}
            {annFx === 'topOfMarket' && (
              <div className="fx-crate">
                <span className="crate-glow" />
                <span className="crate-emoji">📦</span>
                <span className="crate-rays">✦</span>
              </div>
            )}
            {annFx === 'privilegeBonus' && (
              <div className="fx-crown">
                <span className="crown-emoji">👑</span>
                <span className="crown-coins">🪙🪙🪙</span>
              </div>
            )}
            {annFx === 'refreshMarket' && (
              <div className="fx-refresh">
                <span className="refresh-emoji">🔁</span>
                <span className="refresh-wave" />
              </div>
            )}
            {annFx === 'dealerLicense' && (
              <div className="fx-scale">
                <span className="scale-emoji">⚖️</span>
              </div>
            )}
            {annFx != null &&
              !ANNOUNCE_FX_KINDS.has(annFx) &&
              !(view.announce && fxUrlOf(view.announce.defId)) && (
                <div className="fx-generic">
                  <span>{ANNOUNCE_FX_EMOJI[annFx] ?? '✨'}</span>
                </div>
              )}
          </div>
        </div>
      )}

      {/* 特权证暗标竞拍（角色确定后）：每人密封出价 0~3（0=不参与），最高者得证（开局血筹 = 3 − 出价） */}
      {view.phase === 'crownBid' && (
        <div className="overlay char-pick">
          <div className="panel char-pick-panel" onClick={(e) => e.stopPropagation()}>
            <h3>👑 特权证暗标竞拍</h3>
            {view.prompt.k === 'crownBid' ? (
              <>
                <p className="hint" style={{ maxWidth: 460 }}>
                  角色已确定，现在为特权证暗标：秘密出价「愿意少拿几血筹换特权证」，出价最高者获得特权证
                  （先手行动 + 平局判定占优），得证者开局血筹 = 3 − 出价；平局掷骰定得主。
                  出价 0 = 不参与（得证也只会在全场都出 0 时掷骰白得）。出价对他人保密，全员出价后统一开价。
                </p>
                <div className="crown-bid-row">
                  {(
                    [
                      [0, '弃', '得证开局 3🩸'],
                      [1, '稳', '得证开局 2🩸'],
                      [2, '进', '得证开局 1🩸'],
                      [3, '搏', '得证开局 0🩸'],
                    ] as const
                  ).map(([n, tag, desc]) => (
                    <button
                      key={n}
                      className={`btn big crown-bid ${myCrownBid === n ? 'primary' : ''}`}
                      // 出价是一次性密封动作：点了任何一档立即整排禁用（250ms 发送节流内改点会被静默丢弃，禁用可防止本地高亮与服务端实际出价背离）
                      disabled={myCrownBid != null}
                      onClick={() => {
                        setMyCrownBid(n);
                        send({ t: 'bCrownBid', bid: n });
                      }}
                    >
                      出价 {n}
                      <small>
                        {tag} · {desc}
                      </small>
                    </button>
                  ))}
                </div>
                <p className="hint">
                  {myCrownBid != null ? '已提交出价（保密中），等待其他玩家…' : '超时未出价按 0（不参与）自动托管'}
                </p>
              </>
            ) : (
              <p className="char-pick-waiting">
                {view.prompt.bidDone
                  ? '本座位已出价（保密中）· 等待开价…'
                  : '竞拍进行中 · 等待玩家出价…'}
              </p>
            )}
          </div>
        </div>
      )}

      {/* 选将（仅2人局）：从随机两张角色牌中选择一张（点击放大查看技能） */}
      {view.phase === 'pick' && (
        <div className="overlay char-pick">
          <div className="panel char-pick-panel" onClick={(e) => e.stopPropagation()}>
            <h3>🎭 选将 · 2人局：从两张随机角色牌中选择一张</h3>
            {(() => {
              const mine = view.players.find((p) => p.seat === view.me.seat);
              const myChar = mine?.charId ?? null;
              const oppP = view.players.find((p) => p.seat !== view.me.seat);
              if (myChar) {
                return (
                  <div className="char-pick-waiting">
                    <CharPortrait def={BLOOD_CHAR_BY_ID.get(myChar) ?? { id: myChar, name: myChar, emoji: '❔', hue: 0, tags: [], impl: 'full', text: '' }} size="md" />
                    <p>
                      已选择【{BLOOD_CHAR_BY_ID.get(myChar)?.name}】
                      {oppP && !oppP.charId && ' · 等待对方选择…'}
                      {oppP?.charId && ` · 对方已选择【${BLOOD_CHAR_BY_ID.get(oppP.charId)?.name}】`}
                    </p>
                  </div>
                );
              }
              return (
                <div className="char-pick-row">
                  {(view.me.charOptions ?? []).map((id) => (
                    <CharPortrait
                      key={id}
                      def={BLOOD_CHAR_BY_ID.get(id) ?? { id, name: id, emoji: '❔', hue: 0, tags: [], impl: 'full', text: '' }}
                      size="lg"
                      onClick={() => setCharDetail(id)}
                    />
                  ))}
                </div>
              );
            })()}
            <p className="hint">点击角色牌放大查看技能 · 超时将自动选择第一张</p>
          </div>
        </div>
      )}

      {/* 角色技能详情（选将确认 / 座位徽章查看） */}
      {charDetail && (
        <CharDetail
          charId={charDetail}
          pickable={view.phase === 'pick' && (view.me.charOptions ?? []).includes(charDetail)}
          onPick={() => {
            send({ t: 'bPickChar', charId: charDetail });
            setCharDetail(null);
          }}
          onClose={() => setCharDetail(null)}
        />
      )}

      {/* 对决演示：同一桌面双方摊牌对比；演示播完后开始 30s 倒计时，双方确认或超时后自动关闭 */}
      {showdown && (
        <Showdown
          rows={showdown.rows}
          winnerSeat={showdown.winnerSeat}
          comparePipsFirst={showdown.comparePipsFirst}
          mySeat={view.me.seat}
          wait={view.showdownWait}
          myConfirmed={view.players.find((p) => p.seat === view.me.seat)?.sdSeen ?? false}
          deadline={view.deadline}
          timeOffset={offsetRef.current}
          final={view.phase === 'gameover'}
          onClose={() => setShowdown(null)}
          onConfirm={() => net.send({ t: 'bShowdownDone' })}
        />
      )}

      {/* 结算：右上角浮动卡片，每回合只弹一次，不遮挡操作 */}
      {/* 终局 */}
      {view.final && !showdown && (
        <div className="overlay">
          <div className="panel">
            <h3>🏆 整场结束</h3>
            <ol className="ranking">
              {view.final.ranking.map((r, i) => (
                <li key={r.seat} className={i === 0 ? 'champ' : ''}>
                  {i + 1}. {r.name}
                  {r.wasAuto ? ' 🤖' : ''} — {r.tickets} 车票 / {r.blood} 血筹 {i === 0 ? '👑' : ''}
                </li>
              ))}
            </ol>
            <div className="panel-actions">
              {isHost ? (
                <button className="btn primary" onClick={() => send({ t: 'backToRoom' })}>
                  返回房间（可调整后重新开局）
                </button>
              ) : (
                <span className="hint">等待房主返回房间…</span>
              )}
            </div>
          </div>
        </div>
      )}
      {infoCard &&
        (() => {
          const def = BLOOD_MARKET_BY_ID.get(infoCard)!;
          return (
            <div className="overlay" onClick={() => setInfoCard(null)}>
              <div className="panel info-card-panel" onClick={(e) => e.stopPropagation()}>
                <h3>【{def.name}】</h3>
                <div className="hint">
                  {def.kind === 'chip' ? '强化芯片' : def.kind === 'item' ? '备用道具' : '秘密交易'} ·{' '}
                  {def.cost}🩸{def.noJoker ? ' · 不可插入JOKER' : ''}
                </div>
                <p style={{ whiteSpace: 'pre-wrap' }}>{def.text}</p>
                <button className="btn small" onClick={() => setInfoCard(null)}>
                  关闭
                </button>
              </div>
            </div>
          );
        })()}
      {oppItems && (
        <div className="overlay" onClick={() => setOppItems(null)}>
          <div className="panel info-card-panel" onClick={(e) => e.stopPropagation()}>
            <h3>{oppItems.name} 的道具区</h3>
            {oppItems.defs.length === 0 && <p className="hint">空</p>}
            <div className="opp-item-list">
              {oppItems.defs.map((defId, i) => {
                const def = BLOOD_MARKET_BY_ID.get(defId);
                return (
                  <div key={`${defId}-${i}`} className="feedback-item">
                    <div className="feedback-item-meta">
                      【{def?.name ?? '?'}】 ·{' '}
                      {def?.kind === 'chip' ? '强化芯片' : def?.kind === 'item' ? '备用道具' : '秘密交易'} ·{' '}
                      {def?.cost ?? 0}🩸
                    </div>
                    <div className="feedback-item-text">{def?.text ?? ''}</div>
                  </div>
                );
              })}
            </div>
            <button className="btn small" style={{ marginTop: 10 }} onClick={() => setOppItems(null)}>
              关闭
            </button>
          </div>
        </div>
      )}
      {feedbackOpen && (
      <FeedbackModal
        onClose={() => setFeedbackOpen(false)}
        roomCode={view.code}
        playerName={view.players.find((p) => p.seat === view.me.seat)?.name}
      />
    )}
      {codexOpen && <CodexModal onClose={() => setCodexOpen(false)} />}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {chatOpen && <ChatModal onClose={() => setChatOpen(false)} roomScope />}
      {historyOpen && <RoomHistoryModal onClose={() => setHistoryOpen(false)} />}
    </div>
  );
}


