import { localMongo } from '../../server/config/localMongo.js';
import { test, expect } from '@playwright/test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../../server/models/User.js';

const password = 'BrowserCampus1';

test('authentication and dashboard remain usable at this viewport', async ({ page }, testInfo) => {
  const { project } = testInfo;
  const email = `student-${project.name}@example.test`;
  await page.goto('/workspace');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('link', { name: 'Register', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Administrator' })).toHaveCount(0);
  await page.getByLabel('Full name').fill('Fictional Student');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Expected graduation year').fill(String(new Date().getFullYear() + 1));
  await page.getByLabel('Department').selectOption('Design');
  await page.getByLabel('Enrollment number').fill('FICTIONAL-001');
  await page.getByLabel('Password', { exact: true }).fill(password);
  const registration = page.waitForResponse((response) => response.url().endsWith('/api/v1/auth/register'));
  await page.getByRole('button', { name: 'Create an account' }).click();
  expect((await registration).status()).toBe(201);
  await expect(page.getByRole('heading', { name: 'Student dashboard' })).toBeVisible();
  await expect(page.getByText('No mentorship requests yet.')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Profile completion' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('student-dashboard.png'), fullPage: true });
  await page.getByRole('button', { name: 'Account settings' }).click();
  await expect(page.getByRole('heading', { name: 'Change your password' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Change your password' })).toBeVisible();
  await page.goto('/workspace/verification');
  await expect(page.getByRole('heading', { name: 'Administrator access required' })).toBeVisible();
});

test('alumni and administrator sign in to separate dashboards', async ({ page }, { project }) => {
  const database = process.env.BROWSER_TEST_DB;
  if (!/^alumni_browser_[a-f0-9]{32}$/.test(database || '')) throw new Error('Expected a generated browser test database.');
  await mongoose.connect(localMongo(process.env.BROWSER_TEST_MONGO), { dbName: database });
  const passwordHash = await bcrypt.hash(password, 12);
  const alumniEmail = `alumni-${project.name}@example.test`;
  const adminEmail = `admin-${project.name}@example.test`;
  try {
    await User.create([
      { role: 'alumni', name: 'Fictional Alumnus', email: alumniEmail, passwordHash, verificationStatus: 'pending' },
      { role: 'admin', name: 'Fictional Administrator', email: adminEmail, passwordHash },
    ]);
  } finally {
    await mongoose.disconnect();
  }

  for (const [role, email, heading] of [['Alumni', alumniEmail, 'Alumni dashboard'], ['Administrator', adminEmail, 'Administrator dashboard']]) {
    await page.context().clearCookies();
    await page.goto('/login');
    await page.getByRole('radio', { name: role, exact: true }).check();
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    await expect(page.getByRole('heading', { name: role === 'Alumni' ? 'Incoming mentorship' : 'Alumni by department' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await expect(page.getByRole('heading', { name: 'Alumni by department' })).toBeVisible();
  await page.goto('/workspace/institution');
  const institution = page.getByLabel('Institution name', {exact:true});
  await institution.fill('Fictional College');
  await page.getByRole('button', {name:'Save settings'}).click();
  await expect(page.getByRole('status')).toContainText('saved');
  await page.reload();
  await expect(institution).toHaveValue('Fictional College');
  await institution.fill('');
  await page.getByRole('button', {name:'Save settings'}).click();
  await expect(page.getByRole('status')).toContainText('saved');
});

test('public access screens show validation feedback and handle unknown routes', async ({ page }, testInfo) => {
  await page.goto('/login');
  await expect(page.getByAltText('University students collaborating together')).toBeVisible();
  expect(await page.getByAltText('University students collaborating together').evaluate((image) => image.decode().then(() => image.naturalWidth))).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('sign-in.png'), fullPage: true });
  await page.getByLabel('Email address').fill('missing@example.test');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Email or password is incorrect.');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Forgot your password?' })).toBeVisible();
  await page.goto('/unknown-page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
