<?php

declare(strict_types=1);

namespace OCA\ExpenseCheck\Service;

use OCP\IConfig;
use OCP\IDateTimeZone;
use OCP\IUserSession;
use OCP\L10N\IFactory;

/**
 * Locale hints for the web shell (same contract as the sibling Check apps):
 * the page's `lang`/`locale` attributes and the timezone in the scope strip
 * must describe the signed-in account, never a hardcoded en-US/UTC.
 */
class LocaleFormatService
{
	private const DEFAULT_LOCALE = 'en';

	private ?string $cachedLocale = null;

	public function __construct(
		private readonly IFactory $l10nFactory,
		private readonly IConfig $config,
		private readonly IUserSession $userSession,
		private readonly IDateTimeZone $dateTimeZone,
	) {
	}

	public function locale(): string
	{
		if ($this->cachedLocale !== null) {
			return $this->cachedLocale;
		}
		$locale = '';
		$user = $this->userSession->getUser();
		if ($user !== null) {
			// NC separates UI language from the date/number locale; formats
			// follow the account locale, strings follow the language.
			$locale = (string)$this->config->getUserValue($user->getUID(), 'core', 'locale', '');
			if ($locale === '') {
				$locale = (string)$this->l10nFactory->getUserLanguage($user);
			}
		}
		if ($locale === '') {
			$locale = (string)$this->l10nFactory->findLanguage();
		}
		return $this->cachedLocale = ($locale !== '' ? $locale : self::DEFAULT_LOCALE);
	}

	public function timezone(): string
	{
		try {
			return $this->dateTimeZone->getTimeZone()->getName();
		} catch (\Throwable) {
			return 'UTC';
		}
	}

	/** @return array{locale:string, htmlLang:string, timezone:string} */
	public function clientHints(): array
	{
		$locale = $this->locale();
		return [
			'locale' => str_replace('_', '-', $locale),
			'htmlLang' => self::htmlLang($locale),
			'timezone' => $this->timezone(),
		];
	}

	/** `de_DE` / `de` → a valid BCP 47 tag (`de-DE` / `de`). */
	public static function htmlLang(string $locale): string
	{
		$tag = str_replace('_', '-', trim($locale));
		if ($tag === '') {
			return self::DEFAULT_LOCALE;
		}
		$parts = explode('-', $tag);
		$out = [strtolower($parts[0])];
		if (isset($parts[1]) && $parts[1] !== '') {
			$out[] = strlen($parts[1]) === 2 ? strtoupper($parts[1]) : $parts[1];
		}
		return implode('-', $out);
	}
}
