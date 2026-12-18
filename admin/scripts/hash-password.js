// 產生 ADMIN_PASSWORD_HASH：npm run hash-password -- '你的密碼'，或不帶參數改用互動輸入
import { createInterface } from 'node:readline';
import { hashPassword } from '../src/password.js';

async function ask() {
  if (!process.stdin.isTTY) {
    // 從管線讀入：echo 密碼 | npm run hash-password
    let data = '';
    for await (const chunk of process.stdin) data += chunk;
    return data.replace(/\r?\n$/, '');
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  // 輸入時不顯示密碼
  rl._writeToOutput = (s) => {
    if (s.includes('請輸入')) rl.output.write(s);
  };
  const pw = await new Promise((resolve) => rl.question('請輸入後台密碼：', resolve));
  rl.close();
  process.stdout.write('\n');
  return pw;
}

const password = process.argv[2] ?? (await ask());
if (!password || password.length < 10) {
  console.error('密碼至少要 10 個字元');
  process.exit(1);
}
console.log(await hashPassword(password));
