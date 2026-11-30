import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
  // Formats .astro files. Oxfmt doesn't bundle the compiler its Astro plugin
  // needs, which is why @astrojs/compiler-rs is a dev dependency.
  astro: true,
});
