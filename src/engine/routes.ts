import { Player } from '../types/game';
import { applyKpkRiskDelta } from './characters';

export const SENAYAN_EXPRESS_FARE = 35_000_000;
export const SENAYAN_EXPRESS_DESTINATION = 21;

export const CORRUPTION_EXIT_POSITION = 20;
export const CORRUPTION_MITIGATION_FEE = 18_000_000;
export const CORRUPTION_MITIGATION_RISK_REDUCTION = 15;
export const CORRUPTION_AUDIT_HIGH_RISK_THRESHOLD = 50;

export type CorruptionStageId = 100 | 101;
export type CorruptionStageAction = 'PROCEED' | 'MITIGATE' | 'EXIT_ROUTE';

export interface CorruptionStageConfig {
  id: CorruptionStageId;
  stepNumber: 1 | 2;
  title: string;
  subtitle: string;
  cashGain: number;
  politicalGain: number;
  baseKpkRisk: number;
  mitigationFee: number;
  mitigatedKpkRisk: number;
}

export const CORRUPTION_STAGES: Record<CorruptionStageId, CorruptionStageConfig> = {
  100: {
    id: 100,
    stepNumber: 1,
    title: 'Proyek Pengadaan Fiktif APBD',
    subtitle: 'Mark-up anggaran server dinas & pengadaan darurat.',
    cashGain: 60_000_000,
    politicalGain: 0,
    baseKpkRisk: 25,
    mitigationFee: CORRUPTION_MITIGATION_FEE,
    mitigatedKpkRisk: Math.max(0, 25 - CORRUPTION_MITIGATION_RISK_REDUCTION),
  },
  101: {
    id: 101,
    stepNumber: 2,
    title: 'Bagi-Bagi Kuota Impor Pangan',
    subtitle: 'Kongkalikong izin kuota bersama kartel komoditas.',
    cashGain: 45_000_000,
    politicalGain: 20,
    baseKpkRisk: 15,
    mitigationFee: CORRUPTION_MITIGATION_FEE,
    mitigatedKpkRisk: Math.max(0, 15 - CORRUPTION_MITIGATION_RISK_REDUCTION),
  },
};

export interface CorruptionExposureSummary {
  suspicionLevel: number;
  caughtThreshold: 3 | 4;
  caughtChancePercent: number;
  escapeChancePercent: number;
  riskTier: 'TERKENDALI' | 'WASPADA' | 'TINGGI';
}

export function getCorruptionExposureSummary(kpkSuspicionLevel: number): CorruptionExposureSummary {
  const suspicionLevel = Math.max(0, Math.min(100, Math.round(kpkSuspicionLevel)));
  const caughtThreshold: 3 | 4 = suspicionLevel > CORRUPTION_AUDIT_HIGH_RISK_THRESHOLD ? 4 : 3;
  const caughtChancePercent = Math.round((caughtThreshold / 6) * 100);
  const escapeChancePercent = 100 - caughtChancePercent;
  const riskTier =
    suspicionLevel > CORRUPTION_AUDIT_HIGH_RISK_THRESHOLD
      ? 'TINGGI'
      : suspicionLevel >= 30
        ? 'WASPADA'
        : 'TERKENDALI';

  return {
    suspicionLevel,
    caughtThreshold,
    caughtChancePercent,
    escapeChancePercent,
    riskTier,
  };
}

export type RouteChoiceResult =
  | { valid: true; player: Player }
  | { valid: false; reason: string };

export type CorruptionStageChoiceResult =
  | {
      valid: true;
      player: Player;
      action: CorruptionStageAction;
      cashDelta: number;
      kpkDelta: number;
      politicalDelta: number;
      exitedRoute: boolean;
    }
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

/** Resolve a player's staged decision on Corruption Route tiles #100 or #101. */
export function resolveCorruptionStageChoice(
  player: Player,
  stageId: CorruptionStageId,
  action: CorruptionStageAction
): CorruptionStageChoiceResult {
  if (player.isBankrupt) {
    return { valid: false, reason: 'Pemain bangkrut tidak dapat mengambil keputusan rute korupsi.' };
  }

  const stage = CORRUPTION_STAGES[stageId];

  if (action === 'EXIT_ROUTE') {
    return {
      valid: true,
      action,
      cashDelta: 0,
      kpkDelta: 0,
      politicalDelta: 0,
      exitedRoute: true,
      player: {
        ...player,
        isInCorruptionRoute: false,
        position: CORRUPTION_EXIT_POSITION,
      },
    };
  }

  if (action === 'MITIGATE') {
    if (player.cash < stage.mitigationFee) {
      return {
        valid: false,
        reason: 'Kas tunai tidak mencukupi untuk membayar biaya mitigasi berkas.',
      };
    }

    const cashDelta = stage.cashGain - stage.mitigationFee;
    const scaledRisk = applyKpkRiskDelta(player, stage.mitigatedKpkRisk);
    const nextKpk = Math.min(100, player.kpkSuspicionLevel + scaledRisk);
    const kpkDelta = nextKpk - player.kpkSuspicionLevel;
    const nextPolitical = Math.min(100, player.politicalInfluence + stage.politicalGain);
    const politicalDelta = nextPolitical - player.politicalInfluence;

    return {
      valid: true,
      action,
      cashDelta,
      kpkDelta,
      politicalDelta,
      exitedRoute: false,
      player: {
        ...player,
        cash: player.cash + cashDelta,
        kpkSuspicionLevel: nextKpk,
        politicalInfluence: nextPolitical,
        stats: {
          ...player.stats,
          totalCorruptionGains: player.stats.totalCorruptionGains + cashDelta,
        },
      },
    };
  }

  const scaledRisk = applyKpkRiskDelta(player, stage.baseKpkRisk);
  const nextKpk = Math.min(100, player.kpkSuspicionLevel + scaledRisk);
  const kpkDelta = nextKpk - player.kpkSuspicionLevel;
  const nextPolitical = Math.min(100, player.politicalInfluence + stage.politicalGain);
  const politicalDelta = nextPolitical - player.politicalInfluence;

  return {
    valid: true,
    action,
    cashDelta: stage.cashGain,
    kpkDelta,
    politicalDelta,
    exitedRoute: false,
    player: {
      ...player,
      cash: player.cash + stage.cashGain,
      kpkSuspicionLevel: nextKpk,
      politicalInfluence: nextPolitical,
      stats: {
        ...player.stats,
        totalCorruptionGains: player.stats.totalCorruptionGains + stage.cashGain,
      },
    },
  };
}

/** Pick an AI action for Corruption Route stages #100 and #101 based on exposure & difficulty. */
export function chooseAiCorruptionStageAction(
  player: Player,
  stageId: CorruptionStageId
): CorruptionStageAction {
  const stage = CORRUPTION_STAGES[stageId];

  if (player.kpkSuspicionLevel >= 75 && player.aiDifficulty !== 'KORUPTOR') {
    return 'EXIT_ROUTE';
  }

  if (
    player.aiDifficulty !== 'KORUPTOR' &&
    player.aiDifficulty !== 'SANTAI' &&
    player.kpkSuspicionLevel + stage.baseKpkRisk > CORRUPTION_AUDIT_HIGH_RISK_THRESHOLD &&
    player.cash >= stage.mitigationFee
  ) {
    return 'MITIGATE';
  }

  return 'PROCEED';
}
