import { describe, expect, it } from 'vitest';
import { Player } from '../../types/game';
import {
  CORRUPTION_EXIT_POSITION,
  CORRUPTION_MITIGATION_FEE,
  SENAYAN_EXPRESS_FARE,
  chooseAiCorruptionStageAction,
  getCorruptionExposureSummary,
  resolveCorruptionStageChoice,
  takeSenayanExpress,
} from '../routes';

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

  it('computes KPK exposure tiers and OTT audit odds accurately', () => {
    const low = getCorruptionExposureSummary(20);
    expect(low.riskTier).toBe('TERKENDALI');
    expect(low.caughtThreshold).toBe(3);
    expect(low.caughtChancePercent).toBe(50);

    const mid = getCorruptionExposureSummary(50);
    expect(mid.riskTier).toBe('WASPADA');
    expect(mid.caughtThreshold).toBe(3);

    const high = getCorruptionExposureSummary(51);
    expect(high.riskTier).toBe('TINGGI');
    expect(high.caughtThreshold).toBe(4);
    expect(high.caughtChancePercent).toBe(67);
    expect(high.escapeChancePercent).toBe(33);
  });

  it('resolves PROCEED, MITIGATE, and EXIT_ROUTE on corruption stages', () => {
    const routePlayer: Player = { ...player, isInCorruptionRoute: true, position: 100, kpkSuspicionLevel: 30 };

    const proceed = resolveCorruptionStageChoice(routePlayer, 100, 'PROCEED');
    expect(proceed.valid).toBe(true);
    if (!proceed.valid) return;
    expect(proceed.cashDelta).toBe(60_000_000);
    expect(proceed.kpkDelta).toBe(20); // 25 * 0.8 (bambang_umr kpkRiskMultiplier)
    expect(proceed.player.kpkSuspicionLevel).toBe(50);
    expect(proceed.exitedRoute).toBe(false);

    const mitigate = resolveCorruptionStageChoice(routePlayer, 100, 'MITIGATE');
    expect(mitigate.valid).toBe(true);
    if (!mitigate.valid) return;
    expect(mitigate.cashDelta).toBe(60_000_000 - CORRUPTION_MITIGATION_FEE);
    expect(mitigate.kpkDelta).toBe(8); // 10 * 0.8 (bambang_umr kpkRiskMultiplier)
    expect(mitigate.player.kpkSuspicionLevel).toBe(38);
    expect(mitigate.player.stats.totalCorruptionGains).toBe(60_000_000 - CORRUPTION_MITIGATION_FEE);

    const exit = resolveCorruptionStageChoice(routePlayer, 101, 'EXIT_ROUTE');
    expect(exit.valid).toBe(true);
    if (!exit.valid) return;
    expect(exit.exitedRoute).toBe(true);
    expect(exit.cashDelta).toBe(0);
    expect(exit.player.isInCorruptionRoute).toBe(false);
    expect(exit.player.position).toBe(CORRUPTION_EXIT_POSITION);
  });

  it('rejects mitigation when cash is insufficient or player is bankrupt', () => {
    const broke = { ...player, cash: CORRUPTION_MITIGATION_FEE - 1, isInCorruptionRoute: true, position: 100 };
    expect(resolveCorruptionStageChoice(broke, 100, 'MITIGATE').valid).toBe(false);
    expect(resolveCorruptionStageChoice({ ...player, isBankrupt: true }, 100, 'PROCEED').valid).toBe(false);
  });

  it('chooses AI corruption stage actions based on exposure and difficulty', () => {
    expect(chooseAiCorruptionStageAction({ ...player, kpkSuspicionLevel: 80, aiDifficulty: 'AGRESIF' }, 100)).toBe('EXIT_ROUTE');
    expect(chooseAiCorruptionStageAction({ ...player, kpkSuspicionLevel: 80, aiDifficulty: 'KORUPTOR' }, 100)).toBe('PROCEED');
    expect(chooseAiCorruptionStageAction({ ...player, kpkSuspicionLevel: 35, aiDifficulty: 'AGRESIF' }, 100)).toBe('MITIGATE');
    expect(chooseAiCorruptionStageAction({ ...player, kpkSuspicionLevel: 15, aiDifficulty: 'AGRESIF' }, 100)).toBe('PROCEED');
  });
});
