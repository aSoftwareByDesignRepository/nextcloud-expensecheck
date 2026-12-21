<?php

declare(strict_types=1);

namespace OCA\ExpenseCheck\Tests\Unit\Service;

use OCA\ExpenseCheck\Service\LocaleFormatService;
use OCP\IConfig;
use OCP\IDateTimeZone;
use OCP\IUser;
use OCP\IUserSession;
use OCP\L10N\IFactory;
use PHPUnit\Framework\TestCase;

/**
 * The shell's lang/locale/timezone hints must describe the signed-in account
 * (WCAG 3.1.1 language + the scope-strip timezone), never a hardcoded default.
 */
final class LocaleFormatServiceTest extends TestCase
{
	private function service(?string $accountLocale, string $userLanguage, ?\DateTimeZone $tz): LocaleFormatService
	{
		$config = $this->createStub(IConfig::class);
		$config->method('getUserValue')->willReturnCallback(
			fn (string $uid, string $app, string $key, string $default = '') => $key === 'locale'
				? ($accountLocale ?? '')
				: $default
		);
		$user = $this->createStub(IUser::class);
		$user->method('getUID')->willReturn('u1');
		$session = $this->createStub(IUserSession::class);
		$session->method('getUser')->willReturn($user);
		$factory = $this->createStub(IFactory::class);
		$factory->method('getUserLanguage')->willReturn($userLanguage);
		$dateTimeZone = $this->createStub(IDateTimeZone::class);
		if ($tz !== null) {
			$dateTimeZone->method('getTimeZone')->willReturn($tz);
		} else {
			$dateTimeZone->method('getTimeZone')->willThrowException(new \RuntimeException('no tz'));
		}
		return new LocaleFormatService($factory, $config, $session, $dateTimeZone);
	}

	public function testClientHintsFollowAccountLocaleAndTimezone(): void
	{
		$hints = $this->service('de_DE', 'de', new \DateTimeZone('Europe/Berlin'))->clientHints();
		self::assertSame('de-DE', $hints['locale']);
		self::assertSame('de-DE', $hints['htmlLang']);
		self::assertSame('Europe/Berlin', $hints['timezone']);
	}

	public function testLocaleFallsBackToUserLanguageWhenAccountLocaleIsUnset(): void
	{
		$hints = $this->service(null, 'fr', new \DateTimeZone('UTC'))->clientHints();
		self::assertSame('fr', $hints['htmlLang']);
	}

	public function testTimezoneFailureDegradesToUtc(): void
	{
		self::assertSame('UTC', $this->service('en_US', 'en', null)->clientHints()['timezone']);
	}

	public function testHtmlLangCanonicalisation(): void
	{
		self::assertSame('de-DE', LocaleFormatService::htmlLang('de_DE'));
		self::assertSame('pt-BR', LocaleFormatService::htmlLang('pt_BR'));
		self::assertSame('en', LocaleFormatService::htmlLang('en'));
		self::assertSame('en', LocaleFormatService::htmlLang(''));
	}
}
