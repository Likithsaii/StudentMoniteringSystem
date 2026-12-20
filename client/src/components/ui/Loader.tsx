interface LoaderProps {
  /** Text read by screen readers. */
  label?: string
  /** Fill the whole viewport instead of the surrounding container. */
  fullPage?: boolean
}

const Loader = ({ label = 'Loading', fullPage = false }: LoaderProps) => (
  <div className={`loader${fullPage ? ' loader--full' : ''}`} role="status" aria-live="polite">
    <span className="loader__spinner" aria-hidden="true" />
    <span className="visually-hidden">{label}</span>
  </div>
)

export default Loader
