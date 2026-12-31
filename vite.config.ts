import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  plugins: [vue()],
  base: './',
  build: { assetsInlineLimit: 300_000, rollupOptions: { output: { inlineDynamicImports: true } } }
})
