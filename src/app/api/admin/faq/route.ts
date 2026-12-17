import { NextRequest, NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebaseAdmin';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization') || req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول بحساب الأدمن أولاً' }, { status: 401 });
    }

    const token = authHeader.split('Bearer ')[1];
    let decodedToken;
    try {
      decodedToken = await adminAuth.verifyIdToken(token);
    } catch {
      return NextResponse.json({ error: 'انتهت صلاحية الجلسة، أعد تسجيل الدخول' }, { status: 401 });
    }

    const isAdmin =
      decodedToken.email_verified &&
      decodedToken.email?.toLowerCase() === 'loktech.dz@gmail.com';

    if (!isAdmin) {
      return NextResponse.json({ error: 'غير مصرح لك بهذا الإجراء' }, { status: 403 });
    }

    const body = await req.json();
    const storeFaqs = Array.isArray(body?.storeFaqs) ? body.storeFaqs : [];

    await adminDb.collection('settings').doc('store').set({ storeFaqs }, { merge: true });

    return NextResponse.json({ ok: true, count: storeFaqs.length });
  } catch (err: any) {
    console.error('Save FAQ error:', err);
    return NextResponse.json({ error: err?.message || 'فشل حفظ الأسئلة الشائعة' }, { status: 500 });
  }
}
