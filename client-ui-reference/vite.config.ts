import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tenderAiPlugin } from "./server/ai.mjs";
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    tenderAiPlugin({ ...loadEnv(mode, ".", ""), ...process.env }),
  ],
}));
