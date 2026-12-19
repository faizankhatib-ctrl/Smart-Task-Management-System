const VARIANT_MAP = {
  Pending: 'badge-pending',
  'In Progress': 'badge-progress',
  Completed: 'badge-completed',
  Low: 'badge-low',
  Medium: 'badge-medium',
  High: 'badge-high',
};

function Badge({ label, variant }) {
  const badgeClass = variant || VARIANT_MAP[label] || 'badge-low';

  return <span className={`badge ${badgeClass}`}>{label}</span>;
}

export default Badge;
