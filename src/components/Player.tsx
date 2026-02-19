import { useState, useRef, useEffect, useCallback } from 'react'
import { api } from '../api'
import Sidebar from './Sidebar'

interface VideoItem {
  id: { videoId: string }
  snippet: {
    title: string
    thumbnails: { medium: { url: string } }
    channelTitle: string
  }
}

interface Track {
  videoId: string
  title: string
  thumbnail: string
  channelTitle: string
}

declare global {
  interface Window { YT: any; onYouTubeIframeAPIReady: () => void }
}

export default function Player({ user, onLogout }: { user: { id: number; email: string }; onLogout: () => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<VideoItem[]>([])
  const [searching, setSearching] = useState(false)
  const [current, setCurrent] = useState<Track | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [videoMode, setVideoMode] = useState(false)
  const [queue, setQueue] = useState<Track[]>([])
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const playerRef = useRef<any>(null)
  const playerDivRef = useRef<HTMLDivElement>(null)
  const ytReady = useRef(false)

  // Load YT IFrame API
  useEffect(() => {
    if (window.YT) { ytReady.current = true; return }
    const tag = document.createElement('script')
    tag.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(tag)
    window.onYouTubeIframeAPIReady = () => { ytReady.current = true }
  }, [])

  const playTrack = useCallback((track: Track) => {
    setCurrent(track)
    setIsPlaying(true)
    api.addHistory({
      video_id: track.videoId, title: track.title,
      thumbnail: track.thumbnail, channel_title: track.channelTitle,
    })

    const createPlayer = () => {
      if (playerRef.current) { playerRef.current.destroy(); playerRef.current = null }
      playerRef.current = new window.YT.Player('yt-player', {
        height: videoMode ? '300' : '0',
        width: videoMode ? '100%' : '0',
        videoId: track.videoId,
        playerVars: { autoplay: 1, controls: 1, modestbranding: 1, rel: 0 },
        events: {
          onStateChange: (e: any) => {
            if (e.data === window.YT.PlayerState.ENDED) playNext()
            setIsPlaying(e.data === window.YT.PlayerState.PLAYING)
          },
        },
      })
    }

    if (ytReady.current) createPlayer()
    else {
      const check = setInterval(() => {
        if (ytReady.current) { clearInterval(check); createPlayer() }
      }, 200)
    }
  }, [videoMode])

  const playNext = () => {
    if (queue.length > 0) {
      const [next, ...rest] = queue
      setQueue(rest)
      playTrack(next)
    }
  }

  const togglePlay = () => {
    if (!playerRef.current) return
    if (isPlaying) { playerRef.current.pauseVideo(); setIsPlaying(false) }
    else { playerRef.current.playVideo(); setIsPlaying(true) }
  }

  const toggleVideo = () => {
    setVideoMode(v => {
      const next = !v
      if (playerRef.current) {
        const iframe = playerRef.current.getIframe?.()
        if (iframe) {
          iframe.style.height = next ? '300px' : '0'
          iframe.style.width = next ? '100%' : '0'
        }
      }
      return next
    })
  }

  const search = async () => {
    if (!query.trim()) return
    setSearching(true)
    try {
      const data = await api.search(query)
      setResults(data.items || [])
    } catch { }
    setSearching(false)
  }

  const addToQueue = (track: Track) => {
    setQueue(q => [...q, track])
  }

  const toTrack = (item: VideoItem): Track => ({
    videoId: item.id.videoId,
    title: item.snippet.title,
    thumbnail: item.snippet.thumbnails.medium.url,
    channelTitle: item.snippet.channelTitle,
  })

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* Sidebar */}
      {sidebarOpen && <Sidebar queue={queue} setQueue={setQueue} onPlayTrack={playTrack} current={current} />}

      {/* Main */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Top bar */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12, padding: '12px 24px',
          background: 'var(--bg-secondary)', borderBottom: '1px solid var(--bg-elevated)',
        }}>
          <button onClick={() => setSidebarOpen(s => !s)} style={{
            background: 'var(--bg-elevated)', color: 'var(--text-primary)',
            padding: '8px 12px', borderRadius: 8, fontSize: 18,
          }}>☰</button>
          <input
            value={query} onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && search()}
            placeholder="Search for music..."
            style={{
              flex: 1, padding: '10px 16px', borderRadius: 24,
              background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 15,
            }}
          />
          <button onClick={search} disabled={searching} style={{
            background: 'var(--accent)', color: '#000', padding: '10px 20px',
            borderRadius: 24, fontWeight: 700, fontSize: 14,
          }}>{searching ? '...' : 'Search'}</button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{user.email}</span>
            <button onClick={onLogout} style={{
              background: 'var(--bg-elevated)', color: 'var(--text-secondary)',
              padding: '8px 12px', borderRadius: 8, fontSize: 13,
            }}>Logout</button>
          </div>
        </div>

        {/* Results */}
        <div style={{ flex: 1, overflow: 'auto', padding: 24 }}>
          {results.length === 0 && !searching && (
            <div style={{ textAlign: 'center', marginTop: 80, color: 'var(--text-secondary)' }}>
              <div style={{ fontSize: 64, marginBottom: 16 }}>🎵</div>
              <h2>Search for your favorite music</h2>
              <p style={{ marginTop: 8 }}>Find songs, artists, and videos on YouTube</p>
            </div>
          )}
          {results.map(item => {
            const track = toTrack(item)
            return (
              <div key={item.id.videoId} style={{
                display: 'flex', alignItems: 'center', gap: 16, padding: '10px 12px',
                borderRadius: 8, cursor: 'pointer', marginBottom: 4,
                background: current?.videoId === item.id.videoId ? 'var(--bg-elevated)' : 'transparent',
              }}
                onDoubleClick={() => playTrack(track)}
                onClick={() => playTrack(track)}
              >
                <img src={item.snippet.thumbnails.medium.url} alt=""
                  style={{ width: 56, height: 42, borderRadius: 4, objectFit: 'cover' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 14, fontWeight: 500, overflow: 'hidden',
                    textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    color: current?.videoId === item.id.videoId ? 'var(--accent)' : 'var(--text-primary)',
                  }} dangerouslySetInnerHTML={{ __html: item.snippet.title }} />
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {item.snippet.channelTitle}
                  </div>
                </div>
                <button onClick={e => { e.stopPropagation(); addToQueue(track) }} style={{
                  background: 'var(--bg-highlight)', color: 'var(--text-secondary)',
                  padding: '6px 10px', borderRadius: 4, fontSize: 12,
                }}>+ Queue</button>
              </div>
            )
          })}
        </div>

        {/* Now Playing Bar */}
        {current && (
          <div style={{
            background: 'var(--bg-secondary)', borderTop: '1px solid var(--bg-elevated)',
            padding: '12px 24px', display: 'flex', alignItems: 'center', gap: 16,
          }}>
            <img src={current.thumbnail} alt="" style={{ width: 48, height: 36, borderRadius: 4 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {current.title.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{current.channelTitle}</div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button onClick={togglePlay} style={{
                background: 'var(--accent)', color: '#000', width: 40, height: 40,
                borderRadius: '50%', fontSize: 18, fontWeight: 700,
              }}>{isPlaying ? '⏸' : '▶'}</button>
              <button onClick={playNext} disabled={queue.length === 0} style={{
                background: 'var(--bg-elevated)', color: 'var(--text-secondary)',
                padding: '8px 12px', borderRadius: 8, fontSize: 16,
                opacity: queue.length === 0 ? 0.3 : 1,
              }}>⏭</button>
              <button onClick={toggleVideo} style={{
                background: videoMode ? 'var(--accent)' : 'var(--bg-elevated)',
                color: videoMode ? '#000' : 'var(--text-secondary)',
                padding: '8px 12px', borderRadius: 8, fontSize: 13, fontWeight: 600,
              }}>{videoMode ? '🎬 Video' : '🎵 Audio'}</button>
            </div>
          </div>
        )}

        {/* Hidden/visible YT player */}
        <div style={{
          display: videoMode && current ? 'block' : 'none',
          background: '#000', borderTop: '1px solid var(--bg-elevated)',
        }}>
          <div ref={playerDivRef}><div id="yt-player" /></div>
        </div>
      </div>
    </div>
  )
}
