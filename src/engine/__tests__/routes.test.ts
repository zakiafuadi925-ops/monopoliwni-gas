import { describe, expect, it } from 'vitest';
import { Player } from '../../types/game';
import { SENAYAN_EXPRESS_FARE, takeSenayanExpress } from '../routes';

const player: Player = {
  id: 'p1',
  name: 'Bambang',
  archetypeId: 'bambang_umr',
  isAi: false,
  position: 20,
  cash: SENAYAN_EXPRESS_FARE + 5_000_000,
  stress: 10,
  politicalInfluence: 5,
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
};

describe('route choices', () => {
  it('charges the fare and moves the player directly to Senayan', () => {
    const result = takeSenayanExpress(player);

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.player.cash).toBe(5_000_000);
    expect(result.player.position).toBe(21);
    expect(result.player.isInCorruptionRoute).toBe(false);
    expect(player.cash).toBe(SENAYAN_EXPRESS_FARE + 5_000_000);
  });

  it('rejects the express route when cash is short or player is bankrupt', () => {
    expect(takeSenayanExpress({ ...player, cash: SENAYAN_EXPRESS_FARE - 1 }).valid).toBe(false);
    expect(takeSenayanExpress({ ...player, isBankrupt: true }).valid).toBe(false);
  });
});
