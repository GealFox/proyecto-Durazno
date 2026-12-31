import webpush from 'web-push';

const DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycby9wXx1NGYxTGJrAHiWgfdv_5GQSP5X-6WoiP728GmDBkuvRyCaksgx0kmZ84q7fVUh1w/exec';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:contacto@bitacora-mision.local').trim();
  const appsScriptUrl = (process.env.APPS_SCRIPT_URL || DEFAULT_APPS_SCRIPT_URL).trim();

  if (!publicKey || !privateKey) {
    return res.status(503).json({ error: 'Faltan VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY en Vercel' });
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const title = String(body.title || 'Bitácora de Misión').slice(0, 80);
  const message = String(body.body || 'Hay novedades en el roadmap.').slice(0, 220);
  const senderEndpoint = body.senderEndpoint || '';
  const url = body.url || './';

  try {
    const sep = appsScriptUrl.includes('?') ? '&' : '?';
    const subRes = await fetch(`${appsScriptUrl}${sep}action=subscriptions&t=${Date.now()}`);
    if (!subRes.ok) {
      return res.status(502).json({ error: 'No se pudieron leer las suscripciones de Sheets' });
    }
    const subJson = await subRes.json();
    const allSubs = Array.isArray(subJson.subscriptions) ? subJson.subscriptions : [];

    if (allSubs.length === 0) {
      return res.status(200).json({ ok: true, sent: 0, note: 'Sin dispositivos suscriptos' });
    }

    const payload = JSON.stringify({ title, body: message, url });
    const validSubs = [];
    let sent = 0;
    let removed = 0;

    await Promise.all(
      allSubs.map(async (sub) => {
        if (!sub || !sub.endpoint) return;
        // No notificar al mismo dispositivo que generó el cambio
        if (senderEndpoint && sub.endpoint === senderEndpoint) {
          validSubs.push(sub);
          return;
        }
        try {
          await webpush.sendNotification(sub, payload);
          validSubs.push(sub);
          sent++;
        } catch (err) {
          const code = err && err.statusCode;
          if (code === 404 || code === 410) {
            removed++;
          } else {
            validSubs.push(sub);
          }
        }
      })
    );

    // Si algún dispositivo venció o revocó permisos, lo limpiamos de la hoja
    if (removed > 0) {
      await fetch(appsScriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'setSubscriptions', subscriptions: validSubs })
      }).catch(() => {});
    }

    return res.status(200).json({ ok: true, sent, removed, total: validSubs.length });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error enviando notificaciones push' });
  }
}
