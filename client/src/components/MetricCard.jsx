const MetricCard = ({ label, value, note, icon: Icon }) => (
  <article className="metric-card">
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
    {Icon && <Icon size={20} />}
  </article>
);

export default MetricCard;
