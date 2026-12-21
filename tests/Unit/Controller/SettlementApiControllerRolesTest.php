<?php

declare(strict_types=1);

namespace OCA\ExpenseCheck\Tests\Unit\Controller;

use OCA\ExpenseCheck\Controller\SettlementApiController;
use OCA\ExpenseCheck\Db\SettlementBatch;
use OCA\ExpenseCheck\Db\SettlementBatchMapper;
use OCA\ExpenseCheck\Db\SettlementRowMapper;
use OCA\ExpenseCheck\Exception\ClaimNotFoundException;
use OCA\ExpenseCheck\Service\AccessControlService;
use OCA\ExpenseCheck\Service\ClaimSerializer;
use OCA\ExpenseCheck\Service\ExportService;
use OCA\ExpenseCheck\Service\PeriodService;
use OCA\ExpenseCheck\Service\SettlementService;
use OCP\IRequest;
use PHPUnit\Framework\TestCase;

/**
 * §3.2 role contract on the settlement surface: the auditor may read and
 * export but never settle; everyone else gets the uniform 404.
 */
final class SettlementApiControllerRolesTest extends TestCase
{
	private function controller(bool $finance, bool $auditor): SettlementApiController
	{
		$access = $this->createMock(AccessControlService::class);
		$access->method('currentUserId')->willReturn('actor');
		$access->method('isFinance')->willReturn($finance);
		$access->method('isAuditor')->willReturn($auditor);
		$settlement = $this->createStub(SettlementService::class);
		$settlement->method('settleable')->willReturn([]);
		$settlement->method('settle')->willReturn(new SettlementBatch());
		return new SettlementApiController(
			$this->createStub(IRequest::class),
			$access,
			$settlement,
			$this->createStub(ExportService::class),
			$this->createStub(SettlementBatchMapper::class),
			$this->createStub(SettlementRowMapper::class),
			$this->createStub(PeriodService::class),
			$this->createStub(ClaimSerializer::class),
		);
	}

	public function testAuditorCanReadTheQueue(): void
	{
		$res = $this->controller(false, true)->queue();
		self::assertSame(200, $res->getStatus());
		self::assertTrue($res->getData()['ok']);
	}

	public function testAuditorCanListBatches(): void
	{
		$res = $this->controller(false, true)->listBatches();
		self::assertSame(200, $res->getStatus());
	}

	public function testPlainMemberGetsUniform404(): void
	{
		$this->expectException(ClaimNotFoundException::class);
		$this->controller(false, false)->queue();
	}

	public function testAuditorCannotSettle(): void
	{
		$this->expectException(ClaimNotFoundException::class);
		$this->controller(false, true)->settle();
	}

	public function testFinanceCanSettle(): void
	{
		$res = $this->controller(true, false)->settle();
		self::assertSame(201, $res->getStatus());
	}
}
