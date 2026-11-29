import React from 'react';
import { ChevronDown, ClipboardCheck, Trophy } from 'lucide-react';
import { BoardTile, Player } from '../types/game';
import { formatRupiahShort } from '../utils/format';
import {
  getPublicContractProgress,
  PublicContract,
  PUBLIC_CONTRACT_REWARD_CASH,
  PUBLIC_CONTRACT_REWARD_INFLUENCE,
} from '../engine/publicContracts';

interface PublicContractCardProps {
  contract: PublicContract;
  players: Player[];
  tiles: BoardTile[];
  claimedPlayerIds: string[];
  visible: boolean;
  compact?: boolean;
}

function formatProgress(value: number, unit: string): string {
  if (unit === 'rupiah') return formatRupiahShort(value);
  return `${value}/${unit === 'pengaruh' ? '60 pengaruh' : '2 properti'}`;
}

export const PublicContractCard: React.FC<PublicContractCardProps> = ({
  contract,
  players,
  tiles,
  claimedPlayerIds,
  visible,
  compact = false,
}) => {
  if (!visible) return null;

  const isMoneyTarget = contract.unit === 'rupiah';
  const targetLabel = isMoneyTarget
    ? formatRupiahShort(contract.target)
    : `${contract.target} ${contract.unit}`;

  const renderPlayerProgress = (player: Player) => {
    const progress = getPublicContractProgress(contract, player, tiles);
    const complete = progress >= contract.target;
    const claimed = claimedPlayerIds.includes(player.id);
    const percentage = Math.min(100, (progress / contract.target) * 100);
    const valueLabel = isMoneyTarget
      ? `${formatProgress(progress, contract.unit)} / ${formatRupiahShort(contract.target)}`
      : `${progress}/${contract.target} ${contract.unit}`;

    return (
      <div key={player.id} title={player.name} className="min-w-0 rounded-lg bg-slate-950/70 px-2 py-1.5">
        <div className="flex items-center justify-between gap-1 text-[10px]">
          <span className="truncate font-semibold text-slate-200">{player.name}</span>
          <span className={claimed ? 'shrink-0 text-emerald-300' : complete ? 'shrink-0 text-amber-300' : 'shrink-0 text-slate-400'}>
            {claimed ? 'Tuntas ✓' : complete ? 'Siap klaim' : valueLabel}
          </span>
        </div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-800">
          <div className={`h-full rounded-full ${claimed ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${percentage}%` }} />
        </div>
      </div>
    );
  };

  return (
    <section className="rounded-xl border border-amber-500/30 bg-slate-900/90 p-3 shadow-sm" aria-label="Kontrak publik">
      <div className="flex items-start gap-2">
        <div className="rounded-lg bg-amber-500/10 p-1.5 text-amber-300">
          <ClipboardCheck size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <h2 className="text-xs font-black uppercase tracking-wide text-amber-200">{compact ? contract.title : `Kontrak Publik · ${contract.title}`}</h2>
            <span className="text-[10px] text-slate-400">Target {targetLabel}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-300">{contract.description} {compact ? 'Klaim otomatis di akhir giliran · ganti tiap 4 putaran.' : 'Klaim otomatis saat giliran berakhir; berganti tiap empat putaran.'}</p>
        </div>
        <div className="hidden shrink-0 items-center gap-1 text-right sm:flex">
          <Trophy size={13} className="text-amber-400" />
          <span className="text-[10px] font-bold text-amber-200">+{formatRupiahShort(PUBLIC_CONTRACT_REWARD_CASH)} · +{PUBLIC_CONTRACT_REWARD_INFLUENCE} politik</span>
        </div>
      </div>

      {compact && (
        <p className="mt-1.5 text-[9px] text-slate-400 sm:hidden">
          Hadiah {formatRupiahShort(PUBLIC_CONTRACT_REWARD_CASH)} + {PUBLIC_CONTRACT_REWARD_INFLUENCE} politik.
        </p>
      )}

      {compact ? (
        <details className="group mt-1.5 border-t border-slate-800/80 pt-1.5">
          <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 text-[10px] font-bold text-amber-200 [&::-webkit-details-marker]:hidden">
            <span>Lihat progres semua pemain</span>
            <ChevronDown size={14} className="shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-1 grid grid-cols-2 gap-1.5">
            {players.map(player => renderPlayerProgress(player))}
          </div>
        </details>
      ) : (
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {players.map(player => renderPlayerProgress(player))}
        </div>
      )}

      {!compact && <p className="mt-1.5 text-[9px] text-slate-400 sm:hidden">
        Hadiah: {formatRupiahShort(PUBLIC_CONTRACT_REWARD_CASH)} dan +{PUBLIC_CONTRACT_REWARD_INFLUENCE} pengaruh politik.
      </p>}
    </section>
  );
};
