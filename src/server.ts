import express from 'express'
import Database from 'better-sqlite3'
import nodemailer from 'nodemailer'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
app.use(express.json())

const PORT = process.env.BACKEND_PORT || process.env.PORT || 3001
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me'

// Database
const db = new Database(path.join(__dirname, '..', 'data.db'))
db.pragma('journal_mode = WAL')

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    used INTEGER DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS playlists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS playlist_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    playlist_id INTEGER NOT NULL,
    video_id TEXT NOT NULL,
    title TEXT NOT NULL,
    thumbnail TEXT,
    channel_title TEXT,
    added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (playlist_id) REFERENCES playlists(id)
  );
  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    video_id TEXT NOT NULL,
    title TEXT NOT NULL,
    thumbnail TEXT,
    channel_title TEXT,
    played_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`)

// Email transporter
const transporter = process.env.SMTP_HOST ? nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
}) : null

// Auth middleware
function authMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
  const auth = req.headers.authorization
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' })
  try {
    const payload = jwt.verify(auth.slice(7), JWT_SECRET) as { userId: number; email: string }
    ;(req as any).userId = payload.userId
    ;(req as any).userEmail = payload.email
    next()
  } catch {
    res.status(401).json({ error: 'Invalid token' })
  }
}

// Auth routes
app.post('/api/auth/request-token', async (req, res) => {
  const { email } = req.body
  if (!email) return res.status(400).json({ error: 'Email required' })

  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any
  if (!user) {
    const result = db.prepare('INSERT INTO users (email) VALUES (?)').run(email)
    user = { id: result.lastInsertRowid, email }
  }

  const token = crypto.randomInt(100000, 999999).toString()
  const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString()
  db.prepare('INSERT INTO tokens (user_id, token, expires_at) VALUES (?, ?, ?)').run(user.id, token, expires)

  if (transporter) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: 'Your YouTube Music Login Code',
        text: `Your login code is: ${token}\n\nIt expires in 15 minutes.`,
        html: `<h2>Your login code</h2><p style="font-size:32px;font-weight:bold;letter-spacing:8px">${token}</p><p>Expires in 15 minutes.</p>`,
      })
    } catch (e) {
      console.error('Email send failed:', e)
    }
  } else {
    console.log(`[DEV] Login token for ${email}: ${token}`)
  }

  res.json({ success: true, message: 'Token sent to email' })
})

app.post('/api/auth/verify-token', (req, res) => {
  const { email, token } = req.body
  if (!email || !token) return res.status(400).json({ error: 'Email and token required' })

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any
  if (!user) return res.status(404).json({ error: 'User not found' })

  const row = db.prepare(
    'SELECT * FROM tokens WHERE user_id = ? AND token = ? AND used = 0 AND expires_at > datetime("now") ORDER BY id DESC LIMIT 1'
  ).get(user.id, token) as any

  if (!row) return res.status(401).json({ error: 'Invalid or expired token' })

  db.prepare('UPDATE tokens SET used = 1 WHERE id = ?').run(row.id)
  const jwtToken = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: '30d' })
  res.json({ success: true, token: jwtToken, user: { id: user.id, email: user.email } })
})

app.post('/api/auth/resend-token', async (req, res) => {
  const { email } = req.body
  // Same as request-token
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any
  if (!user) return res.status(404).json({ error: 'User not found' })

  const token = crypto.randomInt(100000, 999999).toString()
  const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString()
  db.prepare('INSERT INTO tokens (user_id, token, expires_at) VALUES (?, ?, ?)').run(user.id, token, expires)

  if (transporter) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: 'Your YouTube Music Login Code',
        text: `Your login code is: ${token}\n\nIt expires in 15 minutes.`,
      })
    } catch (e) { console.error('Email send failed:', e) }
  } else {
    console.log(`[DEV] Login token for ${email}: ${token}`)
  }

  res.json({ success: true, message: 'Token re-sent' })
})

// Search
app.get('/api/search', authMiddleware, async (req, res) => {
  const q = req.query.q as string
  if (!q) return res.status(400).json({ error: 'Query required' })

  const apiKey = process.env.YOUTUBE_API_KEY
  if (!apiKey) return res.status(500).json({ error: 'YouTube API key not configured' })

  try {
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=20&q=${encodeURIComponent(q)}&key=${apiKey}`
    const response = await fetch(url)
    const data = await response.json()
    res.json(data)
  } catch (e) {
    res.status(500).json({ error: 'Search failed' })
  }
})

// Playlists
app.get('/api/playlists', authMiddleware, (req, res) => {
  const userId = (req as any).userId
  const playlists = db.prepare('SELECT * FROM playlists WHERE user_id = ? ORDER BY created_at DESC').all(userId)
  res.json(playlists)
})

app.post('/api/playlists', authMiddleware, (req, res) => {
  const userId = (req as any).userId
  const { name } = req.body
  if (!name) return res.status(400).json({ error: 'Name required' })
  const result = db.prepare('INSERT INTO playlists (user_id, name) VALUES (?, ?)').run(userId, name)
  res.json({ id: result.lastInsertRowid, name })
})

app.get('/api/playlists/:id/items', authMiddleware, (req, res) => {
  const items = db.prepare('SELECT * FROM playlist_items WHERE playlist_id = ? ORDER BY added_at DESC').all(req.params.id)
  res.json(items)
})

app.post('/api/playlists/:id/items', authMiddleware, (req, res) => {
  const { video_id, title, thumbnail, channel_title } = req.body
  db.prepare('INSERT INTO playlist_items (playlist_id, video_id, title, thumbnail, channel_title) VALUES (?, ?, ?, ?, ?)')
    .run(req.params.id, video_id, title, thumbnail, channel_title)
  res.json({ success: true })
})

// History
app.post('/api/history', authMiddleware, (req, res) => {
  const userId = (req as any).userId
  const { video_id, title, thumbnail, channel_title } = req.body
  db.prepare('INSERT INTO history (user_id, video_id, title, thumbnail, channel_title) VALUES (?, ?, ?, ?, ?)')
    .run(userId, video_id, title, thumbnail, channel_title)
  res.json({ success: true })
})

app.get('/api/history', authMiddleware, (req, res) => {
  const userId = (req as any).userId
  const items = db.prepare('SELECT * FROM history WHERE user_id = ? ORDER BY played_at DESC LIMIT 50').all(userId)
  res.json(items)
})

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Backend running on port ${PORT}`)
})
