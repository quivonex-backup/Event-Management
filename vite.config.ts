import path from 'node:path'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

function eventThemeBridgePlugin(): Plugin {
  let sharedTheme = 'signature'

  return {
    name: 'event-theme-bridge',
    configureServer(server) {
      server.middlewares.use('/__event_theme', (req, res) => {
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

        if (req.method === 'OPTIONS') {
          res.statusCode = 204
          res.end()
          return
        }

        if (req.method === 'POST') {
          let body = ''
          req.on('data', (chunk) => {
            body += String(chunk)
          })
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body || '{}') as { theme?: unknown }
              if (
                typeof parsed.theme === 'string' &&
                ['signature', 'ocean', 'indigo', 'emerald', 'berry', 'plum'].includes(parsed.theme)
              ) {
                sharedTheme = parsed.theme
              }
            } catch {
              // Ignore invalid JSON payloads.
            }
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ theme: sharedTheme }))
          })
          return
        }

        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ theme: sharedTheme }))
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const rootEnv = loadEnv(mode, process.cwd(), '')
  const srcEnv = loadEnv(mode, path.resolve(process.cwd(), 'src'), '')
  const resolvedApiBase = (
    rootEnv.VITE_API_BASE_URL ||
    srcEnv.VITE_API_BASE_URL ||
    ''
  ).trim()

  const derivedOrigin = resolvedApiBase
    ? resolvedApiBase.replace(/\/api\/v1\/?$/i, '').replace(/\/+$/, '')
    : ''
  const backendOrigin = (
    rootEnv.BACKEND_URL ||
    srcEnv.BACKEND_URL ||
    derivedOrigin
  ).trim()

  return {
    plugins: [react(), eventThemeBridgePlugin()],
    ...(resolvedApiBase
      ? {
          define: {
            'import.meta.env.VITE_API_BASE_URL': JSON.stringify(resolvedApiBase),
          },
        }
      : {}),
    ...(backendOrigin
      ? {
          server: {
            proxy: {
              '/api': {
                target: backendOrigin,
                changeOrigin: true,
                secure: false,
                headers: {
                  'ngrok-skip-browser-warning': 'true',
                },
              },
            },
          },
        }
      : {}),
  }
})
