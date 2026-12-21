<?php

declare(strict_types=1);

namespace OCA\ExpenseCheck\Service;

/**
 * Cost-center attribution for the monthly report.
 *
 * A claim has one org-normalized total (`org_total_minor`) but its lines may be
 * split across cost centers. The report must therefore split that EXACT total
 * across the cost centers the lines actually point at — never lose or invent a
 * minor unit. Pure math, no I/O, so the invariants are unit-testable.
 */
class CostCenterAttributionService
{
	/**
	 * @param int $orgTotalMinor signed claim total in org currency
	 * @param array<int,int> $weights cost center id => weight (line/allocation
	 *        amount in any single consistent unit; signs are ignored)
	 * @return array<int,int> cost center id => attributed minor units; the
	 *         values ALWAYS sum exactly to $orgTotalMinor
	 */
	public function attribute(int $orgTotalMinor, array $weights): array
	{
		$abs = [];
		foreach ($weights as $id => $weight) {
			$w = abs((int)$weight);
			if ($w > 0) {
				$abs[(int)$id] = $w;
			}
		}
		if ($abs === []) {
			return [];
		}
		$sum = array_sum($abs);
		$total = abs($orgTotalMinor);
		$shares = [];
		$remainders = [];
		$assigned = 0;
		foreach ($abs as $id => $w) {
			$exact = $total * $w / $sum;
			$base = (int)floor($exact);
			$shares[$id] = $base;
			$remainders[$id] = $exact - $base;
			$assigned += $base;
		}
		// Largest-remainder distribution: exact sum, deterministic order
		// (remainder desc, id asc) so the same input always yields the same row.
		$left = $total - $assigned;
		$order = array_keys($remainders);
		usort($order, fn (int $a, int $b): int => ($remainders[$b] <=> $remainders[$a]) ?: ($a <=> $b));
		foreach ($order as $id) {
			if ($left <= 0) {
				break;
			}
			$shares[$id]++;
			$left--;
		}
		$sign = $orgTotalMinor < 0 ? -1 : 1;
		foreach ($shares as $id => $v) {
			$shares[$id] = $sign * $v;
		}
		return $shares;
	}
}
