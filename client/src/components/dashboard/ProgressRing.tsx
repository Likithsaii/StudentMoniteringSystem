interface ProgressRingProps {
  /** 0 to 100, or null when there is no data yet. */
  value: number | null
  label: string
  color: string
  size?: number
}

/** A circular progress meter. The text in the middle carries the value, so the ring itself is decorative. */
const ProgressRing = ({ value, label, color, size = 112 }: ProgressRingProps) => {
  const stroke = 12
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = value === null ? 0 : Math.max(0, Math.min(100, value))
  const offset = circumference * (1 - clamped / 100)

  return (
    <div className="ring">
      <div className="ring__figure" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" focusable="false">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--color-border)" strokeWidth={stroke} />
          <circle
            className="ring__value"
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <span className="ring__text">{value === null ? '–' : `${Math.round(clamped)}%`}</span>
      </div>
      <span className="ring__label">{label}</span>
    </div>
  )
}

export default ProgressRing
