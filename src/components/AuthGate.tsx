import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Scissors } from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase';

export const AuthGate: React.FC = () => {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setError('');
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      const message =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Sign-in was canceled. Please try again.'
          : 'Unable to sign in with Google. Please allow popups and try again.';
      setError(message);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-8">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Scissors className="w-4 h-4" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900">
            Atelier Ledger
          </span>
        </div>

        <h1 className="text-2xl font-semibold text-slate-900 mt-6 tracking-tight">
          Salon Operations &amp; Payroll
        </h1>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Sign in with your Google account to manage daily staff services, review POS submissions, calculate commissions, and export monthly payroll.
        </p>

        <div className="mt-7">
          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleSignIn}
            className="w-full h-11 px-4 inline-flex items-center justify-center gap-3 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.47-1.69 4.31-5.27 4.31-3.17 0-5.76-2.63-5.76-5.89s2.59-5.89 5.76-5.89c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.08 14.69 3.1 12.17 3.1 7.11 3.1 3 7.21 3 12.25s4.11 9.15 9.17 9.15c5.29 0 8.8-3.72 8.8-8.96 0-.6-.06-1.05-.15-1.34z"
              />
            </svg>
            {signingIn ? 'Signing in...' : 'Sign in with Google'}
          </button>

          {error && (
            <p className="mt-3 text-xs font-medium text-rose-700" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
