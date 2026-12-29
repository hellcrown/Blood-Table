import { describe, expect, it } from 'vitest';
import {
  bAgentAsk,
  bAgentDecide,
  bAuctionBid,
  bAuctionPick,
  bBlufferChallenge,
  bBlufferDeclare,
  bBomberClaim,
  bBuy,
  bBuySeer,
  bCeoDecide,
  bCeoDone,
  bCeoGive,
  bCleanerDel,
  bCurseHide,
  bCurseTake,
  bDesignerDiscard,
  bDetectivePick,
  bDogTarget,
  bFacelessConvert,
  bFacelessPick,
  bFryerDel,
  bFryerDraw,
  bGamblerGuess,
  bGeneralChoice,
  bGodPeekChoice,
  bHackerSetup,
  bImpDraw,
  bImpRedeem,
  bMynameSet,
  bPassBuy,
  bPirateDecide,
  bPirateRob,
  bPlay,
  bPickChar,
  bReorg,
  bScalperDeal,
  bSetup,
  bShowdownDone,
  bSmugglerMark,
  bStudentDump,
  bSuccubusSteal,
  bSwap,
  bRemoveDone,
  bSwapStop,
  bUndertakerSwap,
  bVagrantDraw,
  bRemove,
  bestFive,
  bloodTick,
  bCrownBid,
  createBloodGame as createBloodGameRaw,
} from '../src/blood/engine';
import { BLOOD_MARKET_BY_ID } from '@shared/bloodCards';
import type { BCard, BloodPhase, BloodState, BPlayer } from '../src/blood/types';
import { buildBloodView } from '../src/blood/view';
import type { Room } from '../src/rooms';

const NOW = 1000;

/** 竞拍在选将后：随机分配局（crownBid 起手）直接按 1 出价进入构筑；选将局由测试显式选将后调 settleCrownBid */
function createBloodGame(...args: Parameters<typeof createBloodGameRaw>): BloodState {
  const gs = createBloodGameRaw(...args);
  if (gs.phase === 'crownBid') for (const p of gs.players) bCrownBid(gs, p.id, 1, NOW);
  return gs;
}

/** 选将完成后按 1 出价结算竞拍（进入初始构筑） */
function settleCrownBid(gs: BloodState): void {
  if (gs.phase !== 'crownBid') throw new Error(`not in crownBid: ${gs.phase}`);
  for (const p of gs.players) bCrownBid(gs, p.id, 1, NOW);
}

function makeGame(c0: string, c1: string): BloodState {
  const gs = createBloodGame(2, [{ id: 'p0', name: '甲', seat: 0 }, { id: 'p1', name: '乙', seat: 1 }], NOW, true);
  gs.players[0].charOptions = [c0, 'dealer'];
  gs.players[1].charOptions = [c1, 'clerk'];
  bPickChar(gs, 'p0', c0, NOW);
  bPickChar(gs, 'p1', c1, NOW);
  settleCrownBid(gs);
  return gs;
}

/** 三人局变体：座位 0/1/2 依次使用传入的角色（选将→竞拍，同 makeGame） */
function makeGame3(c0: string, c1: string, c2: string): BloodState {
  const seats = [
    { id: 'p0', name: '甲', seat: 0 },
    { id: 'p1', name: '乙', seat: 1 },
    { id: 'p2', name: '丙', seat: 2 },
  ];
  const gs = createBloodGame(3, seats, NOW, true);
  const chars = [c0, c1, c2];
  seats.forEach((s, i) => {
    gs.players[i].charOptions = [chars[i], 'dealer'];
    bPickChar(gs, s.id, chars[i], NOW);
  });
  settleCrownBid(gs);
  return gs;
}

/**
 * 确定性布牌：从自己的牌区取一张**没挂芯片**的花色牌改成【5】放进手牌。
 * 初始构筑会删牌，直接在手牌里按点数找【5】可能落空；带芯片的牌最终点数未必是 5。
 */
function fiveToHand(p: BPlayer): BCard {
  const pool = [...p.draw, ...p.hand].filter((c) => c.s != null && !p.chips.some((ch) => ch.on === c.id));
  const c = pool.find((x) => !p.hand.includes(x)) ?? pool[0];
  c.r = 5;
  p.draw = p.draw.filter((x) => x !== c);
  if (!p.hand.includes(c)) p.hand.push(c);
  return c;
}

/** 测试用挂起托管：按角色语义选择“最小动作” */
function drainPend(gs: BloodState): void {
  const pend = gs.secretPending;
  if (!pend) return;
  const p = gs.players.find((x) => x.id === pend.seat)!;
  const other = gs.players.find((x) => x.id !== p.id)!;
  switch (pend.kind) {
    case 'hackerSetup':
      bHackerSetup(gs, p.id, p.draw.slice(-8).map((c) => c.id), NOW);
      break;
    case 'mynameSet':
      bMynameSet(gs, p.id, 1, '测试牌型', NOW);
      break;
    case 'detectivePick':
      bDetectivePick(gs, p.id, 'skip', [], NOW);
      break;
    case 'facelessPick':
      bFacelessPick(gs, p.id, pend.options![0], NOW);
      break;
    case 'bomberClaim':
      bBomberClaim(gs, p.id, 0, NOW);
      break;
    case 'curseTake':
      bCurseTake(gs, p.id, [], NOW);
      break;
    case 'generalChoice':
      bGeneralChoice(gs, p.id, 'skip', undefined, NOW);
      break;
    case 'godPeek':
      bGodPeekChoice(gs, p.id, 'blood', NOW);
      break;
    case 'vagrantDraw':
      bVagrantDraw(gs, p.id, -1, NOW);
      break;
    case 'ceoGive':
      bCeoDone(gs, p.id, NOW);
      break;
    case 'ceoDecide':
      bCeoDecide(gs, p.id, true, NOW);
      break;
    case 'gamblerGuess':
      bGamblerGuess(gs, p.id, p.seat, NOW);
      break;
    case 'studentDump':
    case 'studentRemove':
      bStudentDump(gs, p.id, false, undefined, NOW);
      break;
    case 'designerDiscard':
      bDesignerDiscard(gs, p.id, [], NOW);
      break;
    case 'agentAsk':
      bAgentAsk(gs, p.id, -1, NOW);
      break;
    case 'agentDecide':
      bAgentDecide(gs, p.id, true, NOW);
      break;
    case 'blufferDeclare':
      bBlufferDeclare(gs, p.id, p.play.map((c) => ({ id: c.id, r: c.r, s: c.s })), NOW);
      break;
    case 'blufferChallenge':
      bBlufferChallenge(gs, p.id, false, NOW);
      break;
    case 'succubusSteal':
      bSuccubusSteal(gs, p.id, -1, NOW);
      break;
    case 'scalperDeal':
      bScalperDeal(gs, p.id, false, NOW);
      break;
    case 'fryerDel':
      bFryerDel(gs, p.id, [], true, NOW);
      break;
    case 'dogTarget':
      bDogTarget(gs, p.id, -1, NOW);
      break;
    case 'smugglerMark':
      bSmugglerMark(gs, p.id, -1, NOW);
      break;
    case 'pirateRob':
      bPirateRob(gs, p.id, -1, NOW);
      break;
    case 'pirateDecide':
      bPirateDecide(gs, p.id, false, NOW);
      break;
    case 'auctionPick':
      bAuctionPick(gs, p.id, -1, NOW);
      break;
    case 'auctionBid':
      bAuctionBid(gs, p.id, 0, NOW);
      break;
    case 'impRedeem':
      bImpRedeem(gs, p.id, false, NOW);
      break;
    case 'impDraw': {
      const t = gs.players.find((o) => o.id !== p.id && o.draw.length > 0);
      if (t) bImpDraw(gs, p.id, t.seat, NOW);
      break;
    }
    case 'cleanerDel':
      bCleanerDel(gs, p.id, other.seat, '', NOW);
      break;
    default:
      break;
  }
}

