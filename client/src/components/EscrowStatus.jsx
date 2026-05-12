import { CheckCircle2, Lock, RotateCcw, Scale, Wallet } from 'lucide-react';
import { formatMoney } from '../utils/constants';

const config = {
  pending: ['Awaiting payment', Wallet, 'neutral'],
  held: ['Escrow held', Lock, 'warn'],
  release_pending: ['Return window open', Scale, 'info'],
  released: ['Escrow released', CheckCircle2, 'good'],
  refunded: ['Refunded', RotateCcw, 'info'],
  partial_release: ['Partial release', Scale, 'warn']
};

const EscrowStatus = ({ status = 'pending', amount }) => {
  const [label, Icon, tone] = config[status] || config.pending;
  return (
    <div className={`status-panel ${tone}`}>
      <Icon size={22} />
      <div>
        <strong>{label}</strong>
        <span>{formatMoney(amount)} tracked in the escrow ledger</span>
      </div>
    </div>
  );
};

export default EscrowStatus;
