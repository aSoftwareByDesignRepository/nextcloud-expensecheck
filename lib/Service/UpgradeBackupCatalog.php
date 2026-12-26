<?php

declare(strict_types=1);

/**
 * Tables and app-data paths included in pre-update upgrade backups.
 *
 * SPDX-FileCopyrightText: 2026 Nextcloud DB-Standards (auto-generated)
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Regenerate via:
 *     php scripts/sync-upgrade-backup.php --app=expensecheck
 */
namespace OCA\ExpenseCheck\Service;

final class UpgradeBackupCatalog
{
	public const APP_ID = 'expensecheck';

	public const FORMAT_VERSION = 1;

	public const APPDATA_ROOT = 'upgrade-backups';

	/** @var list<string> App-data folder names (under appdata_<instance>/expensecheck/) to include in snapshots. */
	public const APPDATA_FOLDERS = [

	];

	public const CONFIG_MAX_SNAPSHOTS = 'upgrade_backup_max_snapshots';

	public const CONFIG_LAST_SNAPSHOT_ID = 'upgrade_backup_last_snapshot_id';

	public const DEFAULT_MAX_SNAPSHOTS = 5;

	public const MAX_SNAPSHOTS_LIMIT = 20;

	/** @var list<string> */
	public const BACKUP_TABLES = [
		'ec_agent_audit',
		'ec_agent_tokens',
		'ec_agent_webhooks',
		'exp_attachments',
		'exp_audit_log',
		'exp_categories',
		'exp_chain_steps',
		'exp_chains',
		'exp_claim_allocations',
		'exp_claim_counters',
		'exp_claim_events',
		'exp_claim_lines',
		'exp_claims',
		'exp_cost_centers',
		'exp_delegates',
		'exp_fx_rates',
		'exp_idempotency',
		'exp_manager_map',
		'exp_mobile_seats',
		'exp_notification_log',
		'exp_periods',
		'exp_rate_entries',
		'exp_settlement_batches',
		'exp_settlement_rows',
		'exp_step_decisions',
	];

	/** @var list<string> */
	public const RESTORE_TABLE_ORDER = [
		'exp_categories',
		'exp_cost_centers',
		'exp_fx_rates',
		'exp_rate_entries',
		'exp_chains',
		'exp_chain_steps',
		'exp_manager_map',
		'exp_delegates',
		'exp_periods',
		'exp_claims',
		'exp_claim_counters',
		'exp_claim_lines',
		'exp_claim_allocations',
		'exp_attachments',
		'exp_step_decisions',
		'exp_claim_events',
		'exp_settlement_batches',
		'exp_settlement_rows',
		'exp_mobile_seats',
		'exp_idempotency',
		'exp_audit_log',
		'exp_notification_log',
	];

	public static function isBackupTable(string $table): bool
	{
		return in_array($table, self::BACKUP_TABLES, true);
	}

	public static function clampMaxSnapshots(int $requested): int
	{
		return max(1, min(self::MAX_SNAPSHOTS_LIMIT, $requested));
	}

	/**
	 * @return list<string>
	 */
	public static function existingBackupTables(callable $tableExists): array
	{
		$existing = [];
		foreach (self::BACKUP_TABLES as $table) {
			if ($tableExists($table)) {
				$existing[] = $table;
			}
		}

		return $existing;
	}

	/**
	 * @param list<string> $presentTables
	 * @return list<string>
	 */
	public static function sortedRestoreTables(array $presentTables): array
	{
		$present = array_fill_keys($presentTables, true);
		$ordered = [];
		foreach (self::RESTORE_TABLE_ORDER as $table) {
			if (isset($present[$table])) {
				$ordered[] = $table;
			}
		}

		foreach ($presentTables as $table) {
			if (!in_array($table, $ordered, true)) {
				$ordered[] = $table;
			}
		}

		return $ordered;
	}
}
