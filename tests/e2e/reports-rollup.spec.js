// @ts-check
/**
 * Reports money invariant: splitting a claim across cost centers must never
// lose or duplicate a minor unit. The per-row attribution is exact by
 * construction (CostCenterAttributionService), this proves it end to end
 * through the real API.
 */
import { test, expect } from '@playwright/test'
import { login, primaryCreds } from './helpers/auth.js'

const APP = '/index.php/apps/expensecheck'

test.describe('reports rollup invariants', () => {
	test('cost-center rows sum exactly to the org total', async ({ page }) => {
		const creds = primaryCreds()
		test.skip(!creds, 'Requires NC_E2E_* or NC_ADMIN_* credentials')
		await login(page, creds)
		const data = await page.evaluate(async (base) => {
			const res = await fetch(`${base}/api/reports/summary`, {
				headers: { requesttoken: (globalThis.OC?.requestToken || '') },
			})
			return res.json()
		}, APP)
		const totals = data.totals || {}
		test.skip(!totals.claims, 'No submitted claims in this month to aggregate')
		const rows = data.by_cost_center || []
		const sum = rows.reduce((acc, r) => acc + Number(r.org_total_minor || 0), 0)
		expect(sum).toBe(Number(totals.org_total_minor || 0))
		for (const r of rows) {
			expect(Number.isInteger(Number(r.org_total_minor))).toBe(true)
			if (r.id !== null) {
				expect(typeof r.name).toBe('string')
			}
		}
	})
})
