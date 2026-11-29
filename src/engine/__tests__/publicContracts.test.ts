import { describe, expect, it } from 'vitest';
import { getPublicContract, getPublicContractProgress, canClaimPublicContract } from '../publicContracts';
import { BoardTile, Player } from '../../types/game';

const player: Player = {
  id: 'p1', name: 'Pemain', archetypeId: 'bambang_umr', isAi: false, position: 0,
  cash: 60_000_000, stress: 10, politicalInfluence: 5, ownedProperties: [1, 2],
  inJail: false, jailTurnsLeft: 0, isInCorruptionRoute: false, kpkSuspicionLevel: 10,
  isBankrupt: false, color: '#000', avatar: '🛵', title: 'Pemain',
  stats: { totalRentEarned: 0, totalRentPaid: 0, totalCorruptionGains: 0, cardsDrawn: 0, timesInJail: 0 },
};

const tiles: BoardTile[] = [
  { id: 1, name: 'Jakarta', shortName: 'Jakarta', zone: 'PULAU_JAWA', island: 'JAWA', actionType: 'PROPERTY', description: '' },
  { id: 2, name: 'Surabaya', shortName: 'Surabaya', zone: 'PULAU_JAWA', island: 'JAWA', actionType: 'PROPERTY', description: '' },
  { id: 3, name: 'Medan', shortName: 'Medan', zone: 'PULAU_SUMATRA', island: 'SUMATRA', actionType: 'PROPERTY', description: '' },
];

describe('kontrak publik', () => {
  it('mengganti kontrak setiap empat putaran', () => {
    expect(getPublicContract(1).id).toBe(getPublicContract(4).id);
    expect(getPublicContract(5).id).not.toBe(getPublicContract(4).id);
  });

  it('menghitung properti dalam pulau yang sama, bukan total properti', () => {
    const contract = getPublicContract(1);
    expect(getPublicContractProgress(contract, player, tiles)).toBe(2);
    expect(canClaimPublicContract(contract, player, tiles)).toBe(true);
    expect(canClaimPublicContract(contract, { ...player, isBankrupt: true }, tiles)).toBe(false);
  });

  it('membatasi progres tampilan hingga target kontrak', () => {
    const contract = getPublicContract(5);
    expect(getPublicContractProgress(contract, { ...player, politicalInfluence: 100 }, tiles)).toBe(60);
  });
});
