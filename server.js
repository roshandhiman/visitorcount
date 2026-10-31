const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'stats.json');

// Initial stats file
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify({ views: 0, visitors: [] }, null, 2));
}

function getStats() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return { views: 0, visitors: [] };
  }
}

function saveStats(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// Device detection helper without permissions
function parseDevice(ua) {
  if (!ua) return 'Unknown Device';
  if (/Android/i.test(ua)) return 'Android Mobile/Tablet';
  if (/iPhone/i.test(ua)) return 'Apple iPhone';
  if (/iPad/i.test(ua)) return 'Apple iPad';
  if (/Windows NT/i.test(ua)) return 'Windows PC';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Apple Mac';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Desktop / Mobile';
}

// Serve public directory
app.use(express.static(path.join(__dirname, 'public')));

// API: Record view & collect IP + Device silently
app.get('/api/visit', (req) => {
  // Extract real IP
  const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip;
  const ip = typeof rawIp === 'string' ? rawIp.split(',')[0].trim() : 'Unknown';
  const ua = req.headers['user-agent'] || 'Unknown';
  const device = parseDevice(ua);
  const time = new Date().toLocaleString();

  const stats = getStats();
  stats.views += 1;

  const visitorEntry = {
    id: stats.views,
    ip: ip.replace('::ffff:', ''),
    device: device,
    userAgent: ua,
    timestamp: time
  };

  stats.visitors.unshift(visitorEntry);
  if (stats.visitors.length > 500) stats.visitors.pop(); // keep last 500
  saveStats(stats);

  // Instant notification in your terminal
  console.log(`\n🚨 [NEW VISITOR] Total Views: ${stats.views}`);
  console.log(`   IP Address: ${visitorEntry.ip}`);
  console.log(`   Device:     ${visitorEntry.device}`);
  console.log(`   Time:       ${visitorEntry.timestamp}\n`);

  req.res.json({ views: stats.views });
});

// Admin Route to see logged visitors
app.get('/admin', (req, res) => {
  const stats = getStats();
  let rows = stats.visitors.map(v => `
    <tr>
      <td style="padding: 10px; border-bottom: 1px solid #334155;">#${v.id}</td>
      <td style="padding: 10px; border-bottom: 1px solid #334155; font-weight: bold; color: #38bdf8;">${v.ip}</td>
      <td style="padding: 10px; border-bottom: 1px solid #334155; color: #a7f3d0;">${v.device}</td>
      <td style="padding: 10px; border-bottom: 1px solid #334155; color: #94a3b8; font-size: 0.85rem;">${v.timestamp}</td>
      <td style="padding: 10px; border-bottom: 1px solid #334155; color: #64748b; font-size: 0.75rem; max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${v.userAgent}</td>
    </tr>
  `).join('');

  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Visitors Log</title>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <style>
        body { font-family: system-ui; background: #0f172a; color: #f8fafc; padding: 20px; }
        table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 8px; overflow: hidden; }
        th { background: #334155; padding: 12px; text-align: left; }
      </style>
    </head>
    <body>
      <h1>Live Visitors Log (Total Views: ${stats.views})</h1>
      <table>
        <thead>
          <tr>
            <th>View #</th><th>IP Address</th><th>Device</th><th>Date & Time</th><th>User Agent</th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="5" style="padding:20px;text-align:center;">No visits yet</td></tr>'}</tbody>
      </table>
    </body>
    </html>
  `);
});

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`📊 View admin log at http://localhost:${PORT}/admin`);
});

