import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../backend';
import { useToast } from '../components/Toast';

export default function Logout() {
  const navigate = useNavigate();
  const toast = useToast();
  const api = useApi();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.logout();
        if (!cancelled) {
          if (res.ok) toast.success('Logged out');
          else toast.error('Logout failed');
          navigate('/');
        }
      } catch {
        if (!cancelled) {
          toast.error('Logout failed');
          navigate('/');
        }
      }
    })();
    return () => { cancelled = true; };
  }, [api, navigate, toast]);

  return (
    <div className="page" style={{ justifyContent: 'center', alignItems: 'center', minHeight: 360 }}>
      <div className="animate-fade-in" style={{ textAlign: 'center' }}>
        <div className="spinner" style={{ margin: '0 auto 16px', width: 32, height: 32 }} />
        <h2 style={{ color: 'var(--text-secondary)' }}>Logging out...</h2>
      </div>
    </div>
  );
}
