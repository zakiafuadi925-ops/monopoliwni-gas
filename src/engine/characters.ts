import { CHARACTER_ARCHETYPES } from '../data/characters';
import { BoardTile, CharacterArchetype, Player } from '../types/game';

export const DAUD_LOBBY_DISCOUNT_MULTIPLIER = 0.75;
export const JESSICA_COMMERCIAL_INFLUENCE_BONUS = 5;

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
