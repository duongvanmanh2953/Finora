#!/usr/bin/env node
import readline from 'readline';
import '../envLoader';
import { generateSecurePassword } from '../auth/security';
import { runResetInDocker } from './adminResetTarget';

const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_BOOTSTRAP_EMAIL || 'admin@tichsan.vn';

function askSecurityKey(query: string): Promise<string> {
  // Let readline own input and editing. Mixing raw data listeners with readline
  // duplicated terminal echo and treated pasted control sequences as key content.
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.once('SIGINT', () => {
      rl.close();
      console.log('\n[ĐÃ HỦY] Thao tác bị hủy bởi người dùng.');
      process.exit(130);
    });
    rl.once('close', () => {
      // EOF must never leave a pending prompt or proceed with a partial key.
      resolve('');
    });
    rl.question(query, answer => {
      resolve(answer.trim());
      rl.close();
    });
  });
}

async function runAdminReset() {
  const args = process.argv.slice(2);
  const dockerStatus = runResetInDocker(args);
  if (dockerStatus !== null) process.exit(dockerStatus);

  console.log(`Đích reset: database tại ${process.cwd()}/.data (môi trường hiện tại).`);
  console.log('\n======================================================================');
  console.log('       TÍCH SẢN / FINORA — CÔNG CỤ RESET MẬT KHẨU QUẢN TRỊ VIÊN       ');
  console.log('======================================================================');

  let providedKey = '';
  let providedEmail = '';

  // 1. Check if key provided via CLI argument: e.g. pnpm admin:reset --key=<key> --email=<email>
  for (const arg of args) {
    if (arg.startsWith('--key=')) {
      providedKey = arg.replace('--key=', '').trim();
    } else if (arg.startsWith('--email=')) {
      providedEmail = arg.replace('--email=', '').trim();
    } else if (!arg.startsWith('-') && !providedKey) {
      providedKey = arg.trim();
    }
  }

  const expectedKey = process.env.ADMIN_SECURITY_KEY?.trim() || '';
  if (!expectedKey) {
    console.error('\n[LỖI BẢO MẬT] Chưa thiết lập biến môi trường ADMIN_SECURITY_KEY!');
    console.error('   Vui lòng cấu hình ADMIN_SECURITY_KEY trong tệp .env trước khi thực thi công cụ này.');
    console.error('======================================================================\n');
    process.exit(1);
  }

  // 2. If not provided via CLI, ask interactively
  if (!providedKey) {
    console.log('Mã nhập sẽ hiển thị để bạn kiểm tra; có thể dán và dùng phím xóa. Ctrl+C để hủy.');
    providedKey = await askSecurityKey('Nhập mã xác nhận bảo mật quyền Quản trị (Master Key): ');
  }

  // Verify Master Key
  if (providedKey !== expectedKey) {
    console.error('\n[LỖI XÁC THỰC] Mã bảo mật không chính xác!');
    console.error(`   Yêu cầu nhập đúng mã bảo mật được cấu hình trong ADMIN_SECURITY_KEY.`);
    console.error('======================================================================\n');
    process.exit(1);
  }

  const adminEmail = providedEmail || process.env.ADMIN_EMAIL || process.env.ADMIN_BOOTSTRAP_EMAIL || DEFAULT_ADMIN_EMAIL;

  try {
    // Initialize storage only after target selection and master-key verification.
    const { db } = await import('../db/database');
    // Generate high-entropy secure new password
    const newPassword = generateSecurePassword(16);

    // Rotate password with forced authorization (bypass cooldown since master key is verified)
    const result = db.rotateAdminPassword(newPassword, adminEmail, true);

    console.log('\n[THÀNH CÔNG] Đã cấp mới mật khẩu Quản trị viên Tối cao!');
    console.log('----------------------------------------------------------------------');
    console.log(`  • Email Quản trị  : ${result.admin.email}`);
    console.log(`  • Mật khẩu mới    : ${newPassword}`);
    console.log(`  • Trạng thái mã hóa: Đã băm an toàn (scrypt memory-hard hash) trong database`);
    console.log(`  • Phiên đăng nhập : ĐÃ THU HỒI & ĐĂNG XUẤT TOÀN BỘ THIẾT BỊ CŨ`);
    console.log(`  • Vai trò         : Quản trị viên Tối cao (ROOT ADMIN)`);
    console.log('----------------------------------------------------------------------');
    console.log('LƯU Ý BẢO MẬT:');
    console.log('  1. Mật khẩu mới CHỈ hiển thị đúng một lần duy nhất tại terminal này.');
    console.log('  2. Hệ thống KHÔNG lưu trữ mật khẩu ở dạng văn bản thô (plaintext).');
    console.log('  3. Vui lòng sao chép và lưu mật khẩu vào phần mềm quản lý mật khẩu của bạn.');
    console.log('======================================================================\n');
    process.exit(0);
  } catch (err: any) {
    console.error('\n[LỖI THỰC THI]');
    console.error(`   ${err.message}`);
    console.error('======================================================================\n');
    process.exit(1);
  }
}

runAdminReset();

