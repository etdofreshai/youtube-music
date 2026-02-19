import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { spawn } from 'child_process'

function autoBackend(): Plugin {
  let proc: ReturnType<typeof spawn> | null = null
  const backendPort = process.env.BACKEND_PORT || '3001'
  return {
    name: 'auto-backend',
    configureServer() {
      proc = spawn('npx', ['tsx', 'src/server.ts'], {
        stdio: 'inherit',
        env: { ...process.env, BACKEND_PORT: backendPort, PORT: backendPort },
        shell: true,
      })
    },
    buildEnd() { if (proc) { proc.kill(); proc = null } },
  }
}

const backendPort = process.env.BACKEND_PORT || '3001'

export default defineConfig({
  plugins: [react(), autoBackend()],
  server: {
    allowedHosts: true,
    proxy: {
      '/api': { target: `http://localhost:${backendPort}`, changeOrigin: true },
      '^/proxy/\\d+/api': {
        target: `http://localhost:${backendPort}`,
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/proxy\/\d+/, ''),
      },
    },
  },
})
