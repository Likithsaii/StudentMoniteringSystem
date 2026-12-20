interface StatCardProps {
  label: string
  value: string | number
  /** Small line under the value, for context such as "2 of 3 courses". */
  hint?: string
  tone?: 'default' | 'success' | 'warning' | 'danger'
}

const StatCard = ({ label, value, hint, tone = 'default' }: StatCardProps) => (
  <article className={`stat-card stat-card--${tone}`}>
    <h3 className="stat-card__label">{label}</h3>
    <p className="stat-card__value">{value}</p>
    {hint && <p className="stat-card__hint">{hint}</p>}
  </article>
)

export default StatCard
