import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, CreditCard, ShieldCheck, Upload } from 'lucide-react';
import type { UserProfile } from '../hooks/useAuth';
import {
  calculateGstBreakdown,
  daysRemaining,
  fetchPayments,
  fetchSubscription,
  isEligibleForStudentPlan,
  STANDARD_PRICE_INR,
  startRazorpayTrialMandate,
  STUDENT_PRICE_INR,
  uploadStudentIdFile,
  type PaymentRecord,
  type SubscriptionRecord,
} from '../services/billing';

interface BillingPageProps {
  userId: string | null;
  authConfigured: boolean;
  profile: UserProfile | null;
}

export function BillingPage({ userId, authConfigured, profile }: BillingPageProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'hi' ? 'hi-IN' : i18n.language === 'kn' ? 'kn-IN' : 'en-IN';

  const [sub, setSub] = useState<SubscriptionRecord | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [startingMandate, setStartingMandate] = useState(false);
  const [idFile, setIdFile] = useState<File | null>(null);
  const [uploadingId, setUploadingId] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const loadBilling = useCallback(async () => {
    if (!userId || !authConfigured) return;
    const [subData, payData] = await Promise.all([fetchSubscription(), fetchPayments()]);
    setSub(subData);
    setPayments(payData);
  }, [userId, authConfigured]);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  const studentEligible = isEligibleForStudentPlan(
    profile?.date_of_birth ?? null,
    Boolean(profile?.is_student),
  );
  const standardGst = calculateGstBreakdown(STANDARD_PRICE_INR);
  const studentGst = calculateGstBreakdown(STUDENT_PRICE_INR);
  const trialDaysLeft = daysRemaining(sub?.trial_ends_at ?? null);

  const handleStartMandate = async () => {
    setErrorText(null);
    setMessage(null);
    setStartingMandate(true);
    const { shortUrl, error } = await startRazorpayTrialMandate();
    setStartingMandate(false);
    if (error) {
      setErrorText(error.message || t('common.error'));
      return;
    }
    if (shortUrl) {
      window.open(shortUrl, '_blank', 'noopener,noreferrer');
    }
    await loadBilling();
  };

  const handleUploadId = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId || !idFile) return;
    setErrorText(null);
    setMessage(null);
    setUploadingId(true);
    const { error } = await uploadStudentIdFile(userId, idFile);
    setUploadingId(false);
    if (error) {
      setErrorText(error.message || t('common.error'));
      return;
    }
    setIdFile(null);
    setMessage(t('billing.idUploaded'));
  };

  const formatDate = (iso: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
  };

  return (
    <section className="page page--narrow">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('billing.title')}</h1>
          <p className="muted">{t('billing.trial')}</p>
        </div>
        {sub?.student_verified && (
          <span className="pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <BadgeCheck size={16} aria-hidden="true" />
            {t('billing.verifiedBadge')}
          </span>
        )}
      </div>

      {(!authConfigured || !userId) && (
        <article className="card card--info form-stack">
          <p>{authConfigured ? t('dailyLog.signInPrompt') : t('auth.setupNeededBody')}</p>
          <div>
            <Link to="/auth" className="button button--primary">
              {t('auth.login')} / {t('auth.signup')}
            </Link>
          </div>
        </article>
      )}

      {sub?.status === 'expired' && (
        <article className="card card--warning">
          <p>{t('billing.expiredNote')}</p>
        </article>
      )}

      {profile?.is_minor && (
        <article className="card card--warning" style={{ alignItems: 'center' }}>
          <ShieldCheck size={20} aria-hidden="true" />
          <p>{t('billing.parentPaysNote')}</p>
        </article>
      )}

      {/* Current subscription */}
      <article className="card form-stack">
        <h2 className="card-title">{t('billing.currentPlan')}</h2>
        <div className="metrics-grid">
          <div>
            <span className="muted">{t('billing.currentPlan')}</span>
            <p className="metric-value">
              {sub?.plan === 'student' || (!sub && studentEligible)
                ? t('billing.student')
                : t('billing.standard')}
            </p>
          </div>
          <div>
            <span className="muted">{t('billing.statusLabel')}</span>
            <p className="metric-value">
              {sub ? t(`billing.statuses.${sub.status}`) : t('billing.statuses.trialing')}
            </p>
          </div>
          <div>
            <span className="muted">{t('billing.nextCharge')}</span>
            <p className="metric-value">
              {formatDate(sub?.current_period_end ?? sub?.trial_ends_at ?? null)}
            </p>
          </div>
        </div>
        {sub?.status === 'trialing' && (
          <p className="muted">{t('billing.trialEnding', { days: trialDaysLeft })}</p>
        )}
      </article>

      {/* Plans + GST breakdown */}
      <div className="two-col-grid">
        <article className="card form-stack">
          <h2 className="card-title">{t('billing.standard')}</h2>
          <p className="muted">
            {t('billing.gstBreakdown', {
              base: standardGst.baseInr,
              pct: standardGst.gstPercent,
              gst: standardGst.gstInr.toFixed(2),
              total: standardGst.totalInr.toFixed(2),
            })}
          </p>
        </article>
        <article className="card form-stack">
          <h2 className="card-title">{t('billing.student')}</h2>
          <p className="muted">
            {t('billing.gstBreakdown', {
              base: studentGst.baseInr,
              pct: studentGst.gstPercent,
              gst: studentGst.gstInr.toFixed(2),
              total: studentGst.totalInr.toFixed(2),
            })}
          </p>
        </article>
      </div>

      {/* UPI Mandate setup */}
      <article className="card form-stack">
        <p>{t('billing.mandateExplain')}</p>
        <p className="muted">{t('billing.cancelAnytime')}</p>
        {errorText && <p className="form-error">{errorText}</p>}
        {message && <p className="form-success">{message}</p>}
        <div>
          <button
            type="button"
            className="button button--primary"
            disabled={!authConfigured || !userId || startingMandate}
            onClick={handleStartMandate}
          >
            <CreditCard size={18} aria-hidden="true" />
            <span>{startingMandate ? t('common.loading') : t('billing.setupMandate')}</span>
          </button>
        </div>
      </article>

      {/* Optional student verification */}
      <article className="card form-stack">
        <h2 className="card-title">{t('billing.studentVerifyTitle')}</h2>
        <p className="muted">{t('billing.studentVerifyDesc')}</p>
        <form className="inline-form" onSubmit={handleUploadId}>
          <input
            type="file"
            accept="image/*,application/pdf"
            className="text-input"
            onChange={(e) => setIdFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="submit"
            className="button button--secondary"
            disabled={!authConfigured || !userId || !idFile || uploadingId}
          >
            <Upload size={16} aria-hidden="true" />
            <span>{uploadingId ? t('common.loading') : t('billing.uploadId')}</span>
          </button>
        </form>
      </article>

      {/* Invoices */}
      <article className="card form-stack">
        <h2 className="card-title">{t('billing.invoicesTitle')}</h2>
        {payments.length === 0 ? (
          <p className="muted">{t('billing.noPayments')}</p>
        ) : (
          <div className="history-list">
            {payments.map((pay) => (
              <div key={pay.id} className="history-item">
                <div className="history-item__body">
                  <strong>
                    ₹{Number(pay.total_inr).toFixed(2)} ({pay.status})
                  </strong>
                  <span className="muted history-item__meta">
                    <span>{formatDate(pay.paid_at)}</span>
                    <span>
                      Base ₹{Number(pay.amount_inr).toFixed(2)} + GST ₹{Number(pay.gst_inr).toFixed(2)}
                    </span>
                  </span>
                </div>
                {pay.invoice_url && (
                  <a
                    href={pay.invoice_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="button button--secondary"
                  >
                    PDF
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
