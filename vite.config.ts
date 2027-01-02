import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// GitHub Pages usa '/InvestidorSolitario/'; empacotamento Capacitor pode sobrescrever via VITE_BASE_PATH='./'
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/InvestidorSolitario/',
  plugins: [react()],
})
