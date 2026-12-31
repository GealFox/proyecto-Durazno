export default function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  if (!publicKey) {
    return res.status(503).json({ error: 'Falta configurar VAPID_PUBLIC_KEY en Vercel' });
  }
  return res.status(200).json({ publicKey });
}
