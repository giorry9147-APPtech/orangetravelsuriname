# Orange Travel — WhatsApp Bridge (gratis, QR-scan)

Koppelt je eigen WhatsApp-nummer (via WhatsApp Web) aan de live Orange Travel app.
Inkomende berichten krijgen automatisch een AI-antwoord; documenten die je in de app
verstuurt gaan via de "outbox" ook echt de deur uit.

> ⚠️ Dit gebruikt de niet-officiële WhatsApp Web-methode. Meta staat dit strikt genomen
> niet toe en kan een nummer blokkeren bij intensief gebruik. Gebruik bij voorkeur een
> **apart nummer** en hou het volume normaal. Voor de officiële, robuuste route:
> WhatsApp Business API via een BSP (360dialog/Twilio).

## Starten (op je computer)
Je hebt Node.js nodig (die heb je al).

```bash
cd whatsapp-bridge
cp .env.example .env        # eventueel APP_URL/secret aanpassen
npm install                 # eenmalig
npm start
```

1. Er verschijnt een **QR-code** in je terminal.
2. Open WhatsApp op je telefoon → **Instellingen → Gekoppelde apparaten → Apparaat koppelen**.
3. Scan de QR. Je ziet "✅ Verbonden".
4. Stuur vanaf een ander toestel een bericht naar dat WhatsApp-nummer → je krijgt een AI-antwoord.

De sessie wordt bewaard in de map `auth/` (die staat in `.gitignore`). Zolang die map
bestaat hoef je niet opnieuw te scannen. Uitloggen? Verwijder de map `auth/` en start opnieuw.

## Altijd-aan laten draaien
- **Simpelst:** laat het venster op je computer openstaan.
- **24/7:** draai het op een gratis host (Railway, Render, Fly.io) of een kleine VPS.
  Zet daar dezelfde `APP_URL` en een `BRIDGE_SECRET` (en die ook op Vercel).

## Beveiliging
Zet je een `BRIDGE_SECRET` op Vercel? Vul dan exact dezelfde waarde in `.env` hier in,
zodat alleen jouw bridge de outbox mag ophalen.
