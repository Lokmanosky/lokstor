import { ImageResponse } from 'next/og';

export const alt = 'RedotPay Promo Code LOKTECH & LOKSTOR';
export const size = {
  width: 2400,
  height: 1260,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #070b14 0%, #0f172a 55%, #064e3b 100%)',
          padding: '112px 128px',
          fontFamily: 'sans-serif',
          color: '#ffffff',
        }}
      >
        {/* Left Side: Stylized Ultra-HD RedotPay Visa Card */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '940px',
            height: '600px',
            borderRadius: '56px',
            background: 'linear-gradient(135deg, #f43f5e 0%, #be123c 48%, #111827 100%)',
            padding: '64px 72px',
            border: '4px solid rgba(255,255,255,0.28)',
            boxShadow: '0 50px 120px rgba(0,0,0,0.65)',
          }}
        >
          {/* Card Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              <div
                style={{
                  width: '72px',
                  height: '72px',
                  borderRadius: '20px',
                  background: '#ffffff',
                  color: '#e11d48',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '44px',
                }}
              >
                R
              </div>
              <span style={{ fontSize: '56px', letterSpacing: '1px' }}>
                RedotPay
              </span>
            </div>
            <span
              style={{
                fontSize: '28px',
                background: 'rgba(255,255,255,0.22)',
                padding: '12px 28px',
                borderRadius: '999px',
              }}
            >
              VIRTUAL &amp; PHYSICAL
            </span>
          </div>

          {/* EMV Chip */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '32px' }}>
            <div
              style={{
                width: '108px',
                height: '80px',
                borderRadius: '16px',
                background: 'linear-gradient(135deg, #fef08a 0%, #eab308 100%)',
                border: '2px solid rgba(255,255,255,0.5)',
              }}
            />
            <span style={{ fontSize: '40px', letterSpacing: '6px', opacity: 0.95 }}>
              •••• •••• •••• 2026
            </span>
          </div>

          {/* Card Footer */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '24px', opacity: 0.85, letterSpacing: '2px' }}>
                PROMO REWARD
              </span>
              <span style={{ fontSize: '40px', color: '#fde047' }}>
                +$5 WELCOME BONUS
              </span>
            </div>
            <span style={{ fontSize: '64px', fontStyle: 'italic', letterSpacing: '4px' }}>
              VISA
            </span>
          </div>
        </div>

        {/* Right Side: Promo Codes & Callout */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            width: '1080px',
            gap: '44px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              alignSelf: 'flex-start',
              background: 'rgba(16, 185, 129, 0.22)',
              border: '3px solid rgba(52, 211, 153, 0.65)',
              color: '#34d399',
              padding: '16px 36px',
              borderRadius: '999px',
              fontSize: '34px',
            }}
          >
            OFFICIAL PROMO CODES • 2026
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <span style={{ fontSize: '96px', lineHeight: 1.08 }}>
              RedotPay Card
            </span>
            <span style={{ fontSize: '64px', color: '#34d399' }}>
              Discount &amp; $5 Bonus
            </span>
          </div>

          {/* Code Badges */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'rgba(255,255,255,0.08)',
                border: '4px solid rgba(52, 211, 153, 0.65)',
                borderRadius: '36px',
                padding: '32px 48px',
              }}
            >
              <span style={{ fontSize: '40px', color: '#e2e8f0' }}>
                Virtual Card ($10 → $8)
              </span>
              <span style={{ fontSize: '56px', color: '#34d399', letterSpacing: '4px' }}>
                LOKTECH
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'rgba(255,255,255,0.08)',
                border: '4px solid rgba(192, 132, 252, 0.65)',
                borderRadius: '36px',
                padding: '32px 48px',
              }}
            >
              <span style={{ fontSize: '40px', color: '#e2e8f0' }}>
                Physical Card (-$20 OFF)
              </span>
              <span style={{ fontSize: '56px', color: '#c084fc', letterSpacing: '4px' }}>
                LOKSTOR
              </span>
            </div>
          </div>

          <span style={{ fontSize: '34px', color: '#94a3b8' }}>
            loktech.store/redotpay-promo-code
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
