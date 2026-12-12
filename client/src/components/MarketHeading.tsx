import type { MarketKind } from '@shared/bloodCards';

const kindLabel = { chip: '芯片', item: '道具', secret: '交易' };
const engravings: Record<MarketKind, string> = {
  chip: 'M9 9h14v14H9z M12 12h8v8h-8z M12 5v4m4-4v4m4-4v4m-8 14v4m4-4v4m4-4v4M5 12h4m-4 4h4m-4 4h4m14-8h4m-4 4h4m-4 4h4',
  item: 'M6 12l10-5 10 5-10 5z M6 12v10l10 5 10-5V12M16 17v10M11 10l10 5v5',
  secret: 'M5 9h22v15H5z M5 10l11 9 11-9 M5 24l8-8m14 8-8-8',
};

const effectEngravings: Record<string, string> = {
  rankMod: 'M5 19h22M7 16v6m5-6v6m9-6v6m4-6v6M16 6v9m-4-5h8',
  dupe: 'M7 7h12v17H7z M15 4h9v17h-3',
  copyChip: 'M7 7h12v17H7z M15 4h9v17h-3',
  revealSteal: 'M16 4C14 9 7 15 7 20a9 9 0 0 0 18 0c0-5-7-11-9-16ZM11 19q0 5 4 6',
  magCoil: 'M6 6v11a10 10 0 0 0 20 0V6h-6v11a4 4 0 0 1-8 0V6ZM6 12h6m8 0h6',
  suit: 'M16 4 25 16 16 28 7 16Z',
  suitWild: 'M16 4 25 16 16 28 7 16Z',
};

export function MarketSeal({ kind, effect }: { kind: MarketKind; effect?: string }) {
  return <svg className="market-seal" viewBox="0 0 32 32" aria-hidden="true">
    <path d={(effect && effectEngravings[effect]) || engravings[kind]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
  </svg>;
}

export function MarketHeading({ kind, name }: { kind: MarketKind; name: string }) {
  return <div className="mc-head market-heading">
    <span className={`mc-kind k-${kind}`}><MarketSeal kind={kind} />{kindLabel[kind]}</span>
    <b>{name}</b>
  </div>;
}
