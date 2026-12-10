import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrCodeSvg({ value, size = 140 }) {
  const [svgMarkup, setSvgMarkup] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!value) return;
    QRCode.toString(value, {
      type: 'svg',
      width: size,
      margin: 1,
      color: { dark: '#241610', light: '#ffffff' },
    })
      .then((svg) => {
        if (!cancelled) setSvgMarkup(svg);
      })
      .catch(() => {
        if (!cancelled) setSvgMarkup('');
      });
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!svgMarkup) return null;

  return (
    <div
      style={{ display: 'inline-block', lineHeight: 0, background: '#fff', borderRadius: '8px', padding: '4px' }}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}
