import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // The local stack. The Host stays as typed (demo.localhost), which is how the API knows the company.
    proxy: { "/v1": { target: "http://127.0.0.1:8088", changeOrigin: false } },
  },
});
