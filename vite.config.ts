import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  // For GitHub Pages the app is served from a sub-path (e.g. /movie-tracker/).
  // Local dev serves from root, so default to "/".
  // @ts-expect-error process is a nodejs global
  base: process.env.BASE_PATH || "/",

  plugins: [react(), tailwindcss()],

  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom"],
          supabase: ["@supabase/supabase-js"],
          query: ["@tanstack/react-query"],
          state: ["zustand"],
        },
      },
    },
  },

  server: {
    port: 5173,
  },
});
