import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', port: 5173 },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three-core';
          if (id.includes('/node_modules/@react-three/fiber/')) return 'r3f-core';
          if (id.includes('/node_modules/@react-three/drei/')) return 'r3f-drei';
          if (id.includes('/node_modules/lucide-react/')) return 'icon-system';
          if (id.includes('/node_modules/react-dom/') || id.includes('/node_modules/react/')) return 'react-core';
        },
      },
    },
  },
});
