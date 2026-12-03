import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { FieldValue } from 'firebase-admin/firestore';

async function checkRateLimit(ip: string): Promise<boolean> {
  if (!adminDb) return true;
  try {
    const rlRef = adminDb.collection('rateLimits').doc(`presence_${ip}`);
    const docSnap = await rlRef.get();
    
    const now = Date.now();
    const limit = 60; // max 60 pings per minute per IP
    const windowMs = 60000;
    
    if (docSnap.exists) {
      const data = docSnap.data()!;
      if (now - data.lastRequest < windowMs) {
        if (data.count >= limit) return false;
        await rlRef.update({ count: data.count + 1 });
      } else {
        await rlRef.update({ count: 1, lastRequest: now });
      }
    } else {
      await rlRef.set({ count: 1, lastRequest: now });
    }
    return true;
  } catch (error) {
    return true; // fail open
  }
}

const BOT_UA_REGEX = /bot|crawl|spider|slurp|headless|lighthouse|vercel|pingdom|uptime|pagespeed|gtmetrix|facebookexternalhit|telegrambot|whatsapp|twitterbot|discordbot|linkedinbot|applebot|googlebot|bingbot|yandex|baiduspider|duckduckbot|semrush|ahrefs|mj12bot|bytespider|gptbot|claudebot|anthropic|phantomjs|puppeteer|playwright|selenium|webdriver|python-requests|curl|wget|axios|node-fetch|undici|go-http-client/i;

function isBotUserAgent(ua: string): boolean {
  const clean = ua.trim();
  if (!clean || clean.length < 15) return true;
  return BOT_UA_REGEX.test(clean);
}

function sanitizeFieldKey(key: string): string {
  return key.replace(/[.~*/[\]]+/g, '_').trim().slice(0, 60) || 'Unknown';
}

function getVisitorMeta(req: NextRequest) {
  const ua = req.headers.get('user-agent') || '';
  const isMobile = /mobile|android|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(ua);
  const device = isMobile ? 'mobile' : 'desktop';

  const rawCountry = (req.headers.get('x-vercel-ip-country') || '').trim().toUpperCase();
  const rawRegion = (req.headers.get('x-vercel-ip-country-region') || '').trim();
  let rawCity = (req.headers.get('x-vercel-ip-city') || '').trim();
  try {
    if (rawCity) rawCity = decodeURIComponent(rawCity);
  } catch {
    // keep rawCity if malformed URI encoding
  }

  const country = rawCountry || 'Unknown';
  const cityLabel = rawCity
    ? `${rawCity}${rawCountry ? ` (${rawCountry})` : ''}`
    : (rawRegion ? `${rawRegion}${rawCountry ? ` (${rawCountry})` : ''}` : '');

  return { device, country, cityLabel };
}

export async function POST(req: NextRequest) {
  try {
    const ua = req.headers.get('user-agent') || '';
    if (isBotUserAgent(ua)) {
      return NextResponse.json({ success: true, ignored: 'bot' });
    }

    if (!adminDb) {
      return NextResponse.json({ success: false, error: 'Firebase Admin not configured' }, { status: 500 });
    }

    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || '127.0.0.1';
    const allowed = await checkRateLimit(ip);
    if (!allowed) {
      return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 });
    }

    const rawBody = await req.text();
    if (rawBody.length > 500) {
      return NextResponse.json({ success: false, error: 'Payload too large' }, { status: 413 });
    }

    let parsedBody;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON' }, { status: 400 });
    }

    const visitorId = parsedBody.visitorId;
    const isNewVisitor = Boolean(parsedBody.isNewVisitor);
    const isAdminVisitor = Boolean(parsedBody.isAdmin);
    const isUniqueRedotpay = Boolean(parsedBody.isUniqueRedotpay);
    const visitPath = typeof parsedBody.path === 'string' ? parsedBody.path.slice(0, 120) : '';

    if (!visitorId || typeof visitorId !== 'string' || visitorId.length > 100) {
      return NextResponse.json({ success: false, error: 'Invalid visitorId' }, { status: 400 });
    }

    const url = new URL(req.url);
    const action = url.searchParams.get('action');
    const { device, country, cityLabel } = getVisitorMeta(req);

    const ref = adminDb.collection('active_users').doc(visitorId);
    
    if (action === 'leave') {
      await ref.delete();
    } else {
      await ref.set({ lastActive: Date.now(), device, country, isAdmin: isAdminVisitor, ...(cityLabel ? { city: cityLabel } : {}) });

      // Update analytics only on initial visit or explicit page_visit
      if (action === 'visit') {
        const statsRef = adminDb.collection('analytics').doc('global');
        const updatePayload: Record<string, any> = {
          totalVisits: FieldValue.increment(1),
          devices: {
            [device]: FieldValue.increment(1),
          },
          countries: {
            [sanitizeFieldKey(country)]: FieldValue.increment(1),
          },
        };
        if (isNewVisitor) {
          updatePayload.uniqueVisitors = FieldValue.increment(1);
        }
        if (cityLabel) {
          updatePayload.cities = {
            [sanitizeFieldKey(cityLabel)]: FieldValue.increment(1),
          };
        }
        if (visitPath === '/redotpay-promo-code') {
          updatePayload.redotpayVisits = FieldValue.increment(1);
          if (isUniqueRedotpay) {
            updatePayload.redotpayUniqueVisitors = FieldValue.increment(1);
          }
        }
        await statsRef.set(updatePayload, { merge: true });
      } else if (action === 'page_visit' && visitPath === '/redotpay-promo-code') {
        const statsRef = adminDb.collection('analytics').doc('global');
        const pagePayload: Record<string, any> = {
          redotpayVisits: FieldValue.increment(1),
        };
        if (isUniqueRedotpay) {
          pagePayload.redotpayUniqueVisitors = FieldValue.increment(1);
        }
        await statsRef.set(pagePayload, { merge: true });
      }
    }

    // Cleanup old users randomly (5% chance)
    if (Math.random() < 0.05) {
      const oldUsers = await adminDb.collection('active_users')
        .where('lastActive', '<', Date.now() - 60000)
        .limit(50)
        .get();
      
      if (!oldUsers.empty) {
        const batch = adminDb.batch();
        oldUsers.forEach((doc: any) => batch.delete(doc.ref));
        await batch.commit();
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Presence API Error:', error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
