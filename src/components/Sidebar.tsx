import { useState, useEffect } from 'react'
import { api } from '../api'

interface Track {
  videoId: string
  title: string
  thumbnail: string
  channelTitle: string
}

interface Playlist {
  id: number
  name: string
}

export default function Sidebar({ queue, setQueue, onPlayTrack, current }: {
  queue: Track[]
  setQueue: (q: Track[]) => void
  onPlayTrack: (t: Track) => void
  current: Track | null
}) {
  const [tab, setTab] = useState<'queue' | 'playlists' | 'history'>('queue')
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [history, setHistory] = useState<any[]>([])
  const [newPlaylist, setNewPlaylist] = useState('')

  useEffect(() => {
    if (tab === 'playlists') api.getPlaylists().then(d => Array.isArray(d) && setPlaylists(d))
    if (tab === 'history') api.getHistory().then(d => Array.isArray(d) && setHistory(d))
  }, [tab])

  const createPlaylist = async () => {
    if (!newPlaylist.trim()) return
    const res = await api.createPlaylist(newPlaylist)
    if (res.id) { setPlaylists(p => [res, ...p]); setNewPlaylist('') }
  }

  const removeFromQueue = (i: number) => {
    setQueue(queue.filter((_, idx) => idx !== i))
  }

  const tabStyle = (t: string) => ({
    flex: 1, padding: '8px 0', background: tab === t ? 'var(--bg-elevated)' : 'transparent',
    color: tab === t ? 'var(--text-primary)' : 'var(--text-secondary)',
    borderRadius: 4, fontSize: 12, fontWeight: 600 as const, border: 'none' as const, cursor: 'pointer' as const,
  })

  return (
    <div style={{
      width: 280, background: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column',
      borderRight: '1px solid var(--bg-elevated)', overflow: 'hidden',
    }}>
      <div style={{ padding: '16px 16px 8px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 20 }}>🎵</span>
        <span style={{ fontWeight: 700, fontSize: 16 }}>YouTube Music</span>
      </div>

      <div style={{ display: 'flex', gap: 4, padding: '0 12px 8px' }}>
        <button style={tabStyle('queue')} onClick={() => setTab('queue')}>Queue ({queue.length})</button>
        <button style={tabStyle('playlists')} onClick={() => setTab('playlists')}>Playlists</button>
        <button style={tabStyle('history')} onClick={() => setTab('history')}>History</button>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: '0 8px' }}>
        {tab === 'queue' && (
          queue.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-secondary)', fontSize: 13 }}>
              Queue is empty.<br />Click "+ Queue" on a song to add it.
            </div>
          ) : queue.map((t, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px',
              borderRadius: 6, cursor: 'pointer', fontSize: 13,
            }} onClick={() => { onPlayTrack(t); removeFromQueue(i) }}>
              <img src={t.thumbnail} alt="" style={{ width: 40, height: 30, borderRadius: 3 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.title.replace(/&amp;/g, '&').replace(/&quot;/g, '"')}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{t.channelTitle}</div>
              </div>
              <button onClick={e => { e.stopPropagation(); removeFromQueue(i) }} style={{
                background: 'none', color: 'var(--text-secondary)', fontSize: 14, padding: 4,
              }}>✕</button>
            </div>
          ))
        )}

        {tab === 'playlists' && (
          <>
            <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
              <input value={newPlaylist} onChange={e => setNewPlaylist(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && createPlaylist()}
                placeholder="New playlist..."
                style={{
                  flex: 1, padding: '8px 10px', borderRadius: 6,
                  background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 13,
                }} />
              <button onClick={createPlaylist} style={{
                background: 'var(--accent)', color: '#000', padding: '8px 12px',
                borderRadius: 6, fontWeight: 700, fontSize: 13,
              }}>+</button>
            </div>
            {playlists.map(p => (
              <div key={p.id} style={{
                padding: '10px 12px', borderRadius: 6, cursor: 'pointer',
                fontSize: 14, color: 'var(--text-primary)', marginBottom: 2,
              }}>🎶 {p.name}</div>
            ))}
          </>
        )}

        {tab === 'history' && (
          history.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-secondary)', fontSize: 13 }}>
              No history yet.
            </div>
          ) : history.map((h, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px',
              borderRadius: 6, cursor: 'pointer', fontSize: 13,
            }} onClick={() => onPlayTrack({
              videoId: h.video_id, title: h.title,
              thumbnail: h.thumbnail, channelTitle: h.channel_title,
            })}>
              <img src={h.thumbnail} alt="" style={{ width: 40, height: 30, borderRadius: 3 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.title}</div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{h.channel_title}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
