<?php

declare(strict_types=1);

namespace OCA\ExpenseCheck\Tests\Unit\Public;

use OCA\ExpenseCheck\Db\ClaimMapper;
use OCA\ExpenseCheck\Public\ExpAttentionReadFacade;
use OCA\ExpenseCheck\Service\AccessControlService;
use OCA\ExpenseCheck\Service\ApprovalService;
use OCP\IUser;
use OCP\IUserManager;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

final class ExpAttentionReadFacadeTest extends TestCase
{
	private function facade(ClaimMapper $claims, ApprovalService $approvals, bool $canUse, ?IUser $user): ExpAttentionReadFacade
	{
		$access = $this->createMock(AccessControlService::class);
		$access->method('canUseApp')->willReturn($canUse);
		$users = $this->createMock(IUserManager::class);
		$users->method('get')->willReturn($user);
		return new ExpAttentionReadFacade($claims, $approvals, $access, $users, $this->createMock(LoggerInterface::class));
	}

	public function testUnknownUserGetsNothing(): void
	{
		$f = $this->facade($this->createMock(ClaimMapper::class), $this->createMock(ApprovalService::class), true, null);
		$this->assertSame([], $f->itemsForActor('ghost'));
		$this->assertSame([], $f->itemsForActor(''));
	}

	public function testActorWithoutAppAccessGetsNothing(): void
	{
		$claims = $this->createMock(ClaimMapper::class);
		$claims->method('countByUserAndStatuses')->willReturn(3);
		$f = $this->facade($claims, $this->createMock(ApprovalService::class), false, $this->createMock(IUser::class));
		$this->assertSame([], $f->itemsForActor('outsider'));
	}

	public function testOwnDraftsAndApprovalsAreActOnlyAggregates(): void
	{
		$claims = $this->createMock(ClaimMapper::class);
		$claims->method('countByUserAndStatuses')->willReturnCallback(
			static function (string $uid, array $statuses) use (&$seen): int {
				$seen = [$uid, $statuses];
				return $uid === 'alice' ? 2 : 0;
			},
		);
		$approvals = $this->createMock(ApprovalService::class);
		$approvals->method('inboxFor')->willReturn([['id' => 1], ['id' => 2], ['id' => 3]]);
		$f = $this->facade($claims, $approvals, true, $this->createMock(IUser::class));
		$items = $f->itemsForActor('alice');
		$this->assertCount(2, $items);
		$this->assertSame('attention.claim_drafts', $items[0]['labelKey']);
		$this->assertSame(2, $items[0]['count']);
		$this->assertSame('expensecheck.page.claims', $items[0]['deepLink']);
		$this->assertSame('attention.claims_awaiting_approval', $items[1]['labelKey']);
		$this->assertSame(3, $items[1]['count']);
		$this->assertSame('expensecheck.page.inbox', $items[1]['deepLink']);
		$this->assertSame(['kind', 'count', 'labelKey', 'severity', 'deepLink', 'viewCount'], array_keys($items[0]));
		// Anti-leak: the draft counter is scoped to the actor, never global.
		$this->assertSame('alice', $seen[0]);
	}

	public function testZeroStateIsEmpty(): void
	{
		$claims = $this->createMock(ClaimMapper::class);
		$claims->method('countByUserAndStatuses')->willReturn(0);
		$approvals = $this->createMock(ApprovalService::class);
		$approvals->method('inboxFor')->willReturn([]);
		$f = $this->facade($claims, $approvals, true, $this->createMock(IUser::class));
		$this->assertSame([], $f->itemsForActor('alice'));
	}
}
