import { LoadingTransition } from '../../motion';

export function SkeletonLoader({ rows = 3 }: { rows?: number }) {
  return (
    <LoadingTransition className="space-y-3" aria-label="Memuat data" role="status">
      {Array.from({ length: rows }, (_, i) => `skeleton-row-${i + 1}`).map((rowKey) => (
        <div
          key={rowKey}
          className="h-14 rounded-2xl bg-linear-to-r from-surface via-[#28251F] to-surface animate-pulse border border-border-soft"
        />
      ))}
    </LoadingTransition>
  );
}
