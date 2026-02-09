import { useState } from 'react'
import Logo from './Logo.jsx'

const Sidebar = ({ user, onLogout, currentPage, onNavigate }) => {
  const [workflowExpanded, setWorkflowExpanded] = useState(true)

  const handleNavClick = (page) => {
    onNavigate(page)
  }

  return (
    <aside className="sidebar">
      <div className="brand">
        <Logo variant="icon" size="small" />
        <div>
          <h3>Basilicfly AI Lab</h3>
          <p>Inhouse AI tools</p>
        </div>
      </div>

      <nav className="nav">
        <p className="nav-title">Workflow</p>
        <button
          className={`nav-item ${currentPage === 'home' ? 'active' : ''}`}
          type="button"
          onClick={() => handleNavClick('home')}
        >
          Home
        </button>
        <div className="nav-group">
          <button
            className="nav-item nav-parent"
            type="button"
            onClick={() => setWorkflowExpanded(!workflowExpanded)}
          >
            <span>Workflow</span>
            <span className={`nav-arrow ${workflowExpanded ? 'expanded' : ''}`}>
              ▼
            </span>
          </button>
          {workflowExpanded && (
            <div className="nav-submenu">
              <button
                className={`nav-item nav-subitem ${
                  currentPage === 'image-generation' ? 'active' : ''
                }`}
                type="button"
                onClick={() => handleNavClick('image-generation')}
              >
                Image generation
              </button>
                  <button
                    className={`nav-item nav-subitem ${
                      currentPage === 'image-to-image' ? 'active' : ''
                    }`}
                    type="button"
                    onClick={() => handleNavClick('image-to-image')}
                  >
                    Image-to-Image
                  </button>
              <button className="nav-item nav-subitem" type="button">
                Object Removal
              </button>
            </div>
          )}
        </div>
        <button
          className={`nav-item ${currentPage === 'media-assets' ? 'active' : ''}`}
          type="button"
          onClick={() => handleNavClick('media-assets')}
        >
          Media Assets
        </button>
      </nav>

      <div className="sidebar-footer">
        <span className="user-pill">{user?.username || 'user'}</span>
        <button className="ghost-button" type="button" onClick={onLogout}>
          Logout
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
