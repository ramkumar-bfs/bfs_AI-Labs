const Logo = ({ variant = 'full', size = 'medium' }) => {
  const logoUrl =
    'https://i0.wp.com/basilicflystudio.com/wp-content/uploads/2024/12/Final-Logo_17.07.2025%404x.png?resize=220%2C196&ssl=1'

  const sizeStyles = {
    small: { width: '44px', height: 'auto' },
    medium: { width: '120px', height: 'auto' },
    large: { width: '220px', height: 'auto' },
  }

  const currentSize = sizeStyles[size] || sizeStyles.medium

  return (
    <div className={`logo logo-${variant} logo-${size}`}>
      <img
        src={logoUrl}
        alt="Basilic Fly Studio Logo"
        style={currentSize}
        className="logo-image"
      />
    </div>
  )
}

export default Logo
