// 本機測試用的假 GitHub（設定 GITHUB_MOCK_DIR 時啟用）。
// 第一次啟動時把 repo 的 src/data/content 與 src/assets/{works,products} 複製到 mock 資料夾當作第一個 commit，
// 之後所有存檔都寫在 mock 資料夾裡，絕不會碰到真正的專案檔案。
//   <mock>/objects/<sha>   檔案內容（與 git 相同的 blob sha）
//   <mock>/state.json      commits 與 branch 指向
//   <mock>/worktree/       目前 head 的檔案（方便直接查看結果）
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ConflictError, RepoError } from './errors.js';

const SEED_DIRS = ['src/data/content', 'src/assets/works', 'src/assets/products'];

export function gitBlobSha(buf) {
  return createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
}

export function createMockRepo({ dir, seedDir, deployDelayMs = 40_000 }) {
  const objects = path.join(dir, 'objects');
  const stateFile = path.join(dir, 'state.json');
  fs.mkdirSync(objects, { recursive: true });

  let state;
  if (fs.existsSync(stateFile)) {
    state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  } else {
    const tree = {};
    for (const d of SEED_DIRS) {
      const abs = path.join(seedDir, d);
      if (!fs.existsSync(abs)) continue;
      for (const name of fs.readdirSync(abs)) {
        const buf = fs.readFileSync(path.join(abs, name));
        const sha = gitBlobSha(buf);
        fs.writeFileSync(path.join(objects, sha), buf);
        tree[`${d}/${name}`] = sha;
      }
    }
    // 讓「已上線」狀態一開始就成立：第一個 commit 的時間設在很久以前
    state = { ref: null, commits: {} };
    const sha = addCommit(tree, null, '初始內容（從專案複製到 mock）', new Date(Date.now() - 86400_000).toISOString());
    state.ref = sha;
    save();
  }

  function addCommit(tree, parent, message, date = new Date().toISOString()) {
    const sha = createHash('sha1').update(JSON.stringify({ tree, parent, message, date, r: Math.random() })).digest('hex');
    state.commits[sha] = { tree, parent, message, date };
    return sha;
  }

  function save() {
    fs.writeFileSync(stateFile, JSON.stringify(state));
    const wt = path.join(dir, 'worktree');
    fs.rmSync(wt, { recursive: true, force: true });
    for (const [p, sha] of Object.entries(state.commits[state.ref].tree)) {
      const abs = path.join(wt, p);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.copyFileSync(path.join(objects, sha), abs);
    }
  }

  function commitOf(sha) {
    const c = state.commits[sha];
    if (!c) throw new RepoError(`找不到 commit ${sha}`, { status: 404 });
    return c;
  }

  const touches = (a, b, prefixes) => {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) if (a[k] !== b[k] && prefixes.some((p) => k === p || k.startsWith(p + '/'))) return true;
    return false;
  };

  const repo = {
    kind: 'mock',
    async getHead() {
      return state.ref;
    },
    async getTree(sha) {
      const c = commitOf(sha);
      return { treeSha: `tree:${sha}`, files: new Map(Object.entries(c.tree)), parent: c.parent };
    },
    async getBlob(sha) {
      const f = path.join(objects, sha);
      if (!/^[0-9a-f]{40}$/.test(sha) || !fs.existsSync(f)) throw new RepoError('找不到檔案內容', { status: 404 });
      return fs.readFileSync(f);
    },
    async createBlob(buf) {
      const sha = gitBlobSha(buf);
      fs.writeFileSync(path.join(objects, sha), buf);
      return sha;
    },
    async commitChanges({ headSha, treeSha, changes, message }) {
      if (state.ref !== headSha) throw new ConflictError(undefined, { headMoved: true });
      const tree = { ...commitOf(treeSha.replace(/^tree:/, '')).tree };
      for (const ch of changes) {
        if (ch.sha === null) delete tree[ch.path];
        else {
          if (!fs.existsSync(path.join(objects, ch.sha))) throw new RepoError(`blob ${ch.sha} 不存在`);
          tree[ch.path] = ch.sha;
        }
      }
      const sha = addCommit(tree, headSha, message);
      state.ref = sha;
      save();
      return sha;
    },
    async listCommits(paths, limit = 30) {
      const out = [];
      for (let sha = state.ref; sha && out.length < limit; sha = state.commits[sha].parent) {
        const c = state.commits[sha];
        const parentTree = c.parent ? state.commits[c.parent].tree : {};
        if (touches(c.tree, parentTree, paths)) {
          out.push({ sha, message: c.message, date: c.date, author: 'mock', parent: c.parent });
        }
      }
      return out;
    },
    async getCommit(sha) {
      const c = commitOf(sha);
      return { sha, message: c.message, date: c.date, parent: c.parent };
    },
    async compare(baseSha, headSha) {
      if (baseSha === headSha) return 'identical';
      commitOf(baseSha);
      commitOf(headSha);
      const isAncestor = (a, b) => {
        for (let s = b; s; s = state.commits[s].parent) if (s === a) return true;
        return false;
      };
      if (isAncestor(baseSha, headSha)) return 'ahead';
      if (isAncestor(headSha, baseSha)) return 'behind';
      return 'diverged';
    },

    /** 假前台：模擬「push 後 deployDelayMs 才上線」，給 /__mock-site/version.json 用 */
    deployedCommit() {
      const cutoff = Date.now() - deployDelayMs;
      for (let sha = state.ref; sha; sha = state.commits[sha].parent) {
        if (Date.parse(state.commits[sha].date) <= cutoff) return sha;
      }
      return null;
    },
  };
  return repo;
}
