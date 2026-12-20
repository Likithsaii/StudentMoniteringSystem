export interface SegmentOption<V extends string> {
  value: V
  label: string
  /** Colour of the segment while selected. */
  tone?: 'success' | 'warning' | 'danger' | 'neutral'
}

interface SegmentedControlProps<V extends string> {
  /** Must be unique on the page: it groups the radio buttons. */
  name: string
  ariaLabel: string
  options: readonly SegmentOption<V>[]
  value: V
  onChange: (value: V) => void
  disabled?: boolean
}

/**
 * A row of mutually exclusive choices built from real radio inputs, so keyboard and
 * screen reader behaviour (arrow keys, "1 of 3") comes from the browser.
 */
function SegmentedControl<V extends string>({
  name,
  ariaLabel,
  options,
  value,
  onChange,
  disabled = false,
}: SegmentedControlProps<V>) {
  return (
    <div className="segmented" role="radiogroup" aria-label={ariaLabel}>
      {options.map((opt) => (
        <label key={opt.value} className={`segmented__option segmented__option--${opt.tone ?? 'neutral'}`}>
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={value === opt.value}
            disabled={disabled}
            onChange={() => onChange(opt.value)}
          />
          <span>{opt.label}</span>
        </label>
      ))}
    </div>
  )
}

export default SegmentedControl
