<?php /** @var \OCP\IL10N $l */ ?>
<section class="exp-surface" data-exp-view="periods" aria-labelledby="exp-periods-h">
	<h2 id="exp-periods-h"><?php p($l->t('Accounting periods')); ?></h2>
	<p class="exp-hint"><?php p($l->t('Closing a period locks every settled claim inside it. Reopen only to correct a mistake — the reason is audited.')); ?></p>
	<div id="exp-periods-list" aria-live="polite"></div>
	<section class="exp-panel" aria-labelledby="exp-period-form-h">
		<h3 class="exp-panel__title" id="exp-period-form-h"><?php p($l->t('Close a period')); ?></h3>
		<form id="exp-period-form" class="exp-form">
			<div class="exp-field">
				<label class="exp-label" for="exp-period-name"><?php p($l->t('Name')); ?></label>
				<input class="exp-input" id="exp-period-name" name="name" required maxlength="191" placeholder="2026-12">
			</div>
			<div class="exp-field-row">
				<div class="exp-field">
					<label class="exp-label" for="exp-period-start"><?php p($l->t('From')); ?></label>
					<input class="exp-input" id="exp-period-start" name="start_on" type="date" required>
				</div>
				<div class="exp-field">
					<label class="exp-label" for="exp-period-end"><?php p($l->t('To')); ?></label>
					<input class="exp-input" id="exp-period-end" name="end_on" type="date" required>
				</div>
			</div>
			<label class="exp-checkbox"><input type="checkbox" id="exp-period-carry"> <?php p($l->t('Carry in-flight claims over')); ?></label>
			<p class="exp-hint"><?php p($l->t('Without carry-over, closing is blocked while claims in this range are still in flight. Carried claims keep their period and are listed in the close report.')); ?></p>
			<button class="exp-btn exp-btn--primary" type="submit"><?php p($l->t('Close period')); ?></button>
		</form>
	</section>
</section>
