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
import type { ApproverLevel, SubmissionApproval } from '../../core/types';

const levelIconMap: Record<ApproverLevel, typeof UserCheck> = {
  kepala_unit: UserCheck,
  manajer: Users,
  direktur: Crown,
};

const levelTintMap: Record<ApproverLevel, string> = {
  kepala_unit: 'from-powder to-sky-200 text-primary-deep border-sky-300',
  manajer: 'from-lavender to-[#DBD3FF] text-[#6656CC] border-[#C6B9FF]',
  direktur: 'from-[#EFE6FF] to-powder text-[#5B4BB8] border-[#C9BDFA]',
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
  const isVertical = orientation === 'vertical';
  const containerLayout =
    orientation === 'horizontal'
      ? 'flex flex-row items-center gap-2 overflow-x-auto pb-1'
      : orientation === 'vertical'
        ? 'flex flex-col gap-3'
        : 'flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap sm:items-center gap-3 sm:gap-y-4 sm:gap-x-1.5 max-w-full sm:overflow-x-auto pb-1';

  return (
    <div className={containerLayout} role="list" aria-label="Jalur persetujuan berjenjang">
      {showApplicantNode && (
        <>
          <div
            role="listitem"
            className={`flex ${
              isVertical ? 'flex-row items-center gap-3' : 'flex-row sm:flex-col items-center gap-3 sm:gap-1.5'
            } ${compact ? 'min-w-19.5' : 'min-w-23'}`}
          >
            <div className="w-11 h-11 rounded-2xl bg-linear-to-br from-powder to-[#EBF5FF] border border-[#B9DCFA] text-primary-deep flex items-center justify-center shadow-sm shrink-0">
              <UserCircle2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className={isVertical ? 'text-left' : 'text-left sm:text-center'}>
              <div className="text-xs font-bold text-[#25354C] leading-tight">{applicantLabel}</div>
              <div className="text-[11px] text-[#70829A]">Pengaju</div>
            </div>
          </div>

          <div
            aria-hidden="true"
            className={
              isVertical
                ? 'ml-5 h-4 w-0.5 bg-linear-to-b from-primary to-secondary rounded-full'
                : 'hidden sm:flex items-center justify-center text-primary shrink-0 px-0.5'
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
          ? 'from-[#DCF8E9] to-[#C4F1DA] text-[#1E7C4C] border-success'
          : isRejected
            ? 'from-[#FFE5E9] to-[#FFD5DC] text-[#BE324A] border-danger'
            : isSkipped
              ? 'from-[#F1F5F9] to-[#E2E8F0] text-[#94A3B8] border-[#CBD5E1] opacity-70'
              : isCurrent
                ? 'from-[#56A5F1] to-primary text-white border-white/60 shadow-[0_8px_18px_-6px_rgba(74,154,232,0.58)] ring-4 ring-powder'
                : levelTintMap[step.level];

        return (
          <div
            key={step.id}
            role="listitem"
            className={`flex ${
              isVertical ? 'flex-col gap-2' : 'flex-col sm:flex-row sm:items-center gap-2'
            }`}
          >
            <div
              className={`flex ${
                isVertical ? 'flex-row items-center gap-3' : 'flex-row sm:flex-col items-center gap-3 sm:gap-1.5'
              } ${compact ? 'min-w-22.5' : 'min-w-27'}`}
            >
              <div className="relative shrink-0">
                <div
                  className={`w-11 h-11 rounded-2xl bg-linear-to-br border flex items-center justify-center transition-all duration-200 ${badgeClass}`}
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
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white text-ink border border-powder text-[10px] font-bold flex items-center justify-center shadow-xs"
                  aria-hidden="true"
                >
                  {step.stepOrder}
                </span>
              </div>

              <div className={isVertical ? 'text-left min-w-0 flex-1' : 'text-left sm:text-center'}>
                <div className="text-xs font-bold text-[#25354C] leading-tight">{step.roleLabel}</div>
                <div className="text-[11px] text-[#70829A] leading-tight mt-0.5">
                  {isApproved
                    ? 'Disetujui'
                    : isRejected
                      ? 'Ditolak'
                      : isCurrent
                        ? 'Menunggu Tinjauan'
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
                    ? 'ml-5 h-4 w-0.5 bg-linear-to-b from-primary/70 to-secondary/70 rounded-full'
                    : 'hidden sm:flex items-center justify-center text-[#94BDE6] shrink-0 px-0.5'
                }
              >
                {!isVertical && <ArrowRight className="w-4 h-4" />}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
