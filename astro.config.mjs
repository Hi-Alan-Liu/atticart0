import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 暫時部署於 GitHub Pages：https://hi-alan-liu.github.io/atticart0/
// 之後改用自有網域時，把 site 換成網域、base 改回 '/'，並把 public/robots.txt 的 Sitemap 網址一併更新。
export default defineConfig({
  site: 'https://hi-alan-liu.github.io',
  base: '/atticart0/',
  integrations: [sitemap()],
});
