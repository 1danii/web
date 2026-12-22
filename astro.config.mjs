import { defineConfig, fontProviders } from "astro/config";

import react from "@astrojs/react";

import tailwindcss from "@tailwindcss/vite";

import { dialkit } from "dialkit/vite";

// https://astro.build/config
export default defineConfig({
  integrations: [react({ compiler: true })],
  output: "static",
  site: "https://dani.pw",
  trailingSlash: "never",
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "hover",
  },
  experimental: {
    clientPrerender: true,
  },
  vite: {
    plugins: [tailwindcss(), dialkit()],
  },

  fonts: [
    {
      provider: fontProviders.local(),
      name: "Inter",
      cssVariable: "--font-inter",
      options: {
        variants: [
          {
            // Latin + Latin Extended-A subset of InterVariable.woff2 (pyftsubset, all features kept).
            src: ["./src/assets/fonts/InterVariable-latin.woff2"],
            weight: "100 900",
            style: "normal",
          },
        ],
      },
    },
  ],
});
