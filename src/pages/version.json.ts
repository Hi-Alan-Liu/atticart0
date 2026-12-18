import type { APIRoute } from 'astro';

// 後台用這個檔確認「最新的修改是否已經上線」：比對這裡的 commit 與 repo 最新的 commit
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({
      commit: process.env.RAILWAY_GIT_COMMIT_SHA || process.env.GITHUB_SHA || null,
      builtAt: new Date().toISOString(),
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );
