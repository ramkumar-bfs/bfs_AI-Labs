import Logo from './Logo.jsx'

const Hero = () => {
  return (
    <section className="hero">
      <div className="hero-background-overlay" />
      <div className="hero-content">
        <div className="hero-text">
          <h1>Basilicfly AI Lab</h1>
          <p className="hero-subtitle">Inhouse AI driven tool outputs</p>
          <div className="hero-description">
            <p>
              This platform is built on <strong>ComfyUI workflows</strong>, providing
              powerful AI-driven image generation and processing capabilities.
            </p>
          </div>
        </div>
        <div className="hero-logo">
          <Logo variant="full" size="large" />
        </div>
      </div>
    </section>
  )
}

export default Hero
