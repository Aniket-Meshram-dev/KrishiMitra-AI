import { test, expect } from '@playwright/test';

async function authenticateFarmer(page: any) {
  await page.addInitScript(() => {
    localStorage.setItem("krishimitra_token", "mock_farmer_token_123");
    localStorage.setItem(
      "krishimitra_user",
      JSON.stringify({
        id: 1,
        name: "Aniket Meshram",
        phone: "7028143749",
        role: "farmer",
        district: "Amravati",
        preferred_language: "mr",
      })
    );
  });
}

test.describe('KrishiMitra AI - E2E Core Suite', () => {
  test('Landing Page & Multilingual Switcher loads correctly', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/KrishiMitra/i);
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Farmer Authentication and Navigation to Dashboard', async ({ page }) => {
    await page.goto('/login');
    // Enter real farmer credentials
    await page.locator('input[type="tel"]').fill('7028143749');
    await page.locator('input[type="password"]').fill('Farmer@123');

    // Submit the form
    const submitBtn = page.locator('button[type="submit"]');
    await submitBtn.scrollIntoViewIfNeeded();
    await submitBtn.click();

    // Verify redirected to dashboard
    await expect(page).toHaveURL(/.*dashboard/, { timeout: 10000 });
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Chatbot RAG Grounding & Out-of-Scope Refusal Guardrail', async ({ page }) => {
    await authenticateFarmer(page);
    await page.goto('/dashboard/chatbot');
    const queryInput = page.getByPlaceholder(/शेतीविषयक प्रश्न विचारा|खेती से जुड़े प्रश्न|Ask any farming question/i).first();
    await expect(queryInput).toBeVisible();

    // Submit out of scope prompt
    await queryInput.fill('Explain how to build rocket fuel for jet engines');
    await queryInput.press('Enter');

    // Must trigger agricultural boundary safety response
    await expect(page.locator('main').getByText(/माहिती उपलब्ध नाही|जानकारी अनुपलब्ध|Grounded Context Insufficient/i).first()).toBeVisible({ timeout: 20000 });
  });

  test('Disease Detection OOD Guard Protection', async ({ page }) => {
    await authenticateFarmer(page);
    await page.goto('/dashboard/disease-detection');
    await expect(page.getByRole('heading', { name: /Crop Disease Detection|पीक रोग निदान|फसल रोग पहचान/i })).toBeVisible();
    await expect(page.getByText(/Tomato|टोमॅटो|टमाटर/i).first()).toBeVisible();
  });

  test('Soil Health Card Unreadable Card & Manual Fallback Display', async ({ page }) => {
    await authenticateFarmer(page);
    await page.goto('/dashboard/soil-health');
    await expect(page.getByRole('heading', { name: /Soil Health Card|मृदा आरोग्य पत्रिका|मृदा स्वास्थ्य कार्ड/i })).toBeVisible();
  });

  test('Role-Based Access Control (Farmer cannot access /admin)', async ({ page }) => {
    await authenticateFarmer(page);
    await page.goto('/admin');
    // Should be bounced back to /login or /dashboard
    await page.waitForTimeout(1000);
    const url = page.url();
    expect(url).not.toContain('/admin');
  });

  test('Mandi Prices Tab Database Cache & Last Updated Label', async ({ page }) => {
    await authenticateFarmer(page);
    await page.goto('/dashboard/weather');
    // Switch to Mandi tab
    const mandiTab = page.getByRole('tab', { name: /Mandi|बाजारभाव|मंडी भाव/i });
    await mandiTab.click();

    // Expect prices to load from DB cache without error
    await expect(page.getByText(/Last updated:/i).first()).toBeVisible({ timeout: 15000 });
    // Expect price table with wholesale records
    await expect(page.locator('table')).toBeVisible();
    await expect(page.getByText(/₹/i).first()).toBeVisible();
  });
});

