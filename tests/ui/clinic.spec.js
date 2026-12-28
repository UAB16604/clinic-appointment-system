const { test, expect } = require('@playwright/test');

const DEMO = process.env.DEMO_PASSWORD;
const ADMIN = process.env.ADMIN_PASSWORD;
const PATIENT_PASSWORD = `patient-${Date.now()}`;

async function signIn(page, email, password) {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}

/** Every test registers its own patient, so tests never disturb each other. */
async function register(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Full name').fill('Test Patient');
  await page.getByLabel('Email').fill(`ui-${Date.now()}@test.example`);
  await page.getByLabel('Password').fill(PATIENT_PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Book a visit' })).toBeVisible();
}

/** Books the first free time on the first day that has one, and returns that time. */
async function book(page, doctor, reason) {
  await page.getByRole('button', { name: doctor }).click();
  const free = page.locator('.slots button:enabled');
  const days = page.locator('.days button');
  for (let i = 1; i < 14; i += 1) {
    await days.nth(i).click();
    await expect(page.locator('.slots button, .empty').first()).toBeVisible();
    if (await free.count()) break;
  }
  const time = (await free.first().textContent()).trim();
  await free.first().click();
  await page.getByLabel('Reason for the visit').fill(reason);
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.getByRole('status')).toContainText('Booked with');
  return time;
}

test('a wrong password shows an error', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Clinic Appointments');
  await expect.poll(() => page.locator('img').first().evaluate((logo) => logo.naturalWidth)).toBeGreaterThan(0);
  await page.getByLabel('Email').fill('nobody@test.example');
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Wrong email or password.');
});

test('a patient registers and books a visit', async ({ page }) => {
  await register(page);
  const time = await book(page, /Sana Malik/, 'Yearly check-up');
  await expect(page.getByRole('button', { name: time, exact: true })).toBeDisabled();
  await page.screenshot({ path: 'results/visit-booked.png', fullPage: true });
  await page.getByRole('link', { name: 'My appointments', exact: true }).click();
  await expect(page.getByRole('listitem')).toContainText(['Dr. Sana Malik']);
  await expect(page.getByRole('listitem')).toContainText(['Yearly check-up']);
});

test('a patient cancels a visit', async ({ page }) => {
  await register(page);
  await book(page, /Bilal Ahmed/, 'Skin check');
  await page.getByRole('link', { name: 'My appointments', exact: true }).click();
  await page.getByRole('button', { name: /Cancel Dr. Bilal Ahmed/ }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByText('No booked appointments.')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelled' }).click();
  await expect(page.getByRole('listitem')).toContainText(['Dr. Bilal Ahmed']);
});

test('a doctor sees the schedule and saves working hours', async ({ page }) => {
  await signIn(page, 'ayesha.khan@clinic.example', DEMO);
  await expect(page.getByRole('listitem').first()).toContainText('Ali Raza');
  await page.getByRole('link', { name: 'Working hours' }).click();
  await page.getByLabel('Friday until').selectOption('12:30');
  await page.getByRole('button', { name: 'Save hours' }).click();
  await expect(page.getByRole('status')).toHaveText('Working hours saved.');
  await page.reload();
  await expect(page.getByLabel('Friday until')).toHaveValue('12:30');
});

test('an admin sees the overview and adds a doctor', async ({ page }) => {
  await signIn(page, 'admin@clinic.example', ADMIN);
  await expect(page.getByText('Active doctors')).toBeVisible();
  await page.getByRole('link', { name: 'Doctors' }).click();
  await page.getByRole('button', { name: 'Add doctor' }).click();
  const name = `Dr. Test ${Date.now()}`;
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Specialty').fill('Orthopedics');
  await page.getByLabel('Email').fill(`dr-${Date.now()}@test.example`);
  await page.getByLabel('Room').fill('305');
  await page.getByLabel('First password').fill(PATIENT_PASSWORD);
  await page.getByRole('button', { name: 'Save doctor' }).click();
  await expect(page.getByRole('row', { name: new RegExp(name) })).toContainText('Active');
  await page.getByRole('button', { name: `Deactivate ${name}` }).click();
  await expect(page.getByRole('row', { name: new RegExp(name) })).toContainText('Inactive');
});

test('signing out ends the session', async ({ page }) => {
  await register(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await page.goto('/appointments');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
});
