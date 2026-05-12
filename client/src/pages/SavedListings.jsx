import { Heart, ReceiptText, Search, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ListingCard from '../components/ListingCard';
import PageState from '../components/PageState';
import api from '../lib/api';
import { wishlistRowsToListings } from '../utils/wishlistView';

const SavedListings = () => {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const loadSaved = () => {
    setLoading(true);
    setLoadError('');
    api.get('/api/wishlist')
      .then(({ data }) => setListings(wishlistRowsToListings(data || [])))
      .catch(() => {
        setListings([]);
        setLoadError('Could not load your saved rack right now.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(loadSaved, []);

  const onWishlistChange = (listingId, saved) => {
    if (saved) return;
    setListings((current) => current.filter((listing) => listing.id !== listingId));
  };

  return (
    <main className="saved-page">
      <section className="subpage-hero saved-hero">
        <div className="page-shell subpage-hero-grid">
          <div>
            <h1>Saved rack</h1>
            <p>Keep pieces here while you compare condition, seller trust, rental dates, and offers.</p>
          </div>
          <span className="saved-count-pill"><Heart size={16} /> {listings.length} saved</span>
        </div>
      </section>

      <section className="page-shell">
        <div className="saved-action-strip">
          <Link to="/"><Search size={18} /><span>Browse</span><strong>Find new pieces</strong></Link>
          <Link to="/offers"><ReceiptText size={18} /><span>Offers</span><strong>Track negotiations</strong></Link>
          <Link to="/try-on"><Sparkles size={18} /><span>Try-on</span><strong>Preview saved looks</strong></Link>
        </div>

        {loading ? (
          <PageState compact loading title="Loading saved rack" copy="Collecting the pieces you marked for later." />
        ) : loadError ? (
          <PageState
            compact
            title="Saved rack unavailable"
            copy={loadError}
            action={<button className="secondary-button small" type="button" onClick={loadSaved}>Try again</button>}
          />
        ) : listings.length === 0 ? (
          <PageState
            title="No saved pieces yet"
            copy="Browse the marketplace and use the heart button to keep pieces here for comparing later."
            action={<Link className="primary-button small" to="/">Browse marketplace</Link>}
          />
        ) : (
          <div className="browse-listing-grid">
            {listings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} onWishlistChange={onWishlistChange} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
};

export default SavedListings;