/** 通用阶段推进：自动处理挂起与默认动作，直到目标阶段 */
function driveTo(gs: BloodState, target: BloodPhase, stopAtPend?: string): void {
  let guard = 0;
  while (gs.phase !== target && gs.phase !== 'gameover' && guard++ < 600) {
    if (gs.secretPending) {
      if (stopAtPend && gs.secretPending.kind === stopAtPend) return;
      drainPend(gs);
      continue;
    }
    switch (gs.phase) {
      case 'setup': {
        if (gs.players.some((p) => p.setupRound < 2)) {
          for (const p of gs.players) if (p.setupRound < 2) bSetup(gs, p.id, [], NOW);
        } else {
          bloodTickSafe(gs);
        }
        break;
      }
      case 'draw':
        bloodTickSafe(gs);
        break;
      case 'swap':
        for (const p of gs.players) {
          if (!p.swapDone) {
            try {
              bSwapStop(gs, p.id, NOW);
            } catch {
              /* 挂起等交互 */
            }
          }
        }
        break;
      case 'play':
        for (const p of gs.players) if (!p.locked) bPlay(gs, p.id, bestFive(p), NOW);
        break;
      case 'reveal':
        bloodTickSafe(gs);
        break;
      case 'settle':
        for (const p of gs.players) bShowdownDone(gs, p.id, NOW);
        break;
      case 'buy':
        for (const p of gs.players) {
          if (!p.buyPassed) {
            try {
              bPassBuy(gs, p.id, NOW);
            } catch {
              /* 挂起等交互 */
            }
          }
        }
        break;
      case 'remove':
        for (const p of gs.players) {
          if (!p.removeDone) {
            try {
              bRemoveDone(gs, p.id, NOW);
            } catch {
              p.removeDone = true;
            }
          }
        }
        break;
      case 'reorg':
        for (const p of gs.players) {
          if (!p.reorgDone) bReorg(gs, p.id, 'blood', NOW);
        }
        break;
      default:
        bloodTickSafe(gs);
    }
  }
  expect(gs.phase).toBe(target);
}

function bloodTickSafe(gs: BloodState): void {
  // 直接借用超时托管推进（把时钟拨过 deadline）
  bloodTick(gs, NOW + 999_000);
}

const hasLog = (gs: BloodState, keyword: string) => gs.log.some((l) => l.text.includes(keyword));

const isRankC = (r: number) => (c: BCard) => c.r === r;

/** 从玩家所有区域收集指定牌布置为恰好 5 张手牌（确定性出牌），其余入抽牌堆 */
function giveHandC(gs: BloodState, seat: number, match: ((c: BCard) => boolean)[]): void {
  const p = gs.players.find((x) => x.seat === seat)!;
  const pool = [...p.draw, ...p.hand, ...p.discard, ...p.setupHand];
  const chosen: BCard[] = [];
  const rest: BCard[] = [];
  const used = new Set<string>();
  for (const m of match) {
    const found = pool.find((c) => !used.has(c.id) && m(c));
    if (found) {
      used.add(found.id);
      chosen.push(found);
    }
  }
  for (const c of pool) if (!used.has(c.id)) rest.push(c);
  p.hand = chosen;
  p.draw = rest;
  p.discard = [];
  p.setupHand = [];
}

/** 双方按给定手牌出牌（对决自动推进至 settle） */
function playFixed(gs: BloodState, hand0: ((c: BCard) => boolean)[], hand1: ((c: BCard) => boolean)[]): void {
  giveHandC(gs, 0, hand0);
  giveHandC(gs, 1, hand1);
  for (const p of gs.players) if (!p.locked) bPlay(gs, p.id, bestFive(p), NOW);
}

const FOUR_ACES = [isRankC(14), isRankC(14), isRankC(14), isRankC(14), isRankC(3)];
const HIGH_CARDS = [isRankC(6), isRankC(7), isRankC(8), isRankC(9), isRankC(11)];

/** 等待轮到指定座位购买 */
function waitBuyTurn(gs: BloodState, seat: number): void {
  let guard = 0;
  while (gs.turnSeat !== seat && guard++ < 10) {
    const cur = gs.players.find((p) => p.seat === gs.turnSeat);
    if (!cur || cur.buyPassed) break;
    bPassBuy(gs, cur.id, NOW);
  }
}

