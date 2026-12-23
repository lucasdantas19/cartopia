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
            ->greeting('Olá!')
            ->line('Seu código de confirmação é '.$this->code.'.')
            ->line('Ele vale por 10 minutos. Digite-o apenas na sua conta do Cartopia.')
            ->line('Se você não fez este pedido, ignore a mensagem e não compartilhe o código.')
            ->salutation('Equipe Cartopia');
    }
}
