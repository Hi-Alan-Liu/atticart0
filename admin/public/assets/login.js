const form = document.getElementById('login');
const err = document.getElementById('err');
const btn = form.querySelector('button');
document.getElementById('username').focus();

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  err.hidden = true;
  const username = form.username.value.trim();
  const password = form.password.value;
  if (!username || !password) {
    err.textContent = '請輸入帳號和密碼';
    err.hidden = false;
    return;
  }
  btn.disabled = true;
  btn.textContent = '登入中…';
  try {
    const res = await fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      location.replace('/');
      return;
    }
    err.textContent = data.error || '登入失敗，請再試一次';
  } catch {
    err.textContent = '網路連線有問題，請稍後再試';
  }
  err.hidden = false;
  btn.disabled = false;
  btn.textContent = '登入';
  form.password.select();
});
