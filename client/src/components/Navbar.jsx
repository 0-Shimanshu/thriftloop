import { Bell, Heart, LogOut, Menu, MessageCircle, PackageCheck, Plus, ReceiptText, Settings, Shield, ShieldAlert, Store, UserRound, UsersRound, WalletCards } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

const initialsFor = (name = 'User') => name
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((part) => part[0]?.toUpperCase())
  .join('') || 'U';

const notificationTarget = (notification) => {
  const metadata = notification?.metadata || {};
  if (metadata.transaction_id) return `/order/${metadata.transaction_id}`;
  if (metadata.offer_id) return '/offers';
  if (metadata.rental_id) return '/orders';
  if (metadata.listing_id) return `/listing/${metadata.listing_id}`;
  return null;
};

const Navbar = () => {
  const { user, profile, signOut, isAdmin } = useAuth();
  const { unread, notifications, markAllRead } = useNotifications();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const accountLinks = [
    ['/account', 'Overview', UserRound],
    ['/account?tab=wishlist', 'Wishlist', Heart],
    ['/account?tab=wallet', 'Wallet', WalletCards],
    ['/chat', 'Messages', MessageCircle],
    ['/offers', 'Offers', ReceiptText],
    ['/orders', 'Orders', PackageCheck],
    ['/account?tab=settings', 'Settings', Settings]
  ];
  const adminLinks = [
    ['/admin', 'Command'],
    ['/admin?tab=disputes', 'Disputes'],
    ['/admin?tab=trust', 'Users'],
    ['/admin?tab=listings', 'Listings'],
    ['/admin?tab=noshow', 'No-shows'],
    ['/orders', 'Orders']
  ];
  const adminAccountLinks = [
    ['/admin', 'Command center', Shield],
    ['/admin?tab=disputes', 'Dispute queue', ShieldAlert],
    ['/admin?tab=trust', 'User trust', UsersRound],
    ['/orders', 'Orders ledger', PackageCheck],
    ['/account?tab=settings', 'Settings', Settings]
  ];

  const closeNav = () => {
    setOpen(false);
    setAccountOpen(false);
  };
  const isHome = location.pathname === '/';
  const openNotifications = () => {
    setAccountOpen(false);
    setDrawer(true);
    if (unread > 0) markAllRead();
  };
  const handleSignOut = () => {
    setAccountOpen(false);
    signOut();
  };

  return (
    <header className="app-header">
      <Link to="/" className="brand" onClick={closeNav}>
        <span className="brand-mark">TL</span>
        <span>ThriftLoop</span>
      </Link>

      <nav className={`main-nav ${open ? 'open' : ''}`}>
        {isAdmin ? (
          <div className="nav-group primary-nav-group admin-primary-nav">
            {adminLinks.map(([to, label]) => {
              const [path, query = ''] = to.split('?');
              const active = location.pathname === path && (!query || location.search === `?${query}`);
              return <Link key={to} to={to} className={active ? 'active' : ''} onClick={closeNav}>{label}</Link>;
            })}
          </div>
        ) : (
          <div className="nav-group primary-nav-group">
            <Link to="/" className={isHome ? 'active' : ''} onClick={closeNav}>Browse</Link>
            <Link to="/?mode=rental#marketplace" onClick={closeNav}>Rent</Link>
            <NavLink to="/swap" onClick={closeNav}>Swap</NavLink>
            <NavLink to="/try-on" onClick={closeNav}>Try-On</NavLink>
            {user ? (
              <NavLink to="/dashboard" onClick={closeNav}>Sell</NavLink>
            ) : (
              <Link to="/login" className="nav-login-required" onClick={closeNav}>Sell</Link>
            )}
          </div>
        )}
      </nav>

      <div className="header-actions">
        {user ? (
          <>
            {!isAdmin && <Link to="/create-listing" className="primary-button small"><Plus size={15} /> List</Link>}
            <button type="button" className="icon-button" onClick={openNotifications} title="Notifications">
              <Bell size={18} />
              {unread > 0 && <span className="unread-dot">{unread}</span>}
            </button>
            <div className="account-menu-wrap">
              <button
                type="button"
                className="avatar-link account-trigger"
                title={profile?.name || 'Account'}
                onClick={() => setAccountOpen((value) => !value)}
              >
                <span>{initialsFor(profile?.name)}</span>
              </button>
              {accountOpen && (
                <div className="account-menu-panel">
                  <div className="account-menu-head">
                    <strong>{profile?.name || 'Your account'}</strong>
                    <span>{profile?.email || 'Marketplace account'}</span>
                  </div>
                  {(isAdmin ? adminAccountLinks : accountLinks).map(([to, label, Icon]) => (
                    <Link key={to} to={to} onClick={closeNav}>
                      <Icon size={16} />
                      <span>{label}</span>
                    </Link>
                  ))}
                  {!isAdmin && <Link to="/dashboard" onClick={closeNav}>
                    <Store size={16} />
                    <span>Seller dashboard</span>
                  </Link>}
                  <button type="button" onClick={handleSignOut}>
                    <LogOut size={16} />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <Link to="/login" className="signin-link">Sign In</Link>
            <Link to="/register" className="primary-button small">Join</Link>
          </>
        )}
        <button type="button" className="icon-button menu-button" onClick={() => setOpen((value) => !value)}><Menu size={19} /></button>
      </div>

      {drawer && (
        <div className="drawer-backdrop" onClick={() => setDrawer(false)}>
          <aside className="notification-drawer" onClick={(event) => event.stopPropagation()}>
            <div className="drawer-header">
              <h2>Notifications</h2>
              <button type="button" className="secondary-button small" onClick={markAllRead}>Mark read</button>
            </div>
            {notifications.length === 0 ? (
              <p className="muted">No notifications yet.</p>
            ) : notifications.map((item) => {
              const target = notificationTarget(item);
              const className = `notification-item ${item.read ? '' : 'new'}`;
              const content = (
                <>
                  <strong>{item.title}</strong>
                  <p>{item.content}</p>
                </>
              );
              return target ? (
                <Link key={item.id} to={target} className={className} onClick={() => setDrawer(false)}>
                  {content}
                </Link>
              ) : (
                <div key={item.id} className={className}>
                  {content}
                </div>
              );
            })}
          </aside>
        </div>
      )}
    </header>
  );
};

export default Navbar;
