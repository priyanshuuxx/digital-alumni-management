import { localMongo } from '../server/config/localMongo.js';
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
  await mongoose.connect(localMongo(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017'), { dbName, serverSelectionTimeoutMS: 5000 });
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

test('single institution configuration persists and governs registration and student review', async () => {
  const config = (await request('/institution')).body;
  const policy = {...config, name:'Example College', departments:['Design'], programs:['BDes'], batches:[new Date().getFullYear()], studentReview:true, alumniEnrollment:true};
  assert.equal((await request('/institution',{method:'PUT',cookie:alumnus.cookie,body:policy})).status,403);
  assert.equal((await request('/institution',{method:'PUT',cookie:admin.cookie,body:policy})).status,200);
  assert.equal((await request('/institution')).body.name,'Example College');
  const profile = {name:'Review Student',email:'review@example.test',password,graduationYear:policy.batches[0],department:'Design',enrollmentNumber:'EX-01',program:'BDes'};
  assert.equal((await request('/auth/register',{method:'POST',body:{...profile,program:'Invalid'}})).status,400);
  const member = await request('/auth/register',{method:'POST',body:profile});
  assert.equal(member.status,201);
  assert.equal(member.body.user.verificationStatus,'pending');
  assert.equal((await request('/dashboard',{cookie:member.cookie})).status,403);
  assert.equal((await request('/users/'+member.body.user.id+'/verification',{method:'PATCH',cookie:admin.cookie,body:{decision:'verified'}})).status,200);
  assert.equal((await request('/dashboard',{cookie:member.cookie})).status,200);
});

test('accepted connections belong to their participants and audit history is administrator-only', async () => {
  const who = await request('/auth/login',{method:'POST',body:{email:'student@example.test',password:'ChangedExample1'}});
  await User.updateOne({_id:alumnus.body.user.id},{$set:{verificationStatus:'verified'}});
  const made=await request('/connections',{method:'POST',cookie:who.cookie,body:{userId:alumnus.body.user.id}});
  assert.equal(made.status,201);
  const path='/connections/'+made.body._id;
  assert.equal((await request(path,{method:'PATCH',cookie:who.cookie})).status,404);
  assert.equal((await request(path,{method:'PATCH',cookie:alumnus.cookie})).body.status,'accepted');
  assert.equal((await request(path,{method:'DELETE',cookie:who.cookie})).status,200);
  assert.equal((await request('/audit-logs',{cookie:who.cookie})).status,403);
  assert.ok((await request('/audit-logs?resource=institution',{cookie:admin.cookie})).body.total>=1);
});

test('mentor scoring and scheduling honor profile alignment and conflicting reservations', async () => {
  const {scoreMentor}=await import('../server/services/mentorScore.js');
  const studentProfile={skills:['React.js'], desiredSkills:[],careerInterests:['engineer'],targetRole:'', mentorshipTopics:['Design'],department:'Design'};
  const mentorProfile={skills:['ReactJS'],jobTitle:'Software engineer',employmentSector:'Software',mentorshipTopics:['Design'],department:'Design',openToMentoring:true};
  assert.equal(scoreMentor(studentProfile,mentorProfile).matchScore,100);
  const requests=await MentorshipRequest.find({mentor:alumnus.body.user.id});
  const scheduledAt=new Date(Date.now()+86400000).toISOString();
  for(const row of requests)assert.equal((await request('/mentorship/requests/'+row.id,{method:'PATCH',cookie:alumnus.cookie,body:{status:'Accepted'}})).status,200);
  const results=await Promise.all(requests.map(row=>request('/mentorship/requests/'+row.id,{method:'PATCH',cookie:alumnus.cookie,body:{status:'Scheduled',scheduledAt}})));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
});

test('CSV preview is read-only and document access is checked for each reader',async()=>{
  const record={name:'Example Graduate',email:'csv@example.test',graduationYear:2020,department:'Design'};
  const batch={method:'POST',cookie:admin.cookie,body:{records:[record,record]}};
  const preview=await request('/alumni/import/preview',batch);
  assert.equal(preview.body.ready.length,1);
  assert.equal(preview.body.errors.length,1);
  assert.equal(await Alumni.countDocuments({email:record.email}),0);
  assert.equal((await request('/alumni/import',batch)).body.imported,1);
  const upload=await fetch(base+'/api/v1/documents/verification',{method:'PUT',headers:{Cookie:alumnus.cookie,'Content-Type':'application/pdf'},body:'%PDF-1.4\n%%EOF'});
  assert.equal(upload.status,200);
  const path='/documents/'+alumnus.body.user.id+'/verification';
  assert.equal((await request(path,{cookie:alumnus.cookie})).status,403);
  const download=await fetch(base+'/api/v1'+path,{headers:{Cookie:admin.cookie}});
  assert.equal(download.headers.get('content-type'),'application/pdf');
  assert.match(await download.text(),/^%PDF/);
});

test('directory sorts and paginates matching records and skill comparison normalizes aliases',async()=>{
  const result=await request('/alumni?page=1&size=1&search=Example',{cookie:admin.cookie});
  assert.equal(result.status,200);assert.equal(result.body.rows.length,1);assert.ok(result.body.total>=1);
  await User.updateOne({_id:alumnus.body.user.id},{skills:['React.js','MongoDB']});
  await User.updateOne({_id:admin.body.user.id},{skills:['ReactJS','CSS']});
  const comparison=await request('/career/compare/'+alumnus.body.user.id,{cookie:admin.cookie});
  assert.deepEqual(comparison.body,{matching:['reactjs'],missing:['mongodb'],additional:['css'],percent:50});
});
