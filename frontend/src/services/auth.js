// Use empty string to use relative URLs through Vite proxy
// For production, set VITE_API_BASE environment variable if needed
const API_BASE = import.meta.env.VITE_API_BASE || ''

const getCookie = (name) => {
  const match = document.cookie.match(new RegExp(`(^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[2]) : ''
}

export const ensureCsrf = async () => {
  await fetch(`${API_BASE}/api/auth/csrf/`, {
    credentials: 'include',
  })
}

export const login = async ({ username, password }) => {
  const body = new URLSearchParams({ username, password })
  const csrfToken = getCookie('csrftoken')
  const response = await fetch(`${API_BASE}/api/auth/login/`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'X-CSRFToken': csrfToken,
    },
    body,
  })

  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.detail || 'Login failed')
  }
  return data
}

export const logout = async () => {
  const csrfToken = getCookie('csrftoken')
  const response = await fetch(`${API_BASE}/api/auth/logout/`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'X-CSRFToken': csrfToken,
    },
  })

  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.detail || 'Logout failed')
  }
  return data
}

export const getMe = async () => {
  const response = await fetch(`${API_BASE}/api/auth/me/`, {
    credentials: 'include',
  })

  if (!response.ok) {
    return { authenticated: false }
  }
  return response.json()
}
