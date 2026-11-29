import { BoardTile, Player } from '../types/game';

export const PUBLIC_CONTRACT_PERIOD_ROUNDS = 4;
export const PUBLIC_CONTRACT_REWARD_CASH = 20_000_000;
export const PUBLIC_CONTRACT_REWARD_INFLUENCE = 8;

export interface PublicContract {
  id: string;
  title: string;
  description: string;
  target: number;
  unit: string;
  progress: (player: Player, tiles: BoardTile[]) => number;
}

const CONTRACTS: PublicContract[] = [
  {
    id: 'island_investor',
    title: 'Investor Satu Pulau',
    description: 'Miliki dua properti di pulau yang sama.',
    target: 2,
    unit: 'properti',
    progress: (player, tiles) => {
      const counts = new Map<string, number>();
      for (const tile of tiles) {
        if (player.ownedProperties.includes(tile.id) && tile.island && tile.island !== 'SPECIAL') {
          counts.set(tile.island, (counts.get(tile.island) ?? 0) + 1);
        }
      }
      return Math.max(0, ...counts.values());
    },
  },
  {
    id: 'lobi_nasional',
    title: 'Lobi Nasional',
    description: 'Raih 60 poin pengaruh politik.',
    target: 60,
    unit: 'pengaruh',
    progress: player => player.politicalInfluence,
  },
  {
    id: 'dana_cadangan',
    title: 'Dana Cadangan',
    description: 'Simpan kas minimal Rp 180 juta.',
    target: 180_000_000,
    unit: 'rupiah',
    progress: player => player.cash,
  },
];

export function getPublicContract(round: number): PublicContract {
  const period = Math.max(0, Math.floor((round - 1) / PUBLIC_CONTRACT_PERIOD_ROUNDS));
  const contract = CONTRACTS[period % CONTRACTS.length];
  return { ...contract, id: `${contract.id}_${period}` };
}

export function getPublicContractProgress(
  contract: PublicContract,
  player: Player,
  tiles: BoardTile[],
): number {
  return Math.min(contract.target, Math.max(0, contract.progress(player, tiles)));
}

export function canClaimPublicContract(
  contract: PublicContract,
  player: Player,
  tiles: BoardTile[],
): boolean {
  return !player.isBankrupt && contract.progress(player, tiles) >= contract.target;
}
