export class RepoError extends Error {
  constructor(message, { status, detail, cause } = {}) {
    super(message, { cause });
    this.status = status;
    this.detail = detail;
  }
}

/** 存檔時 GitHub 上的內容已經被其他人（或另一個分頁）更新 */
export class ConflictError extends Error {
  /** headMoved：只是 branch 被推進（更新 ref 失敗），不一定是同一個檔案被改，可以重試 */
  constructor(message = '內容已被更新，請重新整理後再修改', { headMoved = false } = {}) {
    super(message);
    this.headMoved = headMoved;
  }
}
