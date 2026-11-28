<?php

declare(strict_types=1);

namespace OCA\ExpenseCheck\Tests\Unit\Agent;

use OCA\ExpenseCheck\Agent\AgentException;
use OCA\ExpenseCheck\Agent\ExpenseCheckAgentSeatGate;
use OCA\ExpenseCheck\Exception\AppAccessDeniedException;
use OCA\ExpenseCheck\Exception\CompanionException;
use OCA\ExpenseCheck\Service\AccessControlService;
use OCA\ExpenseCheck\Service\LicenseService;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

/**
 * Regression: the agent request path must evaluate the app-access door
 * (canUseApp), not only the seat ladder — a restricted-door user holding
 * a valid seat must not reach agent tools (seed
 * agent-seat-gate-door-gap-agent). All entitlement failures collapse to
 * the uniform 403 'agent_seat_revoked' — no oracle on which rung failed.
 */
final class ExpenseCheckAgentSeatGateTest extends TestCase
{
	private LicenseService&MockObject $license;
	private AccessControlService&MockObject $access;
	private ExpenseCheckAgentSeatGate $gate;

	protected function setUp(): void
	{
		$this->license = $this->createMock(LicenseService::class);
		$this->access = $this->createMock(AccessControlService::class);
		$this->gate = new ExpenseCheckAgentSeatGate($this->license, $this->access);
	}

	public function testDoorDeniedUserWithSeatIsRejected(): void
	{
		$this->access->expects($this->once())->method('assertAccess')
			->with('restricted-user')
			->willThrowException(new AppAccessDeniedException('restriction'));
		// The seat ladder is never consulted once the door denies.
		$this->license->expects($this->never())->method('assertMobileAccess');

		try {
			$this->gate->assertEntitled('restricted-user');
			$this->fail('restricted-door user must be denied');
		} catch (AgentException $e) {
			$this->assertSame('agent_seat_revoked', $e->getErrorCode());
			$this->assertSame(403, $e->getHttpStatus());
		}
	}

	public function testDoorOpenUserWithoutSeatIsRejected(): void
	{
		$this->access->expects($this->once())->method('assertAccess')->with('u2');
		$this->license->expects($this->once())->method('assertMobileAccess')
			->with('u2')
			->willThrowException(CompanionException::noSeat());

		try {
			$this->gate->assertEntitled('u2');
			$this->fail('seat-less user must be denied');
		} catch (AgentException $e) {
			$this->assertSame('agent_seat_revoked', $e->getErrorCode());
			$this->assertSame(403, $e->getHttpStatus());
		}
	}

	public function testDoorOpenUserWithSeatPasses(): void
	{
		$this->access->expects($this->once())->method('assertAccess')->with('u3');
		$this->license->expects($this->once())->method('assertMobileAccess')->with('u3');
		$this->gate->assertEntitled('u3');
		$this->addToAssertionCount(1);
	}
}
