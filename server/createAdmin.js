import 'dotenv/config';
import readline from 'node:readline';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is required. Configure it in .env before creating an administrator.');
  process.exit(1);
}

const ask = (question) => new Promise((resolve) => {
  const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
  terminal.question(question, (answer) => { terminal.close(); resolve(answer.trim()); });
});
const askSecret = (question) => new Promise((resolve) => {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
    terminal.question(question, (answer) => { terminal.close(); resolve(answer); });
    return;
  }
  process.stdout.write(question);
  let value = '';
  const onData = (chunk) => {
    const key = chunk.toString();
    if (key === '\r' || key === '\n') {
      process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.off('data', onData); process.stdout.write('\n'); resolve(value);
    } else if (key === '\u0003') { process.stdout.write('\n'); process.exit(130); }
    else if (key === '\u007f') value = value.slice(0, -1);
    else if (key >= ' ') value += key;
  };
  process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.on('data', onData);
});

try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const name = await ask('Administrator full name: ');
  const email = (await ask('Administrator email: ')).toLowerCase();
  const password = await askSecret('Password (10+ chars, upper/lower/number): ');
  if (name.length < 2 || name.length > 80) throw new Error('Name must be between 2 and 80 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error('Enter a valid email address.');
  if (password.length < 10 || password.length > 128 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) throw new Error('Password must include at least 10 characters, uppercase, lowercase, and a number.');
  if (await User.exists({ email })) throw new Error('An account with this email already exists.');
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12), role: 'admin', verificationStatus: 'not_required' });
  console.log(`Administrator account created for ${user.email}. Sign in from the app using the Admin account type.`);
} catch (error) {
  console.error(error.message || 'Could not create administrator account.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
