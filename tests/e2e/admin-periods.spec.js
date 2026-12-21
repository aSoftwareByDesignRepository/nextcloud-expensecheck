// @ts-check
/**
 * Periods journey: finance closes a (future, empty) period, sees it listed as
 * Closed, then reopens it with an audited reason. Uses year 2035 so no real
 * claim can fall inside the range.
 */
import { test, expect } from '@playwright/test'
import { login, primaryCreds } from './helpers/auth.js'

const APP = '/index.php/apps/expensecheck'

test.describe.configure({ mode: 'serial' })

test.describe('accounting periods', () => {
	/** @type {import('@playwright/test').BrowserContext} */
	let context
	/** @type {import('@playwright/test').Page} */
	let page

	test.beforeAll(async ({ browser }) => {
		const creds = primaryCreds()
		test.skip(!creds, 'Requires NC_E2E_* or NC_ADMIN_* credentials')
		context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
		page = await context.newPage()
		await login(page, creds)
	})

	test.afterAll(async () => {
		await context?.close()
	})

	test('close then reopen a period', async () => {
		const stamp = Date.now().toString(36)
		const name = `E2E period ${stamp}`
		await page.goto(`${APP}/periods`)
		await expect(page.locator('#exp-period-form')).toBeVisible({ timeout: 30_000 })

		await page.locator('#exp-period-name').fill(name)
		await page.locator('#exp-period-start').fill('2035-01-01')
		await page.locator('#exp-period-end').fill('2035-01-31')
		await page.getByRole('button', { name: /^Close period$/ }).click()

		const row = page.locator('#exp-periods-list tr', { hasText: name })
		await expect(row).toBeVisible({ timeout: 15_000 })
		await expect(row).toContainText('Closed')

		await row.hover()
		await row.getByRole('button', { name: /^Reopen$/ }).click()
		const dlg = page.locator('dialog.exp-dialog[open]')
		await expect(dlg).toBeVisible()
		await dlg.locator('textarea').fill('E2E: reopened after the test close')
		await dlg.getByRole('button', { name: /^Reopen$/ }).click()
		await expect(page.locator('#exp-periods-list tr', { hasText: name })).toContainText('Open', { timeout: 15_000 })
	})
})
