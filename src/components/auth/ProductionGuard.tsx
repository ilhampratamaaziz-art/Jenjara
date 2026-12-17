import { useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../core/auth/useAuth';
import { BrandLogo } from '../ui/BrandLogo';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { LoginPage } from '../../pages/LoginPage';

export interface ProductionGuardProps {
  children: ReactNode;
  onTryDemo?: () => void;
}

function StatusCard(props: {
  title: string;
  description: string;
  icon: 'warn' | 'error';
  onRetry?: () => Promise<void> | void;
  onSignOut?: () => Promise<void> | void;
}) {
  const [retrying, setRetrying] = useState(false);

  const handleRetry = () => {
    if (!props.onRetry || retrying) return;
    setRetrying(true);
    void Promise.resolve(props.onRetry()).finally(() => {
      setRetrying(false);
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg">
        <GlassCard variant="elevated" padding="lg" className="text-center space-y-5">
          <div className="flex justify-center">
            <BrandLogo size="md" />
          </div>
          <div className="w-14 h-14 rounded-2xl bg-[#2A1717] border border-[#5C2B2A] text-danger-deep flex items-center justify-center mx-auto">
            {props.icon === 'warn' ? (
              <AlertTriangle className="w-7 h-7" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-7 h-7" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-lg sm:text-xl font-bold text-ink">
              {props.title}
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{props.description}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {props.onRetry && (
              <Button
                variant="secondary"
                disabled={retrying}
                leftIcon={<RefreshCw className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`} />}
                onClick={handleRetry}
              >
                {retrying ? 'Memuat Ulang...' : 'Muat Ulang'}
              </Button>
            )}
            {props.onSignOut && (
              <Button
                variant="danger"
                leftIcon={<LogOut className="w-4 h-4" />}
                onClick={props.onSignOut}
              >
                Keluar
              </Button>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}

function hasStoredSupabaseAuthToken(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && /^sb-[a-z0-9]+-auth-token$/i.test(k)) {
        const val = window.localStorage.getItem(k);
        if (val && val !== 'null' && val !== '{}') {
          return true;
        }
      }
    }
  } catch {
    // Ignore storage read errors in restricted browsing contexts.
  }
  return false;
}

/**
 * Protects Production Mode routes and validates that the authenticated user
 * has an active profile, unit, and active role assignment from the server.
 * NOTE: UX guard only — Supabase RLS and RPC remain the enforcement boundary.
 */
export function ProductionGuard({ children, onTryDemo }: ProductionGuardProps) {
  const { status, context, error, signOut, refreshContext } = useAuth();
  const [loginEngaged, setLoginEngaged] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      setLoginEngaged(true);
    } else if (status === 'authenticated' || status === 'error') {
      setLoginEngaged(false);
    }
  }, [status]);

  if (status === 'loading') {
    // Keep LoginPage mounted while user is actively signing in OR when no token
    // exists in storage, preventing an unprompted "Memverifikasi sesi" flash after Intro.
    if (loginEngaged || !hasStoredSupabaseAuthToken()) {
      return <LoginPage onTryDemo={onTryDemo} />;
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <GlassCard variant="elevated" padding="lg" className="text-center space-y-3">
          <div className="flex justify-center">
            <BrandLogo size="md" />
          </div>
          <p className="text-sm font-medium text-ink-muted">Memverifikasi sesi pengguna...</p>
        </GlassCard>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <LoginPage onTryDemo={onTryDemo} />;
  }

  if (status === 'error') {
    return (
      <StatusCard
        icon="error"
        title="Gagal Memuat Konteks Akun"
        description={
          error?.message ??
          'Data profil atau penugasan peran Anda gagal dimuat dari server. Silakan coba lagi atau masuk kembali.'
        }
        onRetry={() => void refreshContext()}
        onSignOut={() => void signOut()}
      />
    );
  }

  if (!context?.profile) {
    return (
      <StatusCard
        icon="warn"
        title="Profil Belum Terdaftar"
        description="Akun Anda berhasil login, tetapi profil organisasi belum tersedia di sistem. Hubungi administrator untuk menyelesaikan penyiapan akun."
        onRetry={() => void refreshContext()}
        onSignOut={() => void signOut()}
      />
    );
  }

  if (!context.profile.isActive) {
    return (
      <StatusCard
        icon="error"
        title="Akun Tidak Aktif"
        description="Profil Anda saat ini berstatus nonaktif dan tidak dapat mengakses ruang kerja produksi."
        onSignOut={() => void signOut()}
      />
    );
  }

  if (!context.unit) {
    return (
      <StatusCard
        icon="warn"
        title="Unit Organisasi Belum Ditentukan"
        description="Profil Anda belum terhubung ke unit atau divisi resmi. Sistem tidak memberikan unit default secara otomatis."
        onRetry={() => void refreshContext()}
        onSignOut={() => void signOut()}
      />
    );
  }

  if (context.roleAssignments.length === 0) {
    return (
      <StatusCard
        icon="warn"
        title="Belum Ada Peran Aktif"
        description="Akun Anda belum memiliki penugasan peran aktif dari server. Hubungi administrator; sistem tidak menetapkan peran default."
        onRetry={() => void refreshContext()}
        onSignOut={() => void signOut()}
      />
    );
  }

  return <>{children}</>;
}
