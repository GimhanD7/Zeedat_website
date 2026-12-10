<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Utils\Env;

/**
 * Sends plain-text email. MAIL_DRIVER=log writes messages to the private
 * storage folder instead (development); "mail" uses the server's mail().
 */
final class MailService
{
    public static function send(string $to, string $subject, string $body): void
    {
        if (preg_match('/[\r\n]/', $to . $subject)) {
            throw new \InvalidArgumentException('Line breaks are not allowed in a mail header.');
        }
        if (Env::get('MAIL_DRIVER', 'log') !== 'mail') {
            if (Env::isProduction()) {
                error_log('ZEEDAT: an email was not sent because MAIL_DRIVER is not "mail".');
                return;
            }
            file_put_contents(Env::storage('mail') . '/' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.txt', "To: {$to}\nSubject: {$subject}\n\n{$body}\n");
            return;
        }
        $from = Env::get('MAIL_FROM');
        if ($from === '' || preg_match('/[\r\n]/', $from)) {
            throw new \RuntimeException('Set MAIL_FROM before sending email.');
        }
        $headers = ['From' => "ZEEDAT <{$from}>", 'MIME-Version' => '1.0', 'Content-Type' => 'text/plain; charset=UTF-8', 'Content-Transfer-Encoding' => '8bit'];
        if (!mail($to, mb_encode_mimeheader($subject, 'UTF-8'), $body, $headers)) {
            throw new \RuntimeException('The mail server did not accept a message.');
        }
    }
}
