import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 網址由環境變數決定，同一份程式可部署到兩個地方：
// - Railway（正式）：SITE_URL=https://<網域>、BASE_PATH=/
// - GitHub Pages（備援，預設值）：https://hi-alan-liu.github.io/atticart0/
const site = process.env.SITE_URL || 'https://hi-alan-liu.github.io';
const base = process.env.BASE_PATH || (process.env.SITE_URL ? '/' : '/atticart0/');

export default defineConfig({
  site,
  base,
  integrations: [sitemap()],
});
