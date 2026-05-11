import { LoaderCircle, SearchX } from 'lucide-react';

const PageState = ({
  title = 'Loading',
  copy = 'Preparing this view.',
  loading = false,
  action = null,
  compact = false
}) => {
  const Icon = loading ? LoaderCircle : SearchX;

  return (
    <section className={`page-state ${compact ? 'compact' : ''}`.trim()} aria-live={loading ? 'polite' : undefined}>
      <span className={loading ? 'page-state-icon spinning' : 'page-state-icon'}>
        <Icon size={24} />
      </span>
      <div>
        <strong>{title}</strong>
        {copy && <p>{copy}</p>}
      </div>
      {action}
    </section>
  );
};

export default PageState;
