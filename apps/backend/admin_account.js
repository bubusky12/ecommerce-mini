import 'dotenv/config';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const rl = readline.createInterface({ input: stdin, output: stdout });
let connection;

try {
  const username = (await rl.question('Username [admin]: ')).trim() || 'admin';
  const password = await rl.question('Password: ');

  if (!password || password.length < 8) {
    throw new Error('Password wajib diisi dan minimal 8 karakter.');
  }

  connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || 3306,
  });

  const [rows] = await connection.execute(
    'SELECT COUNT(*) AS total FROM admins'
  );

  if (Number(rows[0].total) > 0) {
    throw new Error('Akun admin sudah ada. Script dihentikan.');
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  await connection.execute(
    'INSERT INTO admins (username, password) VALUES (?, ?)',
    [username, hashedPassword]
  );

  console.log(`Akun admin "${username}" berhasil dibuat.`);
} catch (error) {
  console.error('Gagal membuat akun:', error.message);
  process.exitCode = 1;
} finally {
  rl.close();
  if (connection) await connection.end();
}