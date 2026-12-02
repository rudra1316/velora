import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import proxy from 'http-proxy'


// AWS server (default). Local dev → VITE_API_TARGET=http://127.0.0.1:5000 npm run dev
// const API_TARGET = process.env.VITE_API_TARGET || 'https://3.144.233.31'
const API_TARGET = process.env.VITE_API_TARGET || 'http://127.0.0.1:5000'
const isTunnelDev = process.env.TUNNEL === '1'

function docflowApiProxy() {
  const apiProxy = proxy.createProxyServer({
    target: API_TARGET,
    changeOrigin: true,
  })

  return {
    name: 'docflow-api-proxy',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url || ''
        if (!path.startsWith('/api') && !path.startsWith('/uploads')) {
          next()
          return
        }

        apiProxy.web(req, res, (err) => {
          if (err) {
            res.statusCode = 502
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ message: 'Service temporarily unavailable. Please try again shortly.' }))
          }
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), docflowApiProxy()],
  resolve: {
    alias: {
      '@pdf-lib/fontkit': '@pdf-lib/fontkit/dist/fontkit.umd.js',
    },
  },
  optimizeDeps: {
    include: ['@pdf-lib/fontkit', 'regenerator-runtime', 'tesseract.js'],
  },
  server: {
    port: 3000,
    host: true,
    allowedHosts: true,
    hmr: isTunnelDev ? false : undefined,
    proxy: {
      '/api': API_TARGET,
      '/uploads': API_TARGET,
    },
  },
  preview: {
    port: 3000,
    host: true,
    strictPort: true,
    allowedHosts: true,
  },
  build: {
    target: 'es2018',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
        },
      },
    },
  },
})
