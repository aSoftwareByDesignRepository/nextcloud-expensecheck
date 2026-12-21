<?php /** @var \OCP\IL10N $l */ ?>
<section class="exp-surface" data-exp-view="admin-cost-centers" aria-labelledby="exp-cc-h">
	<h2 id="exp-cc-h"><?php p($l->t('Cost centers')); ?></h2>
	<div id="exp-cc-list"></div>
	<section class="exp-panel" aria-labelledby="exp-cc-form-h">
		<h3 class="exp-panel__title" id="exp-cc-form-h"><?php p($l->t('Add cost center')); ?></h3>
		<form id="exp-cc-form" class="exp-form">
			<input type="hidden" id="exp-cc-id" name="id">
			<div class="exp-field-row">
				<div class="exp-field">
					<label class="exp-label" for="exp-cc-code"><?php p($l->t('Code')); ?></label>
					<input class="exp-input" id="exp-cc-code" name="code" required maxlength="32">
				</div>
				<div class="exp-field">
					<label class="exp-label" for="exp-cc-name"><?php p($l->t('Name')); ?></label>
					<input class="exp-input" id="exp-cc-name" name="name" required maxlength="191">
				</div>
			</div>
			<div class="exp-field-row">
				<div class="exp-field">
					<label class="exp-label" for="exp-cc-parent"><?php p($l->t('Parent cost center')); ?></label>
					<select class="exp-select" id="exp-cc-parent" name="parent_id">
						<option value=""><?php p($l->t('None (top level)')); ?></option>
					</select>
				</div>
				<div class="exp-field">
					<label class="exp-label" for="exp-cc-budget"><?php p($l->t('Budget')); ?></label>
					<input class="exp-input" id="exp-cc-budget" name="budget" inputmode="decimal" placeholder="<?php p($l->t('No cap')); ?>">
				</div>
				<div class="exp-field">
					<label class="exp-label" for="exp-cc-currency"><?php p($l->t('Currency')); ?></label>
					<input class="exp-input" id="exp-cc-currency" name="currency" value="EUR" maxlength="3" pattern="[A-Za-z]{3}">
				</div>
			</div>
			<p class="exp-hint"><?php p($l->t('A budget is a warning, never a hard block.')); ?></p>
			<label class="exp-checkbox"><input type="checkbox" id="exp-cc-active" checked> <?php p($l->t('Active')); ?></label>
			<div class="exp-detail-actions">
				<button class="exp-btn exp-btn--primary" type="submit"><?php p($l->t('Save')); ?></button>
				<button class="exp-btn exp-btn--secondary" type="button" id="exp-cc-cancel" hidden><?php p($l->t('Cancel')); ?></button>
			</div>
		</form>
	</section>
</section>
