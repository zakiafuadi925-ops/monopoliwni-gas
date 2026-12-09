import React from 'react';
import {
  ActiveLaw,
  BoardTile,
  DilemmaCard,
  GameLogItem,
  MacroEconomy,
  Player,
} from '../types/game';
import { CHARACTER_ARCHETYPES } from '../data/characters';
import { getCyclePassInfluenceBonus } from '../engine/characters';
import { formatRupiah } from '../utils/format';
import { soundManager } from '../utils/sound';
import { DrawCardEventState, RentCrisisState } from '../components/GameModals';
import { RentTransferData } from '../components/ManualRentPaymentModal';
import { useTileLanding, PsychologistNoticeState } from './useTileLanding';

export type { PsychologistNoticeState };

export interface DiceRollAnimationState {
  player: Player;
  d1: number;
  d2: number;
  total: number;
}

interface UseBoardMovementParams {
  activePlayer: Player | null;
  players: Player[];
  perimeterTiles: BoardTile[];
  corruptionTiles: BoardTile[];
  luxuryTiles: BoardTile[];
  macro: MacroEconomy;
  activeLaws: ActiveLaw[];
  hasRolled: boolean;
  isRolling: boolean;
  isMoving: boolean;
  rentCrisis: RentCrisisState | null;
  diceRollAnimation: DiceRollAnimationState | null;
  moveTimerRef: React.MutableRefObject<NodeJS.Timeout | null>;
  activeDrawCardEventRef: React.MutableRefObject<DrawCardEventState | null>;
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  setPerimeterTiles: React.Dispatch<React.SetStateAction<BoardTile[]>>;
  setIsRolling: React.Dispatch<React.SetStateAction<boolean>>;
  setIsMoving: React.Dispatch<React.SetStateAction<boolean>>;
  setHasRolled: React.Dispatch<React.SetStateAction<boolean>>;
  setLastRoll: React.Dispatch<React.SetStateAction<{ d1: number; d2: number; total: number } | null>>;
  setDiceRollAnimation: React.Dispatch<React.SetStateAction<DiceRollAnimationState | null>>;
  setPsychologistNotice: React.Dispatch<React.SetStateAction<PsychologistNoticeState | null>>;
  setRentCrisis: React.Dispatch<React.SetStateAction<RentCrisisState | null>>;
  setManualRentData: React.Dispatch<React.SetStateAction<RentTransferData | null>>;
  setActiveDilemmaCard: React.Dispatch<React.SetStateAction<DilemmaCard | null>>;
  setShowCorruptionGate: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveCorruptionStage: React.Dispatch<React.SetStateAction<100 | 101 | null>>;
  setShowCorruptionAudit: React.Dispatch<React.SetStateAction<boolean>>;
  setShowMoneyLaundering: React.Dispatch<React.SetStateAction<boolean>>;
  setShowParliament: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveDrawCardEvent: React.Dispatch<React.SetStateAction<DrawCardEventState | null>>;
  addLog: (message: string, type?: GameLogItem['type'], playerId?: string) => void;
  onPlayerBankruptcy: (player: Player, cause: string) => void;
}

