import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "./",
  server: { port: 4174 },
  plugins: [
    VitePWA({
      registerType: "prompt",
      injectRegister: "script",
      manifest: {
        name: "Urban Gigaquark",
        short_name: "Gigaquark",
        description: "Your pocket pet habitat",
        start_url: "./",
        scope: "./",
        display: "standalone",
        theme_color: "#f5f3e9",
        background_color: "#f5f3e9",
        icons: [192, 512].map((size) => ({
          src: "icon-" + size + ".png",
          sizes: size + "x" + size,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{html,js,css,png,webmanifest}"],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
