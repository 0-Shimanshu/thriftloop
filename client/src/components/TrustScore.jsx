import { Star } from 'lucide-react';

const TrustScore = ({ score = 0 }) => {
  const value = Math.max(0, Math.min(5, Number(score || 0)));
  return (
    <span className="trust-score" title={`Trust score ${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((item) => (
        <Star
          key={item}
          className={item <= Math.round(value) ? 'star-filled' : 'star-empty'}
          size={14}
          fill={item <= Math.round(value) ? 'currentColor' : 'none'}
        />
      ))}
      <span>{value.toFixed(1)}</span>
    </span>
  );
};

export default TrustScore;
