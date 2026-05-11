import { Repeat2, Shirt, ShoppingBag, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import ConditionBadge from './ConditionBadge';
import TrustScore from './TrustScore';
import WishlistButton from './WishlistButton';
import { formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const modeMeta = {
  buy: [ShoppingBag, 'Buy'],
  rental: [Truck, 'Rent'],
  swap: [Repeat2, 'Swap']
};

const ListingCard = ({ listing, onWishlistChange }) => {
  const seller = listing.seller || listing.users || {};
  const modes = (listing.available_for || ['buy']).filter((mode) => modeMeta[mode]);
  const hasFlashPrice = listing.flash_sale_price && Number(listing.flash_sale_price) < Number(listing.price);
  const locality = listing.locality || seller.locality || 'Nearby';

  return (
    <article className="listing-card">
      <div className="listing-media-wrap">
        <Link to={`/listing/${listing.id}`} className="listing-media">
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
            <strong>{formatMoney(listing.flash_sale_price || listing.price)}</strong>
            {hasFlashPrice && <span className="old-price">{formatMoney(listing.price)}</span>}
          </div>
          <ConditionBadge condition={listing.condition} suggestion={listing.condition_suggestion} compact />
        </div>
        <Link to={`/listing/${listing.id}`} className="listing-title">{listing.title}</Link>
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
