import { AnimatePresence } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { ToastTransition } from '../../motion';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

const toneMap = {
  info: {
    Icon: Info,
    iconBg: 'bg-powder text-primary-deep',
    border: 'border-primary/45',
  },
  success: {
    Icon: CheckCircle2,
    iconBg: 'bg-[#16271D] text-success-deep',
    border: 'border-[#2C563E]',
  },
  warning: {
    Icon: AlertTriangle,
    iconBg: 'bg-[#2B2316] text-warning-deep',
    border: 'border-[#5E4B2C]',
  },
  danger: {
    Icon: XCircle,
    iconBg: 'bg-[#2A1717] text-danger-deep',
    border: 'border-[#5C2B2A]',
  },
};

export function ToastContainer() {
  const toasts = useWorkspaceStore((s) => s.toasts);
  const dismissToast = useWorkspaceStore((s) => s.dismissToast);

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-5 sm:right-5 z-60 flex flex-col gap-2 sm:gap-2.5 sm:w-[calc(100vw-2.5rem)] sm:max-w-sm pointer-events-none"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const { Icon, iconBg, border } = toneMap[toast.tone];
          return (
            <ToastTransition
              key={toast.id}
              className={`pointer-events-auto glass-floating rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border ${border} flex items-start gap-2.5 sm:gap-3`}
            >
              <div className={`p-1.5 sm:p-2 rounded-lg sm:rounded-xl shrink-0 ${iconBg}`}>
                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-xs sm:text-sm font-semibold text-ink leading-snug">{toast.title}</p>
                {toast.description && (
                  <p className="text-[11px] sm:text-xs text-ink-muted mt-0.5 leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Tutup notifikasi"
                className="min-w-7 min-h-7 inline-flex items-center justify-center rounded-lg text-ink-subtle hover:text-ink hover:bg-powder/50 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </ToastTransition>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
