<?php

declare(strict_types=1);

namespace OCA\ExpenseCheck\Tests\Unit\Service;

use OCA\ExpenseCheck\Service\CostCenterAttributionService;
use PHPUnit\Framework\TestCase;

/**
 * Money invariant: the per-cost-center split of a claim total must always sum
 * back to the exact claim total (no lost or invented minor unit), for positive,
 * negative and rounding-hostile inputs.
 */
final class CostCenterAttributionServiceTest extends TestCase
{
	private CostCenterAttributionService $svc;

	protected function setUp(): void
	{
		$this->svc = new CostCenterAttributionService();
	}

	public function testSingleCostCenterGetsTheWholeTotal(): void
	{
		self::assertSame([7 => 12345], $this->svc->attribute(12345, [7 => 999]));
	}

	public function testEvenSplitIsExact(): void
	{
		self::assertSame([1 => 6000, 2 => 4000], $this->svc->attribute(10000, [1 => 60, 2 => 40]));
	}

	public function testRoundingUsesLargestRemainderAndStillSums(): void
	{
		$out = $this->svc->attribute(100, [1 => 1, 2 => 1, 3 => 1]);
		self::assertSame(100, array_sum($out));
		self::assertSame([1 => 34, 2 => 33, 3 => 33], $out);
	}

	public function testNegativeTotalKeepsSignAndSum(): void
	{
		$out = $this->svc->attribute(-101, [1 => 1, 2 => 1]);
		self::assertSame(-101, array_sum($out));
		self::assertSame([1 => -51, 2 => -50], $out);
	}

	public function testZeroAndNegativeWeightsAreIgnored(): void
	{
		self::assertSame([], $this->svc->attribute(500, []));
		self::assertSame([], $this->svc->attribute(500, [1 => 0, 2 => 0]));
		$out = $this->svc->attribute(500, [1 => 0, 2 => -10, 3 => 10]);
		self::assertSame(500, array_sum($out));
		self::assertArrayNotHasKey(1, $out);
	}

	public function testSumInvariantAcrossADeterministicCorpus(): void
	{
		mt_srand(424242);
		for ($i = 0; $i < 300; $i++) {
			$weights = [];
			$n = mt_rand(1, 6);
			for ($k = 1; $k <= $n; $k++) {
				$weights[$k] = mt_rand(0, 100000);
			}
			$total = mt_rand(-10000000, 10000000);
			$out = $this->svc->attribute($total, $weights);
			if ($out === []) {
				continue;
			}
			self::assertSame($total, array_sum($out), "sum drift for total={$total} weights=" . json_encode($weights));
		}
	}

	public function testLargeValuesDoNotOverflow(): void
	{
		$total = 9_000_000_000_000;
		$out = $this->svc->attribute($total, [1 => PHP_INT_MAX >> 4, 2 => PHP_INT_MAX >> 4]);
		self::assertSame($total, array_sum($out));
	}

	public function testSameInputAlwaysYieldsTheSameRows(): void
	{
		$a = $this->svc->attribute(101, [5 => 1, 2 => 1, 9 => 1]);
		$b = $this->svc->attribute(101, [9 => 1, 5 => 1, 2 => 1]);
		ksort($a);
		ksort($b);
		self::assertSame($a, $b, 'attribution must not depend on input order');
	}
}
