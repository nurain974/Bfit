import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

interface AuthPageProps {
  isConfigured: boolean;
  isAuthenticated: boolean;
  onSignInEmail: (email: string, password: string) => Promise<{ error: Error | null }>;
  onSignUpEmail: (email: string, password: string) => Promise<{ error: Error | null }>;
  onResetPassword: (email: string) => Promise<{ error: Error | null }>;
  onSendPhoneOtp: (phone: string) => Promise<{ error: Error | null }>;
  onVerifyPhoneOtp: (phone: string, token: string) => Promise<{ error: Error | null }>;
}

type AuthTab = 'email' | 'phone';
type EmailMode = 'login' | 'signup';

const OTP_COOLDOWN_SECONDS = 60;

export function AuthPage({
  isConfigured,
  isAuthenticated,
  onSignInEmail,
  onSignUpEmail,
  onResetPassword,
  onSendPhoneOtp,
  onVerifyPhoneOtp,
}: AuthPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AuthTab>('email');
  const [emailMode, setEmailMode] = useState<EmailMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('+91');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/onboarding', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // Basic client-side cooldown timer to prevent accidental OTP spamming.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorText(null);
    setMessage(null);
    setSubmitting(true);

    const trimmedEmail = email.trim();
    const { error } =
      emailMode === 'login'
        ? await onSignInEmail(trimmedEmail, password)
        : await onSignUpEmail(trimmedEmail, password);

    setSubmitting(false);

    if (error) {
      setErrorText(error.message || t('common.error'));
      return;
    }

    if (emailMode === 'signup') {
      setMessage(t('auth.signupCheckEmail'));
    } else {
      navigate('/onboarding', { replace: true });
    }
  };

  const handleForgotPassword = async () => {
    setErrorText(null);
    setMessage(null);
    if (!email.trim()) {
      setErrorText(t('auth.email'));
      return;
    }
    setSubmitting(true);
    const { error } = await onResetPassword(email.trim());
    setSubmitting(false);
    if (error) {
      setErrorText(error.message || t('common.error'));
    } else {
      setMessage(t('auth.resetSent'));
    }
  };

  const handleSendOtp = async () => {
    setErrorText(null);
    setMessage(null);
    if (!phone.trim() || phone.trim().length < 10) {
      setErrorText(t('auth.phoneHint'));
      return;
    }
    setSubmitting(true);
    const { error } = await onSendPhoneOtp(phone.trim());
    setSubmitting(false);
    if (error) {
      setErrorText(error.message || t('common.error'));
      return;
    }
    setOtpSent(true);
    setCooldown(OTP_COOLDOWN_SECONDS);
    setMessage(t('auth.otpSent'));
  };

  const handleVerifyOtp = async (event: FormEvent) => {
    event.preventDefault();
    setErrorText(null);
    setMessage(null);
    setSubmitting(true);
    const { error } = await onVerifyPhoneOtp(phone.trim(), otpCode.trim());
    setSubmitting(false);
    if (error) {
      setErrorText(error.message || t('common.error'));
      return;
    }
    navigate('/onboarding', { replace: true });
  };

  return (
    <section className="page page--narrow">
      <div className="page-header">
        <div>
          <span className="pill">{t('app.subtitle')}</span>
          <h1 className="page-title">{emailMode === 'login' ? t('auth.login') : t('auth.signup')}</h1>
        </div>
        <LanguageSwitcher compact />
      </div>

      {!isConfigured && (
        <article className="card card--warning" role="note">
          <AlertTriangle size={20} aria-hidden="true" className="warning-icon" />
          <div className="warning-stack">
            <strong>{t('auth.setupNeededTitle')}</strong>
            <p>{t('auth.setupNeededBody')}</p>
          </div>
        </article>
      )}

      <article className="card">
        <div className="segmented-control" role="tablist" style={{ marginBottom: 16 }}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'email'}
            className={
              tab === 'email'
                ? 'segmented-control__btn segmented-control__btn--active'
                : 'segmented-control__btn'
            }
            onClick={() => {
              setTab('email');
              setErrorText(null);
              setMessage(null);
            }}
          >
            {t('auth.emailTab')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'phone'}
            className={
              tab === 'phone'
                ? 'segmented-control__btn segmented-control__btn--active'
                : 'segmented-control__btn'
            }
            onClick={() => {
              setTab('phone');
              setErrorText(null);
              setMessage(null);
            }}
          >
            {t('auth.phoneTab')}
          </button>
        </div>

        {tab === 'email' ? (
          <form className="form-stack" onSubmit={handleEmailSubmit}>
            <div className="segmented-control">
              <button
                type="button"
                className={
                  emailMode === 'login'
                    ? 'segmented-control__btn segmented-control__btn--active'
                    : 'segmented-control__btn'
                }
                onClick={() => setEmailMode('login')}
              >
                {t('auth.login')}
              </button>
              <button
                type="button"
                className={
                  emailMode === 'signup'
                    ? 'segmented-control__btn segmented-control__btn--active'
                    : 'segmented-control__btn'
                }
                onClick={() => setEmailMode('signup')}
              >
                {t('auth.signup')}
              </button>
            </div>

            <label className="form-field">
              <span className="field-label">{t('auth.email')}</span>
              <input
                type="email"
                className="text-input"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="field-label">{t('auth.password')}</span>
              <input
                type="password"
                className="text-input"
                autoComplete={emailMode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>

            {errorText && <p className="form-error">{errorText}</p>}
            {message && <p className="form-success">{message}</p>}

            <button
              type="submit"
              className="button button--primary"
              disabled={!isConfigured || submitting}
            >
              {submitting
                ? t('common.loading')
                : emailMode === 'login'
                  ? t('auth.login')
                  : t('auth.signup')}
            </button>

            {emailMode === 'login' && (
              <button
                type="button"
                className="button button--ghost"
                disabled={!isConfigured || submitting}
                onClick={handleForgotPassword}
              >
                {t('auth.forgotPassword')}
              </button>
            )}
          </form>
        ) : (
          <form className="form-stack" onSubmit={handleVerifyOtp}>
            <label className="form-field">
              <span className="field-label">{t('auth.phone')}</span>
              <input
                type="tel"
                className="text-input"
                autoComplete="tel"
                placeholder="+919876543210"
                required
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
              <span className="field-hint">{t('auth.phoneHint')}</span>
            </label>

            <button
              type="button"
              className="button button--secondary"
              disabled={!isConfigured || submitting || cooldown > 0}
              onClick={handleSendOtp}
            >
              {cooldown > 0
                ? t('auth.otpCooldown', { seconds: cooldown })
                : otpSent
                  ? t('auth.resendOtp')
                  : t('auth.sendOtp')}
            </button>

            {otpSent && (
              <>
                <label className="form-field">
                  <span className="field-label">{t('auth.enterOtp')}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="text-input"
                    required
                    value={otpCode}
                    onChange={(event) => setOtpCode(event.target.value)}
                  />
                </label>

                <button
                  type="submit"
                  className="button button--primary"
                  disabled={!isConfigured || submitting}
                >
                  {submitting ? t('common.loading') : t('auth.verifyOtp')}
                </button>
              </>
            )}

            {errorText && <p className="form-error">{errorText}</p>}
            {message && <p className="form-success">{message}</p>}
          </form>
        )}
      </article>
    </section>
  );
}
