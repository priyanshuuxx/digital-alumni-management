import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../server/app.js';
import { jwtSecret } from '../server/config/settings.js';
import User from '../server/models/User.js';
import Alumni from '../server/models/Alumni.js';
import MentorshipRequest from '../server/models/MentorshipRequest.js';

const password = 'CampusExample1';
const dbName = `alumni_test_${randomUUID().replaceAll('-', '')}`;
const inbox = [];
let server, base, student, alumnus, admin;

before(async () => {
  await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 5000 });
  await Promise.all([User.init(), Alumni.init()]);
  server = createApp({ mail: { send: async (message) => { inbox.push(message); } } }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

async function request(path, { method = 'GET', body, cookie, origin } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (origin) headers.Origin = origin;
  const response = await fetch(`${base}${path.startsWith('/api/') ? path : '/api/v1' + path}`, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json(), headers: response.headers, cookie: response.headers.get('set-cookie')?.split(';')[0] };
}

async function emailToken(to, subject) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const message = inbox.findLast((entry) => entry.to === to && entry.subject.includes(subject));
    if (message) return new URLSearchParams(new URL(message.text.split('\n\n')[1]).hash.slice(1)).get('token');
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  assert.fail(`Expected ${subject} mail`);
}

test('registration, role restrictions, signed sessions and directory compatibility', async () => {
  assert.equal((await request('/health')).status, 200);
  assert.equal((await request('/api/health')).status, 200);
  assert.equal((await request('/missing')).status, 404);
  assert.equal((await request('/auth/me')).status, 401);
  assert.equal((await request('/auth/register', { method: 'POST', body: { role: 'admin' } })).status, 403);

  const profile = { name: 'Fictional Student', email: 'student@example.test', password, graduationYear: new Date().getFullYear(), department: 'Design', enrollmentNumber: 'TEST-001' };
  student = await request('/auth/register', { method: 'POST', body: profile });
  assert.equal(student.status, 201);
  assert.equal(student.body.user.role, 'student');
  assert.match(student.headers.get('set-cookie'), /HttpOnly/i);
  assert.match(student.headers.get('set-cookie'), /SameSite=Lax/i);
  assert.equal(student.body.user.passwordHash, undefined);
  const stored = await User.findOne({ email: profile.email }).select('+passwordHash');
  assert.notEqual(stored.passwordHash, password);
  assert.equal(await bcrypt.compare(password, stored.passwordHash), true);
  assert.equal((await request('/auth/register', { method: 'POST', body: { ...profile, email: profile.email.toUpperCase() } })).status, 409);
  assert.equal((await request('/auth/login', { method: 'POST', body: { ...profile, password: 'Incorrect1' } })).status, 401);
  assert.equal((await request('/auth/me', { cookie: student.cookie })).status, 200);
  const expired = jwt.sign({ sub: stored.id, ver: 0 }, jwtSecret, { expiresIn: -1 });
  assert.equal((await request('/auth/me', { cookie: `alumni_session=${expired}` })).status, 401);

  alumnus = await request('/auth/register', { method: 'POST', body: { ...profile, name: 'Fictional Alumnus', role: 'alumni', email: 'alumnus@example.test', enrollmentNumber: '', institution: 'Example University' } });
  assert.equal(alumnus.status, 201);
  assert.equal(alumnus.body.user.verificationStatus, 'pending');
  assert.equal((await Alumni.findOne({ email: 'alumnus@example.test' })).status, 'Pending');
  assert.equal((await request('/analytics', { cookie: student.cookie })).status, 403);
  assert.equal((await request('/users/pending-alumni', { cookie: student.cookie })).status, 403);
  assert.equal((await request('/auth/logout', { method: 'POST', cookie: student.cookie, origin: 'https://unrelated.example.test' })).status, 403);
  assert.match((await request('/auth/logout', { method: 'POST', cookie: student.cookie })).headers.get('set-cookie'), /alumni_session=;/);
});

test('role dashboards use persisted counts and keep mentorship details scoped to participants', async () => {
  const adminRecord = await User.create({ role: 'admin', name: 'Fictional Administrator', email: 'admin@example.test', passwordHash: await bcrypt.hash(password, 12) });
  admin = await request('/auth/login', { method: 'POST', body: { email: adminRecord.email, password, role: 'admin' } });
  const other = await User.create({ role: 'student', name: 'Unrelated Student', email: 'other@example.test', passwordHash: 'unused-test-field' });
  await MentorshipRequest.create([
    { requester: student.body.user.id, mentor: alumnus.body.user.id, topic: 'Portfolio review', message: 'Confidential student note' },
    { requester: other.id, mentor: alumnus.body.user.id, topic: 'Interview practice', message: 'Different confidential note' },
  ]);
  const studentView = (await request('/dashboard', { cookie: student.cookie })).body;
  assert.deepEqual(studentView.mentorship.map((row) => row.topic), ['Portfolio review']);
  assert.equal(studentView.mentorship[0].message, undefined);
  assert.equal(studentView.totals.students, undefined);
  const alumniView = (await request('/dashboard', { cookie: alumnus.cookie })).body;
  assert.equal(alumniView.totals.pendingMentorship, 2);
  const adminView = (await request('/dashboard', { cookie: admin.cookie })).body;
  assert.equal(adminView.totals.students, 2);
  assert.equal(adminView.totals.pending, 1);
  assert.equal(adminView.totals.activeMentorship, 2);
  assert.equal((await request('/analytics', { cookie: admin.cookie })).status, 200);
});

test('verification and recovery links are one-time and password reset revokes sessions', async () => {
  const email = 'student@example.test';
  const verify = await emailToken(email, 'Verify');
  assert.equal((await request('/auth/email-verification/confirm', { method: 'POST', body: { token: verify } })).status, 200);
  assert.equal((await request('/auth/email-verification/confirm', { method: 'POST', body: { token: verify } })).status, 400);
  assert.equal((await request('/auth/me', { cookie: student.cookie })).body.user.emailVerified, true);

  const forgot = await request('/auth/forgot-password', { method: 'POST', body: { email } });
  const unknown = await request('/auth/forgot-password', { method: 'POST', body: { email: 'unknown@example.test' } });
  assert.deepEqual(forgot.body, unknown.body);
  assert.equal(forgot.status, 202);
  const reset = await emailToken(email, 'Reset');
  const record = await User.findOne({ email }).select('+passwordReset');
  assert.notEqual(record.passwordReset.digest, reset);
  const args = { method: 'POST', body: { token: reset, password: 'ResetExample1' } };
  const results = await Promise.all([request('/auth/reset-password', args), request('/auth/reset-password', args)]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 400]);
  assert.equal((await request('/auth/me', { cookie: student.cookie })).status, 401);
  const login = await request('/auth/login', { method: 'POST', body: { email, password: 'ResetExample1' } });
  assert.equal(login.status, 200);
  const changed = await request('/auth/password', { method: 'PATCH', cookie: login.cookie, body: { currentPassword: 'ResetExample1', newPassword: 'ChangedExample1' } });
  assert.equal(changed.status, 200);
  assert.equal((await request('/auth/me', { cookie: login.cookie })).status, 401);
  assert.equal((await request('/auth/me', { cookie: changed.cookie })).status, 200);
});
