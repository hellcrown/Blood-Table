import type { CSSProperties } from 'react';
import type { BloodView } from '@shared/bloodProtocol';
import { BLOOD_CHAR_BY_ID } from '@shared/bloodChars';
import { BCard } from './BloodCard';
import { CardView } from './Card';
import { RoleArt } from './RoleArt';

const places = [
  [], ['south'], ['south', 'north'], ['south', 'west', 'east'], ['south', 'west', 'north', 'east'],
];

export function BloodArena({ view, inspected, reacting, onSeat }: {
  view: BloodView;
  inspected: number | null;
  reacting: boolean;
  onSeat: (seat: number) => void;
}) {
  const players = [...view.players].sort((a, b) => a.seat - b.seat);
  const anchor = Math.max(0, players.findIndex(p => p.seat === view.me.seat));
  const around = [...players.slice(anchor), ...players.slice(0, anchor)];
  const position = places[around.length] ?? places[4];
  const hasCards = around.some(p => p.played?.length || (view.phase === 'play' && p.locked));
  return <section className="blood-arena" aria-label="牌桌">
    {around.map((p, i) => {
      const mine = p.seat === view.me.seat;
      const char = BLOOD_CHAR_BY_ID.get(p.tempChar || p.charId || '');
      return <button key={p.seat} type="button" data-seat={p.seat}
        className={`arena-seat ${position[i]} ${p.seat === view.turnSeat ? 'acting' : ''} ${reacting && !mine ? 'react-target' : ''}`}
        aria-label={`${p.name}，${char?.name ?? '未选角'}，${p.blood}血筹，${p.tickets}票`}
        aria-pressed={inspected === p.seat} onClick={() => onSeat(p.seat)}>
        <RoleArt id={char?.id} />
        <span className="arena-identity"><strong>{p.name}{mine && ' · 我'}</strong><small>{p.connected ? char?.name ?? '待选角' : '已掉线'}</small></span>
        <span className="arena-res"><i>♦</i>{p.blood}<i>券</i>{p.tickets}</span>
        {p.privilege && <span className="arena-crown" aria-label="特权证">♛</span>}
      </button>;
    })}
    <div className={`arena-pot ${hasCards ? 'occupied' : ''}`} aria-label="桌心出牌区">
      {!hasCards && <div className="arena-mark" aria-hidden="true">♠</div>}
      {around.map((p,i) => {
        const cards = p.played;
        if (!cards?.length && !(view.phase === 'play' && p.locked)) return null;
        return <div className={`pot-hand from-${position[i]}`} key={`${view.round}-${p.seat}`}>
          <span className="pot-owner">{p.name}</span>
          <div className={`pot-cards ${cards ? '' : 'sealed'}`}>{Array.from({length: cards?.length ?? 1}, (_, j) =>
            <div key={cards?.[j]?.id ?? j} style={{'--delay': (j * 38) + 'ms'} as CSSProperties}>
              {cards?.[j] ? <BCard c={cards[j]} size="xs" /> : <CardView faceDown size="xs" />}
            </div>)}</div>
        </div>;
      })}
    </div>
  </section>;
}
