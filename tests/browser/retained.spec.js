import { test, expect } from '@playwright/test';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import User from '../../server/models/User.js';
import Alumni from '../../server/models/Alumni.js';
import { jwtSecret } from '../../server/config/settings.js';

let admin, student, alumnus, mentor, tag;

test.beforeAll(async ({}, info) => {
  const database = process.env.BROWSER_TEST_DB;
  const uri = new URL(process.env.BROWSER_TEST_MONGO);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(uri.hostname) ||
      !/^alumni_browser_[a-f0-9]{32}$/.test(database) || uri.pathname !== '/' + database) {
    throw new Error('The retained-workflow suite requires its isolated localhost test database.');
  }
  await mongoose.connect(uri.href, { dbName: database });
  tag = info.project.name + '-' + randomUUID().slice(0, 8);
  const members = ['admin', 'student', 'alumni'].map(role => ({
    role, name: 'Review ' + role + ' ' + tag, email: role + '-' + tag + '@example.test',
    passwordHash: 'test-session-only', institution: 'Example College', department: 'Design',
    graduationYear: 2024, verificationStatus: role === 'alumni' ? 'pending' : 'not_required',
  }));
  [admin, student, alumnus] = await User.create(members);
  mentor = await User.create({
    ...members[2], name:'Fictional Mentor ' + tag, email:'mentor-' + tag + '@example.test',
    verificationStatus:'verified', openToMentoring:true, company:'Example Studio', jobTitle:'Designer',
  });
  await Alumni.create({name:mentor.name,email:mentor.email,role:mentor.jobTitle,company:mentor.company,department:'Design',graduationYear:2024,status:'Connected'});
});

test.afterAll(async () => { await mongoose.disconnect(); });

async function openAs(page, account, route) {
  // Portal.spec checks sign-in. These isolated fixture sessions let workflow tests
  // exercise real authorization without exhausting the shared login rate limit.
  const token = jwt.sign({ sub: account.id, ver: account.sessionVersion || 0 }, jwtSecret, { algorithm: 'HS256', expiresIn: '10m' });
  await page.context().addCookies([{ name: 'alumni_session', value: token, url: 'http://localhost:5274', httpOnly: true, sameSite: 'Lax' }]);
  await page.goto('/workspace/' + route);
}

