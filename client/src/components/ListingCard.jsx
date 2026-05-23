import { Repeat2, Shirt, ShoppingBag, Truck, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import ConditionBadge from './ConditionBadge';
import TrustScore from './TrustScore';
import WishlistButton from './WishlistButton';
import { genderTargetLabel, getListingPriceDisplay } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const modeMeta = {
  buy: [ShoppingBag, 'Buy'],
  rental: [Truck, 'Rent'],
  swap: [Repeat2, 'Swap']
};

const ListingCard = ({ listing, onWishlistChange, preferredMode = null }) => {
  const seller = listing.seller || listing.users || {};
  const modes = (listing.available_for || ['buy']).filter((mode) => modeMeta[mode]);
  const cardMode = preferredMode && modes.includes(preferredMode) ? preferredMode : null;
  const listingHref = `/listing/${listing.id}${cardMode ? `?mode=${cardMode}` : ''}`;
  const priceDisplay = getListingPriceDisplay(listing, cardMode);
  const locality = listing.locality || seller.locality || 'Nearby';

  return (
    <article className="listing-card">
      <div className="listing-media-wrap">
        <Link to={listingHref} className="listing-media">
          <img src={listing.images?.[0] || undefined} alt={listing.title} loading="lazy" onError={(event) => applyImageFallback(event, listing.title)} />
          <div className="listing-modes">
            {modes.map((mode) => {
              const [Icon, label] = modeMeta[mode];
              return <span key={mode} className={`mode-badge mode-${mode}`}><Icon size={12} /> {label}</span>;
            })}
          </div>
          {listing.status !== 'active' && <div className="listing-lock">{listing.status}</div>}
        </Link>
        <div className="listing-save">
          <WishlistButton
            listingId={listing.id}
            ownerId={listing.seller_id}
            initialSaved={listing.saved}
            onChange={(saved) => onWishlistChange?.(listing.id, saved)}
          />
        </div>
      </div>

      <div className="listing-body">
        <div className="listing-price-row">
          <div>
            <strong>
              {priceDisplay.primary}
              {priceDisplay.suffix && <span className="price-suffix">{priceDisplay.suffix}</span>}
            </strong>
            {priceDisplay.oldPrice && <span className="old-price">{priceDisplay.oldPrice}</span>}
            {priceDisplay.secondary && <span className="listing-price-note">{priceDisplay.secondary}</span>}
          </div>
          <ConditionBadge condition={listing.condition} suggestion={listing.condition_suggestion} compact />
        </div>
        <Link to={listingHref} className="listing-title">{listing.title}</Link>
        <span className="listing-audience-line"><UsersRound size={13} /> {genderTargetLabel(listing.gender_target)}</span>
        <div className="listing-meta listing-proof-meta">
          <span><Shirt size={13} /> {listing.size}</span>
          <span>{locality}</span>
          {seller.trust_score !== undefined && <TrustScore score={seller.trust_score} />}
        </div>
      </div>
    </article>
  );
};

export default ListingCard;
