// 月亮上的屋塔房 ATTIC ART 後台
import { serve } from '@hono/node-server';
import { loadConfig } from './src/config.js';
import { createApp } from './src/app.js';
import { createGithubRepo } from './src/repo/github.js';
import { createMockRepo } from './src/repo/mock.js';

let config;
try {
  config = loadConfig();
} catch (e) {
  console.error(`\n${e.message}\n`);
  process.exit(1);
}

const repo = config.mockDir
  ? createMockRepo({ dir: config.mockDir, seedDir: config.mockSeedDir, deployDelayMs: Number(process.env.MOCK_DEPLOY_DELAY_MS) || 40_000 })
  : createGithubRepo({ token: config.githubToken, repo: config.repo, branch: config.branch });

if (repo.kind === 'mock') {
  console.warn(`[mock] 使用假 GitHub：${config.mockDir}（不會連到 GitHub，也不會改到專案檔案）`);
}

const app = createApp({ config, repo });
serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`ATTIC ART 後台啟動：http://localhost:${info.port}  （repo ${config.repo}@${config.branch}）`);
});
