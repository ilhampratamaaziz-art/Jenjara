import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Crown,
  ShieldCheck,
  UserCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { MOTION_EASE } from '../../motion';
import type { ApproverLevel, SubmissionApproval } from '../../core/types';

const levelIconMap: Record<ApproverLevel, typeof UserCheck> = {
  kepala_unit: UserCheck,
  manajer: Users,
  direktur: Crown,
};

interface ApprovalFlowStepperProps {
  steps: SubmissionApproval[];
  showApplicantNode?: boolean;
  applicantLabel?: string;
  orientation?: 'responsive' | 'vertical' | 'horizontal';
  compact?: boolean;
}

export function ApprovalFlowStepper({
  steps,
  showApplicantNode = true,
  applicantLabel = 'Pemohon',
  orientation = 'responsive',
  compact = false,
}: ApprovalFlowStepperProps) {
  const prefersReduced = useReducedMotion();
  const isVertical = orientation === 'vertical';
  const containerLayout =
    orientation === 'horizontal'
      ? 'flex flex-row items-center gap-2 overflow-x-auto pb-1'
      : orientation === 'vertical'
        ? 'flex flex-col gap-3'
        : compact
          ? 'flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-1.5 max-w-full pb-1'
          : 'flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 lg:gap-1.5 max-w-full pb-1';

  return (
    <div className={containerLayout} role="list" aria-label="Jalur persetujuan berjenjang">
      {showApplicantNode && (
        <>
          <div
            role="listitem"
            className={`flex ${
              isVertical ? 'flex-row items-center gap-3' : compact ? 'flex-row md:flex-col items-center gap-3 md:gap-1.5' : 'flex-row lg:flex-col items-center gap-3 lg:gap-1.5'
            } ${compact ? 'min-w-17.5' : 'min-w-20'}`}
          >
            <div className="w-11 h-11 rounded-xl bg-surface border border-border-strong text-primary flex items-center justify-center shadow-xs shrink-0">
              <UserCircle2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className={isVertical ? 'text-left' : compact ? 'text-left md:text-center' : 'text-left lg:text-center'}>
              <div className="text-xs font-bold text-ink leading-tight">{applicantLabel}</div>
              <div className="text-[11px] text-ink-muted">Pengaju</div>
            </div>
          </div>

          <div
            aria-hidden="true"
            className={
              isVertical
                ? 'ml-5 h-4 w-0.5 bg-border-strong rounded-full'
                : compact
                  ? 'hidden md:flex items-center justify-center text-ink-subtle shrink-0 px-0.5'
                  : 'hidden lg:flex items-center justify-center text-ink-subtle shrink-0 px-0.5'
            }
          >
            {!isVertical && <ArrowRight className="w-4 h-4" />}
          </div>
        </>
      )}

      {steps.map((step, index) => {
        const Icon = levelIconMap[step.level] ?? ShieldCheck;
        const isApproved = step.status === 'Approved';
        const isRejected = step.status === 'Rejected';
        const isCurrent = step.status === 'Current';
        const isSkipped = step.status === 'Skipped';

        const badgeClass = isApproved
          ? 'bg-[#16271D] text-[#7CD3A2] border-[#387552]'
          : isRejected
            ? 'bg-[#2A1717] text-[#E88B87] border-[#783A38]'
            : isSkipped
              ? 'bg-surface-soft text-ink-subtle border-border-soft opacity-70'
              : isCurrent
                ? 'bg-[#2B2316] text-[#D6BD8A] border-[#C5A46D] ring-4 ring-[#C5A46D]/15'
                : 'bg-surface-soft text-ink-muted border-border-strong';

        return (
          <motion.div
            key={step.id}
            role="listitem"
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: prefersReduced ? 0 : index * 0.06, ease: MOTION_EASE }}
            className={`flex ${
              isVertical ? 'flex-col gap-2' : compact ? 'flex-col md:flex-row md:items-center gap-2 md:gap-1.5' : 'flex-col lg:flex-row lg:items-center gap-2 lg:gap-1.5'
            }`}
          >
            <div
              className={`flex ${
                isVertical ? 'flex-row items-center gap-3' : compact ? 'flex-row md:flex-col items-center gap-3 md:gap-1.5' : 'flex-row lg:flex-col items-center gap-3 lg:gap-1.5'
              } ${compact ? 'min-w-18' : 'min-w-21'}`}
            >
              <div className="relative shrink-0">
                <div
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-colors duration-200 ${badgeClass}`}
                >
                  {isApproved ? (
                    <Check className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
                  ) : isRejected ? (
                    <X className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
                  ) : (
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  )}
                </div>
                <span
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-surface text-ink border border-border-soft text-[10px] font-bold flex items-center justify-center shadow-xs"
                  aria-hidden="true"
                >
                  {step.stepOrder}
                </span>
              </div>

              <div className={isVertical ? 'text-left min-w-0 flex-1' : compact ? 'text-left md:text-center' : 'text-left lg:text-center'}>
                <div className="text-xs font-bold text-ink leading-tight">{step.roleLabel}</div>
                <div
                  className={`text-[11px] leading-tight mt-0.5 font-medium ${
                    isApproved
                      ? 'text-success-deep'
                      : isRejected
                        ? 'text-danger-deep'
                        : isCurrent
                          ? 'text-warning-deep'
                          : 'text-ink-muted'
                  }`}
                >
                  {isApproved
                    ? 'Disetujui'
                    : isRejected
                      ? 'Ditolak'
                      : isCurrent
                        ? 'Dalam Proses'
                        : isSkipped
                          ? 'Dihentikan'
                          : step.subtitle}
                </div>
              </div>
            </div>

            {index < steps.length - 1 && (
              <div
                aria-hidden="true"
                className={
                  isVertical
                    ? `ml-5 h-4 w-0.5 rounded-full ${isApproved ? 'bg-primary' : 'bg-border-strong'}`
                    : `${compact ? 'hidden md:flex' : 'hidden lg:flex'} items-center justify-center shrink-0 px-0.5 ${
                        isApproved ? 'text-primary' : 'text-ink-subtle'
                      }`
                }
              >
                {!isVertical && <ArrowRight className="w-4 h-4" />}
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
