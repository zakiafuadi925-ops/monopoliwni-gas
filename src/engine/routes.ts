import { Player } from '../types/game';

export const SENAYAN_EXPRESS_FARE = 35_000_000;
export const SENAYAN_EXPRESS_DESTINATION = 21;

export type RouteChoiceResult =
  | { valid: true; player: Player }
  | { valid: false; reason: string };

/** Pay for the direct Ordal connection from the Palu portal to Senayan. */
export function takeSenayanExpress(player: Player): RouteChoiceResult {
  if (player.isBankrupt) {
    return { valid: false, reason: 'Pemain bangkrut tidak dapat memakai Jalur Ekspres Senayan.' };
  }
  if (player.cash < SENAYAN_EXPRESS_FARE) {
    return { valid: false, reason: 'Kas tidak cukup untuk membayar Jalur Ekspres Senayan.' };
  }

  return {
    valid: true,
    player: {
      ...player,
      cash: player.cash - SENAYAN_EXPRESS_FARE,
      position: SENAYAN_EXPRESS_DESTINATION,
      isInCorruptionRoute: false,
    },
  };
}
