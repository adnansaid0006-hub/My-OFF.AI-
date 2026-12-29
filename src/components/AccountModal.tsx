import React, { useState } from 'react';
import { LogOut, Mail, ShieldCheck, User, X } from 'lucide-react';
import { LocalAccount } from '../types/assistant';
import { createLocalAccount, verifyLocalAccount } from '../utils/auth';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  accounts: LocalAccount[];
  currentAccount: LocalAccount | null;
  onAuthSuccess: (account: LocalAccount, isNew: boolean) => void;
  onLogout: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  onClose,
  accounts,
  currentAccount,
  onAuthSuccess,
  onLogout,
}) => {
  const [mode, setMode] = useState<'signup' | 'login'>(accounts.length > 0 ? 'login' : 'signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const res = await createLocalAccount(email, name, password, accounts);
        if (res.error || !res.account) {
          setError(res.error ?? 'Could not create account.');
          return;
        }
        onAuthSuccess(res.account, true);
        setName('');
        setEmail('');
        setPassword('');
        onClose();
      } else {
        const res = await verifyLocalAccount(email, password, accounts);
        if (res.error || !res.account) {
          setError(res.error ?? 'Login failed.');
          return;
        }
        onAuthSuccess(res.account, false);
        setPassword('');
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0b1526] p-6 ring-1 ring-sky-400/25 shadow-2xl animate-fade-up space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30">
              <User className="h-4 w-4" />
            </div>
            <div>
              <h2 id="account-modal-title" className="text-base font-semibold text-slate-50">
                {currentAccount ? 'Your OFF.Ai Account' : mode === 'signup' ? 'Create Account' : 'Log In'}
              </h2>
              <p className="text-[11px] text-sky-300/75">
                Saved automatically on this device
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-sky-950/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {currentAccount ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#070f1d] p-4 ring-1 ring-sky-900/60 space-y-2">
              <div className="text-sm font-semibold text-slate-100">{currentAccount.name}</div>
              <div className="flex items-center gap-2 text-xs text-sky-300 font-mono">
                <Mail className="h-3.5 w-3.5" />
                <span>{currentAccount.email}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 pt-1">
                <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
                <span>
                  Auto-remembered — you won&apos;t need to sign up or log in again on this device.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  setMode('login');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/12 px-3.5 py-2 text-xs font-medium text-rose-200 ring-1 ring-rose-500/30 hover:bg-rose-500/20"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Switch / Log Out</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-sky-500/20 px-4 py-2 text-xs font-medium text-sky-200 ring-1 ring-sky-400/30 hover:bg-sky-500/30"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#070f1d] p-1 ring-1 ring-sky-900/50">
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  mode === 'signup'
                    ? 'bg-sky-500/20 text-sky-100 ring-1 ring-sky-400/35'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  mode === 'login'
                    ? 'bg-sky-500/20 text-sky-100 ring-1 ring-sky-400/35'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Log In
              </button>
            </div>

            {mode === 'signup' && (
              <div>
                <label className="block text-xs text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Adnan Saeed"
                  className="w-full rounded-xl bg-[#070f1d] px-3.5 py-2 text-sm text-slate-100 ring-1 ring-sky-900/60 focus:outline-none focus:ring-sky-400/55"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-300 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl bg-[#070f1d] px-3.5 py-2 text-sm text-slate-100 ring-1 ring-sky-900/60 focus:outline-none focus:ring-sky-400/55"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 4 characters"
                className="w-full rounded-xl bg-[#070f1d] px-3.5 py-2 text-sm text-slate-100 ring-1 ring-sky-900/60 focus:outline-none focus:ring-sky-400/55"
              />
            </div>

            {error && (
              <div className="rounded-lg bg-rose-500/12 px-3 py-2 text-xs text-rose-200 ring-1 ring-rose-500/30">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-br from-sky-400 to-blue-500 py-2.5 text-xs font-semibold text-slate-950 hover:brightness-110 transition-all disabled:opacity-60"
            >
              {mode === 'signup' ? 'Create Account & Stay Signed In' : 'Log In'}
            </button>

            <p className="text-[11px] leading-relaxed text-slate-400 text-center">
              Passwords are stored locally using salted SHA-256 hashing. Once signed in, you stay
              logged in automatically offline. (Cross-device cloud sync requires a server database.)
            </p>
          </form>
        )}
      </div>
    </div>
  );
};
