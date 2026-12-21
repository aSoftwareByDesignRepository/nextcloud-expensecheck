/**
 * Shared DB access for e2e fixtures.
 *
 * Credentials come from the environment or nextcloud/.env (the same compose
 * project the stack runs from) — never from a literal in a spec. A hardcoded
 * password silently rots the moment the dev .env changes, and the failure
 * looks like an app bug instead of a stale fixture.
 */
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync } from 'node:fs'

export const NC_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..')

function envValue(key) {
	if (process.env[key]) {
		return process.env[key]
	}
	const envFile = join(NC_DIR, '.env')
	if (!existsSync(envFile)) {
		return undefined
	}
	for (const line of readFileSync(envFile, 'utf8').split('\n')) {
		const trimmed = line.trim()
		if (!trimmed || trimmed.startsWith('#') || !trimmed.startsWith(`${key}=`)) {
			continue
		}
		let value = trimmed.slice(key.length + 1).trim()
		if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
			value = value.slice(1, -1)
		}
		return value
	}
	return undefined
}

/** Run one SQL statement against the compose MariaDB as the Nextcloud user. */
export function sql(query) {
	const user = envValue('NCDEV_MYSQL_USER') || 'nextcloud'
	const password = envValue('NCDEV_MYSQL_PASSWORD')
	if (!password) {
		throw new Error('NCDEV_MYSQL_PASSWORD missing in environment/nextcloud/.env — cannot seed e2e fixtures')
	}
	return execFileSync('docker', [
		'compose', 'exec', '-T', '-e', `MYSQL_PWD=${password}`, 'mariadb',
		'mariadb', '-u', user, 'nextcloud', '-N', '-e', query,
	], { cwd: NC_DIR, encoding: 'utf8' })
}
