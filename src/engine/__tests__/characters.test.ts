import { describe, expect, it } from 'vitest';
import { Player } from '../../types/game';
import {
  JESSICA_COMMERCIAL_INFLUENCE_BONUS,
  SRI_CYCLE_INFLUENCE_BONUS,
  addScaledStress,
  applyKpkRiskDelta,
  applyStressDelta,
  getCharacterArchetype,
  getCommercialLandingInfluenceBonus,
  getCyclePassInfluenceBonus,
  getEffectiveLawInfluenceCost,
  getEffectivePropertyPurchaseCost,
  getEffectiveUpgradeCost,
} from '../characters';

const makePlayer = (archetypeId: string, overrides: Partial<Player> = {}): Player => ({
  id: 'p1',
  name: 'Uji',
  archetypeId,
  isAi: false,
  position: 0,
  cash: 80_000_000,
  stress: 10,
  politicalInfluence: 20,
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

describe('character archetype traits', () => {
  it('falls back to the default archetype for unknown ids', () => {
    expect(getCharacterArchetype('unknown_id').id).toBe('bambang_umr');
  });

  it('scales positive stress increases by stressResistance without penalizing stress relief', () => {
    const bambang = makePlayer('bambang_umr');
    const jessica = makePlayer('jessica_jaksel');

    expect(applyStressDelta(bambang, 20)).toBe(15); // 20 * 0.75
    expect(applyStressDelta(jessica, 20)).toBe(24); // 20 * 1.2
    expect(applyStressDelta(jessica, -15)).toBe(-15);
    expect(addScaledStress(bambang, 20)).toBe(25); // 10 + 15
    expect(addScaledStress(makePlayer('jessica_jaksel', { stress: 90 }), 20)).toBe(100);
  });

  it('scales positive KPK risk increases by kpkRiskMultiplier', () => {
    const bambang = makePlayer('bambang_umr');
    const daud = makePlayer('daud_politisi');

    expect(applyKpkRiskDelta(bambang, 25)).toBe(20); // 25 * 0.8
    expect(applyKpkRiskDelta(daud, 25)).toBe(35); // 25 * 1.4
    expect(applyKpkRiskDelta(daud, -10)).toBe(-10);
  });

  it('applies Lobi Senayan 25% discount only for Daud Politisi', () => {
    expect(getEffectiveLawInfluenceCost(makePlayer('daud_politisi'), 40)).toBe(30);
    expect(getEffectiveLawInfluenceCost(makePlayer('pak_joko_asn'), 40)).toBe(40);
  });

  it('grants Viral Power political influence on commercial property landings only for Jessica Jaksel', () => {
    const jessica = makePlayer('jessica_jaksel');
    const kevin = makePlayer('kevin_sultan');

    expect(getCommercialLandingInfluenceBonus(jessica, { actionType: 'PROPERTY' })).toBe(
      JESSICA_COMMERCIAL_INFLUENCE_BONUS
    );
    expect(getCommercialLandingInfluenceBonus(jessica, { actionType: 'START_SALARY' })).toBe(0);
    expect(getCommercialLandingInfluenceBonus(kevin, { actionType: 'PROPERTY' })).toBe(0);
    expect(
      getCommercialLandingInfluenceBonus(makePlayer('jessica_jaksel', { isBankrupt: true }), {
        actionType: 'PROPERTY',
      })
    ).toBe(0);
  });

  it('applies unique traits for Raka Founder, Haji Mandor, and Mbak Sri Aktivis', () => {
    const raka = makePlayer('raka_startup');
    const mandor = makePlayer('haji_mandor');
    const sri = makePlayer('sri_aktivis');
    const bambang = makePlayer('bambang_umr');

    expect(getEffectivePropertyPurchaseCost(raka, 20_000_000)).toBe(17_000_000);
    expect(getEffectivePropertyPurchaseCost(bambang, 20_000_000)).toBe(20_000_000);

    expect(getEffectiveUpgradeCost(mandor, 20_000_000)).toBe(15_000_000);
    expect(getEffectiveUpgradeCost(bambang, 20_000_000)).toBe(20_000_000);

    expect(getCyclePassInfluenceBonus(sri)).toBe(SRI_CYCLE_INFLUENCE_BONUS);
    expect(getCyclePassInfluenceBonus(bambang)).toBe(0);
    expect(applyKpkRiskDelta(sri, 25)).toBe(15); // 25 * 0.6
  });
});
