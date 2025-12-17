import { test, expect } from '@playwright/test';

const serviceURL = 'http://localhost:3000';
const backendURL = 'http://localhost:8080';

test('default flow with mock', async ({page}) => {
    const amountValue: string = '22.3'
    const amountResponse = {paymentAmountMonthly: amountValue};

    await page.route('**/api/loan-calc?amount=500&period=12', async route => {
        await route.fulfill({
            json: amountResponse,
        });
    });

    await page.goto(serviceURL);
    await expect(page.getByTestId('ib-small-loan-calculator-field-monthlyPayment')).toBeVisible();
    const textContentElement = await page.getByTestId('ib-small-loan-calculator-field-monthlyPayment').textContent()
    console.log(textContentElement)
    const monthlyValue = textContentElement?.replace('€', '').trim() ?? ''
    expect(monthlyValue).toBe(amountValue);
})

test('main flow', async ({ page }) => {
  await page.goto(serviceURL);
  await page.getByTestId('id-small-loan-calculator-field-apply').click();
  await page.getByTestId('login-popup-username-input').click();
  await page.getByTestId('login-popup-username-input').fill('usern');
  await page.getByTestId('login-popup-username-input').press('Tab');
  await page.getByTestId('login-popup-password-input').fill('pwd');
  await page.getByTestId('login-popup-continue-button').click();
  await page.getByTestId('final-page-continue-button').click();
  await page.getByTestId('final-page-success-ok-button').click();
});

test('mocked loan calc', async ({ page }) => {
    await page.route(`**/api/loan-calc*`, async route => {
        await route.fulfill({json: {"paymentAmountMonthly":144.33, status: 200}})
    });
    await page.route(`${backendURL}/api/loan-calc?amount=500&period=12`, async route => {
        await route.fulfill({json: {"paymentAmountMonthly":200.33}})
    });

    const firstLoanCalcRequest = page.waitForResponse(`${backendURL}/api/loan-calc*`);
    await page.goto(serviceURL);
    await firstLoanCalcRequest;

    const secondLoanCalcRequest = page.waitForResponse(`${backendURL}/api/loan-calc*`);
    await page.getByTestId("id-small-loan-calculator-field-amount").fill("1000");
    await secondLoanCalcRequest;
    const calculationSpan = page.getByTestId("ib-small-loan-calculator-field-monthlyPayment");
    expect(await calculationSpan.innerText()).not.toHaveLength(0);
})

test('negative test with 400 status code', async ({ page }) => {
    await page.route(`**/api/loan-calc*`, async route => {
        await route.fulfill({
            status: 400
        });
    });
    const loanCalcResponse = page.waitForResponse(`**/api/loan-calc*`);
    await page.goto(serviceURL);
    await loanCalcResponse;

    const errorSpan = page.getByTestId("id-small-loan-calculator-field-error");
    await expect(errorSpan).toBeVisible();
})

test('negative test without body and with 500 status code', async ({ page }) => {
    await page.route(`**/api/loan-calc*`, async route => {
        await route.fulfill({
            status: 500
        });
    });
    const loanCalcResponse = page.waitForResponse(`**/api/loan-calc*`);
    await page.goto(serviceURL);
    await loanCalcResponse;

    const errorSpan = page.getByTestId("id-small-loan-calculator-field-error");
    await expect(errorSpan).toBeVisible();
})

test('test without body with 200 status code', async ({page}) => {
    await page.route(`**/api/loan-calc*`, async route => {
        await route.fulfill({
            status: 200
        });
    });
    const loanCalcResponse = page.waitForResponse(`**/api/loan-calc*`);
    await page.goto(serviceURL);
    await loanCalcResponse;

    const monthlyPaymentSpan = page.getByTestId("ib-small-loan-calculator-field-monthlyPayment");
    await expect(monthlyPaymentSpan).toHaveText("undefined €");
})

test("test with wrong key in body with 200 status code", async ({ page }) => {
    const wrongResponse = {paymentAmount: 400};
    await page.route(`**/api/loan-calc*`, async route => {
        await route.fulfill({
            status: 200,
            json: wrongResponse
        });
    });
    const loanCalcResponse = page.waitForResponse(`**/api/loan-calc*`);
    await page.goto(serviceURL);
    await loanCalcResponse;

    const monthlyPaymentSpan = page.getByTestId("ib-small-loan-calculator-field-monthlyPayment");
    await expect(monthlyPaymentSpan).toHaveText("undefined  €");
})
