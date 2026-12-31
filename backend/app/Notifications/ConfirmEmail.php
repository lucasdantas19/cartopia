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
        $viewData = [
            'code' => $this->code,
            'name' => $notifiable->name ?? null,
            'brandLogoCid' => 'cartopia-logo.png',
        ];
        $logoPath = base_path('resources/images/cartopia-logo.png');

        return (new MailMessage)
            ->subject('Confirme seu e-mail no Cartopia')
            ->view('emails.confirm-email', $viewData)
            ->text('emails.confirm-email-text', $viewData)
            ->withSymfonyMessage(static function ($message) use ($logoPath): void {
                $message->embedFromPath($logoPath, 'cartopia-logo.png', 'image/png');
            });
    }
}
