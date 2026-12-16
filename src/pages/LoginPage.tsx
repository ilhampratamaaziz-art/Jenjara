import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../core/auth/useAuth';
import { validateLoginCredentials } from '../core/accessControl';
import { DayNightBackdrop } from '../components/theme/DayNightBackdrop';
import { ThemeToggle } from '../components/theme/ThemeToggle';
import { BrandLogo, BRAND_EMBLEM_LAYOUT_ID } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

export interface LoginPageProps {
  /** Opens the isolated Demo Mode workspace directly without requiring authentication. */
  onTryDemo?: () => void;
}

export function LoginPage({ onTryDemo }: LoginPageProps = {}) {
  const { signIn, status, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const isLoading = status === 'loading';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    const validation = validateLoginCredentials({ email, password });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    try {
      await signIn(email, password);
    } catch {
      // Error state is safely handled inside AuthProvider
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 sm:p-6">
      <DayNightBackdrop />
      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle />
      </div>
      <div className="relative z-10 w-full max-w-md">
        <GlassCard variant="elevated" padding="lg" className="space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <BrandLogo size="lg" emblemLayoutId={BRAND_EMBLEM_LAYOUT_ID} />
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#25354C] tracking-tight">
                Masuk ke JENJARA
              </h1>
              <p className="text-xs sm:text-sm text-ink-muted mt-1">
                Gunakan akun resmi organisasi untuk mengakses ruang kerja persetujuan.
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-[#FFF3F5] border border-[#FFC4CE] p-3.5 text-xs text-danger-deep"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error.message}</span>
            </div>
          )}

          {onTryDemo && (
            <div className="rounded-2xl bg-powder/55 border border-[#C6E2FD] p-4 space-y-2.5 text-center">
              <Button
                type="button"
                variant="primary"
                size="lg"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={onTryDemo}
                className="w-full"
              >
                Coba Demo
              </Button>
              <p className="text-xs text-[#4A617B] leading-relaxed">
                Langsung masuk ke simulasi tanpa akun atau kata sandi.
              </p>
            </div>
          )}

          {onTryDemo && (
            <div className="relative flex items-center py-0.5" aria-hidden="true">
              <div className="flex-1 border-t border-[#E2ECF8]" />
              <span className="px-3 text-[11px] font-medium text-ink-subtle">
                atau masuk dengan akun resmi
              </span>
              <div className="flex-1 border-t border-[#E2ECF8]" />
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-ink mb-1.5">
                Email Organisasi
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[#7892B0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                    if (error) clearError();
                  }}
                  placeholder="nama@organisasi.id"
                  aria-invalid={Boolean(fieldErrors.email)}
                  className="glass-input w-full h-11 pl-10 pr-4 rounded-xl text-sm text-[#25354C]"
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1.5 text-xs font-medium text-danger-deep">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-ink mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#7892B0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                    if (error) clearError();
                  }}
                  placeholder="Minimal 8 karakter"
                  aria-invalid={Boolean(fieldErrors.password)}
                  className="glass-input w-full h-11 pl-10 pr-11 rounded-xl text-sm text-[#25354C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  aria-pressed={showPassword}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#70829A] hover:text-[#25354C] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1.5 text-xs font-medium text-danger-deep">{fieldErrors.password}</p>
              )}
            </div>

            <Button
              type="submit"
              variant={onTryDemo ? 'secondary' : 'primary'}
              size="lg"
              loading={isLoading}
              disabled={isLoading}
              className="w-full"
            >
              Masuk
            </Button>
          </form>

          <div className="pt-3 border-t border-[#E5EFFB] flex items-center justify-center gap-1.5 text-[11px] text-ink-subtle text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
            <span>Sesi diautentikasi melalui Supabase Auth; registrasi publik dinonaktifkan.</span>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
