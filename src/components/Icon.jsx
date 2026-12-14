import React from 'react';

const PATHS = {
  home: <><path d="m3 10.5 9-7 9 7" /><path d="M5 9.5V21h14V9.5" /><path d="M9 21v-7h6v7" /></>,
  library: <><path d="M4 4h5v16H4z" /><path d="M9 4h5v16H9z" /><path d="m14 5 4-1 4 15-4 1z" /></>,
  paper: <><path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4" /><path d="M9 12h7M9 16h5" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  review: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.08A1.7 1.7 0 0 0 8.94 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3v-4h.08A1.7 1.7 0 0 0 4.6 8.94a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 8.94 4.6 1.7 1.7 0 0 0 9.97 3.04V3h4v.08a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06a1.7 1.7 0 0 0-.34 1.88A1.7 1.7 0 0 0 20.96 10H21v4h-.08A1.7 1.7 0 0 0 19.4 15Z" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  filter: <><path d="M3 5h18l-7 8v6l-4 2v-8Z" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v12H4z" /><circle cx="12" cy="13" r="4" /></>,
  image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-8 9" /></>,
  upload: <><path d="M12 16V3M7 8l5-5 5 5" /><path d="M4 15v5h16v-5" /></>,
  download: <><path d="M12 3v13M7 11l5 5 5-5" /><path d="M4 20h16" /></>,
  printer: <><path d="M7 8V3h10v5" /><rect x="4" y="8" width="16" height="8" rx="1" /><path d="M7 14h10v7H7z" /></>,
  close: <><path d="m5 5 14 14M19 5 5 19" /></>,
  check: <><path d="m4 12 5 5L20 6" /></>,
  star: <><path d="m12 3 2.75 5.57 6.15.9-4.45 4.33 1.05 6.12L12 17.03l-5.5 2.89 1.05-6.12L3.1 9.47l6.15-.9Z" /></>,
  bookmark: <><path d="M6 3h12v18l-6-4-6 4Z" /></>,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  arrowRight: <><path d="M4 12h16M14 6l6 6-6 6" /></>,
  arrowLeft: <><path d="M20 12H4M10 6l-6 6 6 6" /></>,
  arrowUp: <><path d="M12 20V4M6 10l6-6 6 6" /></>,
  arrowDown: <><path d="M12 4v16M6 14l6 6 6-6" /></>,
  chevronDown: <><path d="m6 9 6 6 6-6" /></>,
  chevronRight: <><path d="m9 6 6 6-6 6" /></>,
  sparkles: <><path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
  edit: <><path d="M12 20H4v-8L16 0l8 8Z" transform="translate(-1 1) scale(.9)" /><path d="m14.5 4.5 5 5" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="m3 3 18 18" /><path d="M10.6 5.2A11 11 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-2.1 3.1M6.2 6.2C3.6 8 2 12 2 12s3.5 7 10 7a11 11 0 0 0 5.8-1.7" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  refresh: <><path d="M21 3v6h-6" /><path d="M3 21v-6h6" /><path d="M21 9a9 9 0 0 0-15.5-3L3 9M3 15a9 9 0 0 0 15.5 3L21 15" /></>,
  save: <><path d="M4 3h13l3 3v15H4z" /><path d="M8 3v6h8V3M8 21v-7h8v7" /></>,
  shield: <><path d="M12 3 20 6v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M17 6l3 3M14 9l3 3" /></>,
  cloud: <><path d="M7 18h11a4 4 0 0 0 .6-8 6 6 0 0 0-11.5-1.5A4.8 4.8 0 0 0 7 18Z" /></>,
  database: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></>,
  checkCircle: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.7 2.7L16 9" /></>,
  alert: <><path d="M12 3 2 21h20Z" /><path d="M12 9v5M12 17.5v.5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.5v.5" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  book: <><path d="M4 4h6a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H4Z" /><path d="M20 4h-6a3 3 0 0 0-3 3v14a3 3 0 0 1 3-3h6Z" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  list: <><path d="M9 6h12M9 12h12M9 18h12" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></>,
  brain: <><path d="M9.5 4A3.5 3.5 0 0 0 6 7.5c-2 0-3.5 1.5-3.5 3.5 0 1.4.8 2.6 2 3.1-.2.5-.3 1-.3 1.5 0 2 1.6 3.6 3.6 3.6.4 1.7 1.9 2.8 3.7 2.8 1 0 2-.4 2.7-1.1" /><path d="M14.5 4A3.5 3.5 0 0 1 18 7.5c2 0 3.5 1.5 3.5 3.5 0 1.4-.8 2.6-2 3.1.2.5.3 1 .3 1.5 0 2-1.6 3.6-3.6 3.6-.4 1.7-1.9 2.8-3.7 2.8-1.4 0-2.6-.7-3.3-1.8" /><path d="M12 5v14" /></>,
  scan: <><path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4" /><path d="M7 12h10" /></>,
  scissors: <><circle cx="6" cy="6" r="2.5" /><circle cx="6" cy="18" r="2.5" /><path d="M8 8l12 10M8 16 20 6" /></>,
  rotate: <><path d="M20 8V3l-2 2a8 8 0 1 0 2.1 8" /></>,
  flip: <><path d="M12 3v18M8 7 3 12l5 5M16 7l5 5-5 5" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3 6.8 6.8 0 0 0 21 12.8Z" /></>,
  play: <><path d="m8 5 11 7-11 7Z" /></>,
  pause: <><path d="M9 5v14M15 5v14" /></>,
  external: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M19 14v6H4V5h6" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="1" /><path d="M16 8V4H4v12h4" /></>,
  file: <><path d="M6 3h8l4 4v14H6Z" /><path d="M14 3v4h4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  quote: <><path d="M9 7H5v6h4v4H5M19 7h-4v6h4v4h-4" /></>,
  cpu: <><rect x="6" y="6" width="12" height="12" rx="1.5" /><rect x="9" y="9" width="6" height="6" rx="1" /><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" /></>,
  flame: <><path d="M12 3c.6 3.2-2.2 4.7-2.2 7.4a2.2 2.2 0 0 0 4.4 0c0-.8.3-1.5.8-2.2 1.7 1.7 2.5 3.5 2.5 5.6A5.5 5.5 0 0 1 12 21a5.5 5.5 0 0 1-5.5-5.5c0-2.7 1.6-4.6 3.2-6.8C10.8 7.2 11.6 5.2 12 3Z" /><path d="M12 13.5c-.3 1.1-1.1 1.7-1.1 2.9a1.1 1.1 0 0 0 2.2 0c0-.8.4-1.2.8-1.8" /></>,
  pen: <><path d="m4 20 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19Z" /><path d="m14.5 6.5 3 3" /><path d="M4 20h5" /></>,
};

export default function Icon({ name, size = 20, strokeWidth = 1.8, className = '', fill = 'none', ...props }) {
  const path = PATHS[name];
  if (!path) return null;
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {path}
    </svg>
  );
}