export function useBoardMovement({
  activePlayer,
  players,
  perimeterTiles,
  corruptionTiles,
  luxuryTiles,
  macro,
  activeLaws,
  hasRolled,
  isRolling,
  isMoving,
  rentCrisis,
  diceRollAnimation,
  moveTimerRef,
  activeDrawCardEventRef,
  setPlayers,
  setPerimeterTiles,
  setIsRolling,
  setIsMoving,
  setHasRolled,
  setLastRoll,
  setDiceRollAnimation,
  setPsychologistNotice,
  setRentCrisis,
  setManualRentData,
  setActiveDilemmaCard,
  setShowCorruptionGate,
  setActiveCorruptionStage,
  setShowCorruptionAudit,
  setShowMoneyLaundering,
  setShowParliament,
  setActiveDrawCardEvent,
  addLog,
  onPlayerBankruptcy,
}: UseBoardMovementParams) {

  const { checkStressThreshold, resolveLandingTile } = useTileLanding({
    players,
    perimeterTiles,
    corruptionTiles,
    luxuryTiles,
    macro,
    activeLaws,
    activeDrawCardEventRef,
    setPlayers,
    setPerimeterTiles,
    setPsychologistNotice,
    setRentCrisis,
    setManualRentData,
    setActiveDilemmaCard,
    setShowCorruptionGate,
    setActiveCorruptionStage,
    setShowCorruptionAudit,
    setShowMoneyLaundering,
    setShowParliament,
    setActiveDrawCardEvent,
    addLog,
    onPlayerBankruptcy,
  });

  // Step-by-Step Tactile Movement Engine
  const executePlayerMove = (player: Player, totalSteps: number) => {
    setIsMoving(true);

    if (moveTimerRef.current) {
      clearTimeout(moveTimerRef.current);
      moveTimerRef.current = null;
    }

    if (player.isInCorruptionRoute) {
      let newPos = player.position;
      let exitRoute = false;
      if (player.position === 100) newPos = 101;
      else if (player.position === 101) newPos = 102;
      else if (player.position === 102) newPos = 103;
      else {
        newPos = 21;
        exitRoute = true;
      }

      soundManager.playPawnStep(1);
      setPlayers(prev =>
        prev.map(p => {
          if (p.id !== player.id) return p;
          return {
            ...p,
            position: newPos,
            isInCorruptionRoute: exitRoute ? false : p.isInCorruptionRoute,
          };
        })
      );

      if (exitRoute) {
        addLog(
          `${player.name} keluar dari Rute Korupsi menuju Gedung DPR Senayan!`,
          'POLITIC',
          player.id
        );
      }

      moveTimerRef.current = setTimeout(() => {
        soundManager.playPawnLand();
        setIsMoving(false);
        setHasRolled(true);
        const freshPlayer =
          players.find(p => p.id === player.id) || {
            ...player,
            position: newPos,
            isInCorruptionRoute: exitRoute ? false : player.isInCorruptionRoute,
          };
        resolveLandingTile(
          {
            ...freshPlayer,
            position: newPos,
            isInCorruptionRoute: exitRoute ? false : freshPlayer.isInCorruptionRoute,
          },
          newPos
        );
      }, 350);
      return;
    }

    let currentStep = 0;
    let currentPos = player.position;
    let passedStartAwarded = false;
    const stepInterval = 210;

    const stepPawn = () => {
      currentStep++;
      const nextPos = (currentPos + 1) % 28;
      currentPos = nextPos;

      soundManager.playPawnStep(currentStep);

      if (nextPos === 0 && !passedStartAwarded) {
        passedStartAwarded = true;
        const inflationFactor = 1 + macro.inflationRate / 100;
        const baseSalary = 45_000_000;
        const bonusPct =
          (CHARACTER_ARCHETYPES.find(a => a.id === player.archetypeId)?.salaryBonusPercent || 0) /
          100;
        const totalSalary = Math.round(baseSalary * inflationFactor * (1 + bonusPct));

        const hasDepositBuff = player.konohaBuffs?.some(b => b.type === 'INTEREST_RATE_HIKE');
        let depositDividends = 0;
        if (hasDepositBuff) {
          depositDividends = Math.min(15_000_000, Math.max(2_000_000, Math.round(player.cash * 0.05)));
        }

        const cycleInfluenceBonus = getCyclePassInfluenceBonus(player);

        soundManager.playCash();
        setPlayers(prev =>
          prev.map(p => {
            if (p.id !== player.id) return p;
            return {
              ...p,
              position: nextPos,
              cash: p.cash + totalSalary + depositDividends,
              stress: Math.max(0, p.stress - 10),
              politicalInfluence: Math.min(100, p.politicalInfluence + cycleInfluenceBonus),
            };
          })
        );
        const cycleBonusMsg =
          cycleInfluenceBonus > 0 ? ` +${cycleInfluenceBonus} Pengaruh Politik (Suara Rakyat)` : '';
        if (depositDividends > 0) {
          addLog(
            `${player.name} melewati START! Gajian UMR cair ${formatRupiah(totalSalary)} + 💰 Dividen Deposito Hawkish BI ${formatRupiah(depositDividends)}! Stres turun 10%.${cycleBonusMsg}`,
            'CASH',
            player.id
          );
        } else {
          addLog(
            `${player.name} melewati START! Gajian UMR cair ${formatRupiah(totalSalary)} dan Stres turun 10%.${cycleBonusMsg}`,
            'CASH',
            player.id
          );
        }
      } else {
        setPlayers(prev => prev.map(p => (p.id === player.id ? { ...p, position: nextPos } : p)));
      }

      if (currentStep < totalSteps) {
        moveTimerRef.current = setTimeout(stepPawn, stepInterval);
      } else {
        moveTimerRef.current = setTimeout(() => {
          soundManager.playPawnLand();
          setIsMoving(false);
          setHasRolled(true);
          const freshPlayer = players.find(p => p.id === player.id) || {
            ...player,
            position: nextPos,
          };
          resolveLandingTile({ ...freshPlayer, position: nextPos }, nextPos);
        }, 220);
      }
    };

    moveTimerRef.current = setTimeout(stepPawn, 80);
  };

  const handleRollDice = (d1: number, d2: number, total: number) => {
    if (!activePlayer || activePlayer.isBankrupt || hasRolled || isRolling || isMoving || rentCrisis)
      return;

    setIsRolling(true);
    setLastRoll({ d1, d2, total });
    setDiceRollAnimation({
      player: activePlayer,
      d1,
      d2,
      total,
    });
  };

  const handleRollAnimationComplete = () => {
    if (!diceRollAnimation) return;
    const { player, total } = diceRollAnimation;
    setDiceRollAnimation(null);
    setIsRolling(false);
    executePlayerMove(player, total);
  };

  return {
    checkStressThreshold,
    handleRollDice,
    handleRollAnimationComplete,
    executePlayerMove,
    resolveLandingTile,
  };
}
