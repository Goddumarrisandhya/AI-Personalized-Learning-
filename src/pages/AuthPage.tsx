import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { InlineAlert } from '../components/ui/Common';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset' | 'admin';

export function AuthPage() {
  const [params] = useSearchParams();
  const initialMode = (params.get('mode') as AuthMode) || 'login';
  const [mode, setMode] = useState<AuthMode>(
    ['login', 'register', 'forgot', 'reset', 'admin'].includes(initialMode) ? initialMode : 'login'
  );

  const { login, register, startDemoStudent, claimFirstAdmin, systemStatus } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [graduationYear, setGraduationYear] = useState('2027');
  const [starterPreset, setStarterPreset] = useState(true);

  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [issuedDemoToken, setIssuedDemoToken] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const resetMessages = () => {
    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      if (mode === 'login') {
        const loggedUser = await login(email, password);
        navigate(loggedUser.role === 'admin' ? '/admin' : '/dashboard');
      } else if (mode === 'register') {
        await register({
          fullName,
          email,
          password,
          collegeName,
          graduationYear,
          starterPreset,
        });
        navigate('/dashboard');
      } else if (mode === 'admin') {
        if (systemStatus?.adminSetupRequired) {
          await claimFirstAdmin({ fullName, email, password });
          navigate('/admin');
        } else {
          const loggedUser = await login(email, password);
          if (loggedUser.role !== 'admin') {
            setError('That account does not have administrator privileges.');
          } else {
            navigate('/admin');
          }
        }
      } else if (mode === 'forgot') {
        const { data } = await api.post('/auth/forgot-password', { email });
        setSuccess(data.message);
        if (data.demoResetToken) {
          setIssuedDemoToken(data.demoResetToken);
          setResetToken(data.demoResetToken);
        }
        setMode('reset');
      } else if (mode === 'reset') {
        const { data } = await api.post('/auth/reset-password', {
          email,
          token: resetToken,
          newPassword,
        });
        setSuccess(data.message);
        setPassword('');
        setIssuedDemoToken(null);
        setMode('login');
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDemoStudent = async () => {
    resetMessages();
    setBusy(true);
    try {
      await startDemoStudent();
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="h-16 px-6 bg-white border-b border-slate-200 flex items-center justify-between">
        <Link to="/" className="font-display text-lg font-bold tracking-tight text-slate-900">
          Sandhya
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              {mode === 'login' && 'Sign in to your account'}
              {mode === 'register' && 'Create student account'}
              {mode === 'forgot' && 'Reset your password'}
              {mode === 'reset' && 'Set a new password'}
              {mode === 'admin' &&
                (systemStatus?.adminSetupRequired
                  ? 'First-run administrator setup'
                  : 'Administrator sign in')}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === 'login' && 'Continue your personalized learning roadmap and skill tracking.'}
              {mode === 'register' && 'Start benchmarking skills against 10 modern tech career roles.'}
              {mode === 'forgot' && 'Enter your email address to generate a one-time reset code.'}
              {mode === 'reset' && 'Enter the reset code and choose a new password.'}
              {mode === 'admin' &&
                (systemStatus?.adminSetupRequired
                  ? 'No admin account exists yet. Create the initial administrator credentials securely.'
                  : 'Sign in with your administrator email and password.')}
            </p>
          </div>

          {/* Mode Tabs */}
          {(mode === 'login' || mode === 'register' || mode === 'admin') && (
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg mb-6">
              {(['login', 'register', 'admin'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setMode(tab);
                    resetMessages();
                  }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    mode === tab
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'login' ? 'Sign In' : tab === 'register' ? 'Register' : 'Admin'}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div className="mb-4">
              <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />
            </div>
          )}
          {success && (
            <div className="mb-4">
              <InlineAlert variant="success" message={success} />
            </div>
          )}
          {mode === 'reset' && issuedDemoToken && (
            <div className="mb-4 p-3 rounded-lg bg-purple-50 border border-purple-200 text-xs text-purple-900">
              Demo mode reset token (auto-filled): <span className="font-mono font-semibold">{issuedDemoToken}</span>
            </div>
          )}

          {mode === 'admin' && systemStatus?.adminSetupRequired && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
              <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-blue-700" />
              <span>
                This one-time setup locks automatically once the first admin is registered (or when
                ADMIN_EMAIL/ADMIN_PASSWORD are configured on the server).
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(mode === 'register' || (mode === 'admin' && systemStatus?.adminSetupRequired)) && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Priya Nair"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            {(mode === 'login' || mode === 'register' || mode === 'admin') && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-700">Password</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        resetMessages();
                      }}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={mode === 'admin' && systemStatus?.adminSetupRequired ? 8 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            )}

            {mode === 'register' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">College (Optional)</label>
                    <input
                      type="text"
                      value={collegeName}
                      onChange={(e) => setCollegeName(e.target.value)}
                      placeholder="University name"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Grad Year</label>
                    <input
                      type="text"
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      placeholder="2027"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
                <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={starterPreset}
                    onChange={(e) => setStarterPreset(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span>Pre-populate starter Full Stack profile (HTML5, CSS3, basic JS) to explore gap charts right away</span>
                </label>
              </>
            )}

            {mode === 'reset' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Reset Code</label>
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Paste reset token"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              {busy
                ? 'Processing...'
                : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                ? 'Create Student Account'
                : mode === 'admin'
                ? systemStatus?.adminSetupRequired
                  ? 'Claim Admin Account'
                  : 'Admin Sign In'
                : mode === 'forgot'
                ? 'Send Reset Code'
                : 'Update Password'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                resetMessages();
              }}
              className="mt-4 w-full text-center text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Return to sign in
            </button>
          )}

          {(mode === 'login' || mode === 'register') && (
            <div className="mt-6 pt-5 border-t border-slate-200">
              <button
                type="button"
                onClick={handleDemoStudent}
                disabled={busy}
                className="w-full py-2.5 px-4 text-sm font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                Try Instant Student Demo
              </button>
              <p className="mt-2 text-center text-xs text-slate-500">
                Opens a temporary sandbox student account with starter skills and progress data.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
