import { defineConfig } from 'astro/config';
export default defineConfig({
  site: 'https://redstarcollective.github.io',
  base: '/rush-index',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
});
