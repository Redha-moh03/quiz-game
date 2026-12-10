import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// host: true  -> the dev/preview server is reachable from phones on the same Wi-Fi
//                (needed so the yes/no QR code can be opened on a phone)
// proxy       -> the browser talks to /api on the same address, Vite forwards it to the Express server
const proxy = { '/api': process.env.VITE_API_TARGET || 'http://localhost:5000' };

export default defineConfig({
  plugins: [react()],
  server: { host: true, proxy },
  preview: { host: true, proxy },
});