async function noOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test('admin previews, cancels and confirms CSV; members search, paginate and bookmark', async ({ page }) => {
  await openAs(page, admin, 'directory');
  const group = 'Import ' + tag;
  const rows = Array.from({ length: 7 }, (_, i) =>
    [group + ' ' + i, 'import-' + tag + '-' + i + '@example.test', 2019, 'Design'].join(','));
  const csv = Buffer.from(['name,email,graduationYear,department', ...rows, rows[0], 'Missing,,,'].join('\n'));

  async function previewCsv() {
    const options = page.getByRole('button', {name:'More directory options'});
    if (await options.getAttribute('aria-expanded') !== 'true') await options.click();
    const picker = page.waitForEvent('filechooser');
    await page.getByRole('button', {name:'Import alumni CSV'}).click();
    await (await picker).setFiles({ name:'directory.csv', mimeType:'text/csv', buffer:csv });
    const dialog = page.getByRole('dialog',{ name:'CSV import preview' });
    await expect(dialog).toContainText('7 ready · 2 skipped');
    return dialog;
  }
  await (await previewCsv()).getByRole('button',{name:'Cancel'}).click();
  expect(await Alumni.countDocuments({email:'import-' + tag + '-0@example.test'})).toBe(0);
  await (await previewCsv()).getByRole('button',{name:'Confirm import'}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await openAs(page, student, 'directory');
  await page.getByPlaceholder('Search alumni...').fill(group);
  const table = page.locator('.directory-section table');
  await expect(table.locator('tbody tr')).toHaveCount(6);
  await expect(table).toContainText(group + ' 0');
  await page.getByRole('button', {name:'Next', exact:true}).click();
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await expect(table).toContainText(group + ' 6');
  await table.getByRole('button',{name: new RegExp('Save ' + group + ' 6')}).click();
  await page.getByRole('button',{name:/^Saved\s*1$/}).click();
  await expect(table).toContainText(group + ' 6');
  await table.getByRole('button',{name:new RegExp('Remove ' + group + ' 6')}).click();
  await expect(page.getByText('No saved profiles yet')).toBeVisible();
  await noOverflow(page);
});

test('admin rejects, alumnus resubmits, admin approves and suspends/restores', async ({ page }) => {
  await openAs(page, admin, 'verification');
  const card=page.locator('.verification-card').filter({hasText:alumnus.email});
  await card.getByLabel(/Review note/).fill('Please confirm your enrollment details.');
  await card.getByRole('button',{name:'Reject'}).click();
  await expect(card).toHaveCount(0);

  await openAs(page, alumnus, 'profile');
  const submission = page.locator('form').filter({has:page.getByRole('heading',{name:'Resubmit verification'})});
  await submission.getByLabel('Institution',{exact:true}).fill('Example College');
  await submission.getByLabel('Enrollment number').fill('BROWSER-' + tag);
  await submission.getByRole('button',{name:'Resubmit for review'}).click();
  await expect(submission).toHaveCount(0);

  await openAs(page, admin,'verification');
  await expect(card).toContainText('BROWSER-' + tag);
  await card.getByLabel(/Review note/).fill('Enrollment details reviewed.');
  await card.getByRole('button',{name:/Approve/}).click();
  await expect(card).toHaveCount(0);
  await page.goto('/workspace/members');
  const row = page.getByRole('row').filter({hasText:alumnus.email});
  await row.getByText('Review notes').click();
  await expect(row).toContainText('Enrollment details reviewed.');
  page.once('dialog', d=>d.accept());
  await row.getByRole('button',{name:'Suspend'}).click();
  await expect(row.getByRole('button',{name:'Restore'})).toBeVisible();
  page.once('dialog', d=>d.accept());
  await row.getByRole('button',{name:'Restore'}).click();
  await expect(row.getByRole('button',{name:'Suspend'})).toBeVisible();
  await noOverflow(page);
});

test('calendar creates an event, persists a student RSVP, cancels and moderates',async({page})=>{
  const title='Portfolio workshop ' + tag;
  await openAs(page,admin,'events');
  await page.getByRole('button',{name:'Create event'}).click();
  const form=page.locator('form').filter({has:page.getByLabel('Event name')});
  await form.getByLabel('Event name').fill(title);
  await form.getByLabel('Description').fill('A fictional workshop for local testing.');
  await form.getByLabel('Date & time').fill(new Date(Date.now()+7*86400000).toISOString().slice(0,16));
  await form.getByLabel('Format').selectOption('Hybrid');
  await form.getByLabel('Location or link').fill('Example hall');
  await form.getByLabel('Capacity').fill('2');
  await form.getByRole('button',{name:'Publish event'}).click();
  const event=page.locator('article').filter({has: page.getByRole('heading',{name:title,exact:true})});
  await expect(event).toBeVisible();
  await openAs(page,student,'events');
  await event.getByRole('button',{name:'Join event'}).click();
  await expect(event.getByRole('button',{name:'Going'})).toBeVisible();
  await page.reload();
  await event.getByRole('button',{name:'Going'}).click();
  await expect(event.getByRole('button',{name:'Join event'})).toBeVisible();
  await noOverflow(page);
  await openAs(page,admin,'events');
  page.once('dialog',d=>d.accept());
  await event.getByRole('button',{name:'Delete ' + title}).click();
  await expect(event).toHaveCount(0);
});

test('student connects and exchanges messages with a verified directory member', async ({ page }) => {
  await openAs(page,student,'directory');
  const search = page.getByPlaceholder('Search alumni...');
  await search.fill(mentor.name);
  const person = page.locator('.directory-section tbody tr').filter({hasText:mentor.name});
  await person.locator('.person-cell').click();
  const connectionCreated = page.waitForResponse((response) => response.url().endsWith('/api/v1/connections') && response.request().method() === 'POST' && response.status() === 201);
  await page.getByRole('button',{name:'Connect',exact:true}).click();
  await connectionCreated;
  await openAs(page,mentor,'connections');
  const incoming=page.locator('article').filter({hasText:student.name});
  await incoming.getByRole('button',{name:'Accept'}).click();
  await expect(incoming).toContainText('accepted');

  await openAs(page,student,'directory');
  await search.fill(mentor.name);
  await person.getByRole('button',{name:'Message ' + mentor.name, exact:true}).click();
  const opening='Local message ' + tag;
  await page.getByPlaceholder('Write a thoughtful first message…').fill(opening);
  await page.getByRole('button',{name:'Send message'}).click();
  await expect(page.getByText(opening, {exact:true}).last()).toBeVisible();
  await openAs(page,mentor,'messages');
  await expect(page.getByText(opening,{exact:true}).last()).toBeVisible();
  const reply='Reply for ' + tag;
  await page.getByPlaceholder('Write a message…').fill(reply);
  await page.getByRole('button',{name:'Send',exact:true}).click();
  await openAs(page,student,'messages');
  await expect(page.getByText(reply,{exact:true}).last()).toBeVisible();
  await noOverflow(page);
});

test('workplace visit publication, student reservation, owner review and removal', async ({page})=>{
  const title = 'Workplace visit ' + tag;
  await openAs(page,mentor,'opportunities');
  await page.getByRole('button',{name:'Share an opportunity',exact:true}).click();
  const form=page.locator('form').filter({has:page.getByLabel('Post type')});
  await form.getByLabel('Post type').selectOption('office_visit');
  await form.getByLabel('Visit title').fill(title);
  await form.getByLabel('Organization').fill('Example Studio');
  await form.getByLabel('Location',{exact:true}).fill('Local test office');
  await form.getByLabel('Visit date & time').fill(new Date(Date.now()+14*86400000).toISOString().slice(0,16));
  await form.getByLabel('Student places').fill('2');
  await form.getByLabel('Details').fill('Fictional visit for student career exploration.');
  await form.getByRole('button',{name:'Publish post'}).click();
  const card=page.locator('.opportunity-card').filter({hasText:title});
  await expect(card).toBeVisible();
  await openAs(page,student,'opportunities');
  await page.getByLabel('Opportunity type').selectOption('office_visit');
  await page.getByPlaceholder('Search roles, organizations, or places').fill(title);
  await card.getByRole('button',{name:'Request a place'}).click();
  const application=page.locator('form').filter({has:page.getByLabel('Note for the alum')});
  await application.getByLabel('Note for the alum').fill('I would like to see the design team.');
  await application.getByRole('button',{name:'Request a place'}).click();
  await expect(card).toContainText('Submitted');
  await openAs(page,mentor,'opportunities');
  await page.getByRole('button',{name:/My posts/}).click();
  const applicant=card.locator('.applicant-row').filter({hasText:student.name});
  await applicant.getByRole('combobox').selectOption('Accepted');
  await expect(applicant.getByRole('combobox')).toHaveValue('Accepted');
  await openAs(page,student,'opportunities');
  await page.getByRole('button',{name:/My applications/}).click();
  await expect(card).toContainText('Accepted');
  await noOverflow(page);
  await openAs(page,mentor,'opportunities');
  page.once('dialog',d=>d.accept());
  await card.getByRole('button',{name:'Remove opportunity'}).click();
  await expect(card).toHaveCount(0);
});