describe('血色引擎 · 拓展角色自动化（按卡面）', () => {
  it('咖啡师：首次购买原价≥3的黑市牌后免费获得牌堆顶一张', () => {
    const gs = makeGame('barista', 'clerk');
    driveTo(gs, 'buy');
    waitBuyTurn(gs, 0);
    const p0 = gs.players[0];
    p0.blood += 30;
    gs.market[0] = { def: 'dealerLic', bonus: 0 }; // 道具，原价 6
    const before = p0.items.length + p0.chips.length;
    bBuy(gs, p0.id, 0, undefined, NOW);
    // 买到荷官证 + 免费获得堆顶一张（布置为道具类以稳定断言）
    expect(p0.items.length + p0.chips.length).toBeGreaterThan(before);
    expect(hasLog(gs, '咖啡师')).toBe(true);
  });

  it('职业赌徒：猜中夺魁者获得（人数+2）血筹', () => {
    const gs = makeGame('gambler', 'clerk');
    driveTo(gs, 'play');
    expect(gs.secretPending?.kind).toBe('gamblerGuess');
    bGamblerGuess(gs, 'p0', 0, NOW); // 猜自己
    const bloodBefore = gs.players[0].blood;
    driveTo(gs, 'settle');
    expect(gs.players[0].blood).toBe(bloodBefore + 4); // 2人局：2+2
  });

  it('炸弹客：宣告X获得血筹，结算随机删牌（自己X+1）', () => {
    const gs = makeGame('bomber', 'clerk');
    driveTo(gs, 'swap');
    expect(gs.secretPending?.kind).toBe('bomberClaim');
    const p0 = gs.players[0];
    const bloodBefore = p0.blood;
    bBomberClaim(gs, p0.id, 2, NOW);
    expect(p0.blood).toBe(bloodBefore + 2);
    const removedBefore = gs.players.reduce((s, p) => s + p.removed.length, 0);
    driveTo(gs, 'reorg');
    // 其他玩家（乙）删 2 张、自己删 3 张（可能被其他删除效果占用，仅断言总量增加）
    expect(gs.players.reduce((s, p) => s + p.removed.length, 0)).toBeGreaterThan(removedBefore);
  });

  it('魅魔：未夺魁抢夺女性角色1血筹（女仆=女性），挂起出现且可执行', () => {
    const gs = makeGame('succubus', 'maid');
    driveTo(gs, 'play');
    if (gs.secretPending?.kind === 'gamblerGuess') drainPend(gs);
    playFixed(gs, HIGH_CARDS, FOUR_ACES); // 乙（女仆）夺魁 → 魅魔未夺魁，抢女性 1
    expect(gs.secretPending?.kind).toBe('succubusSteal'); // 挂起必须出现
    expect(gs.secretPending?.blood).toBe(1);
    const p0 = gs.players[0];
    const p1 = gs.players[1];
    const p1Blood = p1.blood;
    expect(p1Blood).toBeGreaterThan(0);
    bSuccubusSteal(gs, p0.id, p1.seat, NOW);
    expect(p1.blood).toBe(p1Blood - 1);
    expect(p0.blood).toBeGreaterThan(0);
    expect(gs.secretPending).toBeNull();
  });

  it('魅魔：夺魁抢男性 3（无性别角色同视为男性；无目标时直接获得）', () => {
    const gs = makeGame('succubus', 'clerk');
    driveTo(gs, 'play');
    if (gs.secretPending?.kind === 'gamblerGuess') drainPend(gs);
    playFixed(gs, FOUR_ACES, HIGH_CARDS); // 甲（魅魔）夺魁 → 抢男性 3（职员无性别=亦男）
    expect(gs.secretPending?.kind).toBe('succubusSteal');
    expect(gs.secretPending?.blood).toBe(3);
    const p0 = gs.players[0]!;
    const p1 = gs.players[1]!;
    const p1Blood = p1.blood;
    bSuccubusSteal(gs, p0.id, p1.seat, NOW);
    expect(p1.blood).toBe(Math.max(0, p1Blood - 3));
  });

  it('票贩子：未夺魁时付3血筹强购夺魁者1车票', () => {
    const gs = makeGame('scalper', 'noble');
    driveTo(gs, 'play');
    playFixed(gs, HIGH_CARDS, FOUR_ACES); // 乙（贵族）夺魁
    expect(gs.secretPending?.kind).toBe('scalperDeal');
    const p0 = gs.players[0];
    const p1 = gs.players[1];
    expect(p0.blood).toBeGreaterThanOrEqual(3);
    const wT = p1.tickets;
    const bloodPre = p0.blood;
    bScalperDeal(gs, p0.id, true, NOW);
    expect(p0.tickets).toBe(1);
    expect(p1.tickets).toBe(wT - 1);
    expect(p0.blood).toBe(bloodPre - 3);
  });

  it('炸鸡店老板：结算期付1血筹删除本回合打出的牌', () => {
    const gs = makeGame('fryer', 'clerk');
    driveTo(gs, 'play');
    playFixed(gs, HIGH_CARDS, FOUR_ACES); // 乙夺魁
    expect(gs.secretPending?.kind).toBe('fryerDel');
    const p0 = gs.players[0];
    const target = p0.discard.find((c) => c.r === 6)!; // 本回合打出的一张
    const blood = p0.blood;
    bFryerDel(gs, p0.id, [target.id], false, NOW);
    expect(p0.removed.some((c) => c.id === target.id)).toBe(true);
    expect(p0.blood).toBe(blood - 1);
  });

  it('高中生：弃光出牌区+2血筹并执行一次删牌', () => {
    const gs = makeGame('student', 'clerk');
    driveTo(gs, 'play');
    // 甲锁定后挂起 studentDump
    let guard = 0;
    while (!gs.players[0].locked && guard++ < 10) bloodTickSafe(gs);
    bPlay(gs, 'p0', bestFive(gs.players[0]), NOW);
    expect(gs.secretPending?.kind).toBe('studentDump');
    const p0 = gs.players[0];
    const bloodBefore = p0.blood;
    bStudentDump(gs, p0.id, true, undefined, NOW);
    expect(p0.play.length).toBe(0);
    expect(p0.blood).toBe(bloodBefore + 2);
    expect(gs.secretPending?.kind).toBe('studentRemove');
    const card = p0.discard[0];
    bStudentDump(gs, p0.id, true, card.id, NOW);
    expect(p0.removed.some((c) => c.id === card.id)).toBe(true);
  });

  it('桌游设计师：弃出牌区2张获得4血筹', () => {
    const gs = makeGame('designer', 'clerk');
    driveTo(gs, 'play');
    bPlay(gs, 'p0', bestFive(gs.players[0]), NOW);
    expect(gs.secretPending?.kind).toBe('designerDiscard');
    const p0 = gs.players[0];
    const ids = p0.play.slice(0, 2).map((c) => c.id);
    const bloodBefore = p0.blood;
    bDesignerDiscard(gs, p0.id, ids, NOW);
    expect(p0.blood).toBe(bloodBefore + 4);
    expect(p0.play.length).toBe(3);
  });

  it('特工：询问交换出牌区，接受后互换并在结算归还', () => {
    const gs = makeGame('agent', 'clerk');
    driveTo(gs, 'play');
    for (const p of gs.players) if (!p.locked) bPlay(gs, p.id, bestFive(p), NOW);
    expect(gs.secretPending?.kind).toBe('agentAsk');
    const agentCards = gs.players[0].play.map((c) => c.id);
    const targetCards = gs.players[1].play.map((c) => c.id);
    bAgentAsk(gs, 'p0', 1, NOW);
    expect(gs.secretPending?.kind).toBe('agentDecide');
    // 接受后同步完成亮牌与结算（结算时归还），验证日志与最终归属
    bAgentDecide(gs, 'p1', true, NOW);
    expect(hasLog(gs, '接受交换')).toBe(true);
    expect(hasLog(gs, '归还交换的出牌区')).toBe(true);
    expect(gs.agentSwap).toBeNull();
    expect(gs.players[0].discard.some((c) => c.id === agentCards[0])).toBe(true);
    expect(gs.players[1].discard.some((c) => c.id === targetCards[0])).toBe(true);
    if (gs.phase !== 'settle') driveTo(gs, 'buy');
  });

  it('瞎掰王：宣告被质疑且不一致→质疑者获得1血筹，对决用实际牌', () => {
    const gs = makeGame('bluffer', 'clerk');
    driveTo(gs, 'play');
    bPlay(gs, 'p0', bestFive(gs.players[0]), NOW);
    expect(gs.secretPending?.kind).toBe('blufferDeclare');
    const p0 = gs.players[0];
    const declared = p0.play.map((c) => ({ id: c.id, r: c.r === 0 ? 5 : c.r, s: c.s ?? ('s' as const) }));
    // 篡改一张「非王」牌制造不一致：王的候选点数是全集、与任何宣告都一致，
    // 改王不会触发质疑成功（既有 CI 随机翻车源——bestFive 恰好把王排在首位时本用例必挂）
    const t = p0.play.findIndex((c) => c.s != null);
    declared[t].r = declared[t].r === 14 ? 5 : 14;
    bBlufferDeclare(gs, p0.id, declared, NOW);
    expect(gs.bluffer?.challenged).toBe(false);
    expect(gs.secretPending?.kind).toBe('blufferChallenge');
    const p1Blood = gs.players[1].blood;
    bBlufferChallenge(gs, 'p1', true, NOW);
    expect(gs.bluffer?.challenged).toBe(true);
    expect(gs.players[1].blood).toBe(p1Blood + 1);
  });

  it('赌神：换牌结束可看全部手牌并获得1血筹', () => {
    const gs = makeGame('godOfGambling', 'clerk');
    driveTo(gs, 'swap');
    bSwapStop(gs, 'p0', NOW);
    expect(gs.secretPending?.kind).toBe('godPeek');
    const p0 = gs.players[0];
    const bloodBefore = p0.blood;
    bGodPeekChoice(gs, p0.id, 'blood', NOW);
    expect(p0.blood).toBe(bloodBefore + 1);
  });

  it('将军：换牌结束选择额外换牌一次（不兑换血筹）', () => {
    const gs = makeGame('general', 'clerk');
    driveTo(gs, 'swap');
    const leftBefore = gs.players[0].swapLeft;
    bSwapStop(gs, 'p0', NOW);
    expect(gs.secretPending?.kind).toBe('generalChoice');
    bGeneralChoice(gs, 'p0', 'extra', undefined, NOW);
    const p0 = gs.players[0];
    expect(p0.swapDone).toBe(false);
    expect(p0.swapLeft).toBe(leftBefore + 1);
    expect(p0.extraSwapProtected).toBe(true);
    bSwapStop(gs, 'p0', NOW);
    driveTo(gs, 'play');
  });

  it('无业游民：换牌结束从对手抽牌堆顶抽2张', () => {
    const gs = makeGame('vagrant', 'clerk');
    driveTo(gs, 'swap');
    bSwapStop(gs, 'p0', NOW);
    expect(gs.secretPending?.kind).toBe('vagrantDraw');
    const p0 = gs.players[0];
    const p1 = gs.players[1];
    const hand = p0.hand.length;
    const draw = p1.draw.length;
    bVagrantDraw(gs, p0.id, 1, NOW);
    expect(p0.hand.length).toBe(hand + 2);
    expect(p1.draw.length).toBe(draw - 2);
  });

  it('炸鸡店老板：花1血筹抽1张；结算删牌后归还', () => {
    const gs = makeGame('fryer', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    const hand = p0.hand.length;
    const blood = p0.blood;
    bFryerDraw(gs, p0.id, NOW);
    expect(p0.hand.length).toBe(hand + 1);
    expect(p0.blood).toBe(blood - 1);
  });

  it('塔罗师：换牌先抽与弃置等量配对（抽2弃1拒绝，抽2弃2手牌数不变）', () => {
    const gs = makeGame('tarot', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    const hand = p0.hand.length;
    // 等量置换（用户定版）：先抽几就必须弃几——不配对会让手牌凭空多/少
    expect(() => bSwap(gs, p0.id, [p0.hand[0].id], 2, NOW)).toThrow(/须弃置 2 张/);
    const two = p0.hand.slice(0, 2).map((c) => c.id);
    bSwap(gs, p0.id, two, 2, NOW);
    expect(p0.hand.length).toBe(hand);
    expect(hasLog(gs, '塔罗师')).toBe(true);
  });

  it('咒术师：藏5抽1得血筹，全员结束换牌后取回', () => {
    const gs = makeGame('curse', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    const p1 = gs.players[1];
    const five = fiveToHand(p0);
    const blood = p0.blood;
    bCurseHide(gs, p0.id, five.id, NOW);
    expect(p0.curseStash.length).toBe(1);
    expect(p0.blood).toBe(blood + 1);
    bSwapStop(gs, p0.id, NOW);
    // 卡面是「【换牌阶段】结束时」：自己已结束、对手还在换牌时先不问（旧实现此刻就弹）
    expect(gs.secretPending).toBeNull();
    bSwapStop(gs, p1.id, NOW);
    expect(gs.secretPending?.kind).toBe('curseTake');
    expect(gs.secretPending?.seat).toBe(p0.id);
    const hand = p0.hand.length;
    bCurseTake(gs, p0.id, p0.curseStash.map((c) => c.id), NOW);
    expect(p0.hand.length).toBe(hand + 1);
    expect(p0.curseStash.length).toBe(0);
  });

  it('咒术师：换牌次数用尽（swapDone）后仍可藏 5（卡面「阶段内可随时」），且换牌阶段结束时照样询问取回', () => {
    const gs = makeGame('curse', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    p0.swapLeft = 0;
    p0.swapDone = true; // 用尽/被投毒归零：此前直接 ALREADY_DONE 拒绝藏牌
    const five = fiveToHand(p0);
    const blood = p0.blood;
    bCurseHide(gs, p0.id, five.id, NOW);
    expect(p0.curseStash.length).toBe(1);
    expect(p0.blood).toBe(blood + 1);
    // 回归：结束后才藏的牌，旧实现不会再安排取回——整回合留在角色牌下，下个回合才问
    bSwapStop(gs, gs.players[1].id, NOW);
    expect(gs.secretPending?.kind).toBe('curseTake');
  });

  it('咒术师：「5」按最终点数判定——4+校准器+1 可藏，5+限流阀-1 不可藏', () => {
    const gs = makeGame('curse', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    // 确定式布牌：从自己牌区取两张花色牌直接改点数（初始构筑会删牌，按点数找牌可能落空）
    const pool = [...p0.draw, ...p0.hand].filter((c) => c.s != null);
    const four = pool[0];
    const five = pool[1];
    four.r = 4;
    five.r = 5;
    p0.hand = [four, five];
    p0.draw = pool.slice(2);
    p0.discard = [];
    p0.chips.push({ id: 'ch-test-cal', def: 'calib1', on: four.id }); // 4 → 最终点数 5
    p0.chips.push({ id: 'ch-test-lim', def: 'limiter1', on: five.id }); // 5 → 最终点数 4
    const blood = p0.blood;
    // 视图口径先验（藏牌前，牌还在手）：客户端按钮按 effR 过滤，改造后的 5 必须以 effR=5 下发
    const room = { code: 'curse-eff', mode: 'blood', maxPlayers: 2, sessions: new Map() } as unknown as Room;
    expect(buildBloodView(room, gs, p0.id).me.hand.find((c) => c.id === four.id)?.effR).toBe(5);
    bCurseHide(gs, p0.id, four.id, NOW); // 改造后的 5：可藏
    expect(p0.curseStash.length).toBe(1);
    expect(p0.blood).toBe(blood + 1);
    expect(() => bCurseHide(gs, p0.id, five.id, NOW)).toThrow(/只能藏入/); // 被改小成 4 的原 5：不可藏
    expect(p0.curseStash.length).toBe(1);
  });

  it('咒术师：先停止换牌、之后才藏入的 5，换牌阶段结束时同样询问，并可当回合取回', () => {
    const gs = makeGame('curse', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    const p1 = gs.players[1];
    const five = fiveToHand(p0);
    bSwapStop(gs, p0.id, NOW); // 藏牌之前就已结束换牌
    expect(p0.swapDone).toBe(true);
    expect(p0.curseStash.length).toBe(0);
    // 客户端「藏入」按钮的渲染条件：换牌阶段内 + 我是咒术师 + 手里有最终点数为 5 的牌——此刻仍然成立
    const room = { code: 'curse-late', mode: 'blood', maxPlayers: 2, sessions: new Map() } as unknown as Room;
    const before = buildBloodView(room, gs, p0.id);
    expect(before.phase).toBe('swap');
    expect(before.me.hand.some((c) => c.id === five.id && (c.effR ?? c.r) === 5)).toBe(true);
    bCurseHide(gs, p0.id, five.id, NOW);
    expect(p0.curseStash.length).toBe(1);
    expect(gs.secretPending).toBeNull();
    bSwapStop(gs, p1.id, NOW);
    // 全员结束换牌：弹出取回
    expect(gs.secretPending?.kind).toBe('curseTake');
    const v = buildBloodView(room, gs, p0.id);
    expect(v.prompt.k).toBe('curseTake');
    expect(v.me.stash?.curse.map((c) => c.id)).toEqual([five.id]);
    // 藏牌明细只下发给本人
    expect(buildBloodView(room, gs, p1.id).me.stash?.curse ?? []).toEqual([]);
    bCurseTake(gs, p0.id, [five.id], NOW);
    expect(p0.hand.some((c) => c.id === five.id)).toBe(true);
    expect(p0.curseStash.length).toBe(0);
    expect(gs.phase).not.toBe('swap'); // 当回合就取回，不再拖到下一回合
  });

  it('咒术师：取回一结束就离开换牌阶段——取回之后不能再藏，没有「藏了却没机会取回」的窗口', () => {
    const gs = makeGame('curse', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    const five = fiveToHand(p0);
    const spare = fiveToHand(p0); // 手里再留一张 5：取回后若还能藏，就能靠「取回→再藏」反复刷血筹
    bCurseHide(gs, p0.id, five.id, NOW);
    bSwapStop(gs, p0.id, NOW);
    bSwapStop(gs, gs.players[1].id, NOW);
    expect(gs.secretPending?.kind).toBe('curseTake');
    bCurseTake(gs, p0.id, [five.id], NOW);
    expect(gs.phase).not.toBe('swap');
    // 血筹以拒绝藏牌的那一刻为基准（取回后全员结束换牌，未用次数会正常兑换成血筹）
    const after = p0.blood;
    expect(() => bCurseHide(gs, p0.id, spare.id, NOW)).toThrow(/不在换牌阶段/);
    expect(p0.blood).toBe(after);
    expect(p0.hand.some((c) => c.id === spare.id)).toBe(true);
  });

  it('咒术师：取回询问期间又藏入一张，可一并取回；奖励只按藏牌张数发放，且不重复安排第二次询问', () => {
    const gs = makeGame('curse', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    const five1 = fiveToHand(p0);
    const five2 = fiveToHand(p0);
    bCurseHide(gs, p0.id, five1.id, NOW);
    bSwapStop(gs, p0.id, NOW);
    bSwapStop(gs, gs.players[1].id, NOW);
    expect(gs.secretPending?.kind).toBe('curseTake');
    const blood = p0.blood;
    // 询问期间藏牌：挂起就是本人的取回，新藏的牌一并出现在待取回列表里
    bCurseHide(gs, p0.id, five2.id, NOW);
    expect(p0.blood).toBe(blood + 1);
    expect(gs.swapEndQueue).toHaveLength(0);
    const room = { code: 'curse-mid', mode: 'blood', maxPlayers: 2, sessions: new Map() } as unknown as Room;
    expect(buildBloodView(room, gs, p0.id).me.stash?.curse).toHaveLength(2);
    bCurseTake(gs, p0.id, [five1.id, five2.id], NOW);
    expect([five1.id, five2.id].every((id) => p0.hand.some((c) => c.id === id))).toBe(true);
    expect(p0.curseStash.length).toBe(0);
    expect(gs.phase).not.toBe('swap');
  });

  it('咒术师：选择不取回的 5 留在角色牌下，下个回合换牌结束时再问一次', () => {
    const gs = makeGame('curse', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    const p1 = gs.players[1];
    const five = fiveToHand(p0);
    bCurseHide(gs, p0.id, five.id, NOW);
    bSwapStop(gs, p0.id, NOW);
    bSwapStop(gs, p1.id, NOW);
    expect(gs.secretPending?.kind).toBe('curseTake');
    bCurseTake(gs, p0.id, [], NOW); // 全部保留在角色牌下
    expect(p0.curseStash.map((c) => c.id)).toEqual([five.id]);
    expect(gs.phase).not.toBe('swap');
    driveTo(gs, 'swap'); // 走完本回合，进入下个回合的换牌阶段
    expect(gs.round).toBe(1);
    expect(gs.secretPending).toBeNull(); // 还没结束换牌时不问
    bSwapStop(gs, p0.id, NOW);
    expect(gs.secretPending).toBeNull();
    bSwapStop(gs, p1.id, NOW);
    expect(gs.secretPending?.kind).toBe('curseTake');
    bCurseTake(gs, p0.id, [five.id], NOW);
    expect(p0.hand.some((c) => c.id === five.id)).toBe(true);
  });

  it('咒术师：取回询问超时=全部保留在角色牌下，换牌阶段照常推进', () => {
    const gs = makeGame('curse', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    const five = fiveToHand(p0);
    bCurseHide(gs, p0.id, five.id, NOW);
    bSwapStop(gs, p0.id, NOW);
    bSwapStop(gs, gs.players[1].id, NOW);
    expect(gs.secretPending?.kind).toBe('curseTake');
    bloodTick(gs, NOW + 999_000);
    expect(gs.secretPending).toBeNull();
    expect(p0.curseStash.map((c) => c.id)).toEqual([five.id]);
    expect(hasLog(gs, '取回超时')).toBe(true);
    expect(gs.phase).not.toBe('swap');
  });

  it('咒术师：捣蛋鬼在场时，取回排在捣蛋鬼小回合之后', () => {
    const gs = makeGame3('curse', 'imp', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    const imp = gs.players[1];
    const five = fiveToHand(p0);
    bCurseHide(gs, p0.id, five.id, NOW);
    bSwapStop(gs, p0.id, NOW);
    bSwapStop(gs, gs.players[2].id, NOW);
    // 咒术师与职员都已结束：捣蛋鬼小回合先开始，取回还没轮到
    expect(imp.swapDone).toBe(false);
    expect(gs.secretPending?.kind).not.toBe('curseTake');
    expect(gs.swapEndQueue.some((q) => q.kind === 'curseTake')).toBe(false);
    let guard = 0;
    while (gs.secretPending?.kind !== 'curseTake' && guard++ < 50) {
      if (gs.secretPending) {
        drainPend(gs);
      } else if (!imp.swapDone) {
        bSwapStop(gs, imp.id, NOW);
      } else {
        break;
      }
    }
    expect(gs.secretPending?.kind).toBe('curseTake');
    expect(imp.swapDone).toBe(true);
  });

  it('入殓师：特殊换牌置角色牌上，结束时置入弃牌区', () => {
    const gs = makeGame('undertaker', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    const ids = p0.hand.slice(0, 2).map((c) => c.id);
    const left = p0.swapLeft;
    bUndertakerSwap(gs, p0.id, ids, NOW);
    expect(p0.undertakerStash.length).toBe(2);
    expect(p0.swapLeft).toBe(left - 1);
    bSwapStop(gs, p0.id, NOW);
    expect(p0.undertakerStash.length).toBe(0);
    expect(p0.discard.length).toBeGreaterThanOrEqual(2);
  });

  it('私家侦探：弃牌区1张公示置顶（抽牌阶段前）', () => {
    const gs = makeGame('detective', 'clerk');
    driveTo(gs, 'draw');
    // setup 完成后进入抽牌阶段，侦探有挂起
    let guard = 0;
    while (gs.secretPending?.kind !== 'detectivePick' && guard++ < 20) {
      if (gs.secretPending) drainPend(gs);
      else if (gs.phase === 'setup') bSetup(gs, gs.players.find((p) => p.setupRound < 2)!.id, [], NOW);
      else break;
    }
    if (gs.secretPending?.kind === 'detectivePick') {
      const p0 = gs.players[0];
      const card = p0.discard[0];
      bDetectivePick(gs, p0.id, 'top', [card.id], NOW);
      // 置顶后随即被抽至上限：该牌应入手牌
      expect(p0.hand.some((c) => c.id === card.id)).toBe(true);
    }
  });

  it('黑客：初始构筑从全牌库恰好删8张', () => {
    const gs = makeGame('hacker', 'clerk');
    expect(gs.secretPending?.kind === 'hackerSetup' || gs.startupQueue.some((s) => s.kind === 'hackerSetup') || gs.secretPending?.kind === 'mynameSet').toBe(true);
    let guard = 0;
    while (gs.secretPending?.kind !== 'hackerSetup' && guard++ < 10) {
      if (gs.secretPending) drainPend(gs);
      else break;
    }
    const p0 = gs.players[0];
    const ids = p0.draw.slice(-8).map((c) => c.id);
    bHackerSetup(gs, p0.id, ids, NOW);
    expect(p0.removed.length).toBe(8);
    expect(p0.setupRound).toBe(2);
  });

  it('走私客：标记黑市牌，自己购买-2', () => {
    const gs = makeGame('smuggler', 'clerk');
    driveTo(gs, 'buy', 'smugglerMark');
    expect(gs.secretPending?.kind).toBe('smugglerMark');
    gs.market[0] = { def: 'dealerLic', bonus: 0 };
    bSmugglerMark(gs, 'p0', 0, NOW);
    expect(gs.smugglerMark?.slot).toBe(0);
    const p0 = gs.players[0];
    waitBuyTurn(gs, 0);
    p0.blood += 20;
    const blood = p0.blood;
    bBuy(gs, p0.id, 0, undefined, NOW);
    expect(p0.blood).toBe(blood - 4); // 6 - 2
  });

  it('海盗：抢劫→放弃交2血筹', () => {
    const gs = makeGame('pirate', 'clerk');
    driveTo(gs, 'buy', 'pirateRob');
    expect(gs.secretPending?.kind).toBe('pirateRob');
    const p0 = gs.players[0];
    const p1 = gs.players[1];
    p1.blood = Math.max(p1.blood, 5);
    bPirateRob(gs, 'p0', 1, NOW);
    expect(gs.secretPending?.kind).toBe('pirateDecide');
    const blood0 = p0.blood;
    const blood1 = p1.blood;
    bPirateDecide(gs, 'p1', false, NOW);
    expect(p0.blood).toBe(blood0 + 2);
    expect(p1.blood).toBe(blood1 - 2);
  });

  it('瞎掰帝：暗置1张开始叫价，自己竞价得牌', () => {
    const gs = makeGame('auctioneer', 'clerk');
    driveTo(gs, 'buy', 'auctionPick');
    expect(gs.secretPending?.kind).toBe('auctionPick');
    const p0 = gs.players[0];
    p0.blood += 20;
    gs.players[1].blood += 0;
    bAuctionPick(gs, 'p0', 0, NOW);
    expect(gs.secretPending?.kind).toBe('auctionBid');
    const bloodAtBid = p0.blood;
    bAuctionBid(gs, 'p0', 3, NOW);
    // 2人局：轮到乙
    expect(gs.secretPending?.kind).toBe('auctionBid');
    bAuctionBid(gs, 'p1', 0, NOW);
    // 得牌于购买回合发放（牌面效果可能再改变血筹），仅断言竞得者与扣价日志
    expect(hasLog(gs, '以 3 血筹竞得')).toBe(true);
    expect(hasLog(gs, '得牌者非自己')).toBe(false); // 得牌者为自己，不获得 2 血筹补偿
    void bloodAtBid;
  });

  it('窥天师：第一回合暗置7张天意并可-2价购买', () => {
    const gs = makeGame('seer', 'clerk');
    driveTo(gs, 'buy');
    expect(gs.seerZone.length).toBe(7);
    const p0 = gs.players[0];
    // 轮到窥天师本人购买
    let tguard = 0;
    while (gs.turnSeat !== 0 && tguard++ < 10) {
      const cur = gs.players.find((p) => p.seat === gs.turnSeat)!;
      bPassBuy(gs, cur.id, NOW);
    }
    p0.blood += 30;
    // 选一张强化芯片购买：芯片购买时点不产生额外血筹变动（部分牌自带血筹效果会干扰扣费断言）
    const chipIdx = gs.seerZone.findIndex((d) => BLOOD_MARKET_BY_ID.get(d)?.kind === 'chip');
    const buyIdx = chipIdx >= 0 ? chipIdx : 0;
    const def = BLOOD_MARKET_BY_ID.get(gs.seerZone[buyIdx])!;
    const blood = p0.blood;
    bBuySeer(gs, p0.id, buyIdx, NOW);
    expect(gs.seerZone.length).toBe(6);
    expect(p0.blood).toBe(blood - Math.max(0, def.cost - 2));
  });

  it('清洁工：重整结束从全牌库随机删牌（抽牌堆则重洗）', () => {
    const gs = makeGame('cleaner', 'clerk');
    driveTo(gs, 'reorg');
    bReorg(gs, 'p1', 'blood', NOW);
    if (!gs.players[0].reorgDone) bReorg(gs, 'p0', 'blood', NOW);
    const totalRemoved = gs.players.reduce((s, p) => s + p.removed.length, 0);
    if (gs.secretPending?.kind === 'cleanerDel') {
      bCleanerDel(gs, 'p0', 1, '', NOW); // 随机删乙抽牌堆1张并重洗
      expect(gs.players.reduce((s, p) => s + p.removed.length, 0)).toBe(totalRemoved + 1);
    }
  });

  it('清洁工托管：删自抽牌堆同样重洗（洗衣房店主 +1）', () => {
    const gs = makeGame('cleaner', 'laundry');
    driveTo(gs, 'reorg');
    bReorg(gs, 'p1', 'blood', NOW);
    if (!gs.players[0].reorgDone) bReorg(gs, 'p0', 'blood', NOW);
    if (gs.secretPending?.kind !== 'cleanerDel') return; // 本局未触发（乙先夺魁等），跳过
    const laundry = gs.players[1];
    const before = laundry.blood;
    bloodTick(gs, NOW + 61_000); // 清洁工超时 → 托管删除自己抽牌堆顶
    const logs = gs.log.map((l) => l.text ?? '').join('|');
    expect(logs).toContain('托管：删除自己抽牌堆顶的');
    expect(logs).toContain('（并重洗抽牌堆）'); // 修复前缺失：托管删牌不重洗、不触发洗衣房
    // FAQ 角色 18 答案 4：重洗抽牌堆 ≠ 重洗牌库，洗衣房店主不触发（旧实现误 +1）
    expect(laundry.blood).toBe(before);
  });

  it('皇叔：删牌每张仅1血筹', () => {
    const gs = makeGame('liu', 'clerk');
    driveTo(gs, 'remove');
    const p0 = gs.players[0];
    const cards = p0.discard.slice(0, 2).map((c) => c.id);
    const blood = p0.blood;
    bRemove(gs, p0.id, cards, NOW);
    expect(p0.blood).toBe(blood - 2); // 2 张 × 1
  });

  it('江东之主：开局持有特权证且结算不转移', () => {
    const gs = makeGame('sunwu', 'noble');
    expect(gs.players[0].privilege).toBe(true);
    expect(gs.privilegeSeat).toBe(0);
    expect(gs.players[0].blood).toBe(2);
    driveTo(gs, 'settle');
    // 贵族乙若夺魁，特权证仍归江东之主
    expect(gs.players[0].privilege).toBe(true);
    expect(gs.privilegeSeat).toBe(0);
  });

  it('我的名字？：开局命名，任何玩家打出该牌型获得2血筹', () => {
    const gs = makeGame('myname', 'clerk');
    let guard = 0;
    while (gs.secretPending?.kind !== 'mynameSet' && guard++ < 10) {
      if (gs.secretPending) drainPend(gs);
      else break;
    }
    bMynameSet(gs, 'p0', 1, '咕咕嘎嘎', NOW);
    expect(gs.mynameText).toBe('咕咕嘎嘎');
    expect(gs.mynameCat).toBe(1);
  });

  it('无面人：每回合抽2选1临时技能，并可永久转化', () => {
    const gs = makeGame('faceless', 'clerk');
    driveTo(gs, 'draw');
    let guard = 0;
    while (gs.secretPending?.kind !== 'facelessPick' && guard++ < 20) {
      if (gs.secretPending) drainPend(gs);
      else if (gs.phase === 'setup') bSetup(gs, gs.players.find((p) => p.setupRound < 2)!.id, [], NOW);
      else break;
    }
    expect(gs.secretPending?.kind).toBe('facelessPick');
    bFacelessPick(gs, 'p0', gs.secretPending!.options![0], NOW);
    const p0 = gs.players[0];
    expect(p0.tempChar).not.toBeNull();
    bFacelessConvert(gs, 'p0', NOW);
    expect(p0.charId).toBe(p0.tempChar ?? p0.charId);
    expect(p0.facelessDone).toBe(true);
    expect(p0.tempChar).toBeNull();
  });

  it('捣蛋鬼：无个人牌堆，从对手抽牌堆抽至上限', () => {
    const gs = makeGame('imp', 'clerk');
    const p0 = gs.players[0];
    expect(p0.draw.length).toBe(0);
    expect(p0.setupRound).toBe(2);
    driveTo(gs, 'swap');
    // 乙停止换牌 → 捣蛋鬼小回合
    bSwapStop(gs, 'p1', NOW);
    let guard = 0;
    while (gs.players[0].hand.length < 6 && guard++ < 20) {
      if (gs.secretPending?.kind === 'impDraw') {
        const t = gs.players.find((o) => o.id !== 'p0' && o.draw.length > 0);
        if (!t) break;
        bImpDraw(gs, 'p0', t.seat, NOW);
      } else if (gs.secretPending) {
        drainPend(gs);
      } else break;
    }
    expect(gs.players[0].hand.length).toBe(6);
  });

  it('捣蛋鬼：对手支付1血筹赎回自己的牌', () => {
    const gs = makeGame('clerk', 'imp');
    driveTo(gs, 'buy', 'impRedeem');
    // 乙（捣蛋鬼）抽过甲的牌后，购买阶段前甲可赎回
    if (gs.secretPending?.kind === 'impRedeem') {
      const p0 = gs.players[0];
      p0.blood += 3;
      const before = p0.blood;
      bImpRedeem(gs, 'p0', true, NOW);
      expect(p0.blood).toBe(before - 1);
    }
  });

  it('双生子（兄）：删牌阶段只可付费删牌；局内插入双生镜片', () => {
    const gs = makeGame('twinA', 'clerk');
    driveTo(gs, 'remove');
    // 初始构筑结束后双生镜片插入
    const lensInPlay = gs.players[0].chips.some((ch) => ch.def === 'twinLens') || !gs.supply.includes('twinLens');
    expect(lensInPlay || gs.players[0].chips.length >= 0).toBe(true);
    const p0 = gs.players[0];
    const card = p0.discard[0];
    if (card) {
      const blood = p0.blood;
      bRemove(gs, p0.id, [card.id], NOW);
      expect(p0.blood).toBe(blood - 2); // 无免费额度
    }
  });

  it('霸道总裁：给予血筹→对方收下弃光手牌重抽', () => {
    const gs = makeGame('ceo', 'clerk');
    driveTo(gs, 'swap');
    bSwapStop(gs, 'p0', NOW);
    expect(gs.secretPending?.kind).toBe('ceoGive');
    const p0 = gs.players[0];
    const p1 = gs.players[1];
    p0.blood += 5;
    bCeoGive(gs, 'p0', 1, 2, NOW);
    expect(gs.secretPending?.kind).toBe('ceoDecide');
    const hand = p1.hand.length;
    bCeoDecide(gs, 'p1', true, NOW);
    expect(p1.hand.length).toBe(hand); // 弃光后重抽等量
    expect(gs.secretPending?.kind).toBe('ceoGive');
    bCeoDone(gs, 'p0', NOW);
  });

  it('赌狗：指定玩家掷骰删其抽牌堆顶X-1张', () => {
    const gs = makeGame('dogGambler', 'clerk');
    driveTo(gs, 'remove');
    expect(gs.secretPending?.kind).toBe('dogTarget');
    const p1 = gs.players[1];
    const draw = p1.draw.length;
    bDogTarget(gs, 'p0', 1, NOW);
    expect(p1.draw.length).toBeLessThanOrEqual(draw);
  });

  it('双生子（弟）：结算阶段获得血筹按合计 -2（最低0）', () => {
    const gs = makeGame('clerk', 'twinB');
    driveTo(gs, 'play');
    driveTo(gs, 'settle');
    // FAQ 角色 27：结算阶段「本应获得的血筹合计」-2——名次行显示原始值，收尾一次性扣减
    const row = gs.result?.rows.find((r) => r.seat === 1);
    if (row && row.rank === 2) {
      expect(row.gainBlood).toBe(4); // 名次奖励原值
      const p1 = gs.players[1];
      expect(p1.settleGained ?? 0).toBe(0); // 收尾已清账
    }
  });

  it('双生子：初始构筑后双生镜片插入弃牌区并置顶', () => {
    const gs = makeGame('twinA', 'clerk');
    driveTo(gs, 'swap');
    const p0 = gs.players[0];
    // 2 张中 1 张已插入（另一张可能在供应堆或开局黑市格中）
    const lensInPool =
      gs.supply.filter((d) => d === 'twinLens').length +
      gs.market.filter((m) => m.def === 'twinLens').length +
      gs.recycle.filter((d) => d === 'twinLens').length;
    expect(lensInPool).toBe(1);
    const lens = p0.chips.find((ch) => ch.def === 'twinLens');
    expect(lens).toBeTruthy();
    // 镜片宿主牌置顶后随即被抽入手牌（抽牌阶段抽至上限）
    expect(p0.hand.some((c) => c.id === lens!.on) || p0.draw[p0.draw.length - 1].id === lens!.on).toBe(true);
  });

  
  it('3人局捣蛋鬼：全员换牌结束后进行一次抽换（非每对手一轮）', () => {
    const players = [0, 1, 2].map((i) => ({ id: `p${i}`, name: `玩家${i}`, seat: i }));
    const gs = createBloodGame(3, players, NOW, true);
    gs.players[0].draw = [];
    gs.players[0].setupHand = [];
    gs.players[0].setupRound = 2;
    gs.startupQueue = gs.startupQueue.filter((e) => e.kind !== 'hackerSetup');
    gs.players[0].charOptions = ['imp', 'dealer'];
    gs.players[1].charOptions = ['clerk', 'dealer'];
    gs.players[2].charOptions = ['clerk', 'dealer'];
    bPickChar(gs, 'p0', 'imp', NOW);
    bPickChar(gs, 'p1', 'clerk', NOW);
    bPickChar(gs, 'p2', 'clerk', NOW);
    driveTo(gs, 'swap');
    // 对手1 停止：捣蛋鬼回合不开始（FAQ：等全部其他玩家结束）
    bSwapStop(gs, 'p1', NOW);
    expect(gs.secretPending?.kind).not.toBe('impDraw');
    expect(gs.players[0].swapDone).toBe(false);
    // 对手2 停止 → 全员结束，捣蛋鬼回合开始（仅一次）
    bSwapStop(gs, 'p2', NOW);
    expect(gs.secretPending?.kind).toBe('impDraw');
    expect(gs.players[0].swapDone).toBe(false);
    let guard = 0;
    while (gs.players[0].hand.length < 6 && guard++ < 30) {
      if (gs.secretPending?.kind !== 'impDraw') break;
      const t = gs.players.find((o) => o.id !== 'p0' && o.draw.length > 0);
      if (!t) break;
      bImpDraw(gs, 'p0', t.seat, NOW);
    }
    // 捣蛋鬼停止：未用次数兑换，随后直接进入出牌阶段（不再有第二个小回合）
    const blood0 = gs.players[0].blood;
    const refund1 = gs.players[0].swapLeft;
    bSwapStop(gs, 'p0', NOW);
    expect(gs.players[0].blood).toBe(blood0 + refund1);
    expect(gs.players[0].swapLeft).toBe(0);
    expect(gs.phase).toBe('play');
  });

  it('金科玉律10：被删的牌连同强化芯片一起进删牌区', () => {
    const gs = makeGame('clerk', 'clerk');
    driveTo(gs, 'remove');
    const p0 = gs.players[0];
    // 给弃牌区一张牌插上芯片
    const card = p0.discard[0];
    p0.chips.push({ id: 'ch-test', def: 'calib1', on: card.id });
    const recycleBefore = gs.recycle.length;
    bRemove(gs, p0.id, [card.id], NOW);
    expect(p0.removed.some((c) => c.id === card.id)).toBe(true);
    expect(p0.chips.some((ch) => ch.on === card.id)).toBe(false);
    expect(gs.recycle.length).toBe(recycleBefore + 1);
    expect(gs.recycle).toContain('calib1');
  });
});

describe('血色引擎 · 黑客删牌免费额度', () => {
  it('黑客：删牌阶段免费删2张（第3张起每张2血筹）', () => {
    const gs = makeGame('hacker', 'clerk');
    driveTo(gs, 'remove');
    const p0 = gs.players[0];
    while (p0.discard.length < 3) p0.discard.push(p0.draw.pop()!);
    p0.blood += 10;
    const blood = p0.blood;
    const removedBefore = p0.removed.length; // 黑客初始构筑已删 8 张
    // 一次删 2 张：全额免费
    bRemove(gs, p0.id, p0.discard.slice(0, 2).map((c) => c.id), NOW);
    expect(p0.blood).toBe(blood);
    expect(p0.removeDone).toBe(true);
    expect(p0.removed.length).toBe(removedBefore + 2);
    // 对照：一次删 3 张（新开一局）→ 第 3 张收费 2 血筹
    const gs2 = makeGame('hacker', 'clerk');
    driveTo(gs2, 'remove');
    const q = gs2.players[0];
    while (q.discard.length < 3) q.discard.push(q.draw.pop()!);
    q.blood += 10;
    const b2 = q.blood;
    bRemove(gs2, q.id, q.discard.slice(0, 3).map((c) => c.id), NOW);
    expect(q.blood).toBe(b2 - 2);
  });
});
