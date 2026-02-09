import { useEffect, useState } from 'react'
import AboutSection from './components/AboutSection.jsx'
import Hero from './components/Hero.jsx'
import Sidebar from './components/Sidebar.jsx'
import ImageGeneration from './pages/ImageGeneration.jsx'
import ImageToImage from './pages/ImageToImage.jsx'
import MediaAssets from './pages/MediaAssets.jsx'
import Login from './pages/Login.jsx'
import { ensureCsrf, getMe, login, logout } from './services/auth.js'

const App = () => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)
  const [currentPage, setCurrentPage] = useState('home')

  const refreshUser = async () => {
    const data = await getMe()
    if (data.authenticated) {
      setUser(data.user)
    } else {
      setUser(null)
    }
  }

  useEffect(() => {
    const bootstrap = async () => {
      await ensureCsrf()
      await refreshUser()
      setLoading(false)
    }
    bootstrap()
  }, [])

  const handleLogin = async (credentials) => {
    setLoginError('')
    setLoginLoading(true)
    try {
      await login(credentials)
      await refreshUser()
    } catch (error) {
      setLoginError(error.message)
    } finally {
      setLoginLoading(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    setUser(null)
  }

  if (loading) {
    return <div className="loading-screen">Loading...</div>
  }

  if (!user) {
    return (
      <Login
        onSubmit={handleLogin}
        isLoading={loginLoading}
        error={loginError}
      />
    )
  }

  const renderContent = () => {
    switch (currentPage) {
      case 'image-generation':
        return <ImageGeneration />
      case 'image-to-image':
        return <ImageToImage />
      case 'media-assets':
        return <MediaAssets />
      case 'home':
      default:
        return (
          <>
            <Hero />
            <AboutSection />
          </>
        )
    }
  }

  return (
    <div className="app">
      <Sidebar
        user={user}
        onLogout={handleLogout}
        currentPage={currentPage}
        onNavigate={setCurrentPage}
      />
      <main className="content">{renderContent()}</main>
    </div>
  )
}

export default App
