import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './', // relative paths, so the built site works on any static host or subfolder
  plugins: [vue()],
  server: { port: 5174 }, // doc-chat uses 5173
})
