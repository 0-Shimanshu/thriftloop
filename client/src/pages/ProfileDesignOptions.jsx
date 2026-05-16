import { Camera, CheckCircle2, Leaf, MapPin, PackageCheck, Save, ShieldCheck, Sparkles, Store, Truck, UserRound } from 'lucide-react';
import { useState } from 'react';

const options = [
  ['editorial', 'Option 1', 'Editorial profile'],
  ['ledger', 'Option 2', 'Account ledger'],
  ['studio', 'Option 3', 'Wardrobe studio']
];

const profile = {
  name: 'Yash Sharma',
  email: 'yash@example.com',
  locality: 'Ahmedabad',
  bio: 'Pre-loved wardrobe curator focused on denim, outerwear, rental looks, and documented condition proof.',
  score: '4.6',
  handoffs: '18'
};

const photos = [
  'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=800&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=800&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=800&auto=format&fit=crop'
];

const Row = ({ label, value }) => (
  <div className="open-profile-row">
    <span>{label}</span>
    <strong>{value}</strong>
  </div>
);

const EditorialProfile = () => (
  <article className="open-profile-concept editorial-profile">
    <section className="open-profile-hero">
      <div className="open-profile-portrait">
        <img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=500&auto=format&fit=crop" alt={profile.name} />
        <button type="button"><Camera size={16} /> Change photo</button>
      </div>
      <div className="open-profile-copy">
        <span>Verified seller profile</span>
        <h1>{profile.name}</h1>
        <p>{profile.bio}</p>
        <div className="open-profile-stats">
          <div><strong>{profile.score}</strong><span>Trust score</span></div>
          <div><strong>{profile.handoffs}</strong><span>Handoffs</span></div>
          <div><strong>42kg</strong><span>CO2 saved</span></div>
        </div>
      </div>
    </section>

    <section className="editorial-profile-body">
      <div className="open-profile-lines">
        <h2>Public details</h2>
        <Row label="Display name" value={profile.name} />
        <Row label="Locality" value={profile.locality} />
        <Row label="Email" value={profile.email} />
        <Row label="Sign-in" value="Google OAuth" />
        <button type="button"><Save size={16} /> Save public profile</button>
      </div>

      <div className="open-profile-media-run">
        <span>Try-on photo library</span>
        <div>
          {photos.map((photo) => <img key={photo} src={photo} alt="Try-on reference" />)}
        </div>
      </div>
    </section>
  </article>
);

const LedgerProfile = () => (
  <article className="open-profile-concept ledger-profile">
    <section className="ledger-topline">
      <div>
        <span>Account profile</span>
        <h1>Everything important, arranged like a clean ledger.</h1>
      </div>
      <button type="button">View storefront</button>
    </section>

    <section className="ledger-profile-band">
      <img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=500&auto=format&fit=crop" alt={profile.name} />
      <div>
        <h2>{profile.name}</h2>
        <p>{profile.bio}</p>
      </div>
      <strong>{profile.score}</strong>
    </section>

    <section className="ledger-columns">
      <div>
        <h3>Identity</h3>
        <Row label="Email" value={profile.email} />
        <Row label="Locality" value={profile.locality} />
        <Row label="Verification" value="Email and seller verified" />
      </div>
      <div>
        <h3>Delivery</h3>
        <Row label="Receiver" value="Yash Sharma" />
        <Row label="City" value="Ahmedabad" />
        <Row label="Pincode" value="380001" />
      </div>
      <div>
        <h3>Preferences</h3>
        <Row label="Categories" value="Outerwear, Tops" />
        <Row label="Sizes" value="M, L" />
        <Row label="Style" value="Vintage, Streetwear" />
      </div>
    </section>
  </article>
);

const StudioProfile = () => (
  <article className="open-profile-concept studio-profile">
    <section className="studio-profile-left">
      <span>Wardrobe studio</span>
      <h1>Profile settings without the dashboard clutter.</h1>
      <p>Use an open studio layout: a large visual rack, one clean editor, and narrow proof rails instead of repeated cards.</p>
      <div className="studio-action-line">
        <button type="button"><Store size={16} /> Storefront</button>
        <button type="button"><Sparkles size={16} /> Try-on photos</button>
      </div>
    </section>

    <section className="studio-profile-rack">
      {photos.map((photo, index) => (
        <img key={photo} className={`studio-shot shot-${index}`} src={photo} alt="Wardrobe item" />
      ))}
    </section>

    <section className="studio-profile-editor">
      <div className="studio-avatar-row">
        <img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=500&auto=format&fit=crop" alt={profile.name} />
        <div>
          <h2>{profile.name}</h2>
          <span>{profile.score} trust score</span>
        </div>
      </div>
      {[
        [UserRound, 'Profile', 'Name, bio, locality'],
        [Truck, 'Delivery', 'Saved address'],
        [ShieldCheck, 'Trust', 'Verified account'],
        [Leaf, 'Impact', 'CO2 and water saved'],
        [PackageCheck, 'Listings', 'Proof-ready seller tools']
      ].map(([Icon, title, copy]) => (
        <button key={title} type="button" className="studio-editor-row">
          <Icon size={18} />
          <span><strong>{title}</strong><small>{copy}</small></span>
          <CheckCircle2 size={17} />
        </button>
      ))}
    </section>
  </article>
);

const ProfileDesignOptions = () => {
  const [active, setActive] = useState('editorial');

  return (
    <main className="profile-design-options-page profile-design-options-open">
      <section className="profile-options-intro open-options-intro">
        <div>
          <span>Profile redesign preview</span>
          <h1>Less boxed, more like a real marketplace profile.</h1>
          <p>These options use open sections, dividing lines, image-led rhythm, and fewer heavy cards.</p>
        </div>
        <div className="profile-option-switcher open-option-switcher">
          {options.map(([key, label, name]) => (
            <button key={key} className={active === key ? 'selected' : ''} type="button" onClick={() => setActive(key)}>
              <span>{label}</span>
              <strong>{name}</strong>
            </button>
          ))}
        </div>
      </section>

      <section className="profile-concept-stage open-concept-stage">
        {active === 'editorial' && <EditorialProfile />}
        {active === 'ledger' && <LedgerProfile />}
        {active === 'studio' && <StudioProfile />}
      </section>
    </main>
  );
};

export default ProfileDesignOptions;
