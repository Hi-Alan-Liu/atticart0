// 真正的 GitHub：用 Git Data API（blob → tree → commit → 更新 ref），JSON 與照片一次 commit 完成。
// Token 只在伺服器端使用，不會送到瀏覽器。
import { ConflictError, RepoError } from './errors.js';

const API = 'https://api.github.com';

export function createGithubRepo({ token, repo, branch }) {
  const base = `${API}/repos/${repo}`;
  const refPath = `heads/${branch.split('/').map(encodeURIComponent).join('/')}`;

  // commit / tree / blob 以 sha 為鍵，內容不會變，可以安心快取
  const treeCache = new Map();
  const blobCache = new Map();
  let blobBytes = 0;

  async function gh(method, path, body) {
    let res;
    try {
      res = await fetch(base + path, {
        method,
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'atticart-admin',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(30_000),
      });
    } catch (e) {
      throw new RepoError('連不上 GitHub，請稍後再試', { cause: e });
    }
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const err = new RepoError(describe(res.status, text), { status: res.status, detail: text.slice(0, 500) });
      throw err;
    }
    return res.status === 204 ? null : res.json();
  }

  function describe(status, text) {
    if (status === 401) return 'GitHub 權杖無效或已過期（GITHUB_TOKEN），請聯絡網站管理員';
    if (status === 403 && /rate limit/i.test(text)) return 'GitHub 暫時限制存取次數，請過幾分鐘再試';
    if (status === 403 || status === 404) return 'GitHub 權杖沒有這個 repo 的權限，請聯絡網站管理員';
    return `GitHub 回應錯誤（${status}），請稍後再試`;
  }

  return {
    kind: 'github',

    async getHead() {
      const r = await gh('GET', `/git/ref/${refPath}`);
      return r.object.sha;
    },

    /** 某個 commit 的完整檔案清單：Map<path, blobSha> */
    async getTree(commitSha) {
      if (treeCache.has(commitSha)) return treeCache.get(commitSha);
      const commit = await gh('GET', `/git/commits/${commitSha}`);
      const tree = await gh('GET', `/git/trees/${commit.tree.sha}?recursive=1`);
      if (tree.truncated) throw new RepoError('repo 檔案太多，GitHub 無法一次列出');
      const files = new Map();
      for (const e of tree.tree) if (e.type === 'blob') files.set(e.path, e.sha);
      const result = { treeSha: commit.tree.sha, files, parent: commit.parents[0]?.sha || null };
      if (treeCache.size > 50) treeCache.delete(treeCache.keys().next().value);
      treeCache.set(commitSha, result);
      return result;
    },

    async getBlob(sha) {
      if (blobCache.has(sha)) return blobCache.get(sha);
      const r = await gh('GET', `/git/blobs/${sha}`);
      const buf = Buffer.from(r.content, r.encoding === 'base64' ? 'base64' : 'utf8');
      blobCache.set(sha, buf);
      blobBytes += buf.length;
      while (blobBytes > 80 * 1024 * 1024 && blobCache.size) {
        const [k, v] = blobCache.entries().next().value;
        blobCache.delete(k);
        blobBytes -= v.length;
      }
      return buf;
    },

    async createBlob(buf) {
      const r = await gh('POST', '/git/blobs', { content: buf.toString('base64'), encoding: 'base64' });
      return r.sha;
    },

    /** changes: [{ path, sha }]，sha 為 null 表示刪除 */
    async commitChanges({ headSha, treeSha, changes, message }) {
      const tree = await gh('POST', '/git/trees', {
        base_tree: treeSha,
        tree: changes.map((ch) => ({ path: ch.path, mode: '100644', type: 'blob', sha: ch.sha })),
      });
      const commit = await gh('POST', '/git/commits', { message, tree: tree.sha, parents: [headSha] });
      try {
        await gh('PATCH', `/git/refs/${refPath}`, { sha: commit.sha, force: false });
      } catch (e) {
        if (e.status === 422 || e.status === 409) throw new ConflictError(undefined, { headMoved: true });
        throw e;
      }
      return commit.sha;
    },

    /** 修改過這些路徑的 commit，新的在前 */
    async listCommits(paths, limit = 30) {
      const lists = await Promise.all(
        paths.map((p) =>
          gh('GET', `/commits?sha=${encodeURIComponent(branch)}&path=${encodeURIComponent(p)}&per_page=${limit}`),
        ),
      );
      const seen = new Map();
      for (const c of lists.flat()) {
        if (seen.has(c.sha)) continue;
        seen.set(c.sha, {
          sha: c.sha,
          message: c.commit.message,
          date: c.commit.committer?.date || c.commit.author?.date,
          author: c.commit.author?.name || '',
          parent: c.parents?.[0]?.sha || null,
        });
      }
      return [...seen.values()].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, limit);
    },

    async getCommit(sha) {
      const c = await gh('GET', `/git/commits/${sha}`);
      return { sha: c.sha, message: c.message, date: c.committer?.date, parent: c.parents[0]?.sha || null };
    },

    /** base 與 head 的關係：ahead（head 比較新）/ behind / identical / diverged */
    async compare(baseSha, headSha) {
      if (baseSha === headSha) return 'identical';
      const r = await gh('GET', `/compare/${baseSha}...${headSha}?per_page=1`);
      return r.status;
    },
  };
}
