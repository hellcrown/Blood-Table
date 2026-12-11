import type { Card } from '@shared/protocol';

const SUITS = {
  s: 'M0-9C-3-5-9-2-9 3c0 5 6 7 9 2-1 4-2 6-4 7h8C2 11 1 9 0 5c3 5 9 3 9-2C9-2 3-5 0-9Z',
  h: 'M0 10C-2 7-10 2-10-4c0-6 7-8 10-2 3-6 10-4 10 2 0 6-8 11-10 14Z',
  d: 'M0-11 8 0 0 11-8 0Z',
  c: 'M-2-1c-7-8 2-15 6-8 2 3 0 6-2 8 8-5 12 3 7 7-3 2-6 1-9-2 1 4 2 6 4 7h-8c2-1 3-3 4-7-4 5-11 4-11-2 0-5 5-7 9-3Z',
};
const LABEL = { s: '黑桃', h: '红桃', d: '方块', c: '梅花' };
const RANK: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
// Rows run from the head to the foot of the central print.
const ROWS: Record<number, string[]> = {
  2: ['1','1'], 3: ['1','1','1'], 4: ['2','2'], 5: ['2','1','2'],
  6: ['2','2','2'], 7: ['2','1','2','0','2'], 8: ['2','1','2','1','2'],
  9: ['2','2','1','2','2'], 10: ['2','1','2','2','1','2'],
};

export function CardView({ card, faceDown, size = 'md' }: {
  card?: Card; faceDown?: boolean; size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  if (faceDown || !card) return <div role="img" aria-label="暗牌" className={`pcard back ${size}`} />;
  const { r, s } = card;
  const rank = RANK[r] ?? String(r);
  const rows = ROWS[r];
  const corner = <><text x="8" y="23">{rank}</text><path d={SUITS[s]} transform="translate(14 32) scale(.46)" /></>;
  return (
    <div className={`pcard ${size} ${s === 'h' || s === 'd' ? 'red' : 'black'}`} role="img" aria-label={LABEL[s] + rank}>
      <svg viewBox="0 0 80 112" className="face-print" aria-hidden="true">
        <g className="face-index">{corner}</g>
        <g className="face-index reverse" transform="rotate(180 40 56)">{corner}</g>
        <g className="face-field">
          {rows ? rows.map((row, i) => {
            const y = 28 + 56 * i / (rows.length - 1);
            return (row === '2' ? [30, 50] : row === '1' ? [40] : []).map(x =>
              <path key={i + '-' + x} d={SUITS[s]} transform={`translate(${x} ${y}) rotate(${y > 56 ? 180 : 0}) scale(.62)`} />);
          }) : <g transform="translate(40 56)">
            <path className="foil-line" d="M0-33 20 0 0 33-20 0ZM0-27 16 0 0 27-16 0Z" />
            {r >= 11 && r <= 13 && <path d="M-10-13l-2-8 7 4 5-8 5 8 7-4-2 8Zm1 2H9v2H-9Z" />}
            <path d={SUITS[s]} transform={r === 14 ? 'scale(1.35)' : 'translate(0 4)'} />
          </g>}
        </g>
        <path className="compact-suit" d={SUITS[s]} transform="translate(52 75) scale(1.65)" />
      </svg>
    </div>
  );
}
