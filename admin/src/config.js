// 讀取環境變數；缺少必要設定時直接停止並說明原因（fail fast）
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePasswordHash } from './password.js';

export const ADMIN_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadConfig(env = process.env) {
  const problems = [];
  const need = (name) => {
    const v = (env[name] || '').trim();
    if (!v) problems.push(`缺少環境變數 ${name}`);
    return v;
  };

  const mockDir = (env.GITHUB_MOCK_DIR || '').trim();
  const username = need('ADMIN_USERNAME');
  const passwordHash = need('ADMIN_PASSWORD_HASH');
  const sessionSecret = need('SESSION_SECRET');
  const githubToken = mockDir ? '' : need('GITHUB_TOKEN');
  const repo = (env.GITHUB_REPO || 'Hi-Alan-Liu/atticart0').trim();
  const branch = (env.GITHUB_BRANCH || 'main').trim();
  const port = Number(env.PORT) || 8787;
  let siteUrl = (env.SITE_URL || '').trim().replace(/\/+$/, '');

  if (passwordHash && !parsePasswordHash(passwordHash)) {
    problems.push('ADMIN_PASSWORD_HASH 格式不正確，請用 `npm run hash-password` 產生');
  }
  if (sessionSecret && sessionSecret.length < 32) {
    problems.push('SESSION_SECRET 至少要 32 個字元（可用 `node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"` 產生）');
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) problems.push('GITHUB_REPO 格式應為 owner/repo');
  if (!/^[\w./-]+$/.test(branch) || branch.includes('..')) problems.push('GITHUB_BRANCH 格式不正確');

  if (mockDir) {
    if (env.RAILWAY_ENVIRONMENT || env.RAILWAY_PROJECT_ID) {
      problems.push('GITHUB_MOCK_DIR 只能在本機測試使用，Railway 上請移除這個變數');
    }
    const resolved = path.resolve(mockDir);
    const repoRoot = path.resolve(ADMIN_DIR, '..');
    if (resolved === repoRoot || resolved.startsWith(repoRoot + path.sep)) {
      problems.push('GITHUB_MOCK_DIR 不能放在專案資料夾裡（請用暫存資料夾，mock 會把內容複製過去）');
    }
    if (!siteUrl) siteUrl = `http://localhost:${port}/__mock-site`;
  } else if (!siteUrl) {
    problems.push('缺少環境變數 SITE_URL（前台網址，例如 https://atticart.up.railway.app）');
  }
  if (siteUrl) {
    try {
      const u = new URL(siteUrl);
      if (!/^https?:$/.test(u.protocol)) throw new Error();
    } catch {
      problems.push('SITE_URL 必須是 http(s) 網址');
    }
  }

  if (problems.length) {
    const err = new Error(`後台設定有誤，無法啟動：\n  - ${problems.join('\n  - ')}\n（參考 admin/.env.example 與 docs/admin.md）`);
    err.configProblems = problems;
    throw err;
  }

  return {
    username,
    passwordHash,
    sessionSecret,
    githubToken,
    repo,
    branch,
    siteUrl,
    port,
    mockDir: mockDir ? path.resolve(mockDir) : '',
    mockSeedDir: path.resolve(ADMIN_DIR, '..'),
  };
}
