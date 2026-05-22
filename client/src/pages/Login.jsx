import { Lock, Mail, Repeat2, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Login = () => {
  const { login, signInWithGoogle, signInWithOtp } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await login(form);
      navigate('/');
    } catch {
      toast.error('Invalid email or password');
    } finally {
      setBusy(false);
    }
  };

  const googleLogin = async () => {
    setBusy(true);
    try {
      await signInWithGoogle('/');
    } catch (error) {
      toast.error(error.message || 'Google sign in is not configured yet');
      setBusy(false);
    }
  };

  const emailOtp = async () => {
    if (!form.email) return toast.error('Enter your email first');
    setOtpBusy(true);
    try {
      await signInWithOtp(form.email, '/');
      toast.success('Check your email for the sign-in link');
    } catch (error) {
      toast.error(error.message || 'Could not send sign-in link');
    } finally {
      setOtpBusy(false);
    }
  };

  return (
    <main className="auth-page auth-split-page">
      <section className="auth-editorial-panel">
        <div>
          <span className="brand-mark">TL</span>
          <h1>Refresh your wardrobe. Keep fashion in circulation.</h1>
          <p>Save pieces, try outfits virtually, and move through buy, rent, and swap with protected handoffs.</p>
        </div>
        <div className="auth-preview-stack" aria-hidden="true">
          <article>
            <ShieldCheck size={18} />
            <strong>Escrow held</strong>
            <span>Release after QR or delivery confirmation</span>
          </article>
          <article>
            <Sparkles size={18} />
            <strong>Try-on studio</strong>
            <span>Reuse saved photos before checkout</span>
          </article>
          <article>
            <Repeat2 size={18} />
            <strong>Swap ready</strong>
            <span>Value gap and deposit tracked</span>
          </article>
        </div>
      </section>
      <form className="auth-panel focused-auth-panel" onSubmit={submit}>
        <div className="auth-brand-lockup">
          <span className="brand-mark">TL</span>
          <strong>ThriftLoop</strong>
        </div>
        <div className="auth-heading-block">
          <h1>Sign in</h1>
          <p>Continue to your saved pieces, offers, orders, and try-on studio.</p>
        </div>
        <button className="secondary-button oauth-button" type="button" onClick={googleLogin} disabled={busy}>
          <span className="google-mark" aria-hidden="true">G</span> Continue with Google
        </button>
        <div className="auth-divider"><span>or use email</span></div>
        <label><Mail size={17} /><input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="Email" required /></label>
        <label><Lock size={17} /><input type="password" autoComplete="current-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Password" required /></label>
        <button className="primary-button" disabled={busy}>{busy ? 'Signing in...' : 'Log in'}</button>
        <button className="secondary-button" type="button" onClick={emailOtp} disabled={otpBusy}>
          <Send size={16} /> {otpBusy ? 'Sending...' : 'Email me a magic link'}
        </button>
        <p>New to ThriftLoop? <Link to="/register">Create an account</Link></p>
      </form>
    </main>
  );
};

export default Login;
