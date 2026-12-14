import {
  Ban,
  CheckCircle2,
  Clock3,
  FileEdit,
  Hourglass,
  XCircle,
} from 'lucide-react';
import type { SubmissionStatus } from '../../core/types';

interface StatusConfig {
  label: string;
  className: string;
  dotColor: string;
  Icon: typeof Clock3;
}

const STATUS_CONFIG: Record<SubmissionStatus, StatusConfig> = {
  Draft: {
    label: 'Draf',
    className: 'bg-[#EEF2F7]/90 text-[#526277] border-[#CBD5E1]',
    dotColor: '#8B98A9',
    Icon: FileEdit,
  },
  Pending: {
    label: 'Menunggu',
    className: 'bg-[#FFF7DE]/90 text-[#8F6408] border-warning/75',
    dotColor: '#E5B231',
    Icon: Clock3,
  },
  'In Review': {
    label: 'Dalam Proses',
    className: 'bg-powder/90 text-[#2166B3] border-primary/70',
    dotColor: '#4A9AE8',
    Icon: Hourglass,
  },
  Approved: {
    label: 'Disetujui',
    className: 'bg-[#E5F9EE]/90 text-[#1F7A4A] border-success/70',
    dotColor: '#45BC7E',
    Icon: CheckCircle2,
  },
  Rejected: {
    label: 'Ditolak',
    className: 'bg-[#FFECEF]/95 text-[#B6324A] border-danger/75',
    dotColor: '#EE687D',
    Icon: XCircle,
  },
  Cancelled: {
    label: 'Dibatalkan',
    className: 'bg-[#F2EFFB]/90 text-[#5E5299] border-secondary/70',
    dotColor: '#988AF2',
    Icon: Ban,
  },
};

export function StatusBadge({
  status,
  customLabel,
  size = 'sm',
}: {
  status: SubmissionStatus;
  customLabel?: string;
  size?: 'xs' | 'sm';
}) {
  const cfg = STATUS_CONFIG[status];
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold border rounded-full whitespace-nowrap ${
        size === 'xs' ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      } ${cfg.className}`}
    >
      <Icon className={size === 'xs' ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} aria-hidden="true" />
      <span>{customLabel ?? cfg.label}</span>
    </span>
  );
}
