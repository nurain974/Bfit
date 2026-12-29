import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Lock, Trash2, Trophy, Upload } from 'lucide-react';
import { fetchDailyLogs, getLocalTodayIso, type DailyLogEntry } from '../services/dailyLogs';
import {
  deleteProgressPhoto,
  fetchPhotosWithSignedUrls,
  uploadProgressPhoto,
  type PhotoEntry,
} from '../services/photos';
import { computePersonalRecords, fetchWorkouts, type WorkoutEntry } from '../services/training';

interface ProgressPageProps {
  userId: string | null;
  authConfigured: boolean;
}

export function ProgressPage({ userId, authConfigured }: ProgressPageProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'hi' ? 'hi-IN' : i18n.language === 'kn' ? 'kn-IN' : 'en-IN';

  const [logs, setLogs] = useState<DailyLogEntry[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutEntry[]>([]);
  const [photos, setPhotos] = useState<PhotoEntry[]>([]);

  const [photoDate, setPhotoDate] = useState(getLocalTodayIso());
  const [photoNote, setPhotoNote] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [beforeId, setBeforeId] = useState<string>('');
  const [afterId, setAfterId] = useState<string>('');
  const [sliderPct, setSliderPct] = useState(50);

  const loadData = useCallback(async () => {
    if (!userId || !authConfigured) return;
    const [logsRes, workoutsRes, photosRes] = await Promise.all([
      fetchDailyLogs(90),
      fetchWorkouts(150),
      fetchPhotosWithSignedUrls(),
    ]);
    if (!logsRes.error) setLogs(logsRes.data);
    if (!workoutsRes.error) setWorkouts(workoutsRes.data);
    if (!photosRes.error) {
      setPhotos(photosRes.data);
      if (photosRes.data.length >= 2) {
        setBeforeId((prev) => prev || photosRes.data[photosRes.data.length - 1].id);
        setAfterId((prev) => prev || photosRes.data[0].id);
      }
    }
  }, [userId, authConfigured]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Reverse logs so charts move left-to-right chronologically.
  const chartData = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
    return [...logs].reverse().map((entry) => {
      const parsed = new Date(`${entry.date}T00:00:00`);
      const label = Number.isNaN(parsed.getTime()) ? entry.date : formatter.format(parsed);
      return {
        label,
        weight: entry.weight_kg,
        minutes: entry.training_minutes ?? 0,
        sleep: entry.sleep_hours,
        study: entry.study_hours,
        caloriesIn: entry.calories_eaten ?? 0,
        caloriesOut: Math.round((entry.training_minutes ?? 0) * 7),
        spend: entry.food_spend ?? 0,
      };
    });
  }, [logs, locale]);

  const prs = useMemo(() => computePersonalRecords(workouts), [workouts]);
  const beforePhoto = photos.find((p) => p.id === beforeId) ?? null;
  const afterPhoto = photos.find((p) => p.id === afterId) ?? null;

  const handleUpload = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId || !authConfigured || !photoFile) return;
    setPhotoError(null);
    setPhotoMsg(null);
    setUploading(true);
    const { error } = await uploadProgressPhoto(userId, photoFile, photoDate, photoNote);
    setUploading(false);
    if (error) {
      setPhotoError(error.message || t('common.error'));
      return;
    }
    setPhotoFile(null);
    setPhotoNote('');
    setPhotoMsg(t('progress.photoSaved'));
    await loadData();
  };

  const handleDeletePhoto = async (photo: PhotoEntry) => {
    if (!window.confirm(t('progress.deletePhotoConfirm'))) return;
    const { error } = await deleteProgressPhoto(photo);
    if (!error) {
      setPhotos((prev) => prev.filter((item) => item.id !== photo.id));
    }
  };

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('progress.title')}</h1>
          <p className="muted">{t('app.subtitle')}</p>
        </div>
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

      {/* Charts */}
      {chartData.length === 0 ? (
        <article className="card">
          <p className="muted">{t('progress.noData')}</p>
        </article>
      ) : (
        <div className="two-col-grid">
          <article className="card chart-card">
            <h2 className="card-title">{t('progress.weightChart')}</h2>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis domain={['auto', 'auto']} tick={{ fontSize: 12 }} width={40} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="weight"
                  stroke="#e11d48"
                  strokeWidth={2}
                  connectNulls
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </article>

          <article className="card chart-card">
            <h2 className="card-title">{t('progress.trainingChart')}</h2>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} width={40} />
                <Tooltip />
                <Bar dataKey="minutes" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </article>

          <article className="card chart-card">
            <h2 className="card-title">{t('progress.sleepChart')}</h2>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 12]} tick={{ fontSize: 12 }} width={40} />
                <Tooltip />
                <Line type="monotone" dataKey="sleep" stroke="#2563eb" strokeWidth={2} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </article>

          <article className="card chart-card">
            <h2 className="card-title">{t('progress.studyChart')}</h2>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} width={40} />
                <Tooltip />
                <Bar dataKey="study" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </article>

          <article className="card chart-card">
            <h2 className="card-title">{t('progress.caloriesChart')}</h2>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} width={44} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="caloriesIn"
                  name={t('progress.caloriesIn')}
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="caloriesOut"
                  name={t('progress.caloriesOut')}
                  fill="#06b6d4"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </article>

          <article className="card chart-card">
            <h2 className="card-title">{t('progress.spendChart')}</h2>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} width={44} />
                <Tooltip />
                <Bar dataKey="spend" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </article>
        </div>
      )}

      {/* Personal records */}
      <article className="card form-stack">
        <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Trophy size={18} aria-hidden="true" />
          <span>{t('progress.prsTitle')}</span>
        </h2>
        {prs.length === 0 ? (
          <p className="muted">{t('progress.noPrs')}</p>
        ) : (
          <div className="history-list">
            {prs.slice(0, 10).map((pr) => (
              <div key={pr.id} className="history-item">
                <div className="history-item__body">
                  <strong>{pr.exercise_name}</strong>
                  <span className="muted history-item__meta">
                    {pr.weight_kg} kg • {pr.sets} × {pr.reps} • {pr.date}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>

      {/* Private Progress Photos */}
      <article className="card form-stack">
        <div>
          <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Lock size={18} aria-hidden="true" />
            <span>{t('progress.photosTitle')}</span>
          </h2>
          <p className="muted">{t('progress.photosPrivacyNote')}</p>
        </div>

        <form className="form-grid" onSubmit={handleUpload}>
          <label className="form-field">
            <span className="field-label">{t('dailyLog.date')}</span>
            <input
              type="date"
              className="text-input"
              required
              value={photoDate}
              onChange={(event) => setPhotoDate(event.target.value)}
            />
          </label>
          <label className="form-field">
            <span className="field-label">{t('progress.photoNote')}</span>
            <input
              type="text"
              className="text-input"
              value={photoNote}
              onChange={(event) => setPhotoNote(event.target.value)}
            />
          </label>
          <label className="form-field">
            <span className="field-label">{t('progress.uploadPhoto')}</span>
            <input
              type="file"
              accept="image/*"
              className="text-input"
              onChange={(event) => setPhotoFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <button
            type="submit"
            className="button button--primary"
            disabled={!authConfigured || !userId || !photoFile || uploading}
          >
            <Upload size={16} aria-hidden="true" />
            <span>{uploading ? t('progress.uploading') : t('progress.uploadPhoto')}</span>
          </button>
        </form>

        {photoError && <p className="form-error">{photoError}</p>}
        {photoMsg && <p className="form-success">{photoMsg}</p>}

        {/* Before / After Slider */}
        {photos.length >= 2 && beforePhoto?.signedUrl && afterPhoto?.signedUrl && (
          <div className="form-stack">
            <h3 className="card-title">{t('progress.compareTitle')}</h3>
            <div className="form-grid">
              <label className="form-field">
                <span className="field-label">{t('progress.beforeLabel')}</span>
                <select
                  className="text-input"
                  value={beforeId}
                  onChange={(event) => setBeforeId(event.target.value)}
                >
                  {photos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.date} {p.note ? `— ${p.note}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span className="field-label">{t('progress.afterLabel')}</span>
                <select
                  className="text-input"
                  value={afterId}
                  onChange={(event) => setAfterId(event.target.value)}
                >
                  {photos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.date} {p.note ? `— ${p.note}` : ''}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="compare-frame">
              <img src={afterPhoto.signedUrl} alt={t('progress.afterLabel')} className="compare-img" />
              <div className="compare-overlay" style={{ width: `${sliderPct}%` }}>
                <img
                  src={beforePhoto.signedUrl}
                  alt={t('progress.beforeLabel')}
                  className="compare-img"
                />
              </div>
              <div className="compare-divider" style={{ left: `${sliderPct}%` }} />
            </div>

            <input
              type="range"
              min={0}
              max={100}
              value={sliderPct}
              aria-label={t('progress.sliderLabel')}
              className="compare-slider"
              onChange={(event) => setSliderPct(Number(event.target.value))}
            />
          </div>
        )}

        {photos.length === 0 ? (
          <p className="muted">{t('progress.noPhotos')}</p>
        ) : (
          <div className="photo-grid">
            {photos.map((photo) => (
              <div key={photo.id} className="photo-card">
                {photo.signedUrl && (
                  <img src={photo.signedUrl} alt={photo.note || photo.date} className="photo-thumb" />
                )}
                <div className="photo-card__footer">
                  <div>
                    <strong>{photo.date}</strong>
                    {photo.note && <div className="muted" style={{ fontSize: '0.82rem' }}>{photo.note}</div>}
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => handleDeletePhoto(photo)}
                    aria-label={t('common.delete')}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
