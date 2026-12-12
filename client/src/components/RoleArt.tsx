// Cell order in the illustrated eight-column portrait sheet.
const portraits = 'dealer clerk magician bartender actor miner acrobat pirate stockholder tarot mascot fryer laundry idol chef student gunner cleaner gambler samurai hacker imp designer curse maid biker twinB twinA noble streamer smuggler painter godOfGambling inspector general scalper detective faceless bluffer rose octopus myname auctioneer seer wei liu sunwu dungeon ceo vagrant screenwriter princess undertaker dogGambler agent barista succubus bomber'.split(' ');

export function RoleArt({ id }: { id?: string | null }) {
  const index = portraits.indexOf(id ?? '');
  const cell = index < 0 ? 63 : index;
  return <span className="role-art" aria-hidden="true" style={{
    backgroundPosition: `${(cell % 8) * 100 / 7}% ${Math.floor(cell / 8) * 100 / 7}%`,
  }} />;
}
