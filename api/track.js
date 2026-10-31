// Vercel Serverless Function to track visitors
export default async function handler(req, res) {
  if (req.method === 'POST') {
    const data = req.body || {};
    const forwarded = req.headers['x-forwarded-for'];
    const ip = forwarded ? forwarded.split(',')[0].trim() : (req.socket?.remoteAddress || 'Unknown');

    const visitorLog = {
      ip: data.ip || ip,
      location: `${data.city || ''}, ${data.region || ''}, ${data.country || ''}`.trim() || 'Unknown',
      device: data.device || 'Unknown',
      time: data.timestamp || new Date().toISOString(),
      userAgent: data.userAgent || req.headers['user-agent']
    };

    console.log("🚨 [VISITOR TRACKED]", JSON.stringify(visitorLog, null, 2));

    // Optional: If you add DISCORD_WEBHOOK or TELEGRAM in Vercel environment variables, it will alert you instantly
    if (process.env.WEBHOOK_URL) {
      try {
        await fetch(process.env.WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: `🚨 **New Visitor Alert!**\n🌐 **IP:** \`${visitorLog.ip}\`\n📍 **Location:** ${visitorLog.location}\n📱 **Device:** ${visitorLog.device}\n⏰ **Time:** ${visitorLog.time}`
          })
        });
      } catch (e) {}
    }

    return res.status(200).json({ success: true });
  }

  return res.status(200).json({ status: 'active' });
}
