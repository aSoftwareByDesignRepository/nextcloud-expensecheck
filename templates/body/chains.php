<?php /** @var \OCP\IL10N $l */ ?>
<section class="exp-surface" data-exp-view="admin-chains" aria-labelledby="exp-chains-h">
	<h2 id="exp-chains-h"><?php p($l->t('Approval chains')); ?></h2>
	<div id="exp-chains-list"></div>
	<section class="exp-panel" aria-labelledby="exp-chain-form-h">
		<h3 class="exp-panel__title" id="exp-chain-form-h"><?php p($l->t('Add approval chain')); ?></h3>
		<form id="exp-chain-form" class="exp-form">
			<input type="hidden" id="exp-chain-id" name="id">
			<div class="exp-field">
				<label class="exp-label" for="exp-chain-name"><?php p($l->t('Name')); ?></label>
				<input class="exp-input" id="exp-chain-name" name="name" required maxlength="191">
			</div>
			<div class="exp-field-row">
				<div class="exp-field">
					<label class="exp-label" for="exp-chain-min"><?php p($l->t('Minimum amount')); ?></label>
					<input class="exp-input" id="exp-chain-min" name="min_total" inputmode="decimal" placeholder="<?php p($l->t('Any amount')); ?>">
				</div>
				<div class="exp-field">
					<label class="exp-label" for="exp-chain-cat"><?php p($l->t('Category')); ?></label>
					<select class="exp-select" id="exp-chain-cat" name="category_id">
						<option value=""><?php p($l->t('All categories')); ?></option>
					</select>
				</div>
				<div class="exp-field">
					<label class="exp-label" for="exp-chain-sort"><?php p($l->t('Sort order')); ?></label>
					<input class="exp-input" id="exp-chain-sort" name="sort" type="number" step="1" value="0" inputmode="numeric">
				</div>
			</div>
			<p class="exp-hint"><?php p($l->t('The first matching active chain by sort order is used. A chain with no amount limit and no category matches every claim.')); ?></p>
			<label class="exp-checkbox"><input type="checkbox" id="exp-chain-active" checked> <?php p($l->t('Active')); ?></label>
			<fieldset class="exp-fieldset">
				<legend><?php p($l->t('Approval steps')); ?></legend>
				<p class="exp-hint"><?php p($l->t('Steps run in order, one approver each. Use a line manager to follow the org chart at submit time.')); ?></p>
				<div id="exp-chain-steps"></div>
				<button type="button" class="exp-btn exp-btn--secondary" id="exp-chain-add-step"><?php p($l->t('Add step')); ?></button>
			</fieldset>
			<div class="exp-detail-actions">
				<button class="exp-btn exp-btn--primary" type="submit"><?php p($l->t('Save')); ?></button>
				<button class="exp-btn exp-btn--secondary" type="button" id="exp-chain-cancel" hidden><?php p($l->t('Cancel')); ?></button>
			</div>
		</form>
	</section>
</section>
