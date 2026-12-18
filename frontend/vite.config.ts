import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', port: 5173 },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'three-core': ['three'],
          'r3f-core': ['@react-three/fiber'],
          'r3f-drei': ['@react-three/drei'],
          'icon-system': ['lucide-react'],
          'react-core': ['react', 'react-dom'],
        },
      },
    },
  },
});
