import { useState, useRef, useEffect } from 'react';
import type { CSSProperties, FormEvent, MouseEvent } from 'react';
import type QRCodeStyling from 'qr-code-styling';
import { useTheme } from '../theme';
import { useToast } from '../components/Toast';
import ExpirySelector from '../components/ExpirySelector';
import { useApi, useBackend } from '../backend';
import { hostOf } from '../origin';
import type { ExpiresIn } from '../../../src/shared/types';
import { QR_MAX_CHARS, asciiUrl, normalizeUrl } from '../../../src/shared/url';
import qrIconUrl from '../assets/icon-QR.png';

interface Result {
  shortenedUrl: string | null;
  originalUrl: string;
  isOriginalQR: boolean;
  isRandom: boolean;
}

export default function Home() {
  const [url, setUrl] = useState('');
  const [tabUrl, setTabUrl] = useState<string | null>(null);
  const [keyword, setKeyword] = useState('');
  const [expiresIn, setExpiresIn] = useState<ExpiresIn>('7d');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const { dark } = useTheme();
  const { backend } = useBackend();
  const api = useApi();
  const toast = useToast();
  const urlInputRef = useRef<HTMLInputElement>(null);
  const qrRef = useRef<HTMLDivElement>(null);
  const qrInstance = useRef<QRCodeStyling | null>(null);

  // Start from the page the user is on (activeTab grants its URL when the
  // popup opens) — that's what the toolbar button is for.
  useEffect(() => {
    let cancelled = false;
    chrome.tabs.query({ active: true, currentWindow: true })
      .then(([tab]) => {
        if (cancelled || !tab?.url || !/^https?:\/\//i.test(tab.url)) return;
        setTabUrl(tab.url);
        setUrl((prev) => prev || tab.url!);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Pre-select the pre-filled URL so pasting a different one replaces it.
  useEffect(() => {
    if (tabUrl) urlInputRef.current?.select();
  }, [tabUrl]);

  // Generate QR whenever result changes
  useEffect(() => {
    if (!result || !qrRef.current) return;
    let cancelled = false;

    (async () => {
      const QRCodeStyling = (await import('qr-code-styling')).default;
      if (cancelled || !qrRef.current) return;

      const qrData = result.shortenedUrl || result.originalUrl;
      const dotColor = getComputedStyle(document.documentElement).getPropertyValue('--qr-dot').trim();
      const bgColor = getComputedStyle(document.documentElement).getPropertyValue('--qr-bg').trim();

      qrInstance.current = new QRCodeStyling({
        width: 400,
        height: 400,
        data: asciiUrl(qrData) ?? qrData, // the library garbles non-ASCII characters
        type: 'canvas',
        image: qrIconUrl,
        dotsOptions: { color: dotColor, type: 'rounded' },
        backgroundOptions: { color: bgColor },
        imageOptions: { crossOrigin: 'anonymous', margin: 3, imageSize: 0.4, hideBackgroundDots: true },
      });

      qrRef.current.innerHTML = '';
      qrInstance.current.append(qrRef.current);
    })().catch((err) => {
      if (cancelled) return;
      qrRef.current?.replaceChildren(); // don't leave the previous link's QR beside this one
      toast.error("Couldn't draw the QR code");
      console.error(err);
    });

    return () => { cancelled = true; };
  }, [result, dark, toast]);

  // Chrome caps a popup at 800×600, too short for the form and a QR stacked.
  // Widen it instead and put the result beside the form (see .wide in popup.css);
  // Chrome resizes the popup to follow the body.
  useEffect(() => {
    document.body.classList.toggle('wide', result !== null);
    return () => document.body.classList.remove('wide');
  }, [result]);

  async function shorten(randomString: boolean) {
    const trimmed = url.trim();
    if (!trimmed) return;
    if (trimmed.includes(' ')) {
      toast.error('URL must not contain spaces');
      return;
    }
    const kw = randomString ? '' : keyword.trim();
    if (kw && /[^a-zA-Z0-9]/.test(kw)) {
      toast.error('Custom keyword can only contain letters and numbers');
      return;
    }

    setLoading(true);
    try {
      const res = await api.createRecord(trimmed, kw, expiresIn, randomString);
      if (!res.ok) {
        toast.error(res.data.message || 'Failed to create link');
        return;
      }
      const shortened = `${backend}/${res.data.data.shortened_key}`;
      const origForDisplay = normalizeUrl(trimmed) ?? trimmed;
      setResult({ shortenedUrl: shortened, originalUrl: origForDisplay, isOriginalQR: false, isRandom: randomString });
      setUrl('');
      setKeyword('');
      toast.success('Link created!');
    } catch (err) {
      toast.error(`Couldn't reach ${hostOf(backend)}. Check Settings.`);
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  function handleShorten(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void shorten(false);
  }

  function handleOriginalQR(e: MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) return;
    if (trimmed.includes(' ')) {
      toast.error('URL must not contain spaces');
      return;
    }
    const origUrl = normalizeUrl(trimmed);
    if (!origUrl) {
      toast.error('That is not a valid http(s) URL');
      return;
    }
    if ((asciiUrl(origUrl) ?? origUrl).length > QR_MAX_CHARS) {
      toast.error('This URL is too long for a QR code');
      return;
    }
    setResult({ shortenedUrl: null, originalUrl: origUrl, isOriginalQR: true, isRandom: false });
    setUrl('');
    toast.success('QR code generated!');
  }

  async function handleCopy() {
    if (!result) return;
    try {
      // Extension pages are a secure context, so unlike the web app (which may be
      // served over plain HTTP) there's no need for an execCommand fallback.
      await navigator.clipboard.writeText(result.shortenedUrl || result.originalUrl);
      toast.success('Copied to clipboard!');
    } catch {
      toast.error('Copy failed. Please copy manually.');
    }
  }

  return (
    <div className="page home">
      {/* URL Input Card */}
      <div className="card animate-fade-in-up">
        <form onSubmit={handleShorten}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label className="input-label" htmlFor="url-input">
                {url && url === tabUrl ? 'Current page' : 'Paste your URL'}
              </label>
              <input
                id="url-input"
                ref={urlInputRef}
                className="input-field"
                type="text"
                placeholder="https://example.com/very-long-url..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                autoFocus
                spellCheck={false}
              />
            </div>

            <div>
              <label className="input-label" htmlFor="keyword-input">Custom keyword (optional)</label>
              <input
                id="keyword-input"
                className="input-field"
                type="text"
                placeholder="mycustomword"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                spellCheck={false}
              />
            </div>

            <ExpirySelector value={expiresIn} onChange={setExpiresIn} />

            <div style={buttonColumnStyle}>
              <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%' }}>
                {loading ? <span className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> : (
                  <>
                    <svg width="18" height="18" viewBox="0 -960 960 960" fill="currentColor">
                      <path d="M440-280H280q-83 0-141.5-58.5T80-480q0-83 58.5-141.5T280-680h160v80H280q-50 0-85 35t-35 85q0 50 35 85t85 35h160v80ZM320-440v-80h320v80H320Zm200 160v-80h160q50 0 85-35t35-85q0-50-35-85t-85-35H520v-80h160q83 0 141.5 58.5T880-480q0 83-58.5 141.5T680-280H520Z" />
                    </svg>
                    Shorten
                  </>
                )}
              </button>
              <div style={secondaryRowStyle}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={loading}
                  onClick={() => void shorten(true)}
                  title="Shorten with random string"
                  style={{ flex: 1 }}
                >
                  <svg width="18" height="18" viewBox="0 -960 960 960" fill="currentColor">
                    <path d="M560-160v-80h104L537-367l57-57 126 126v-102h80v240H560Zm-344 0-56-56 504-504H560v-80h240v240h-80v-104L216-160Zm151-377L160-744l56-56 207 207-56 56Z" />
                  </svg>
                  Random string
                </button>
                <button type="button" className="btn btn-secondary" onClick={handleOriginalQR} style={{ flex: 1 }}>
                  <svg width="18" height="18" viewBox="0 -960 960 960" fill="currentColor">
                    <path d="M120-520v-320h320v320H120Zm80-80h160v-160H200v160Zm-80 480v-320h320v320H120Zm80-80h160v-160H200v160Zm320-320v-320h320v320H520Zm80-80h160v-160H600v160ZM760-120v-80h80v80h-80Zm-240-160v-80h80v80h-80Zm80 80v-80h80v80h-80Zm-80 80v-80h80v80h-80Zm80 0v-80h80v80h-80Zm80-80v-80h80v80h-80Zm0-160v-80h80v80h-80Zm80 80v-80h80v80h-80Z" />
                  </svg>
                  QR Only
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* Result Card */}
      {result && (
        <div className="card animate-scale-in result-card" style={{ textAlign: 'center' }}>
          {/* Non-ASCII warning */}
          {/[^\x00-\x7F]/.test(result.originalUrl) && (
            <div style={warningBoxStyle} className="animate-fade-in">
              <span className="warning-text">Your URL contains non-ASCII characters. Please verify it!</span>
            </div>
          )}

          {/* Original URL */}
          <a
            href={result.originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="url-text result-orig"
            title={result.originalUrl}
          >
            {result.originalUrl}
          </a>

          {/* Arrow */}
          {result.shortenedUrl && (
            <div className="animate-bounce-in" style={{ margin: '0 0 6px', color: 'var(--text-muted)' }}>
              <svg width="24" height="24" viewBox="0 -960 960 960" fill="currentColor">
                <path d="M480-200 240-440l56-56 184 183 184-183 56 56-240 240Zm0-240L240-680l56-56 184 183 184-183 56 56-240 240Z" />
              </svg>
            </div>
          )}

          {/* Shortened URL + Copy */}
          {result.shortenedUrl && (
            <div style={resultRowStyle} className="animate-fade-in-up delay-2">
              <button
                onClick={handleCopy}
                className="btn btn-primary btn-icon"
                title="Copy to clipboard"
                aria-label="Copy to clipboard"
              >
                <svg width="18" height="18" viewBox="0 -960 960 960" fill="currentColor">
                  <path d="M360-240q-33 0-56.5-23.5T280-320v-480q0-33 23.5-56.5T360-880h360q33 0 56.5 23.5T800-800v480q0 33-23.5 56.5T720-240H360Zm0-80h360v-480H360v480ZM200-80q-33 0-56.5-23.5T120-160v-560h80v560h440v80H200Z" />
                </svg>
              </button>
              <a
                href={result.shortenedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="url-big result-short"
              >
                {result.shortenedUrl.slice(0, result.shortenedUrl.lastIndexOf('/') + 1)}
                <code className="key-chip">{result.shortenedUrl.slice(result.shortenedUrl.lastIndexOf('/') + 1)}</code>
              </a>
            </div>
          )}
          {result.isRandom && (
            <div style={{ color: 'var(--text-muted)', fontSize: 12, margin: '-6px 0 10px' }}>all lowercase</div>
          )}

          {/* QR code */}
          <div
            ref={qrRef}
            className="qr-container animate-bounce-in delay-3"
            style={qrContainerStyle}
          />
        </div>
      )}
    </div>
  );
}

const buttonColumnStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
};

const secondaryRowStyle: CSSProperties = {
  display: 'flex',
  gap: 10,
};

const warningBoxStyle: CSSProperties = {
  background: 'var(--amber-soft)',
  border: '1.5px solid var(--amber)',
  borderRadius: 'var(--radius-sm)',
  padding: '6px 12px',
  marginBottom: 10,
  fontSize: '0.8rem',
  textAlign: 'center',
};

const resultRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 12,
  marginBottom: 14,
};

const qrContainerStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'center',
  margin: '4px auto 0',
  width: '100%',
  maxWidth: 220,
  overflow: 'hidden',
};
