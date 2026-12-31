const DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycby9wXx1NGYxTGJrAHiWgfdv_5GQSP5X-6WoiP728GmDBkuvRyCaksgx0kmZ84q7fVUh1w/exec';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const appsScriptUrl = (process.env.APPS_SCRIPT_URL || DEFAULT_APPS_SCRIPT_URL).trim();
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const subscription = body.subscription;

  if (!subscription || !subscription.endpoint || !subscription.keys) {
    return res.status(400).json({ error: 'Suscripción push inválida' });
  }

  try {
    const r = await fetch(appsScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'subscribe', subscription })
    });
    if (!r.ok) {
      return res.status(502).json({ error: 'Google Apps Script respondió HTTP ' + r.status });
    }
    const data = await r.json().catch(() => ({ ok: true }));
    return res.status(200).json({ ok: true, data });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error guardando suscripción' });
  }
}
