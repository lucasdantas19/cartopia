<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Confirme seu e-mail no Cartopia</title>
</head>
<body style="margin: 0; padding: 32px 16px; background-color: #f5f0e8; color: #332744; font-family: Arial, Helvetica, sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px; margin: 0 auto; border-collapse: collapse;">
        <tr>
            <td style="padding: 18px 24px; border-radius: 20px 20px 0 0; background-color: #f3ebff; text-align: center;">
                <img src="cid:{{ $brandLogoCid }}" width="190" alt="Cartopia" style="display: block; width: 190px; max-width: 100%; height: auto; margin: 0 auto;">
            </td>
        </tr>
        <tr>
            <td style="padding: 32px 28px; border: 1px solid #e8ddf5; border-top: 0; border-radius: 0 0 20px 20px; background-color: #fffdfa;">
                <p style="margin: 0 0 10px; color: #7028e4; font-size: 13px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase;">Uma etapa rápida</p>
                <h1 style="margin: 0 0 16px; color: #50139b; font-size: 26px; line-height: 1.25;">Confirme seu e-mail</h1>
                <p style="margin: 0 0 22px; color: #51485d; font-size: 16px; line-height: 1.6;">
                    Olá{{ $name ? ', '.$name : '' }}! Use este código para confirmar seu endereço e abrir espaço para novas cartas no seu correio.
                </p>
                <div style="margin: 0 0 20px; padding: 20px; border: 1px dashed #a855f7; border-radius: 14px; background-color: #f3ebff; text-align: center;">
                    <span style="display: block; margin-bottom: 8px; color: #665b73; font-size: 12px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase;">Seu código de confirmação</span>
                    <strong style="color: #50139b; font-size: 32px; letter-spacing: 7px;">{{ $code }}</strong>
                </div>
                <p style="margin: 0 0 12px; color: #51485d; font-size: 14px; line-height: 1.6;">O código vale por 10 minutos. Digite-o apenas na sua conta do Cartopia.</p>
                <p style="margin: 0; color: #756d7d; font-size: 13px; line-height: 1.6;">Se você não pediu esta confirmação, ignore a mensagem e não compartilhe o código.</p>
            </td>
        </tr>
        <tr>
            <td style="padding: 20px 12px 0; color: #756d7d; font-size: 12px; line-height: 1.5; text-align: center;">
                Feito com carinho pela equipe Cartopia <span style="color: #ffbd24;">&#10022;</span>
            </td>
        </tr>
    </table>
</body>
</html>
