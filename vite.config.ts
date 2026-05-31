import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { createOfferFlowBridgePlugin } from "./src/server/offerflowBridge";

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));

  return {
    plugins: [react(), createOfferFlowBridgePlugin()],
    build: {
      chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        entryFileNames: "assets/[name]-[hash]-cloudfix.js",
        chunkFileNames: "assets/[name]-[hash]-cloudfix.js",
        assetFileNames: "assets/[name]-[hash]-cloudfix[extname]",
        manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            if (id.includes("pdf-lib") || id.includes("pdfjs-dist")) return "pdf";
            if (id.includes("@supabase")) return "supabase";
            return "vendor";
          },
        },
      },
    },
  };
});
