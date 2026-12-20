interface Props {
  size?: 'sm' | 'md' | 'lg'
  fullPage?: boolean
}

const sizes = { sm: '1.25rem', md: '2rem', lg: '3rem' }

const LoadingSpinner = ({ size = 'md', fullPage = false }: Props) => {
  const spinner = (
    <div
      role="status"
      aria-label="Loading"
      style={{
        width: sizes[size],
        height: sizes[size],
        border: '3px solid #e2e8f0',
        borderTopColor: '#3b82f6',
        borderRadius: '50%',
        animation: 'spin 0.75s linear infinite',
      }}
    />
  )

  if (!fullPage) return spinner

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
      }}
    >
      {spinner}
    </div>
  )
}

export default LoadingSpinner
