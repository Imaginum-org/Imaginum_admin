import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => {
  // Some PCs set NODE_ENV=development globally, which would ship React's slow developer build
  if (command === "build") process.env.NODE_ENV = "production";
  return {
    plugins: [react()],
    server: { port: 5180 },
    preview: { port: 5180 },
  };
});
