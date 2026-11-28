<?php

declare(strict_types=1);

namespace OCA\ExpenseCheck\Agent;

use OCA\ExpenseCheck\Service\AccessControlService;
use OCA\ExpenseCheck\Service\LicenseService;

/**
 * Per-request entitlement for agent requests. The same ladder that guards
 * the companion API applies to agent callers: app access door → active
 * license → assigned seat. A revoked seat or a closed door kills the token
 * on its next call, without waiting for token expiry. Any entitlement
 * failure collapses to one uniform 403 — no seat/license/door existence
 * oracle.
 */
final class ExpenseCheckAgentSeatGate implements AgentSeatGate
{
	public function __construct(
		private readonly LicenseService $license,
		private readonly AccessControlService $access,
	) {
	}

	public function assertEntitled(string $uid): void
	{
		try {
			$this->access->assertAccess($uid);
			$this->license->assertMobileAccess($uid);
		} catch (AgentException $e) {
			throw $e;
		} catch (\Throwable $e) {
			throw new AgentException(
				'agent_seat_revoked',
				'This agent token has no active entitlement.',
				403,
			);
		}
	}
}
