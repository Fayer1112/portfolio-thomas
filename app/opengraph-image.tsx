import { ImageResponse } from 'next/og';

export const alt = 'Thomas Leloup, Product Designer B2B : design systems, Design Ops et accessibilité';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Image de partage social (LinkedIn, WhatsApp, iMessage, Twitter…) générée nativement
export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '80px',
          background: '#08090D',
          borderBottom: '16px solid #7C3AED',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Badge disponibilité */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '28px',
          }}
        >
          <div style={{ width: 12, height: 12, borderRadius: 999, background: '#FFD29A' }} />
          <div style={{ fontSize: 24, color: '#C6C6D0', fontWeight: 600, letterSpacing: 0 }}>
            Product Designer · Design Ops · Niort et mobilité nationale
          </div>
        </div>

        {/* Nom */}
        <div
          style={{
            display: 'flex',
            fontSize: 128,
            fontWeight: 800,
            lineHeight: 1.02,
            letterSpacing: -3,
            color: '#F5F4F7',
          }}
        >
          Thomas Leloup
        </div>

        {/* Sous-titre */}
        <div style={{ display: 'flex', fontSize: 34, color: '#C6C6D0', marginTop: 24, maxWidth: 900 }}>
          Applications métier B2B, design systems et accessibilité. Air France, MAIF.
        </div>

        {/* Pied : domaine */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            marginTop: 44,
          }}
        >
          <svg width="44" height="43" viewBox="0 0 145 141" fill="none">
            <path d="M10.2424 62.3826L54.8959 107.036L44.6981 117.234L0.0446684 72.5803L10.2424 62.3826Z" fill="#FCFCFC" />
            <path d="M0.00135188 72.6236L72.6251 0.000149158L82.7914 10.1664L10.1676 82.7899L0.00135188 72.6236Z" fill="#FCFCFC" />
            <path d="M75.525 87.0488C62.8414 74.3653 62.8575 53.7851 75.5609 41.0816C88.2643 28.3782 108.845 28.3621 121.528 41.0457C130.303 49.8206 132.999 62.375 129.622 73.4859C128.402 79.2203 122.983 86.7874 119.893 89.5015L68.416 140.979L58.2293 130.792L92.9425 96.0792C86.5618 94.9822 80.4485 91.9723 75.525 87.0488ZM84.721 77.8528C92.3337 85.4655 104.686 85.4558 112.311 77.8312C119.935 70.2067 119.945 57.8544 112.332 50.2417C104.719 42.6291 92.3672 42.6387 84.7426 50.2633C77.118 57.8879 77.1083 70.2401 84.721 77.8528Z" fill="#750CFF" fillRule="evenodd" clipRule="evenodd" />
          </svg>
          <div style={{ fontSize: 28, color: '#F5F4F7', fontWeight: 700 }}>thomas-leloup.fr</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
