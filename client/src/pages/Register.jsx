import { Camera, Lock, Mail, MapPin, ShieldCheck, ShoppingBag, User } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LOCALITIES } from '../utils/constants';

const Register = () => {
  const { register, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', locality: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await register(form);
      navigate('/style-quiz');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  const googleRegister = async () => {
    setBusy(true);
    try {
      await signInWithGoogle('/style-quiz');
    } catch (error) {
      toast.error(error.message || 'Google sign up is not configured yet');
      setBusy(false);
    }
  };

  return (
    <main className="auth-page auth-split-page">
      <section className="auth-editorial-panel">
        <div>
          <span className="brand-mark">TL</span>
          <h1>Build your circular wardrobe.</h1>
          <p>Create a profile once, then buy, rent, swap, list, save, and resolve every handoff inside one account.</p>
        </div>
        <div className="auth-preview-stack" aria-hidden="true">
          <article>
            <ShoppingBag size={18} />
            <strong>List with proof</strong>
            <span>Front, back, and detail photos keep trust visible</span>
          </article>
          <article>
            <Camera size={18} />
            <strong>Save body photos</strong>
            <span>Reuse them in virtual try-on sessions</span>
          </article>
          <article>
            <ShieldCheck size={18} />
            <strong>Protected orders</strong>
            <span>Escrow, disputes, and returns stay tracked</span>
          </article>
        </div>
      </section>
      <form className="auth-panel focused-auth-panel" onSubmit={submit}>
        <div className="auth-brand-lockup">
          <span className="brand-mark">TL</span>
          <strong>ThriftLoop</strong>
        </div>
        <div className="auth-heading-block">
          <h1>Create account</h1>
          <p>Start buying, renting, swapping, and listing with protected handoffs.</p>
        </div>
        <button className="secondary-button oauth-button" type="button" onClick={googleRegister} disabled={busy}>
          <span className="google-mark" aria-hidden="true">G</span> Continue with Google
        </button>
        <div className="auth-divider"><span>or create with email</span></div>
        <label><User size={17} /><input autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Full name" required /></label>
        <label><Mail size={17} /><input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="Email" required /></label>
        <label><Lock size={17} /><input type="password" autoComplete="new-password" minLength="8" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Password, 8+ characters" required /></label>
        <label><MapPin size={17} /><select value={form.locality} onChange={(event) => setForm({ ...form, locality: event.target.value })}><option value="">Choose city</option>{LOCALITIES.map((city) => <option key={city}>{city}</option>)}</select></label>
        <button className="primary-button" disabled={busy}>{busy ? 'Creating...' : 'Create account'}</button>
        <p>Already joined? <Link to="/login">Log in</Link></p>
      </form>
    </main>
  );
};

export default Register;
