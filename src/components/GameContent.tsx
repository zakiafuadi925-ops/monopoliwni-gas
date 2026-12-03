import { useState, useEffect, useRef } from 'react';
import {
  BoardTile,
  BreakingNewsEvent,
  GameLogItem,
  DilemmaCard,
} from '../types/game';
import { soundManager } from '../utils/sound';
import { useGame } from '../context/GameContext';
import { BANNER_IMAGE, CREST_IMAGE, MONTH_NAMES } from '../constants/gameAssets';
import { usePersistenceAndMultiplayer } from '../hooks/usePersistenceAndMultiplayer';
import { useGameLifecycle, EliminationNoticeState } from '../hooks/useGameLifecycle';
import { useBoardMovement, DiceRollAnimationState, PsychologistNoticeState } from '../hooks/useBoardMovement';
import { usePropertyAndRent } from '../hooks/usePropertyAndRent';
import { useCardEvents } from '../hooks/useCardEvents';
import { useCorruptionAndJail } from '../hooks/useCorruptionAndJail';
import { usePoliticsAndTurn, MonthNoticeState } from '../hooks/usePoliticsAndTurn';
import { useAiAutomation } from '../hooks/useAiAutomation';
import { useAppRouter } from '../hooks/useAppRouter';
import { getPublicContract } from '../engine/publicContracts';
import {
  CorruptionStageId,
  SENAYAN_EXPRESS_FARE,
  takeSenayanExpress,
} from '../engine/routes';
import { formatRupiah } from '../utils/format';
import { getCloudAuthUser } from '../engine/cloudApi';
import { ShieldAlert, Trophy } from 'lucide-react';

import { Board } from './Board';
import { MacroIndicator } from './MacroIndicator';
import { CorruptionD3AreaChart } from './CorruptionD3AreaChart';
import { PlayerHUD } from './PlayerHUD';
import { DrasticLawBanner } from './DrasticLawBanner';
import { GameHeader } from './GameHeader';
import { GameNoticesBanner } from './GameNoticesBanner';
import { LiveStandingsCard } from './LiveStandingsCard';
import { PublicContractCard } from './PublicContractCard';
import { MobileActionDock } from './MobileActionDock';
import { MobileGameWorkspace, type MobileTab } from './MobileGameWorkspace';
import { GameModals, DrawCardEventState, RentCrisisState } from './GameModals';
import { RentTransferData } from './ManualRentPaymentModal';
import { LoginPage } from './LoginPage';

