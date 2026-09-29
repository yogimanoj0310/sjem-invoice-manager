import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { 
  HardHat, 
  AlertCircle, 
  Loader2, 
  Shield, 
  ExternalLink 
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { signInWithEmail, authError } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const activeError = errorMessage || authError;

  const handleEmailSignIn = async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      await signInWithEmail(email, password);
      showToast('Signed in successfully', 'success');
    } catch (err: any) {
      console.warn('Email authentication status:', err);
      const errorCode = err?.code ? `[${err.code}] ` : '';
      const rawMessage = err?.message || 'Failed to authenticate. Please try again.';
      const displayError = `${errorCode}${rawMessage}`;
      setErrorMessage(displayError);
      showToast(err?.code || 'Authentication failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-neutral-100 via-neutral-50 to-amber-50/40 p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-neutral-200/90 shadow-xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-amber-600 rounded-2xl flex items-center justify-center text-white mx-auto shadow-lg shadow-amber-600/30">
            <HardHat className="w-9 h-9" />
          </div>
          <h1 className="text-xl font-black text-neutral-900 tracking-tight uppercase">
            SAI JYOTHI EARTH MOVERS (SJEM)
          </h1>
          <p className="text-xs text-neutral-500 font-medium">
            Internal GST Tax Invoicing & Heavy Machinery Operations Portal
          </p>
        </div>

        <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 flex items-start gap-3">
          <Shield className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 leading-relaxed">
            <span className="font-bold block text-amber-950">Authorized Staff Only</span>
            Sign in with your authorized Google account to access company invoices, customer accounts, and machinery service rates.
          </div>
        </div>

        {/* Real Firebase error display */}
        {activeError && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs text-red-800 leading-relaxed break-words">
              <span className="font-bold block text-red-950">Authentication Status</span>
              {activeError}
            </div>
          </div>
        )}

        <div className="space-y-4 pt-1">
          <div className="space-y-2">
            <input
              aria-label="Email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-3 rounded-xl border border-neutral-200"
              type="email"
            />
            <input
              aria-label="Password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 rounded-xl border border-neutral-200"
              type="password"
            />
            <button
              id="email-signin-btn"
              type="button"
              onClick={handleEmailSignIn}
              disabled={loading}
              className="w-full py-3.5 px-5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm rounded-2xl border-2 border-amber-600 shadow-sm transition-all flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-white" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </div>
        </div>

        {isInIframe && (
          <div className="text-center pt-1">
            <a
              id="open-external-tab-link"
              href={currentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-amber-700 font-medium transition-colors"
            >
              <span>Open portal in a separate tab</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        <div className="text-center pt-2 border-t border-neutral-100">
          <p className="text-[11px] text-neutral-400">
            SAI JYOTHI EARTH MOVERS &bull; Project: sjem-a7c5f
          </p>
        </div>
      </div>
    </div>
  );
};
