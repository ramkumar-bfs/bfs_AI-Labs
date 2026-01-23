import { useState, useEffect } from 'react'

const API_BASE = ''

const getCookie = (name) => {
  const value = `; ${document.cookie}`
  const parts = value.split(`; ${name}=`)
  if (parts.length === 2) return parts.pop().split(';').shift()
  return null
}

const MediaAssets = () => {
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)
  const [hasPrevious, setHasPrevious] = useState(false)
  const [totalPages, setTotalPages] = useState(1)

  useEffect(() => {
    loadImages()
  }, [page])

  const loadImages = async () => {
    try {
      setLoading(true)
      setError(null)
      const csrfToken = getCookie('csrftoken')
      const response = await fetch(`${API_BASE}/api/image/list/?page=${page}&limit=20`, {
        credentials: 'include',
        headers: {
          'X-CSRFToken': csrfToken,
        },
      })

      if (!response.ok) {
        throw new Error('Failed to load images')
      }

      const data = await response.json()
      setImages(data.images || [])
      setHasNext(data.has_next || false)
      setHasPrevious(data.has_previous || false)
      setTotalPages(data.total_pages || 1)
    } catch (err) {
      setError(err.message)
      console.error('Error loading images:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = (imageUrl, prompt) => {
    try {
      // Create a temporary anchor element
      const link = document.createElement('a')
      link.href = imageUrl
      link.download = `generated-${Date.now()}.png`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (err) {
      console.error('Error downloading image:', err)
      alert('Failed to download image')
    }
  }

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  if (loading && images.length === 0) {
    return (
      <div className="media-assets-page">
        <div className="page-header">
          <h1>Media Assets</h1>
          <p>Your generated images</p>
        </div>
        <div className="loading-container">
          <p>Loading images...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="media-assets-page">
      <div className="page-header">
        <h1>Media Assets</h1>
        <p>Your generated images</p>
      </div>

      {error && (
        <div className="error-message">
          <p>{error}</p>
          <button onClick={loadImages} className="retry-button">
            Retry
          </button>
        </div>
      )}

      {images.length === 0 && !loading ? (
        <div className="empty-state">
          <p>No images generated yet.</p>
          <p>Go to <strong>Image Generation</strong> to create your first image!</p>
        </div>
      ) : (
        <>
          <div className="media-grid">
            {images.map((image) => (
              <div key={image.id} className="media-card">
                <div className="media-image-container">
                  <img
                    src={image.image_url}
                    alt={image.prompt}
                    className="media-image"
                    loading="lazy"
                  />
                  <div className="media-overlay">
                    <button
                      className="download-button"
                      onClick={() => handleDownload(image.image_url, image.prompt)}
                      title="Download image"
                    >
                      ⬇ Download
                    </button>
                  </div>
                </div>
                <div className="media-info">
                  <p className="media-prompt">{image.prompt}</p>
                  {image.negative_prompt && (
                    <p className="media-negative-prompt">
                      <strong>Negative:</strong> {image.negative_prompt}
                    </p>
                  )}
                  <p className="media-date">{formatDate(image.created_at)}</p>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={!hasPrevious || loading}
                className="pagination-button"
              >
                Previous
              </button>
              <span className="pagination-info">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={!hasNext || loading}
                className="pagination-button"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default MediaAssets
