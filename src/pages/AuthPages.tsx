import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { RouteId } from '../types/dashboard';

interface AuthPagesProps {
  mode: 'login' | 'register' | 'forgot-password';
  onNavigate: (route: RouteId) => void;
  onAuthSuccess: () => void;
}

export const AuthPages: React.FC<AuthPagesProps> = ({
  mode,
  onNavigate,
  onAuthSuccess,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isSupabaseConfigured || !supabase) {
      setErrorMsg(
        'Supabase is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.',
      );
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot-password') {
      setSubmitting(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(
          cleanEmail,
          { redirectTo: `${window.location.origin}/login` },
        );
        if (error) throw error;
        setSuccessMsg(
          'Password reset link sent! Please check your email inbox.',
        );
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Failed to send reset link.',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: fullName.trim() },
          },
        });
        if (error) {
          if (error.message.toLowerCase().includes('already registered')) {
            throw new Error(
              'An account with this email already exists. Please log in instead.',
            );
          }
          throw error;
        }
        if (data.session) {
          onAuthSuccess();
        } else {
          setSuccessMsg(
            'Account created! Please check your email to verify your address before logging in.',
          );
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Registration failed.',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Login
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        if (error.message.toLowerCase().includes('invalid login')) {
          throw new Error('Invalid email or password. Please try again.');
        }
        throw error;
      }
      onAuthSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center py-6">
      <button
        type="button"
        onClick={() => onNavigate('dashboard')}
        className="mb-4 inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-[#5c655b] hover:text-[#141714] dark:text-[#98a296] dark:hover:text-[#f2f5f0]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Continue as Guest</span>
      </button>

      <div className="rounded-2xl border border-black/8 bg-white p-6 shadow-sm dark:border-white/[0.08] dark:bg-[#151916] sm:p-7">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#a9d155] to-[#6a8f29] text-[#0c1108]">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#141714] dark:text-[#f2f5f0]">
              {mode === 'login'
                ? 'Sign in to Studyproject AI'
                : mode === 'register'
                  ? 'Create your free account'
                  : 'Reset your password'}
            </h1>
            <p className="text-[12.5px] text-[#6e776c] dark:text-[#869084]">
              {mode === 'login'
                ? 'Sync your notes, attendance, and settings across devices.'
                : mode === 'register'
                  ? 'Optional account for cloud sync & AI Teacher.'
                  : 'Enter your email to receive a password reset link.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Full Name
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7c867a]" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                  className="h-10.5 w-full rounded-xl border border-black/10 bg-[#fafbf8] pr-3 pl-10 text-[13.5px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
              Email Address
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7c867a]" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
                required
                className="h-10.5 w-full rounded-xl border border-black/10 bg-[#fafbf8] pr-3 pl-10 text-[13.5px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              />
            </div>
          </div>

          {mode !== 'forgot-password' && (
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      onNavigate('forgot-password');
                    }}
                    className="text-[12px] font-medium text-[#5f841d] hover:underline dark:text-[#a9d155]"
                  >
                    Forgot Password?
                  </button>
                )}
              </div>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7c867a]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  required
                  className="h-10.5 w-full rounded-xl border border-black/10 bg-[#fafbf8] pr-10 pl-10 text-[13.5px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-[#7c867a]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Confirm Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7c867a]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  className="h-10.5 w-full rounded-xl border border-black/10 bg-[#fafbf8] pr-3 pl-10 text-[13.5px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-[#dc2626]/30 bg-[#fee8e7] px-3.5 py-2.5 text-[12.5px] font-medium text-[#a32222] dark:border-[#f87171]/25 dark:bg-[#2a1515] dark:text-[#fca5a5]">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-[#2c7a4b]/30 bg-[#e7f6ed] px-3.5 py-2.5 text-[12.5px] font-medium text-[#1f633a] dark:border-[#4ade80]/25 dark:bg-[#14291d] dark:text-[#6ee7a0]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#8eb839] text-[13.5px] font-semibold text-[#0f1608] transition-colors hover:bg-[#9ec947] disabled:opacity-60 dark:bg-[#b5d95b]"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {mode === 'login'
                ? 'Login'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Send Reset Link'}
            </span>
          </button>
        </form>

        <div className="mt-5 border-t border-black/6 pt-4 text-center text-[12.5px] text-[#6e776c] dark:border-white/[0.06] dark:text-[#869084]">
          {mode === 'login' ? (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  onNavigate('register');
                }}
                className="font-semibold text-[#5f841d] hover:underline dark:text-[#a9d155]"
              >
                Register
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  onNavigate('login');
                }}
                className="font-semibold text-[#5f841d] hover:underline dark:text-[#a9d155]"
              >
                Login
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
