import { AnimatePresence } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { ToastTransition } from '../../motion';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

const toneMap = {
  info: {
    Icon: Info,
    iconBg: 'bg-powder text-primary-deep',
    border: 'border-[#B9DCFA]',
  },
  success: {
    Icon: CheckCircle2,
    iconBg: 'bg-[#E5F9EE] text-[#1F7A4A]',
    border: 'border-[#A7E6C5]',
  },
  warning: {
    Icon: AlertTriangle,
    iconBg: 'bg-[#FFF6DB] text-warning-deep',
    border: 'border-warning',
  },
  danger: {
    Icon: XCircle,
    iconBg: 'bg-[#FFECEF] text-danger-deep',
    border: 'border-[#FFB5C0]',
  },
};

export function ToastContainer() {
  const toasts = useWorkspaceStore((s) => s.toasts);
  const dismissToast = useWorkspaceStore((s) => s.dismissToast);

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-5 right-5 z-60 flex flex-col gap-2.5 w-[calc(100vw-2.5rem)] max-w-sm pointer-events-none"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const { Icon, iconBg, border } = toneMap[toast.tone];
          return (
            <ToastTransition
              key={toast.id}
              className={`pointer-events-auto glass-floating rounded-2xl p-3.5 border ${border} flex items-start gap-3`}
            >
              <div className={`p-2 rounded-xl shrink-0 ${iconBg}`}>
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-sm font-semibold text-[#25354C] leading-snug">{toast.title}</p>
                {toast.description && (
                  <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Tutup notifikasi"
                className="p-1 rounded-lg text-ink-subtle hover:text-ink hover:bg-powder/50 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </ToastTransition>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
