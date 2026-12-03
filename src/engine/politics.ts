import { LawProposal } from '../data/laws';
import { ActiveLaw, BoardTile, Player } from '../types/game';
import { getEffectiveLawInfluenceCost } from './characters';

export interface LawEligibilityResult {
  allowed: boolean;
  effectiveCost: number;
  reason?: string;
}

/**
 * Validate whether an active player (and optional coalition partner) can pass a bill,
 * accounting for character lobby discounts and preventing duplicate active timed laws.
 */
export function canPassLawProposal(
  activePlayer: Player,
  proposal: LawProposal,
  coalitionPartner?: Player,
  activeLaws: ActiveLaw[] = []
): LawEligibilityResult {
  const effectiveCost = getEffectiveLawInfluenceCost(activePlayer, proposal.requiredInfluence);

  if (activePlayer.isBankrupt) {
    return { allowed: false, effectiveCost, reason: 'Pemain bangkrut tidak dapat mengesahkan RUU.' };
  }

  if (proposal.isCoalitionOnly) {
    if (!coalitionPartner || coalitionPartner.id === activePlayer.id || coalitionPartner.isBankrupt) {
      return {
        allowed: false,
        effectiveCost,
        reason: 'RUU Koalisi wajib menggandeng 1 mitra fraksi aktif.',
      };
    }
  }

  if (
    proposal.durationTurns > 0 &&
    activeLaws.some(
      law =>
        law.passedByPlayerId === activePlayer.id &&
        law.effect === proposal.effectType &&
        law.durationTurns > 0
    )
  ) {
    return {
      allowed: false,
      effectiveCost,
      reason: 'Kebijakan berdurasi ini masih aktif untuk pengusul.',
    };
  }

  const totalInfluence =
    activePlayer.politicalInfluence + (coalitionPartner ? coalitionPartner.politicalInfluence : 0);

  if (totalInfluence < effectiveCost) {
    return {
      allowed: false,
      effectiveCost,
      reason: `Kuorum kurang ${effectiveCost - totalInfluence} poin pengaruh politik.`,
    };
  }

  return { allowed: true, effectiveCost };
}

export interface VetoResolutionResult {
  proposerInfluence: number;
  vetoingInfluence: number;
}

/** Compute influence updates when a rival vetoes a proposed law. */
export function resolveVetoInfluence(
  proposer: Player,
  vetoingPlayer: Player
): VetoResolutionResult {
  return {
    proposerInfluence: Math.max(0, proposer.politicalInfluence - 10),
    vetoingInfluence: Math.min(100, vetoingPlayer.politicalInfluence + 15),
  };
}

export interface CoalitionDeduction {
  deductA: number;
  deductB: number;
}

/**
 * Split political influence cost between coalition initiator and partner,
 * capping partner deduction at their available influence.
 */
export function computeCoalitionDeduction(
  activePlayer: Player,
  coalitionPartner: Player,
  requiredInfluence: number
): CoalitionDeduction {
  let deductA = Math.min(activePlayer.politicalInfluence, Math.ceil(requiredInfluence / 2));
  let deductB = requiredInfluence - deductA;
  if (coalitionPartner.politicalInfluence < deductB) {
    deductB = coalitionPartner.politicalInfluence;
    deductA = requiredInfluence - deductB;
  }
  return { deductA, deductB };
}

export interface ConfiscationTarget {
  primeRival: Player;
  seizedTile: BoardTile | null;
}

/**
 * Identify the wealthiest non-coalition rival and their highest-value land deed for confiscation.
 */
export function findWealthiestRivalTarget(
  nonCoalitionRivals: Player[],
  perimeterTiles: BoardTile[]
): ConfiscationTarget | null {
  let primeRival: Player | null = null;
  let maxWealth = -1;

  for (const rival of nonCoalitionRivals) {
    const rivalTiles = perimeterTiles.filter(t => t.ownerId === rival.id);
    const wealth = rival.cash + rivalTiles.reduce((sum, t) => sum + (t.price || 0), 0);
    if (wealth > maxWealth) {
      maxWealth = wealth;
      primeRival = rival;
    }
  }

  if (!primeRival) return null;

  const rivalTiles = perimeterTiles.filter(t => t.ownerId === primeRival.id);
  const seizedTile = rivalTiles.length > 0
    ? rivalTiles.reduce((prev, curr) => ((curr.price || 0) > (prev.price || 0) ? curr : prev))
    : null;

  return { primeRival, seizedTile };
}
