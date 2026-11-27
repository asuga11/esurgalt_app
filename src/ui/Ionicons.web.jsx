import React from 'react';
import glyphs from './ionicons.web-glyphs.json';

// Regenerate the paths with scripts/generate-web-icons.py when adding icons.
export default function Ionicons({ name, size = 24, color = 'currentColor' }) {
  const path = Object.hasOwn(glyphs, name) ? glyphs[name] : null;
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 512 512" width={size} height={size}
      style={{ display: 'inline-block', verticalAlign: '-0.125em', flexShrink: 0 }} fill={color}>
      {path && <path d={path} transform="translate(0 448) scale(1 -1)" />}
    </svg>
  );
}
