import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { searchRecord } from '../api';

export default function Redirect() {
  const { shortKey } = useParams<{ shortKey: string }>();
  const navigate = useNavigate();
  const [error, setError] = useState(false);

  // The Worker resolves known keys to a 307 before the SPA ever loads, so in
  // production this only runs for misses. It stays because `vite dev` has no
  // such resolver.
  useEffect(() => {
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      try {
        const res = await searchRecord(shortKey ?? '');
        if (cancelled) return;
        const url = res.data.data?.original_url;
        if (res.ok && url && /^https?:\/\//i.test(url)) {
          window.location.replace(url); // not href: Back would return here and redirect again
        } else {
          setError(true);
          timerId = setTimeout(() => navigate('/'), 2000);
        }
      } catch {
        if (!cancelled) {
          setError(true);
          timerId = setTimeout(() => navigate('/'), 2000);
        }
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, [shortKey, navigate]);

  return (
    <div className="page" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
      <div className="animate-fade-in" style={{ textAlign: 'center' }}>
        {error ? (
          <>
            <h2 style={{ color: 'var(--danger)', marginBottom: 8 }}>Link not found</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Redirecting to home...</p>
          </>
        ) : (
          <>
            <div className="spinner" style={{ margin: '0 auto 16px', width: 32, height: 32 }} />
            <h2 style={{ color: 'var(--text-secondary)' }}>Redirecting...</h2>
          </>
        )}
      </div>
    </div>
  );
}
