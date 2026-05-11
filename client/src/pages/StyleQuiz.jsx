import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { CATEGORIES, SIZES } from '../utils/constants';

const StyleQuiz = () => {
  const navigate = useNavigate();
  const { fetchProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [prefs, setPrefs] = useState({ categories: [], sizes: [], styles: [] });
  const [busy, setBusy] = useState(false);

  const toggle = (key, value) => {
    setPrefs((current) => ({
      ...current,
      [key]: current[key].includes(value) ? current[key].filter((item) => item !== value) : [...current[key], value]
    }));
  };

  const save = async () => {
    setBusy(true);
    try {
      await api.put('/api/auth/profile', { style_prefs: prefs });
      await fetchProfile();
      toast.success('Style preferences saved');
      navigate('/');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not save style preferences');
    } finally {
      setBusy(false);
    }
  };

  const skip = async () => {
    try {
      await fetchProfile();
    } finally {
      navigate('/');
    }
  };

  const selectedCount = prefs.categories.length + prefs.sizes.length + prefs.styles.length;
  const steps = [
    {
      key: 'categories',
      label: 'Categories',
      title: 'What should appear first?',
      copy: 'Choose the racks you browse most often. The marketplace stays open, but these get priority.',
      options: CATEGORIES
    },
    {
      key: 'sizes',
      label: 'Sizes',
      title: 'Which sizes should we surface?',
      copy: 'Pick every size you usually search for, including one-size accessories if you want them mixed in.',
      options: SIZES
    },
    {
      key: 'styles',
      label: 'Vibe',
      title: 'What is your wardrobe mood?',
      copy: 'These moods help reorder the rack without hiding unexpected finds.',
      options: ['minimal', 'vintage', 'streetwear', 'ethnic', 'formal', 'casual']
    }
  ];
  const current = steps[step];

  return (
    <main className="style-quiz-page quiz-page">
      <section className="quiz-shell">
        <aside className="quiz-story-card">
          <Sparkles size={22} />
          <h1>Shape your first rack</h1>
          <p>ThriftLoop will put closer matches near the top while still keeping the full marketplace discoverable.</p>
          <div className="quiz-summary-card">
            <CheckCircle2 size={18} />
            <span>{selectedCount} preference{selectedCount === 1 ? '' : 's'} selected</span>
          </div>
          <div className="quiz-step-list">
            {steps.map((item, index) => (
              <button key={item.key} type="button" className={index === step ? 'selected' : index < step ? 'complete' : ''} onClick={() => setStep(index)}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <strong>{item.label}</strong>
              </button>
            ))}
          </div>
        </aside>

        <section className="form-panel quiz-panel">
          <div className="quiz-progress">
            <span>Step {step + 1} of {steps.length}</span>
            <div><i style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
          </div>
          <section className="quiz-choice-section focused">
            <div>
              <span>{current.label}</span>
              <h2>{current.title}</h2>
              <p>{current.copy}</p>
            </div>
            <div className="mode-toggle wrap">
              {current.options.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={prefs[current.key].includes(item) ? 'selected' : ''}
                  onClick={() => toggle(current.key, item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>
          <div className="form-actions quiz-actions">
            <button className="secondary-button" type="button" disabled={step === 0} onClick={() => setStep((value) => Math.max(0, value - 1))}>
              <ArrowLeft size={16} /> Back
            </button>
            {step < steps.length - 1 ? (
              <button className="primary-button" type="button" onClick={() => setStep((value) => Math.min(steps.length - 1, value + 1))}>
                Continue <ArrowRight size={16} />
              </button>
            ) : (
              <button className="primary-button" type="button" disabled={busy} onClick={save}>{busy ? 'Saving...' : 'Save preferences'}</button>
            )}
            <button className="text-button" type="button" disabled={busy} onClick={skip}>Skip for now</button>
          </div>
          <div className="quiz-preview-card">
            <strong>Your rack priority</strong>
            <p>{selectedCount ? [...prefs.categories, ...prefs.sizes, ...prefs.styles].join(' / ') : 'Choose a few preferences to personalize the first browse view.'}</p>
          </div>
        </section>
      </section>
    </main>
  );
};

export default StyleQuiz;
