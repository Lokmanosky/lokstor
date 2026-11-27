import { ImageResponse } from 'next/og';

export const alt = 'RedotPay Promo Code LOKTECH & LOKSTOR';
export const size = {
  width: 1200,
  height: 630,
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
          background: 'linear-gradient(135deg, #090d16 0%, #0f172a 55%, #064e3b 100%)',
          padding: '56px 64px',
          fontFamily: 'sans-serif',
          color: '#ffffff',
        }}
      >
        {/* Left Side: Stylized RedotPay Visa Card */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '470px',
            height: '300px',
            borderRadius: '28px',
            background: 'linear-gradient(135deg, #e11d48 0%, #be123c 45%, #111827 100%)',
            padding: '32px 36px',
            border: '2px solid rgba(255,255,255,0.22)',
            boxShadow: '0 25px 60px rgba(0,0,0,0.6)',
          }}
        >
          {/* Card Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  background: '#ffffff',
                  color: '#e11d48',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '22px',
                  fontWeight: 900,
                }}
              >
                R
              </div>
              <span style={{ fontSize: '28px', fontWeight: 900, letterSpacing: '0.5px' }}>
                RedotPay
              </span>
            </div>
            <span
              style={{
                fontSize: '15px',
                fontWeight: 700,
                background: 'rgba(255,255,255,0.18)',
                padding: '6px 14px',
                borderRadius: '999px',
              }}
            >
              VIRTUAL &amp; PHYSICAL
            </span>
          </div>

          {/* EMV Chip */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '54px',
                height: '40px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #fde047 0%, #eab308 100%)',
                border: '1px solid rgba(255,255,255,0.4)',
              }}
            />
            <span style={{ fontSize: '20px', letterSpacing: '3px', opacity: 0.9, fontWeight: 700 }}>
              •••• •••• •••• 2026
            </span>
          </div>

          {/* Card Footer */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '12px', opacity: 0.75, letterSpacing: '1px' }}>
                PROMO REWARD
              </span>
              <span style={{ fontSize: '19px', fontWeight: 800, color: '#fde047' }}>
                +$5 WELCOME BONUS
              </span>
            </div>
            <span style={{ fontSize: '30px', fontWeight: 900, fontStyle: 'italic', letterSpacing: '2px' }}>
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
            width: '540px',
            gap: '22px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              alignSelf: 'flex-start',
              background: 'rgba(16, 185, 129, 0.18)',
              border: '1px solid rgba(16, 185, 129, 0.5)',
              color: '#34d399',
              padding: '8px 18px',
              borderRadius: '999px',
              fontSize: '18px',
              fontWeight: 800,
            }}
          >
            OFFICIAL PROMO CODES • 2026
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '46px', fontWeight: 900, lineHeight: 1.1 }}>
              RedotPay Card
            </span>
            <span style={{ fontSize: '32px', fontWeight: 800, color: '#34d399' }}>
              Discount &amp; $5 Bonus
            </span>
          </div>

          {/* Code Badges */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'rgba(255,255,255,0.07)',
                border: '2px solid rgba(52, 211, 153, 0.5)',
                borderRadius: '18px',
                padding: '16px 24px',
              }}
            >
              <span style={{ fontSize: '20px', fontWeight: 700, color: '#cbd5e1' }}>
                Virtual Card ($10 → $8)
              </span>
              <span style={{ fontSize: '28px', fontWeight: 900, color: '#34d399', letterSpacing: '2px' }}>
                LOKTECH
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'rgba(255,255,255,0.07)',
                border: '2px solid rgba(168, 85, 247, 0.5)',
                borderRadius: '18px',
                padding: '16px 24px',
              }}
            >
              <span style={{ fontSize: '20px', fontWeight: 700, color: '#cbd5e1' }}>
                Physical Card (-$20 OFF)
              </span>
              <span style={{ fontSize: '28px', fontWeight: 900, color: '#c084fc', letterSpacing: '2px' }}>
                LOKSTOR
              </span>
            </div>
          </div>

          <span style={{ fontSize: '18px', color: '#94a3b8', fontWeight: 700 }}>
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
