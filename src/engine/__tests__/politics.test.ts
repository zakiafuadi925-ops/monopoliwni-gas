import { describe, expect, it } from 'vitest';
import { LAW_PROPOSALS } from '../../data/laws';
import { ActiveLaw, BoardTile, Player } from '../../types/game';
import {
  canPassLawProposal,
  computeCoalitionDeduction,
  findWealthiestRivalTarget,
  resolveVetoInfluence,
} from '../politics';

const makePlayer = (id: string, overrides: Partial<Player> = {}): Player => ({
  id,
  name: `Pemain ${id}`,
  archetypeId: 'bambang_umr',
  isAi: false,
  position: 21,
  cash: 80_000_000,
  stress: 10,
  politicalInfluence: 40,
  ownedProperties: [],
  inJail: false,
  jailTurnsLeft: 0,
  isInCorruptionRoute: false,
  kpkSuspicionLevel: 10,
  isBankrupt: false,
  color: '#0284c7',
  avatar: '🛵',
  title: 'Test',
  specialCards: [],
  konohaBuffs: [],
  stats: {
    totalRentEarned: 0,
    totalRentPaid: 0,
    totalCorruptionGains: 0,
    cardsDrawn: 0,
    timesInJail: 0,
  },
  ...overrides,
});

describe('politics engine', () => {
  it('validates solo and coalition law eligibility including Daud discount and duplicate timed laws', () => {
    const umkmLaw = LAW_PROPOSALS.find(p => p.id === 'uu_umkm_subsidi')!;
    const coalitionLaw = LAW_PROPOSALS.find(p => p.id === 'uu_pajak_progresif_drastis')!;

    const daud = makePlayer('p1', { archetypeId: 'daud_politisi', politicalInfluence: 30 });
    const ally = makePlayer('p2', { politicalInfluence: 35 });

    // Daud gets 25% discount on 40 -> 30
    expect(canPassLawProposal(daud, umkmLaw)).toEqual({ allowed: true, effectiveCost: 30 });

    // Cannot stack duplicate active timed law for same proposer
    const existingLaw: ActiveLaw = {
      id: 'active_1',
      name: umkmLaw.title,
      shortDesc: umkmLaw.description,
      passedByPlayerId: 'p1',
      effect: 'UMKM_SUBSIDY',
      durationTurns: 2,
    };
    expect(canPassLawProposal(daud, umkmLaw, undefined, [existingLaw]).allowed).toBe(false);

    // Coalition law requires an active partner & combined influence >= effectiveCost (65 * 0.75 = 49)
    expect(canPassLawProposal(daud, coalitionLaw).allowed).toBe(false);
    expect(canPassLawProposal(daud, coalitionLaw, ally)).toEqual({ allowed: true, effectiveCost: 49 });
  });

  it('splits coalition deduction fairly and caps partner at available influence', () => {
    const proposer = makePlayer('p1', { politicalInfluence: 50 });
    const partner = makePlayer('p2', { politicalInfluence: 15 });

    expect(computeCoalitionDeduction(proposer, partner, 50)).toEqual({
      deductA: 35,
      deductB: 15,
    });
  });

  it('identifies wealthiest rival and highest-value tile for confiscation', () => {
    const r1 = makePlayer('r1', { cash: 40_000_000 });
    const r2 = makePlayer('r2', { cash: 90_000_000 });
    const tiles: BoardTile[] = [
      { id: 1, name: 'Jakarta', shortName: 'JKT', zone: 'PULAU_JAWA', actionType: 'PROPERTY', description: '', ownerId: 'r2', price: 60_000_000 },
      { id: 2, name: 'Bandung', shortName: 'BDG', zone: 'PULAU_JAWA', actionType: 'PROPERTY', description: '', ownerId: 'r2', price: 30_000_000 },
    ];

    const target = findWealthiestRivalTarget([r1, r2], tiles);
    expect(target?.primeRival.id).toBe('r2');
    expect(target?.seizedTile?.id).toBe(1);
  });

  it('resolves veto influence changes cleanly within 0..100 bounds', () => {
    const proposer = makePlayer('p1', { politicalInfluence: 5 });
    const vetoer = makePlayer('p2', { politicalInfluence: 92 });

    expect(resolveVetoInfluence(proposer, vetoer)).toEqual({
      proposerInfluence: 0,
      vetoingInfluence: 100,
    });
  });
});
