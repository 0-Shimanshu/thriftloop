import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

const WishlistButton = ({
  listingId,
  ownerId,
  initialSaved = false,
  onChange,
  className = 'icon-ghost',
  showLabel = false,
  disabled = false
}) => {
  const navigate = useNavigate();
  const { user, profile, loading } = useAuth();
  const [saved, setSaved] = useState(Boolean(initialSaved));
  const [busy, setBusy] = useState(false);
  const isOwner = Boolean((profile?.id || user?.id) && ownerId === (profile?.id || user?.id));

  useEffect(() => {
    setSaved(Boolean(initialSaved));
  }, [initialSaved, listingId]);

  useEffect(() => {
    if (!user || !listingId || isOwner) return;
    let alive = true;
    api.get(`/api/wishlist/check/${listingId}`)
      .then(({ data }) => {
        if (alive) setSaved(Boolean(data.saved));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isOwner, listingId, user]);

  const toggle = async () => {
    if (loading) {
      toast('Checking your session...');
      return;
    }
    if (!user) {
      toast.error('Log in to save listings');
      return navigate('/login');
    }
    if (isOwner) return toast.error('You cannot save your own listing');
    if (!listingId) return toast.error('Listing is still loading');
    setBusy(true);
    try {
      if (saved) {
        await api.delete(`/api/wishlist/${listingId}`);
        setSaved(false);
        onChange?.(false);
        toast.success('Removed from wishlist');
      } else {
        await api.post(`/api/wishlist/${listingId}`);
        setSaved(true);
        onChange?.(true);
        toast.success('Saved to wishlist');
      }
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not update wishlist');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      className={`${className} ${saved ? 'saved' : ''}`.trim()}
      type="button"
      disabled={disabled || busy}
      onClick={toggle}
      title={saved ? 'Remove from wishlist' : 'Save listing'}
      aria-pressed={saved}
      aria-busy={busy}
    >
      <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
      {showLabel && (busy ? 'Saving...' : saved ? 'Saved' : 'Save listing')}
    </button>
  );
};

export default WishlistButton;
