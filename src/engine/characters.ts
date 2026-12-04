import { CHARACTER_ARCHETYPES } from '../data/characters';
import { BoardTile, CharacterArchetype, Player } from '../types/game';

export const DAUD_LOBBY_DISCOUNT_MULTIPLIER = 0.75;
export const JESSICA_COMMERCIAL_INFLUENCE_BONUS = 5;
export const RAKA_PROPERTY_DISCOUNT_MULTIPLIER = 0.85;
export const MANDOR_UPGRADE_DISCOUNT_MULTIPLIER = 0.75;
export const SRI_CYCLE_INFLUENCE_BONUS = 8;

/** Look up a character archetype by ID, falling back to the first archetype. */
export function getCharacterArchetype(archetypeId: string): CharacterArchetype {
  return (
    CHARACTER_ARCHETYPES.find(arch => arch.id === archetypeId) ||
    CHARACTER_ARCHETYPES[0]
  );
}

/** Scale positive stress increases by the character's stressResistance multiplier. */
export function applyStressDelta(player: Player, baseDelta: number): number {
  if (baseDelta <= 0) return baseDelta;
  const arch = getCharacterArchetype(player.archetypeId);
  return Math.max(1, Math.round(baseDelta * arch.stressResistance));
}

/** Return clamped 0..100 player stress after applying character-scaled delta. */
export function addScaledStress(player: Player, baseDelta: number): number {
  return Math.min(100, Math.max(0, player.stress + applyStressDelta(player, baseDelta)));
}

/** Scale positive KPK suspicion increases by the character's kpkRiskMultiplier. */
export function applyKpkRiskDelta(player: Player, baseKpkDelta: number): number {
  if (baseKpkDelta <= 0) return baseKpkDelta;
  const arch = getCharacterArchetype(player.archetypeId);
  return Math.max(1, Math.round(baseKpkDelta * arch.kpkRiskMultiplier));
}

/** Return the effective political influence needed to pass a bill (Daud gets -25% Lobi Senayan). */
export function getEffectiveLawInfluenceCost(player: Player, baseCost: number): number {
  if (baseCost <= 0) return 0;
  if (player.archetypeId === 'daud_politisi') {
    return Math.max(5, Math.round(baseCost * DAUD_LOBBY_DISCOUNT_MULTIPLIER));
  }
  return baseCost;
}

/** Return bonus political influence when landing on a commercial property tile (Jessica's Viral Power). */
export function getCommercialLandingInfluenceBonus(
  player: Player,
  tile: Pick<BoardTile, 'actionType'>
): number {
  if (player.isBankrupt) return 0;
  if (player.archetypeId === 'jessica_jaksel' && tile.actionType === 'PROPERTY') {
    return JESSICA_COMMERCIAL_INFLUENCE_BONUS;
  }
  return 0;
}

/** Return discounted purchase price for new property (Raka Founder gets -15% Valuasi Hype). */
export function getEffectivePropertyPurchaseCost(player: Player, baseCost: number): number {
  if (baseCost <= 0) return 0;
  if (player.archetypeId === 'raka_startup') {
    return Math.round(baseCost * RAKA_PROPERTY_DISCOUNT_MULTIPLIER);
  }
  return baseCost;
}

/** Return discounted upgrade cost for buildings (Haji Mandor gets -25% Material Ordal). */
export function getEffectiveUpgradeCost(player: Player, baseUpgradeCost: number): number {
  if (baseUpgradeCost <= 0) return 0;
  if (player.archetypeId === 'haji_mandor') {
    return Math.round(baseUpgradeCost * MANDOR_UPGRADE_DISCOUNT_MULTIPLIER);
  }
  return baseUpgradeCost;
}

/** Return political influence bonus when passing START (Mbak Sri Aktivis gets +8 Suara Rakyat). */
export function getCyclePassInfluenceBonus(player: Player): number {
  if (player.isBankrupt) return 0;
  if (player.archetypeId === 'sri_aktivis') {
    return SRI_CYCLE_INFLUENCE_BONUS;
  }
  return 0;
}
