import { Filter, Search, X } from 'lucide-react';
import { CATEGORIES, CONDITIONS, GENDER_TARGETS, genderTargetLabel, SIZES } from '../utils/constants';

const SearchFilters = ({ filters, onChange, compact = false }) => {
  const update = (key, value) => onChange({ ...filters, [key]: value, page: 1 });
  const reset = () => onChange({
    q: '',
    category: '',
    size: '',
    condition: '',
    min_price: '',
    max_price: '',
    locality: '',
    available_for: '',
    gender_target: '',
    sort: 'created_at',
    page: 1
  });
  const active = Object.entries(filters).filter(([key, value]) => value && !['q', 'sort', 'page'].includes(key));

  return (
    <section className={`filter-panel ${compact ? 'compact-filter-panel' : ''}`}>
      {!compact && (
        <div className="search-row">
          <label className="search-box">
            <Search size={18} />
            <input value={filters.q || ''} onChange={(event) => update('q', event.target.value)} placeholder="Search denim, kurti, blazer..." />
          </label>
          <select value={filters.sort || 'created_at'} onChange={(event) => update('sort', event.target.value)}>
            <option value="created_at">Sort: Newest</option>
            <option value="price">Sort: Price low to high</option>
            <option value="views">Most viewed</option>
            <option value="saves">Most saved</option>
          </select>
        </div>
      )}

      <div className="filter-grid">
        {compact && (
          <label className="compact-search-box">
            <Search size={17} />
            <input value={filters.q || ''} onChange={(event) => update('q', event.target.value)} placeholder="Search title, description, city..." />
          </label>
        )}
        {compact ? (
          <select value={filters.sort || 'created_at'} onChange={(event) => update('sort', event.target.value)}>
            <option value="created_at">Sort: Newest</option>
            <option value="price">Sort: Price low to high</option>
            <option value="views">Most viewed</option>
            <option value="saves">Most saved</option>
          </select>
        ) : (
          <select value={filters.category || ''} onChange={(event) => update('category', event.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        )}
        <select value={filters.size || ''} onChange={(event) => update('size', event.target.value)}>
          <option value="">All sizes</option>
          {SIZES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select value={filters.condition || ''} onChange={(event) => update('condition', event.target.value)}>
          <option value="">Any condition</option>
          {CONDITIONS.map((item) => <option key={item} value={item}>Grade {item}</option>)}
        </select>
        <select value={filters.gender_target || ''} onChange={(event) => update('gender_target', event.target.value)}>
          <option value="">Men, women, unisex</option>
          {GENDER_TARGETS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        {!compact && (
          <select value={filters.available_for || ''} onChange={(event) => update('available_for', event.target.value)}>
            <option value="">Buy, swap, rent</option>
            <option value="buy">Buy</option>
            <option value="swap">Swap</option>
            <option value="rental">Rental</option>
          </select>
        )}
        <input type="number" min="0" value={filters.min_price || ''} onChange={(event) => update('min_price', event.target.value)} placeholder="Min price" />
        <input type="number" min="0" value={filters.max_price || ''} onChange={(event) => update('max_price', event.target.value)} placeholder="Max price" />
        {compact ? (
          <input value={filters.locality || ''} onChange={(event) => update('locality', event.target.value)} placeholder="City / locality" />
        ) : (
          <input value={filters.locality || ''} onChange={(event) => update('locality', event.target.value)} placeholder="Locality" />
        )}
        <button type="button" className="secondary-button" onClick={reset}><Filter size={16} /> Reset</button>
      </div>

      {!compact && active.length > 0 && (
        <div className="chip-row">
          {active.map(([key, value]) => (
            <button key={key} type="button" className="chip" onClick={() => update(key, '')}>
              {key.replace('_', ' ')}: {key === 'gender_target' ? genderTargetLabel(value) : value} <X size={13} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

export default SearchFilters;
