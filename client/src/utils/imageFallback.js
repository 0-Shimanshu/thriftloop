const palette = [
  ['#171411', '#527c62', '#f0d38d'],
  ['#273e32', '#9e472f', '#fff7e8'],
  ['#2f211a', '#c69b3e', '#ead8c0'],
  ['#102f23', '#d4573d', '#fffaf0']
];

const hashText = (value = '') => [...String(value)].reduce((sum, char) => sum + char.charCodeAt(0), 0);

const escapeSvgText = (value = '') => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export const placeholderImage = (label = 'ThriftLoop') => {
  const rawTitle = String(label || 'ThriftLoop').slice(0, 34);
  const title = escapeSvgText(rawTitle);
  const [ink, accent, paper] = palette[hashText(title) % palette.length];
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1125">
      <defs>
        <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stop-color="${paper}"/>
          <stop offset=".58" stop-color="#efe3d2"/>
          <stop offset="1" stop-color="${accent}"/>
        </linearGradient>
        <pattern id="grid" width="54" height="54" patternUnits="userSpaceOnUse">
          <path d="M54 0H0v54" fill="none" stroke="${ink}" stroke-opacity=".08" stroke-width="2"/>
        </pattern>
      </defs>
      <rect width="900" height="1125" fill="url(#bg)"/>
      <rect width="900" height="1125" fill="url(#grid)"/>
      <circle cx="690" cy="220" r="190" fill="${ink}" fill-opacity=".10"/>
      <circle cx="205" cy="850" r="250" fill="${accent}" fill-opacity=".20"/>
      <path d="M330 276h240c30 0 52 24 52 54v430c0 30-22 54-52 54H330c-30 0-52-24-52-54V330c0-30 22-54 52-54Z" fill="#fffaf0" fill-opacity=".78" stroke="${ink}" stroke-opacity=".22" stroke-width="6"/>
      <path d="M356 276c18 74 170 74 188 0" fill="none" stroke="${ink}" stroke-opacity=".55" stroke-width="18" stroke-linecap="round"/>
      <path d="M330 376c-78 34-116 94-134 176l112 35" fill="none" stroke="${accent}" stroke-opacity=".72" stroke-width="34" stroke-linecap="round"/>
      <path d="M570 376c78 34 116 94 134 176l-112 35" fill="none" stroke="${accent}" stroke-opacity=".72" stroke-width="34" stroke-linecap="round"/>
      <text x="450" y="930" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="54" fill="${ink}">ThriftLoop</text>
      <text x="450" y="992" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="700" fill="${ink}" fill-opacity=".72">${title.slice(0, 34)}</text>
    </svg>
  `;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};

export const applyImageFallback = (event, label) => {
  const image = event.currentTarget;
  if (image.dataset.fallbackApplied === 'true') return;
  image.dataset.fallbackApplied = 'true';
  image.style.opacity = '1';
  image.src = placeholderImage(label || image.alt || 'ThriftLoop');
};
