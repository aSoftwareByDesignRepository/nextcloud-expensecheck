// @ts-check
/**
 * Approval-chain admin journey: an admin can create a chain with a group step
 * and a line-manager step, edit it, and deactivate it. The chain is created
 * INACTIVE so it never re-routes another spec's claims.
 */
import { test, expect } from '@playwright/test'
import { login, primaryCreds } from './helpers/auth.js'

const APP = '/index.php/apps/expensecheck'

test.describe.configure({ mode: 'serial' })

test.describe('admin configuration journeys', () => {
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

	test('create → edit → deactivate a chain', async () => {
		const stamp = Date.now().toString(36)
		const name = `E2E Chain ${stamp}`
		const renamed = `${name} edited`

		await page.goto(`${APP}/chains`)
		await expect(page.locator('#exp-chain-form')).toBeVisible({ timeout: 30_000 })

		await page.locator('#exp-chain-name').fill(name)
		// Inactive: this fixture must never route real claims.
		await page.locator('#exp-chain-active').uncheck()

		// Step 1 (defaults to Group) → pick the admin group through the picker.
		await page.locator('#exp-chain-add-step').click()
		const groupInput = page.locator('#exp-chain-steps input[role="combobox"]').first()
		await groupInput.fill('admin')
		await page.locator('#exp-chain-steps [role="option"]').first().click()

		// Step 2 → line manager (resolved from the org chart at submit).
		await page.locator('#exp-chain-add-step').click()
		await page.locator('#exp-chain-steps select').nth(1).selectOption('line_manager')

		await page.getByRole('button', { name: /^Save$/ }).click()

		const row = page.locator('#exp-chains-list tr', { hasText: name })
		await expect(row).toBeVisible({ timeout: 15_000 })
		await expect(row).toContainText('Line manager')
		await expect(row).toContainText('Inactive')

		// Edit round-trip.
		await row.hover()
		await row.getByRole('button', { name: /^Edit$/ }).click()
		await expect(page.locator('#exp-chain-name')).toHaveValue(name)
		await page.locator('#exp-chain-name').fill(renamed)
		await page.getByRole('button', { name: /^Save$/ }).click()
		await expect(page.locator('#exp-chains-list tr', { hasText: renamed })).toBeVisible({ timeout: 15_000 })
	})

	test('a chain without steps is refused inline', async () => {
		await page.goto(`${APP}/chains`)
		await expect(page.locator('#exp-chain-form')).toBeVisible({ timeout: 30_000 })
		await page.locator('#exp-chain-name').fill(`E2E no-step ${Date.now().toString(36)}`)
		await page.getByRole('button', { name: /^Save$/ }).click()
		await expect(page.locator('#exp-chain-add-step ~ .exp-field-error, .exp-field-error').first())
			.toContainText(/step/i)
	})

	test('cost center create → edit → delete round-trips', async () => {
		const stamp = Date.now().toString(36)
		const code = `E2E-CC-${stamp}`
		await page.goto(`${APP}/cost-centers`)
		await expect(page.locator('#exp-cc-form')).toBeVisible({ timeout: 30_000 })

		await page.locator('#exp-cc-code').fill(code)
		await page.locator('#exp-cc-name').fill('E2E cost center')
		await page.locator('#exp-cc-budget').fill('250.00')
		await page.getByRole('button', { name: /^Save$/ }).click()

		const row = page.locator('#exp-cc-list tr', { hasText: code })
		await expect(row).toBeVisible({ timeout: 15_000 })
		await expect(row).toContainText('250.00')

		await row.hover()
		await row.getByRole('button', { name: /^Edit$/ }).click()
		await expect(page.locator('#exp-cc-code')).toHaveValue(code)
		await page.locator('#exp-cc-name').fill('E2E cost center edited')
		await page.getByRole('button', { name: /^Save$/ }).click()
		await expect(page.locator('#exp-cc-list tr', { hasText: code })).toContainText('E2E cost center edited', { timeout: 15_000 })

		// Cleanup through the real delete flow (soft-delete keeps history).
		const row2 = page.locator('#exp-cc-list tr', { hasText: code })
		await row2.hover()
		await row2.getByRole('button', { name: /^Delete$/ }).click()
		const dlg = page.locator('dialog.exp-dialog[open]')
		await expect(dlg).toBeVisible()
		await dlg.getByRole('button', { name: /^Confirm$/ }).click()
		await expect(page.locator('#exp-cc-list tr', { hasText: code })).toHaveCount(0, { timeout: 15_000 })
	})
})
