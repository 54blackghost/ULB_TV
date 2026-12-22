import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  build: {
    rollupOptions: {
      output: {
        // Bibliothèques stables dans un fichier à part : mieux mis en cache entre deux déploiements.
        manualChunks: { vendor: ["react", "react-dom", "react-router-dom", "@tanstack/react-query", "axios"] },
      },
    },
  },
});
