<?php

declare(strict_types=1);

namespace OCA\ExpenseCheck\Public;

use OCA\ExpenseCheck\Db\ClaimMapper;
use OCA\ExpenseCheck\Service\AccessControlService;
use OCA\ExpenseCheck\Service\ApprovalService;
use OCA\ExpenseCheck\Service\ClaimLifecycleService;
use OCP\IUserManager;
use Psr\Log\LoggerInterface;

/**
 * Suite conveyor FM-01: attention read facade for ExpenseCheck.
 *
 * Act-only items: the actor's own draft / changes-requested claims (they
 * finish and resubmit them) and submitted claims whose pending approval
 * step the actor may decide (ApprovalService::inboxFor — the same set the
 * approvals inbox shows). Read-only; identifiers/counts only.
 */
class ExpAttentionReadFacade
{
	public const FACADE_VERSION = 1;
	public const APP_ID = 'expensecheck';

	public function __construct(
		private readonly ClaimMapper $claims,
		private readonly ApprovalService $approvals,
		private readonly AccessControlService $access,
		private readonly IUserManager $userManager,
		private readonly LoggerInterface $logger,
	) {
	}

	/** @return list<array{kind:string,count:int,labelKey:string,severity:string,deepLink:string,viewCount:int}> */
	public function itemsForActor(string $actorUid): array
	{
		if ($actorUid === '' || $this->userManager->get($actorUid) === null) {
			return [];
		}
		try {
			if (!$this->access->canUseApp($actorUid)) {
				return [];
			}
		} catch (\Throwable $e) {
			$this->logger->debug('check.attention: EXP access check failed', ['error' => $e->getMessage()]);
			return [];
		}

		$items = [];
		$drafts = $this->countSafely('own-drafts', fn (): int => $this->claims->countByUserAndStatuses($actorUid, [
			ClaimLifecycleService::STATUS_DRAFT,
			ClaimLifecycleService::STATUS_CHANGES_REQUESTED,
		]));
		if ($drafts > 0) {
			$items[] = $this->item('draft_confirm', $drafts, 'attention.claim_drafts', 'expensecheck.page.claims', 'info');
		}

		$pending = $this->countSafely('approvals-inbox', fn (): int => count($this->approvals->inboxFor($actorUid)));
		if ($pending > 0) {
			$items[] = $this->item('review_required', $pending, 'attention.claims_awaiting_approval', 'expensecheck.page.inbox', 'info');
		}

		return $items;
	}

	/** @return array{kind:string,count:int,labelKey:string,severity:string,deepLink:string,viewCount:int} */
	private function item(string $kind, int $count, string $labelKey, string $deepLink, string $severity): array
	{
		return [
			'kind' => $kind,
			'count' => $count,
			'labelKey' => $labelKey,
			'severity' => $severity,
			'deepLink' => $deepLink,
			'viewCount' => 0,
		];
	}

	private function countSafely(string $queue, callable $fn): int
	{
		try {
			return max(0, (int)$fn());
		} catch (\Throwable $e) {
			$this->logger->warning('check.attention: EXP counter failed', ['queue' => $queue, 'error' => $e->getMessage()]);
			return 0;
		}
	}
}
