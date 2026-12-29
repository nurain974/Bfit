import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, CameraOff, Plus, ScanBarcode, Search } from 'lucide-react';
import {
  lookupFoodByBarcode,
  searchFoodsOnline,
  type ScannedFoodResult,
} from '../services/nutrition';

interface FoodScannerProps {
  disabled?: boolean;
  onAddFood: (item: ScannedFoodResult, multiplier: number) => void;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<{ rawValue?: string }[]>;
}

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

function getBarcodeDetector(): BarcodeDetectorCtor | null {
  const win = window as unknown as { BarcodeDetector?: BarcodeDetectorCtor };
  return win.BarcodeDetector ?? null;
}

export function FoodScanner({ disabled = false, onAddFood }: FoodScannerProps) {
  const { t } = useTranslation();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);

  const [barcode, setBarcode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [multiplier, setMultiplier] = useState('1');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<ScannedFoodResult[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const runBarcodeLookup = async (code: string) => {
    setErrorText(null);
    setNotFound(false);
    setSearching(true);
    const { data, error } = await lookupFoodByBarcode(code);
    setSearching(false);

    if (error) {
      setErrorText(error.message);
      setResults([]);
      return;
    }
    if (!data) {
      setResults([]);
      setNotFound(true);
      return;
    }
    setResults([data]);
  };

  const handleStartCamera = async () => {
    setCameraNotice(null);
    setErrorText(null);
    setNotFound(false);

    const Detector = getBarcodeDetector();
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setCameraNotice(t('scanner.cameraUnsupported'));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      });
      streamRef.current = stream;
      setCameraActive(true);

      const detector = new Detector({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
      });

      const scanFrame = async () => {
        const video = videoRef.current;
        if (!video || !streamRef.current) return;
        if (video.readyState >= 2) {
          try {
            const codes = await detector.detect(video);
            const raw = codes[0]?.rawValue;
            if (raw) {
              setBarcode(raw);
              stopCamera();
              await runBarcodeLookup(raw);
              return;
            }
          } catch {
            // Ignore transient frame detection errors and keep scanning.
          }
        }
        rafRef.current = window.requestAnimationFrame(() => {
          void scanFrame();
        });
      };

      window.requestAnimationFrame(() => {
        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
          void videoRef.current.play();
        }
        void scanFrame();
      });
    } catch {
      stopCamera();
      setCameraNotice(t('scanner.cameraError'));
    }
  };

  const handleBarcodeSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!barcode.trim()) return;
    await runBarcodeLookup(barcode);
  };

  const handleSearchSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!searchQuery.trim()) return;
    setErrorText(null);
    setNotFound(false);
    setSearching(true);
    const { data, error } = await searchFoodsOnline(searchQuery);
    setSearching(false);
    if (error) {
      setErrorText(error.message);
      setResults([]);
      return;
    }
    setResults(data);
    setNotFound(data.length === 0);
  };

  const parsedMultiplier = Math.max(0.1, Number(multiplier) || 1);

  return (
    <article className="card form-stack">
      <div className="scanner-header">
        <div>
          <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ScanBarcode size={20} aria-hidden="true" />
            <span>{t('scanner.title')}</span>
          </h2>
          <p className="muted">{t('scanner.description')}</p>
        </div>
        <button
          type="button"
          className={cameraActive ? 'button button--secondary' : 'button button--primary'}
          onClick={cameraActive ? stopCamera : handleStartCamera}
        >
          {cameraActive ? <CameraOff size={18} /> : <Camera size={18} />}
          <span>{cameraActive ? t('scanner.stopCamera') : t('scanner.startCamera')}</span>
        </button>
      </div>

      {cameraActive && (
        <div className="scanner-video-wrap">
          <video ref={videoRef} className="scanner-video" muted playsInline />
        </div>
      )}

      {cameraNotice && <p className="muted">{cameraNotice}</p>}

      <div className="two-col-grid">
        <form className="inline-form" onSubmit={handleBarcodeSubmit}>
          <input
            type="text"
            inputMode="numeric"
            className="text-input"
            placeholder={t('scanner.barcodePlaceholder')}
            value={barcode}
            onChange={(event) => setBarcode(event.target.value)}
          />
          <button type="submit" className="button button--secondary" disabled={searching}>
            {t('scanner.lookupButton')}
          </button>
        </form>

        <form className="inline-form" onSubmit={handleSearchSubmit}>
          <input
            type="text"
            className="text-input"
            placeholder={t('scanner.searchPlaceholder')}
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
          <button type="submit" className="button button--secondary" disabled={searching}>
            <Search size={16} aria-hidden="true" />
            <span>{t('scanner.searchButton')}</span>
          </button>
        </form>
      </div>

      {searching && <p className="muted">{t('scanner.searching')}</p>}
      {errorText && <p className="form-error">{errorText}</p>}
      {notFound && <p className="muted">{t('scanner.notFound')}</p>}

      {results.length > 0 && (
        <div className="form-stack">
          <label className="form-field" style={{ maxWidth: 160 }}>
            <span className="field-label">{t('scanner.servingsLabel')}</span>
            <input
              type="number"
              min={0.25}
              max={20}
              step="0.25"
              className="text-input"
              value={multiplier}
              onChange={(event) => setMultiplier(event.target.value)}
            />
          </label>

          <div className="history-list">
            {results.map((item, idx) => (
              <div key={`${item.barcode ?? item.name}-${idx}`} className="history-item">
                <div className="history-item__body">
                  <strong>
                    {item.name}
                    {item.brand ? ` (${item.brand})` : ''}
                  </strong>
                  <span className="muted history-item__meta">
                    <span>{t('scanner.per100g', { serving: item.servingLabel })}</span>
                    <span>{Math.round(item.calories * parsedMultiplier)} kcal</span>
                    <span>
                      {t('nutrition.summaryCarbs')}:{' '}
                      <strong>{Math.round(item.carbs_g * parsedMultiplier * 10) / 10} g</strong>
                    </span>
                    <span>
                      {t('nutrition.summaryProtein')}:{' '}
                      {Math.round(item.protein_g * parsedMultiplier * 10) / 10} g
                    </span>
                    <span>
                      {t('nutrition.summaryFat')}:{' '}
                      {Math.round(item.fat_g * parsedMultiplier * 10) / 10} g
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  className="button button--primary"
                  disabled={disabled}
                  onClick={() => onAddFood(item, parsedMultiplier)}
                >
                  <Plus size={16} aria-hidden="true" />
                  <span>{t('scanner.addScanned')}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
