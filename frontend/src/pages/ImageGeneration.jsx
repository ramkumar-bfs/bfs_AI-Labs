import { useState, useRef, useEffect } from 'react'

// Use empty string to use relative URLs through Vite proxy
// For production, set VITE_API_BASE environment variable if needed
const API_BASE = import.meta.env.VITE_API_BASE || ''

const getCookie = (name) => {
  const match = document.cookie.match(new RegExp(`(^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[2]) : ''
}

const STORAGE_KEY = 'image_generation_job'

const ImageGeneration = () => {
  const [prompt, setPrompt] = useState('')
  const [generatedImage, setGeneratedImage] = useState(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [resumedJob, setResumedJob] = useState(false)
  const pollingIntervalRef = useRef(null)
  const currentJobIdRef = useRef(null)

  // Restore job state from localStorage on mount
  useEffect(() => {
    const restoreJobState = async () => {
      try {
        const savedState = localStorage.getItem(STORAGE_KEY)
        if (savedState) {
          const { jobId, savedPrompt } = JSON.parse(savedState)
          
          // Restore prompt if available
          if (savedPrompt) {
            setPrompt(savedPrompt)
          }
          
          // Check if job is still active
          const csrfToken = getCookie('csrftoken')
          const response = await fetch(`${API_BASE}/api/image/status/${jobId}/`, {
            credentials: 'include',
            headers: {
              'X-CSRFToken': csrfToken,
            },
          })

          if (response.ok) {
            const data = await response.json()
            
            // If job is still in progress, resume polling
            if (data.status === 'generating' || data.status === 'starting') {
              currentJobIdRef.current = jobId
              setIsGenerating(true)
              setProgress(data.progress || 0)
              setResumedJob(true)
              
              // Resume polling
              pollingIntervalRef.current = setInterval(() => {
                pollStatus(jobId)
              }, 500)
              
              // Do immediate poll
              pollStatus(jobId)
              
              // Clear resumed message after a few seconds
              setTimeout(() => setResumedJob(false), 5000)
            } else if (data.status === 'completed') {
              // Job completed while away
              if (data.result && data.result.image_url) {
                setGeneratedImage(data.result.image_url)
              }
              localStorage.removeItem(STORAGE_KEY)
            } else if (data.status === 'error') {
              // Job errored while away
              setError(data.error || 'Generation failed')
              localStorage.removeItem(STORAGE_KEY)
            } else {
              // Unknown status, clear storage
              localStorage.removeItem(STORAGE_KEY)
            }
          } else if (response.status === 404) {
            // Job not found (might have been cleared or server restarted)
            console.log('Previous job not found, clearing storage')
            localStorage.removeItem(STORAGE_KEY)
          } else {
            // Other error, clear storage
            localStorage.removeItem(STORAGE_KEY)
          }
        }
      } catch (err) {
        console.error('Error restoring job state:', err)
        localStorage.removeItem(STORAGE_KEY)
      }
    }

    restoreJobState()
  }, [])

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
      }
    }
  }, [])

  const pollStatus = async (jobId) => {
    const csrfToken = getCookie('csrftoken')
    try {
      const response = await fetch(`${API_BASE}/api/image/status/${jobId}/`, {
        credentials: 'include',
        headers: {
          'X-CSRFToken': csrfToken,
        },
      })

      if (!response.ok) {
        throw new Error('Failed to get status')
      }

      const data = await response.json()

      // Update progress
      setProgress(data.progress || 0)

      // Check if completed
      if (data.status === 'completed') {
        if (data.result && data.result.image_url) {
          setGeneratedImage(data.result.image_url)
        }
        setIsGenerating(false)
        currentJobIdRef.current = null
        // Clear from localStorage
        localStorage.removeItem(STORAGE_KEY)
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current)
          pollingIntervalRef.current = null
        }
      } else if (data.status === 'error') {
        setError(data.error || 'Generation failed')
        setIsGenerating(false)
        currentJobIdRef.current = null
        // Clear from localStorage
        localStorage.removeItem(STORAGE_KEY)
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current)
          pollingIntervalRef.current = null
        }
      }
    } catch (err) {
      console.error('Error polling status:', err)
      // Only set error if it's a real error (not just job not found after completion)
      if (err.message && !err.message.includes('404')) {
        setError('Failed to check generation status')
      }
      setIsGenerating(false)
      currentJobIdRef.current = null
      localStorage.removeItem(STORAGE_KEY)
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
        pollingIntervalRef.current = null
      }
    }
  }

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      return
    }

    setIsGenerating(true)
    setProgress(0)
    setGeneratedImage(null)
    setError('')

    // Clear any existing polling
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current)
    }

    const csrfToken = getCookie('csrftoken')

    try {
      // Start generation
      const response = await fetch(`${API_BASE}/api/image/generate/`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': csrfToken,
        },
        body: JSON.stringify({ prompt }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to start generation')
      }

      const data = await response.json()
      const jobId = data.job_id
      currentJobIdRef.current = jobId

      // Save job state to localStorage
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          jobId,
          savedPrompt: prompt,
          timestamp: Date.now(),
        })
      )

      // Start polling for status updates
      pollingIntervalRef.current = setInterval(() => {
        pollStatus(jobId)
      }, 500) // Poll every 500ms

      // Do initial poll immediately
      pollStatus(jobId)
    } catch (err) {
      console.error('Error generating image:', err)
      setError(err.message || 'Failed to generate image')
      setIsGenerating(false)
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
        pollingIntervalRef.current = null
      }
    }
  }

  return (
    <div className="image-generation-page">
      <h1>Image Generation</h1>
      <div className="image-generation-layout">
        <div className="generation-controls">
          <div className="prompt-section">
            <label htmlFor="prompt-input">Enter some text here:</label>
            <textarea
              id="prompt-input"
              className="prompt-textarea"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A highly detailed astronaut floating in a colorful, cosmic nebula full of stars, planets, and swirling galaxies, vibrant space background, dramatic lighting, ultra-realistic"
              rows={6}
            />

            {error && <div className="form-error">{error}</div>}

            {resumedJob && (
              <div className="resume-notice">
                Resumed previous generation job. Progress: {progress}%
              </div>
            )}

            {isGenerating && (
              <div className="progress-container">
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="progress-text">{progress}%</span>
              </div>
            )}

            <button
              className="generate-button"
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim()}
            >
              {isGenerating ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </div>

        <div className="generated-image-container">
          {generatedImage ? (
            <>
              <img
                src={generatedImage}
                alt="Generated"
                className="generated-image"
              />
              <p className="image-label">Generated Image</p>
            </>
          ) : (
            <div className="image-placeholder">
              <p>Generated image will appear here</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default ImageGeneration
