import { conditionLabel } from '../utils/constants';

const tone = {
  A: 'good',
  B: 'solid',
  C: 'warn',
  D: 'risk'
};

const ConditionBadge = ({ condition, suggestion, compact = false }) => (
  <span className="condition-badge-set">
    <span className={`badge condition ${tone[condition] || 'solid'}`}>
      Grade {condition} - {conditionLabel[condition] || 'Used'}
    </span>
    {suggestion && suggestion !== condition && (
      <span className={`badge condition-check ${tone[suggestion] || 'warn'}`}>
        {compact ? `Check: ${suggestion}` : `Condition check suggests Grade ${suggestion}`}
      </span>
    )}
  </span>
);

export default ConditionBadge;
