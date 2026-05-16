import { ArrowRight, Leaf, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

const SiteFooter = () => (
  <footer className="site-footer">
    <div className="footer-grid page-width">
      <section className="footer-brand">
        <Link to="/" className="brand">
          <span className="brand-mark">TL</span>
          <span>ThriftLoop</span>
        </Link>
        <p>Buy, swap, rent, and try on pre-loved fashion with escrow, trust scores, and dispute-safe handoffs.</p>
        <div className="footer-proof-row">
          <span><ShieldCheck size={15} /> Escrow protected</span>
          <span><Leaf size={15} /> Circular fashion</span>
          <span><Sparkles size={15} /> Virtual try-on</span>
        </div>
      </section>

      <nav aria-label="Marketplace footer links">
        <h4>Marketplace</h4>
        <Link to="/">Browse listings</Link>
        <Link to="/?mode=rental#marketplace">Rent pieces</Link>
        <Link to="/swap">Swap engine</Link>
        <Link to="/try-on">Virtual try-on</Link>
      </nav>

      <nav aria-label="Account footer links">
        <h4>Account</h4>
        <Link to="/saved">Saved items</Link>
        <Link to="/offers">Offers desk</Link>
        <Link to="/orders">Orders vault</Link>
        <Link to="/dashboard">Seller dashboard</Link>
      </nav>

      <section className="footer-cta">
        <h4>Start selling</h4>
        <p>List an item with condition proof, three photos, and buy/swap/rent modes.</p>
        <Link to="/create-listing" className="footer-action">
          List an item <ArrowRight size={16} />
        </Link>
      </section>
    </div>
    <div className="footer-bottom page-width">
      <span>ThriftLoop demo marketplace</span>
      <span>Escrow, rentals, swaps, try-on, chat, and dispute workflows.</span>
    </div>
  </footer>
);

export default SiteFooter;
