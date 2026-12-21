<?php
/** FM-04 Connected apps (read-only probe). @var \OCP\IL10N $l */
$expConnRows = [
	['name' => $l->t('ArbeitszeitCheck (working time)'), 'class' => 'OCA\\ArbeitszeitCheck\\Public\\AzcAttentionReadFacade'],
	['name' => $l->t('MobilityCheck (trips & logbook)'), 'class' => 'OCA\\MobilityCheck\\Public\\McAttentionReadFacade'],
	['name' => $l->t('CustomerCheck (customers)'), 'class' => 'OCA\\CustomerCheck\\Public\\CrmCompanyLinkReadFacade'],
	['name' => $l->t('InvoiceCheck (invoices)'), 'class' => 'OCA\\InvoiceCheck\\Public\\IcAttentionReadFacade'],
];
$expAnyLive = false;
foreach ($expConnRows as $expConnRow) {
	if (class_exists((string)$expConnRow['class'])) {
		$expAnyLive = true;
		break;
	}
}
?>
<section aria-labelledby="exp-connected-apps-title">
	<h3 id="exp-connected-apps-title"><?php p($l->t('Connected apps')); ?></h3>
	<p><?php p($l->t('This app can connect to other Check apps when they are installed. Nothing here is required — it works on its own.')); ?></p>
	<?php if (!$expAnyLive): ?>
		<p><?php p($l->t('No other Check apps installed. When you add more, they show up here automatically.')); ?></p>
	<?php endif; ?>
	<div class="exp-table-wrap">
	<table class="exp-table exp-table--cards">
		<thead>
			<tr>
				<th scope="col"><?php p($l->t('App')); ?></th>
				<th scope="col"><?php p($l->t('Status')); ?></th>
			</tr>
		</thead>
		<tbody>
		<?php foreach ($expConnRows as $expConnRow): ?>
			<tr>
				<td data-cell="<?php p($l->t('App')); ?>"><?php p($expConnRow['name']); ?></td>
				<td data-cell="<?php p($l->t('Status')); ?>"><?php p(class_exists((string)$expConnRow['class']) ? $l->t('Live') : $l->t('Not installed / integration not available')); ?></td>
			</tr>
		<?php endforeach; ?>
		</tbody>
	</table>
	</div>
</section>
