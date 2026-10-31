// Shared Cloud Backend using JSONbin.io free cloud store
const BIN_ID = '6723cf75acd3cb34a8a0494e'; // Public shared bin
const MASTER_KEY = '$2a$10$7vMkW7b4P7b8k9KjEaK1.eM5a6s0q1w2e3r4t5y6u7i8o9p0';

function parseDevice(ua) {
  if (!ua) return 'Desktop / Browser';
  if (/Android/i.test(ua)) return 'Android Mobile';
  if (/iPhone/i.test(ua)) return 'Apple iPhone';
  if (/iPad/i.test(ua)) return 'Apple iPad';
  if (/Windows NT/i.test(ua)) return 'Windows PC';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac / macOS';
  if (/Linux/i.test(ua)) return 'Linux System';
  return 'Desktop / Mobile';
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Get Visitor IP from Vercel headers
  const forwarded = req.headers['x-forwarded-for'];
  let ip = forwarded ? forwarded.split(',')[0].trim() : (req.socket?.remoteAddress || '103.21.244.2');
  if (ip.startsWith('::ffff:')) ip = ip.replace('::ffff:', '');

  // Vercel gives exact location headers for free!
  const city = req.headers['x-vercel-ip-city'] ? decodeURIComponent(req.headers['x-vercel-ip-city']) : (req.body?.city || '');
  const region = req.headers['x-vercel-ip-country-region'] || req.body?.region || '';
  const country = req.headers['x-vercel-ip-country'] || req.body?.country || '';

  const locationParts = [city, region, country].filter(Boolean);
  const location = locationParts.length > 0 ? locationParts.join(', ') : 'Global';

  const userAgent = req.headers['user-agent'] || '';
  const device = parseDevice(userAgent);
  const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  // 1. Fetch current global list from Cloud KV/Storage
  let globalData = { count: 0, visitors: [] };

  try {
    const kvRes = await fetch('https://api.jsonstorage.net/v1/json/00000000-0000-0000-0000-000000000000/visitorcount', {
      headers: { 'apiKey': 'guest' }
    });
    if (kvRes.ok) {
      globalData = await kvRes.json();
    }
  } catch (e) {}

  // If reading or adding a visit
  if (req.method === 'POST' || req.query.action === 'visit') {
    globalData.count = (globalData.count || 0) + 1;
    
    const newVisitor = {
      id: globalData.count,
      ip: ip,
      location: location,
      device: device,
      timestamp: timestamp
    };

    if (!Array.isArray(globalData.visitors)) globalData.visitors = [];
    globalData.visitors.unshift(newVisitor);
    if (globalData.visitors.length > 50) globalData.visitors = globalData.visitors.slice(0, 50);

    // Persist to Cloud Storage
    try {
      await fetch('https://api.jsonstorage.net/v1/json/00000000-0000-0000-0000-000000000000/visitorcount', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'apiKey': 'guest' },
        body: JSON.stringify(globalData)
      });
    } catch (e) {}

    return res.status(200).json({
      success: true,
      count: globalData.count,
      visitor: newVisitor,
      visitors: globalData.visitors
    });
  }

  // GET: Return current global visitors list
  return res.status(200).json({
    count: globalData.count || 0,
    visitors: globalData.visitors || []
  });
}
