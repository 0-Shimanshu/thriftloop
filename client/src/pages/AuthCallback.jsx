import { ShieldCheck, Sparkles } from 'lucide-react';
import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import supabase from '../lib/supabaseClient';

const AuthCallback = () => {
  const navigate = useNavigate();
  const { syncProfile } = useAuth();
  const completed = useRef(false);

  useEffect(() => {
    const completeSignIn = async () => {
      if (completed.current) return;
      completed.current = true;
      try {
        const params = new URLSearchParams(window.location.search);
        const oauthError = params.get('error_description') || params.get('error');
        if (oauthError) throw new Error(oauthError);

        const code = params.get('code');
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }
        await syncProfile();
        const nextPath = window.localStorage.getItem('thriftloop_oauth_next') || '/';
        window.localStorage.removeItem('thriftloop_oauth_next');
        navigate(nextPath, { replace: true });
      } catch (error) {
        toast.error(error.message || 'Could not complete sign in');
        navigate('/login', { replace: true });
      }
    };

    completeSignIn();
  }, [navigate, syncProfile]);

  return (
    <main className="auth-page auth-callback-page">
      <section className="auth-callback-panel">
        <div>
          <div className="auth-brand-lockup">
            <span className="brand-mark">TL</span>
            <strong>ThriftLoop</strong>
          </div>
          <h1>Finishing sign in</h1>
          <p>Setting up your ThriftLoop profile, trust context, saved rack, and protected order access.</p>
        </div>
        <div className="callback-progress-card" aria-hidden="true">
          <span><Sparkles size={17} /> OAuth verified</span>
          <span><ShieldCheck size={17} /> Profile synced</span>
          <div className="callback-loader">
            <i />
            <i />
            <i />
          </div>
        </div>
      </section>
    </main>
  );
};

export default AuthCallback;
