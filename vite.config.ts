import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { BACKEND_URL } = loadEnv(mode, process.cwd(), 'BACKEND_')

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': BACKEND_URL,
      },
    },
  }
})