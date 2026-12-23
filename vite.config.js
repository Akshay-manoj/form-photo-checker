import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { examPages } from './pages.js'

export default defineConfig({
  plugins: [vue(), examPages()],
  build: { target: ['chrome88', 'safari15'] }, // applicants often use older phones
  server: { port: 5174 }, // doc-chat uses 5173
})
