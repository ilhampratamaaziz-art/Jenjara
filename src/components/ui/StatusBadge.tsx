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
    className: 'bg-[#22211E] text-[#A9A397] border-[#37332B]',
    dotColor: '#787266',
    Icon: FileEdit,
  },
  Pending: {
    label: 'Menunggu',
    className: 'bg-[#2B2316] text-[#D6BD8A] border-[#5E4B2C]',
    dotColor: '#C5A46D',
    Icon: Clock3,
  },
  'In Review': {
    label: 'Dalam Proses',
    className: 'bg-[#2B2316] text-[#D6BD8A] border-[#5E4B2C]',
    dotColor: '#C5A46D',
    Icon: Hourglass,
  },
  Approved: {
    label: 'Disetujui',
    className: 'bg-[#16271D] text-[#7CD3A2] border-[#2C563E]',
    dotColor: '#4EA875',
    Icon: CheckCircle2,
  },
  Rejected: {
    label: 'Ditolak',
    className: 'bg-[#2A1717] text-[#E88B87] border-[#5C2B2A]',
    dotColor: '#C25E5A',
    Icon: XCircle,
  },
  Cancelled: {
    label: 'Dibatalkan',
    className: 'bg-[#22211E] text-[#8F897D] border-[#37332B]',
    dotColor: '#787266',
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