export function GameContent() {
  const {
    state: {
      isSetupOpen,
      isGameOver,
      gameOverReason,
      gameMode,
      players,
      activePlayerIndex,
      perimeterTiles,
      corruptionTiles,
      luxuryTiles,
      macro,
      macroHistory,
      corruptionHistory,
      activeLaws,
      cycleRound,
      publicContractClaims,
      logs,
    },
    dispatch,
    setIsSetupOpen,
    setIsGameOver,
    setGameOverReason,
    setPlayers,
    setActivePlayerIndex,
    setPerimeterTiles,
    setCorruptionTiles,
    setLuxuryTiles,
    setMacro,
    setMacroHistory,
    setCorruptionHistory,
    setActiveLaws,
    setCycleRound,
    setPublicContractClaims,
    setLogs,
  } = useGame();

  const { route, navigate } = useAppRouter();
  const [showOnlineLobby, setShowOnlineLobby] = useState<boolean>(() => route.path === '/lobby');
  const [showQuickGuide, setShowQuickGuide] = useState<boolean>(() => route.path === '/panduan');
  const [showTradeModal, setShowTradeModal] = useState<boolean>(() => route.path === '/dagang');
  const [gameSpeed, setGameSpeed] = useState<1 | 2 | 4>(1);
  const [desktopSidebarTab, setDesktopSidebarTab] = useState<'INTELIJEN' | 'KLASEMEN' | 'KONTRAK'>('INTELIJEN');
  const [mobileTab, setMobileTab] = useState<MobileTab>('BOARD');
  const pace = (ms: number) => Math.max(120, Math.round(ms / gameSpeed));

  // Ephemeral UI & Turn Animation State
  const [hasRolled, setHasRolled] = useState<boolean>(false);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [isMoving, setIsMoving] = useState<boolean>(false);
  const moveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [lastRoll, setLastRoll] = useState<{ d1: number; d2: number; total: number } | null>(null);
  const [diceRollAnimation, setDiceRollAnimation] = useState<DiceRollAnimationState | null>(null);

  // Modals & Panels
  const [selectedTile, setSelectedTile] = useState<BoardTile | null>(null);
  const [activeDilemmaCard, setActiveDilemmaCard] = useState<DilemmaCard | null>(null);
  const [showCorruptionGate, setShowCorruptionGate] = useState<boolean>(false);
  const [activeCorruptionStage, setActiveCorruptionStage] = useState<CorruptionStageId | null>(null);
  const [showCorruptionAudit, setShowCorruptionAudit] = useState<boolean>(false);
  const [showMoneyLaundering, setShowMoneyLaundering] = useState<boolean>(false);
  const [showKpkBribe, setShowKpkBribe] = useState<boolean>(false);
  const [activeDrawCardEvent, setActiveDrawCardEvent] = useState<DrawCardEventState | null>(null);
  const activeDrawCardEventRef = useRef<DrawCardEventState | null>(null);
  const aiEndTurnTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [showParliament, setShowParliament] = useState<boolean>(false);
  const [currentNews, setCurrentNews] = useState<BreakingNewsEvent | null>(null);
  const [isStatsOpen, setIsStatsOpen] = useState<boolean>(() => route.path === '/statistik');
  const [showLogsModal, setShowLogsModal] = useState<boolean>(() => route.path === '/log');

  // Sinkronkan perubahan URL (/lobby, /panduan, /statistik, /log, /dagang, /) ke tampilan aktif
  useEffect(() => {
    setShowOnlineLobby(route.path === '/lobby');
    setShowQuickGuide(route.path === '/panduan');
    setIsStatsOpen(route.path === '/statistik');
    setShowLogsModal(route.path === '/log');
    setShowTradeModal(route.path === '/dagang');
  }, [route.path]);
  const [isSoundMuted, setIsSoundMuted] = useState<boolean>(false);

  // Rent / Financial Debt Crisis & Asset Liquidation State
  const [rentCrisis, setRentCrisis] = useState<RentCrisisState | null>(null);

  // Manual Rent Payment Animation Modal State
  const [manualRentData, setManualRentData] = useState<RentTransferData | null>(null);

  // Survival Notifications
  const [psychologistNotice, setPsychologistNotice] = useState<PsychologistNoticeState | null>(null);
  const [eliminationNotice, setEliminationNotice] = useState<EliminationNoticeState | null>(null);
  const [monthNotice, setMonthNotice] = useState<MonthNoticeState | null>(null);

  const addLog = (message: string, type: GameLogItem['type'] = 'INFO', playerId?: string) => {
    const p = players.find(x => x.id === playerId);
    const newLog: GameLogItem = {
      id: `${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      playerId,
      playerName: p?.name,
      playerColor: p?.color,
      message,
      type,
    };
    setLogs(prev => [...prev.slice(-1000), newLog]);
  };

  const activePlayer = players[activePlayerIndex] || null;
  const alivePlayers = players.filter(p => !p.isBankrupt);
  const aliveCount = alivePlayers.length;

  // Synchronize Macroeconomic Ambient Audio Engine with Trend and Inflation
  useEffect(() => {
    soundManager.setMacroeconomicState(macro.trend, macro.inflationRate);
  }, [macro.trend, macro.inflationRate]);

  // Audio Context unlock on first user gesture
  useEffect(() => {
    const handleFirstGesture = () => {
      soundManager.unlockAudio();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  const {
    savedSnapshot,
    cloudSaveStatus,
    clientId,
    onlineRoomCode,
    handleResumeSavedGame,
    handleResumeCloudGame,
    handleEnterOnlineGame,
    handleLeaveOnlineRoom,
    handleSaveToCloud,
    resetPersistenceForNewGame,
  } = usePersistenceAndMultiplayer({
    isSetupOpen,
    isGameOver,
    isRolling,
    isMoving,
    gameMode,
    players,
    activePlayerIndex,
    perimeterTiles,
    corruptionTiles,
    luxuryTiles,
    macro,
    macroHistory,
    corruptionHistory,
    activeLaws,
    cycleRound,
    publicContractClaims,
    logs,
    dispatch,
    onResetTurnUi: () => {
      setHasRolled(false);
      setIsRolling(false);
      setIsMoving(false);
      setLastRoll(null);
    },
    onCloseOnlineLobby: () => {
      setShowOnlineLobby(false);
      navigate('/');
    },
    addLog,
  });

  const {
    handleExecuteTrade,
    handleStartGame,
    handleRestartNewRound,
    handleQuickRestart,
    handlePlayerBankruptcy,
  } = useGameLifecycle({
    players,
    perimeterTiles,
    gameMode,
    moveTimerRef,
    dispatch,
    resetPersistenceForNewGame,
    setPlayers,
    setPerimeterTiles,
    setCorruptionTiles,
    setActivePlayerIndex,
    setIsSetupOpen,
    setIsGameOver,
    setGameOverReason,
    setHasRolled,
    setIsRolling,
    setIsMoving,
    setLastRoll,
    setDiceRollAnimation,
    setShowTradeModal,
    setEliminationNotice,
    setPsychologistNotice,
    setMonthNotice,
    setRentCrisis,
    setActiveDilemmaCard,
    setActiveDrawCardEvent,
    setShowCorruptionGate,
    setShowCorruptionAudit,
    setShowKpkBribe,
    setShowParliament,
    setShowLogsModal,
    setIsStatsOpen,
    setSelectedTile,
    setCurrentNews,
    addLog,
  });

  const { checkStressThreshold, handleRollDice, handleRollAnimationComplete } = useBoardMovement({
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
    onPlayerBankruptcy: handlePlayerBankruptcy,
  });

  const {
    handleSellPropertyForRent,
    handleSellAllPropertiesForRent,
    handlePayRentFromCrisis,
    handleBankruptcyFromRentCrisis,
    handleUseSpecialCardForRent,
    handleConfirmManualRentPayment,
    handleUseSpecialCardForManualRent,
    handleBuyProperty,
    handleUpgradeProperty,
  } = usePropertyAndRent({
    activePlayer,
    hasRolled,
    isOnlineTurnLocked: Boolean(onlineRoomCode && activePlayer && activePlayer.id !== clientId),
    players,
    perimeterTiles,
    macro,
    rentCrisis,
    manualRentData,
    setPlayers,
    setPerimeterTiles,
    setRentCrisis,
    setManualRentData,
    addLog,
    checkStressThreshold,
    onPlayerBankruptcy: handlePlayerBankruptcy,
  });

  const { handleChooseCardOption, handleConfirmDrawCardOutcome } = useCardEvents({
    activePlayer,
    activePlayerIndex,
    players,
    perimeterTiles,
    macro,
    activeLaws,
    cycleRound,
    activeDilemmaCard,
    activeDrawCardEvent,
    activeDrawCardEventRef,
    aiEndTurnTimerRef,
    setPlayers,
    setPerimeterTiles,
    setMacro,
    setMacroHistory,
    setCurrentNews,
    setActiveDilemmaCard,
    setActiveDrawCardEvent,
    setRentCrisis,
    addLog,
    checkStressThreshold,
    onPlayerBankruptcy: handlePlayerBankruptcy,
    onEndTurn: () => handleEndTurn(),
  });

  const {
    handleCorruptionStageAction,
    handleCorruptionAuditResolve,
    handlePayKpkBribe,
    handleRefuseKpkBribe,
    handlePayJailBribe,
    handleLaunderBuyLuxury,
    handleLaunderBuyPerimeter,
    handleSkipLaundering,
  } = useCorruptionAndJail({
    activePlayer,
    perimeterTiles,
    macro,
    aiEndTurnTimerRef,
    setPlayers,
    setPerimeterTiles,
    setLuxuryTiles,
    setShowCorruptionAudit,
    setActiveCorruptionStage,
    setShowKpkBribe,
    setShowMoneyLaundering,
    setRentCrisis,
    addLog,
    checkStressThreshold,
    onEndTurn: () => handleEndTurn(),
  });

  const { handleVetoLaw, handlePassLaw, handleEndTurn } = usePoliticsAndTurn({
    activePlayer,
    activePlayerIndex,
    players,
    perimeterTiles,
    macro,
    activeLaws,
    cycleRound,
    publicContractClaims,
    gameMode,
    isRolling,
    isMoving,
    rentCrisis,
    activeDrawCardEvent,
    activeDrawCardEventRef,
    activeDilemmaCard,
    showCorruptionGate,
    activeCorruptionStage,
    showCorruptionAudit,
    showKpkBribe,
    showParliament,
    showMoneyLaundering,
    manualRentData,
    aiEndTurnTimerRef,
    setPlayers,
    setPerimeterTiles,
    setActiveLaws,
    setShowParliament,
    setCycleRound,
    setPublicContractClaims,
    setMacro,
    setMacroHistory,
    setCorruptionHistory,
    setMonthNotice,
    setCurrentNews,
    setIsGameOver,
    setGameOverReason,
    setActivePlayerIndex,
    setHasRolled,
    setLastRoll,
    addLog,
    checkStressThreshold,
  });

  useAiAutomation({
    isSetupOpen,
    isPaused: route.path === '/login',
    isGameOver,
    activePlayer,
    activePlayerIndex,
    players,
    perimeterTiles,
    corruptionTiles,
    luxuryTiles,
    macro,
    hasRolled,
    isRolling,
    isMoving,
    activeDrawCardEvent,
    activeDrawCardEventRef,
    activeDilemmaCard,
    showCorruptionGate,
    activeCorruptionStage,
    showCorruptionAudit,
    showMoneyLaundering,
    showKpkBribe,
    showParliament,
    manualRentData,
    rentCrisis,
    aiEndTurnTimerRef,
    pace,
    setPlayers,
    setShowParliament,
    setShowCorruptionGate,
    setActiveCorruptionStage,
    addLog,
    onRollDice: handleRollDice,
    onBuyProperty: handleBuyProperty,
    onPayJailBribe: handlePayJailBribe,
    onChooseCardOption: handleChooseCardOption,
    onCorruptionStageAction: handleCorruptionStageAction,
    onPassLaw: handlePassLaw,
    onEndTurn: handleEndTurn,
  });

  // Auto-dismiss survival notices
  useEffect(() => {
    if (eliminationNotice) {
      const t = setTimeout(() => setEliminationNotice(null), 6000);
      return () => clearTimeout(t);
    }
  }, [eliminationNotice]);

  useEffect(() => {
    if (psychologistNotice) {
      const t = setTimeout(() => setPsychologistNotice(null), 5000);
      return () => clearTimeout(t);
    }
  }, [psychologistNotice]);

  useEffect(() => {
    if (monthNotice) {
      const t = setTimeout(() => setMonthNotice(null), 5000);
      return () => clearTimeout(t);
    }
  }, [monthNotice]);

  const currentLandingTile = activePlayer
    ? [...perimeterTiles, ...corruptionTiles].find(t => t.id === activePlayer.position) ||
      perimeterTiles[0]
    : perimeterTiles[0];

  if (route.path === '/login') return <LoginPage onNavigate={navigate} />;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950 overflow-x-hidden">
      <div className="sticky top-0 z-40">
        <GameHeader
          macro={macro}
          monthName={MONTH_NAMES[(macro.monthIndex - 1) % 12]}
          aliveCount={aliveCount}
          totalPlayers={players.length}
          gameMode={gameMode}
          cycleRound={cycleRound}
          onlineRoomCode={onlineRoomCode}
          isSetupOpen={isSetupOpen}
          isGameOver={isGameOver}
          canTrade={Boolean(activePlayer && !activePlayer.isBankrupt)}
          cloudSaveStatus={cloudSaveStatus}
          gameSpeed={gameSpeed}
          isSoundMuted={isSoundMuted}
          ambientDescription={soundManager.getAmbientDescription()}
          logsCount={logs.length}
          onOpenStats={() => navigate('/statistik')}
          onOpenOnlineLobby={() => navigate('/lobby')}
          onLeaveOnlineRoom={() => void handleLeaveOnlineRoom()}
          onOpenGuide={() => navigate('/panduan')}
          onOpenTrade={() => navigate('/dagang')}
          onSaveToCloud={() => {
            if (!getCloudAuthUser()) {
              navigate('/login?next=/');
              return;
            }
            void handleSaveToCloud();
          }}
          onCycleSpeed={() => setGameSpeed(prev => (prev === 1 ? 2 : prev === 2 ? 4 : 1))}
          onToggleSound={() => {
            const enabled = soundManager.toggle();
            setIsSoundMuted(!enabled);
          }}
          onRestartNewRound={handleRestartNewRound}
          onOpenLogs={() => navigate('/log')}
        />

        {/* Persistent Drastic Coalition Law Banner directly under Header */}
        <DrasticLawBanner activeLaws={activeLaws} players={players} />
      </div>

      {/* Main Game Arena */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-2 sm:p-4 md:p-6 lg:p-3 space-y-4 pb-32 md:pb-32 lg:space-y-3 lg:pb-3">
        <GameNoticesBanner
          eliminationNotice={eliminationNotice}
          onDismissElimination={() => setEliminationNotice(null)}
          psychologistNotice={psychologistNotice}
          onDismissPsychologist={() => setPsychologistNotice(null)}
          monthNotice={monthNotice}
          onDismissMonth={() => setMonthNotice(null)}
          onlineRoomCode={onlineRoomCode}
          activePlayer={activePlayer}
          clientId={clientId}
          isGameOver={isGameOver}
        />

        <div className="lg:hidden">
          <PublicContractCard
            contract={getPublicContract(cycleRound)}
            players={players}
            tiles={perimeterTiles}
            claimedPlayerIds={publicContractClaims}
            visible={!isSetupOpen && !isGameOver}
            compact
          />
        </div>

        {/* Mobile App Single-Screen Tabbed Workspace (zero-scroll on mobile) */}
        <MobileGameWorkspace
          activeTab={mobileTab}
          onActiveTabChange={setMobileTab}
          players={players}
          activePlayer={activePlayer}
          activePlayerIndex={activePlayerIndex}
          aliveCount={aliveCount}
          perimeterTiles={perimeterTiles}
          corruptionTiles={corruptionTiles}
          currentLandingTile={currentLandingTile}
          selectedTile={selectedTile}
          macro={macro}
          activeLaws={activeLaws}
          cycleRound={cycleRound}
          corruptionHistory={corruptionHistory}
          logs={logs}
          hasRolled={hasRolled}
          isRolling={isRolling}
          isMoving={isMoving}
          hasRentCrisis={Boolean(rentCrisis)}
          lastRoll={lastRoll}
          diceRollAnimation={diceRollAnimation}
          onSelectTile={tile => setSelectedTile(tile)}
          onRollAnimationComplete={handleRollAnimationComplete}
          onRollDice={handleRollDice}
          onBuyProperty={handleBuyProperty}
          onUpgradeProperty={handleUpgradeProperty}
          onEndTurn={handleEndTurn}
          onPayJailBribe={handlePayJailBribe}
          onOpenStats={() => navigate('/statistik')}
          onOpenLogs={() => navigate('/log')}
        />

        {/* Desktop Layout: Macroeconomic Strip + 12-Col Board & Sidebar */}
        <div className="hidden lg:block space-y-3">
          <MacroIndicator
            macro={macro}
            activeLaws={activeLaws}
            cycleRound={cycleRound}
            aliveCount={aliveCount}
            totalPlayers={players.length}
            compact
          />

          <div className="grid grid-cols-12 gap-3 items-start">
            {/* Monopoly Board Viewport (isolated stacking context so internal z-index never bleeds over header/dock) */}
            <div className="col-span-8 flex flex-col items-center justify-center isolate relative z-0">
              <div className="desktop-board-viewport w-full">
              <Board
                perimeterTiles={perimeterTiles}
                corruptionTiles={corruptionTiles}
                players={players}
                activePlayerIndex={activePlayerIndex}
                macro={macro}
                onTileClick={tile => setSelectedTile(tile)}
                selectedTile={selectedTile}
                bannerImage={BANNER_IMAGE}
                crestImage={CREST_IMAGE}
                diceRollAnimation={diceRollAnimation}
                onRollAnimationComplete={handleRollAnimationComplete}
                logs={logs}
                onOpenLogs={() => navigate('/log')}
                showActivityFeed
              />
              </div>
            </div>

            {/* Right Sidebar: Keep turn controls visible; switch between secondary panels. */}
            <div className="col-span-4 space-y-3">
              {activePlayer && !activePlayer.isBankrupt && (
                <PlayerHUD
                  player={activePlayer}
                  currentTile={currentLandingTile}
                  hasRolled={hasRolled}
                  isOnlineTurnLocked={Boolean(onlineRoomCode && activePlayer.id !== clientId)}
                  isRolling={isRolling || isMoving || !!rentCrisis}
                  lastRoll={lastRoll}
                  macro={macro}
                  onRoll={handleRollDice}
                  onBuyProperty={handleBuyProperty}
                  onUpgradeProperty={handleUpgradeProperty}
                  onEndTurn={handleEndTurn}
                  onPayJailBribe={handlePayJailBribe}
                  compact
                />
              )}

              <div className="space-y-2">
                <div
                  role="tablist"
                  aria-label="Panel informasi permainan"
                  className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={desktopSidebarTab === 'INTELIJEN'}
                    onClick={() => setDesktopSidebarTab('INTELIJEN')}
                    className={`flex min-h-9 items-center justify-center gap-2 rounded-lg px-2 text-xs font-bold transition-colors ${desktopSidebarTab === 'INTELIJEN' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'}`}
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Intelijen
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={desktopSidebarTab === 'KLASEMEN'}
                    onClick={() => setDesktopSidebarTab('KLASEMEN')}
                    className={`flex min-h-9 items-center justify-center gap-2 rounded-lg px-2 text-xs font-bold transition-colors ${desktopSidebarTab === 'KLASEMEN' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'}`}
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    Klasemen
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={desktopSidebarTab === 'KONTRAK'}
                    onClick={() => setDesktopSidebarTab('KONTRAK')}
                    className={`flex min-h-9 items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-bold transition-colors ${desktopSidebarTab === 'KONTRAK' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'}`}
                  >
                    Kontrak
                  </button>
                </div>

                {desktopSidebarTab === 'INTELIJEN' ? (
                  <div role="tabpanel" aria-label="Radar KPK">
                    <CorruptionD3AreaChart
                      players={players}
                      history={corruptionHistory}
                      currentRound={cycleRound}
                      height={70}
                      compact
                      condensed
                    />
                  </div>
                ) : desktopSidebarTab === 'KLASEMEN' ? (
                  <div role="tabpanel" aria-label="Klasemen">
                    <LiveStandingsCard
                      players={players}
                      activePlayerIndex={activePlayerIndex}
                      aliveCount={aliveCount}
                      logs={logs}
                      showActivity={false}
                      onOpenStats={() => navigate('/statistik')}
                      onOpenLogs={() => navigate('/log')}
                    />
                  </div>
                ) : (
                  <div role="tabpanel" aria-label="Kontrak publik">
                    <PublicContractCard
                      contract={getPublicContract(cycleRound)}
                      players={players}
                      tiles={perimeterTiles}
                      claimedPlayerIds={publicContractClaims}
                      visible={!isSetupOpen && !isGameOver}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Floating Mobile Thumb Dock (Fixed Bottom Action Bar for Mobile Touch) */}
      {activePlayer && !activePlayer.isBankrupt && !isSetupOpen && !isGameOver && (
        <MobileActionDock
          activePlayer={activePlayer}
          currentLandingTile={currentLandingTile}
          macro={macro}
          hasRolled={hasRolled}
          isRolling={isRolling}
          isMoving={isMoving}
          isOnlineTurnLocked={Boolean(onlineRoomCode && activePlayer.id !== clientId)}
          hideStatus={mobileTab === 'HUD'}
          onRoll={handleRollDice}
          onBuyProperty={handleBuyProperty}
          onUpgradeProperty={handleUpgradeProperty}
          onEndTurn={handleEndTurn}
          onPayJailBribe={handlePayJailBribe}
          onOpenStats={() => navigate('/statistik')}
        />
      )}

      {/* MODALS */}
      <GameModals
        isSetupOpen={isSetupOpen}
        isGameOver={isGameOver}
        gameOverReason={gameOverReason}
        gameMode={gameMode}
        cycleRound={cycleRound}
        players={players}
        activePlayer={activePlayer}
        perimeterTiles={perimeterTiles}
        corruptionTiles={corruptionTiles}
        luxuryTiles={luxuryTiles}
        macro={macro}
        macroHistory={macroHistory}
        corruptionHistory={corruptionHistory}
        logs={logs}
        savedSnapshot={savedSnapshot}
        clientId={clientId}
        initialLobbyRoomCode={route.roomCode}
        showOnlineLobby={showOnlineLobby}
        showQuickGuide={showQuickGuide}
        showTradeModal={showTradeModal}
        activeDilemmaCard={activeDilemmaCard}
        showCorruptionGate={showCorruptionGate}
        activeCorruptionStage={activeCorruptionStage}
        showCorruptionAudit={showCorruptionAudit}
        showKpkBribe={showKpkBribe}
        activeDrawCardEvent={activeDrawCardEvent}
        showParliament={showParliament}
        showMoneyLaundering={showMoneyLaundering}
        currentNews={currentNews}
        isStatsOpen={isStatsOpen}
        selectedTile={selectedTile}
        showLogsModal={showLogsModal}
        rentCrisis={rentCrisis}
        manualRentData={manualRentData}
        onCloseSetup={() => setIsSetupOpen(false)}
        onOpenOnlineLobby={() => navigate('/lobby')}
        onOpenLogin={() => navigate('/login?next=/')}
        onCloseOnlineLobby={() => navigate('/')}
        onCloseQuickGuide={() => navigate('/')}
        onCloseTradeModal={() => navigate('/')}
        onCloseParliament={() => setShowParliament(false)}
        onDismissNews={() => setCurrentNews(null)}
        onCloseStats={() => navigate('/')}
        onOpenFullHistoryFromStats={() => navigate('/log')}
        onCloseTileDetail={() => setSelectedTile(null)}
        onCloseLogsModal={() => navigate('/')}
        onStartGame={handleStartGame}
        onResumeSavedGame={handleResumeSavedGame}
        onResumeCloudGame={handleResumeCloudGame}
        onEnterOnlineGame={handleEnterOnlineGame}
        onExecuteTrade={handleExecuteTrade}
        onChooseCardOption={handleChooseCardOption}
        onEnterCorruptionRoute={() => {
          if (!activePlayer) return;
          setShowCorruptionGate(false);
          setPlayers(prev =>
            prev.map(p =>
              p.id === activePlayer.id
                ? {
                    ...p,
                    isInCorruptionRoute: true,
                    position: 100,
                  }
                : p
            )
          );
          addLog(
            `${activePlayer.name} nekat masuk Rute Korupsi! Memasuki Tahap #100 Pengadaan Fiktif.`,
            'DANGER',
            activePlayer.id
          );
          setActiveCorruptionStage(100);
        }}
        onCorruptionStageAction={handleCorruptionStageAction}
        onStayOnNormalPath={() => {
          if (!activePlayer) return;
          setShowCorruptionGate(false);
          addLog(
            `${activePlayer.name} memilih tetap di jalur aman rakyat biasa.`,
            'INFO',
            activePlayer.id
          );
        }}
        onTakeSenayanExpress={() => {
          if (!activePlayer) return;
          const result = takeSenayanExpress(activePlayer);
          setShowCorruptionGate(false);
          if (!result.valid) {
            addLog(result.reason, 'INFO', activePlayer.id);
            return;
          }
          setPlayers(prev => prev.map(player => player.id === activePlayer.id ? result.player : player));
          setShowParliament(true);
          addLog(
            `${activePlayer.name} membayar Jalur Ekspres Ordal ${formatRupiah(SENAYAN_EXPRESS_FARE)} dan melompati rute proyek menuju DPR Senayan.`,
            'POLITIC',
            activePlayer.id
          );
        }}
        onCorruptionAuditResolve={handleCorruptionAuditResolve}
        onPayKpkBribe={handlePayKpkBribe}
        onRefuseKpkBribe={handleRefuseKpkBribe}
        onConfirmDrawCardOutcome={handleConfirmDrawCardOutcome}
        onPassLaw={handlePassLaw}
        onVetoLaw={handleVetoLaw}
        onLaunderBuyLuxury={handleLaunderBuyLuxury}
        onLaunderBuyPerimeter={handleLaunderBuyPerimeter}
        onSkipLaundering={handleSkipLaundering}
        onRestartNewRound={handleRestartNewRound}
        onQuickRestart={handleQuickRestart}
        onSellPropertyForRent={handleSellPropertyForRent}
        onSellAllPropertiesForRent={handleSellAllPropertiesForRent}
        onPayRentFromCrisis={handlePayRentFromCrisis}
        onBankruptcyFromRentCrisis={handleBankruptcyFromRentCrisis}
        onUseSpecialCardForRent={handleUseSpecialCardForRent}
        onConfirmManualRentPayment={handleConfirmManualRentPayment}
        onUseSpecialCardForManualRent={handleUseSpecialCardForManualRent}
      />
    </div>
  );
}
