<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ConfirmEmail extends Notification
{
    public function __construct(public readonly string $code) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Confirme seu e-mail no Cartopia')
            ->view('emails.confirm-email', [
                'code' => $this->code,
                'name' => $notifiable->name ?? null,
                'brandLogoUrl' => rtrim(config('app.frontend_url'), '/').'/brand/logo-horizontal.svg',
            ])
            ->text('emails.confirm-email-text', [
                'code' => $this->code,
                'name' => $notifiable->name ?? null,
            ]);
    }
}
