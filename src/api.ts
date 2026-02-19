const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

function getToken() {
  return localStorage.getItem('ym_token')
}

async function apiFetch(path: string, options: RequestInit = {}) {
  const token = getToken()
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...options.headers as any }
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await fetch(`${BASE}/api${path}`, { ...options, headers })
  if (res.status === 401) {
    localStorage.removeItem('ym_token')
    localStorage.removeItem('ym_user')
    window.location.reload()
  }
  return res.json()
}

export const api = {
  requestToken: (email: string) => apiFetch('/auth/request-token', { method: 'POST', body: JSON.stringify({ email }) }),
  verifyToken: (email: string, token: string) => apiFetch('/auth/verify-token', { method: 'POST', body: JSON.stringify({ email, token }) }),
  resendToken: (email: string) => apiFetch('/auth/resend-token', { method: 'POST', body: JSON.stringify({ email }) }),
  search: (q: string) => apiFetch(`/search?q=${encodeURIComponent(q)}`),
  getPlaylists: () => apiFetch('/playlists'),
  createPlaylist: (name: string) => apiFetch('/playlists', { method: 'POST', body: JSON.stringify({ name }) }),
  getPlaylistItems: (id: number) => apiFetch(`/playlists/${id}/items`),
  addToPlaylist: (id: number, item: any) => apiFetch(`/playlists/${id}/items`, { method: 'POST', body: JSON.stringify(item) }),
  addHistory: (item: any) => apiFetch('/history', { method: 'POST', body: JSON.stringify(item) }),
  getHistory: () => apiFetch('/history'),
}
