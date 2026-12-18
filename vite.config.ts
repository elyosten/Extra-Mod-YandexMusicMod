import project from "./package.json";
import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  return {
    define: {
      "import.meta.env.VITE_GITHUB_REPO_URL": JSON.stringify(project.homepage),
      "import.meta.env.VITE_MOD_VERSION": JSON.stringify(env.VITE_MOD_VERSION || project.version),
    },
    base: env.VITE_BASE_URL ?? "./",
    plugins: [react(), tailwindcss()],
    esbuild: {
      legalComments: "none",
    },
    resolve: {
      alias: {
        "@ui": path.resolve(__dirname, "./src/mod/features/ui"),
        "~": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      outDir: "./src/mod/dist",
      sourcemap: true,
      minify: true,
      cssMinify: true,
      cssCodeSplit: false,
      rollupOptions: {
        input: {
          index: path.resolve(__dirname, "./src/mod/renderer.ts"),
        },
        output: {
          entryFileNames: "renderer.js",
          chunkFileNames: "[name].js",
          assetFileNames: (assetInfo) => {
            if (assetInfo.name && assetInfo.name.endsWith(".css")) {
              return "renderer.css";
            }
            return "[name].[ext]";
          },
        },
      },
    },
  };
});
