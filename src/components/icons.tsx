/**
 * Ícones no estilo "Iconly Curved" usado no Figma, desenhados em SVG inline
 * (traço 1.5, cantos arredondados). Decorativos por padrão: use aria-label no controle.
 */
import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>
const base = (props: P) => ({
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
  ...props,
})

export const IconBag = (p: P) => (
  <svg {...base(p)}>
    <path d="M16.5 21.4H7.67c-3.24 0-5.73-1.17-5.02-5.88l.82-6.4C3.9 6.75 5.42 5.85 6.75 5.85h10.54c1.35 0 2.78.98 3.29 3.26l.82 6.4c.6 4.18-1.82 5.89-4.9 5.89Z" />
    <path d="M16.66 5.6a4.6 4.6 0 0 0-9.2 0M15.3 10.1h-.04M8.87 10.1h-.05" />
  </svg>
)
export const IconUser = (p: P) => (
  <svg {...base(p)}>
    <path d="M11.98 15.35c-3.87 0-7.17.58-7.17 2.92 0 2.34 3.28 2.94 7.17 2.94 3.87 0 7.17-.59 7.17-2.93 0-2.34-3.28-2.93-7.17-2.93Z" />
    <path d="M11.98 12.01a4.59 4.59 0 1 0-4.6-4.59 4.58 4.58 0 0 0 4.57 4.6h.03Z" />
  </svg>
)
export const IconSearch = (p: P) => (
  <svg {...base(p)}>
    <circle cx="11.77" cy="11.77" r="8.99" />
    <path d="m18.02 18.48 3.52 3.51" />
  </svg>
)
export const IconHeart = (p: P & { filled?: boolean }) => {
  const { filled, ...rest } = p
  return (
    <svg {...base(rest)} fill={filled ? 'currentColor' : 'none'}>
      <path d="M2.87 11.6C1.8 8.25 3.05 4.43 6.56 3.3a6 6 0 0 1 5.44.9c1.45-1.12 3.57-1.5 5.43-.9 3.5 1.13 4.77 4.95 3.7 8.3-1.68 5.32-9.13 9.42-9.13 9.42S4.6 16.97 2.87 11.6Z" />
    </svg>
  )
}
export const IconArrowRight = (p: P) => (
  <svg {...base(p)}>
    <path d="M4.25 12.27h15M13.2 6.25l6.05 6.02-6.05 6.03" />
  </svg>
)
export const IconArrowLeft = (p: P) => (
  <svg {...base(p)}>
    <path d="M19.75 11.73h-15M10.8 5.7 4.75 11.73l6.05 6.03" />
  </svg>
)
export const IconChevronDown = (p: P) => (
  <svg {...base(p)}>
    <path d="m19 8.5-7 7-7-7" />
  </svg>
)
export const IconChevronRight = (p: P) => (
  <svg {...base(p)}>
    <path d="m8.5 5 7 7-7 7" />
  </svg>
)
export const IconDelete = (p: P) => (
  <svg {...base(p)}>
    <path d="M19.32 9.47s-.54 6.76-.86 9.6c-.15 1.37-.99 2.17-2.37 2.2-2.62.04-5.25.05-7.86 0-1.33-.03-2.15-.84-2.3-2.19-.32-2.87-.86-9.6-.86-9.6M20.71 6.23H3.75M17.44 6.23c-.79 0-1.46-.56-1.62-1.33l-.24-1.22a1.29 1.29 0 0 0-1.24-.95h-4.24c-.58 0-1.09.39-1.24.95l-.24 1.22a1.66 1.66 0 0 1-1.62 1.33" />
  </svg>
)
export const IconStar = (p: P & { filled?: boolean }) => {
  const { filled = true, ...rest } = p
  return (
    <svg {...base(rest)} fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'}>
      <path d="m13.1 2.88 2.11 4.27c.21.42.6.71 1.06.77l4.72.69c1.16.17 1.62 1.6.78 2.41l-3.41 3.33c-.33.32-.48.79-.4 1.25l.8 4.69c.2 1.16-1.01 2.04-2.05 1.5l-4.21-2.22a1.4 1.4 0 0 0-1.3 0l-4.22 2.22c-1.04.54-2.25-.34-2.05-1.5l.8-4.69a1.4 1.4 0 0 0-.4-1.25L1.71 11c-.84-.82-.38-2.24.78-2.41l4.72-.69c.46-.06.85-.35 1.06-.77l2.1-4.27c.53-1.05 2.02-1.05 2.53 0Z" />
    </svg>
  )
}
export const IconHide = (p: P & { open?: boolean }) => {
  const { open, ...rest } = p
  return open ? (
    <svg {...base(rest)}>
      <path d="M15.16 12.05a3.16 3.16 0 1 1-6.32 0 3.16 3.16 0 0 1 6.32 0Z" />
      <path d="M11.998 19.355c3.808 0 7.291-2.738 9.252-7.305-1.961-4.567-5.444-7.305-9.252-7.305h.004c-3.808 0-7.291 2.738-9.252 7.305 1.961 4.567 5.444 7.305 9.252 7.305h-.004Z" />
    </svg>
  ) : (
    <svg {...base(rest)}>
      <path d="M6.42 17.73c-1.49-1.17-2.75-2.88-3.67-5.02.93-2.15 2.2-3.87 3.7-5.05 1.48-1.18 3.21-1.82 5.05-1.82 1.85 0 3.58.65 5.07 1.84M19.45 8.99c.64.85 1.2 1.83 1.67 2.92-1.96 4.57-5.44 7.31-9.25 7.31-.86 0-1.71-.14-2.53-.41M9.89 14.12a2.97 2.97 0 0 1 4.2-4.2M15.1 12.43a3 3 0 0 1-2.39 2.39M19.89 4.25 4.11 20.03" />
    </svg>
  )
}
export const IconWallet = (p: P) => (
  <svg {...base(p)}>
    <path d="M21.64 14.4h-4.05a2.69 2.69 0 0 1 0-5.38h4.05M18.05 11.64h-.31" />
    <path d="M7.75 3.5h8.65a5.24 5.24 0 0 1 5.24 5.24v7.18a5.24 5.24 0 0 1-5.24 5.24H7.75a5.24 5.24 0 0 1-5.24-5.24V8.74A5.24 5.24 0 0 1 7.75 3.5ZM7.04 8.04h5.4" />
  </svg>
)
export const IconLogout = (p: P) => (
  <svg {...base(p)}>
    <path d="M21.79 12.12H9.75M18.87 9.2l2.93 2.92-2.93 2.92M16.36 7.63c-.33-3.58-1.67-4.88-7-4.88-7.1 0-7.1 2.31-7.1 9.25s0 9.25 7.1 9.25c5.33 0 6.67-1.3 7-4.88" />
  </svg>
)
export const IconActivity = (p: P) => (
  <svg {...base(p)}>
    <path d="m7.24 14.78 2.99-3.89 3.41 2.68 2.93-3.78" />
    <circle cx="19.5" cy="4.2" r="1.92" />
    <path d="M14.42 3.12H7.16C4.15 3.12 2.28 5.25 2.28 8.26v8.07c0 3.01 1.83 5.13 4.88 5.13h8.59c3.01 0 4.88-2.12 4.88-5.13V9.3" />
  </svg>
)
export const IconLocation = (p: P) => (
  <svg {...base(p)}>
    <path d="M14.5 10.5a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z" />
    <path d="M12 21c-1.2 0-7.5-5.1-7.5-10.38C4.5 6.48 7.86 3 12 3s7.5 3.48 7.5 7.62C19.5 15.9 13.2 21 12 21Z" />
  </svg>
)
export const IconDownload = (p: P) => (
  <svg {...base(p)}>
    <path d="M12.12 15.44V3.4M15.04 12.51l-2.92 2.93-2.92-2.93M16.76 8.13h.94a3.7 3.7 0 0 1 3.69 3.69v4.89a3.69 3.69 0 0 1-3.69 3.69H6.55a3.7 3.7 0 0 1-3.7-3.7v-4.88a3.69 3.69 0 0 1 3.7-3.69h.93" />
  </svg>
)
export const IconDanger = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 21.5c-5.7 0-9.5-1.2-9.5-3.06 0-2.36 4.98-12.68 9.5-12.68 4.52 0 9.5 10.32 9.5 12.68C21.5 20.3 17.7 21.5 12 21.5Z" />
    <path d="M12 10.5v3.8M11.99 17.5h.01" />
  </svg>
)
export const IconImage = (p: P) => (
  <svg {...base(p)}>
    <path d="M21.21 7.9v8.15c0 3.02-1.89 5.15-4.91 5.15H7.65c-3.02 0-4.9-2.13-4.9-5.15V7.9c0-3.02 1.89-5.15 4.9-5.15h8.65c3.02 0 4.91 2.13 4.91 5.15Z" />
    <path d="m5.28 16.43 1.53-1.61a1.4 1.4 0 0 1 2.04 0l.88.9c.6.62 1.6.6 2.18-.03l2.24-2.71a2 2 0 0 1 2.94-.13L19.4 15.2M10.56 9.13a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0Z" />
  </svg>
)
export const IconMenu = (p: P) => (
  <svg {...base(p)}>
    <path d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
  </svg>
)
export const IconFilter = (p: P) => (
  <svg {...base(p)}>
    <path d="M10.33 16.59H4.03M13.14 6.9h6.3M8.73 6.84a2.37 2.37 0 1 0-4.74 0 2.37 2.37 0 0 0 4.74 0ZM20 16.55a2.37 2.37 0 1 0-4.74 0 2.37 2.37 0 0 0 4.74 0Z" />
  </svg>
)
export const IconShare = (p: P) => (
  <svg {...base(p)}>
    <path d="M15.5 6.5 8.5 10.5M8.5 13.5l7 4M18 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM6 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM18 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
  </svg>
)
export const IconCart = (p: P) => (
  <svg {...base(p)}>
    <path d="M2.75 3.25 4.83 3.61 5.79 15.1a1.8 1.8 0 0 0 1.8 1.65h10.91a1.8 1.8 0 0 0 1.79-1.55l.95-6.56a1.34 1.34 0 0 0-1.33-1.53H5.17M14.13 10.8h2.77" />
    <path d="M7.15 20.2a.55.55 0 1 1 0 1.1.55.55 0 0 1 0-1.1ZM18.43 20.2a.55.55 0 1 1 0 1.1.55.55 0 0 1 0-1.1Z" fill="currentColor" />
  </svg>
)
export const IconLogin = (p: P) => (
  <svg {...base(p)}>
    <path d="M15.81 12.12H3.77M12.89 9.2l2.93 2.92-2.93 2.92M8.25 7.63c.33-3.58 1.67-4.88 7-4.88 7.1 0 7.1 2.31 7.1 9.25s0 9.25-7.1 9.25c-5.33 0-6.67-1.3-7-4.88" />
  </svg>
)
export const IconHome = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <path d="M9.14 20.77v-3.06c0-.78.64-1.42 1.42-1.42h2.86c.38 0 .74.15 1.01.42.27.26.42.62.42 1v3.06c0 .33.13.64.36.87.23.23.54.36.87.36h1.95a3.44 3.44 0 0 0 2.43-.99c.65-.64 1.01-1.51 1.01-2.42V9.86c0-.74-.33-1.45-.9-1.93L12.95 2.6a3.1 3.1 0 0 0-3.95.07L2.96 7.93A2.5 2.5 0 0 0 2 9.86v8.73C2 20.5 3.54 22 5.44 22h1.9c.67 0 1.22-.53 1.23-1.2l.57-.03Z" />
  </svg>
)
export const IconScan = (p: P) => (
  <svg {...base(p)}>
    <path d="M22.65 12.98H1.75M20.83 8.6V7.12a3.4 3.4 0 0 0-3.4-3.4h-1.2M3.57 8.6V7.12a3.4 3.4 0 0 1 3.4-3.4h1.23M20.83 12.98v3.9a3.4 3.4 0 0 1-3.4 3.4h-1.2M3.57 12.98v3.9a3.4 3.4 0 0 0 3.4 3.4h1.23" />
  </svg>
)
export const IconMail = (p: P) => (
  <svg {...base(p)}>
    <path d="m17.9 9.06-4.44 3.6c-.84.67-2.02.67-2.86 0L6.12 9.06" />
    <path d="M16.91 21C19.95 21.01 22 18.51 22 15.44V8.57C22 5.5 19.95 3 16.91 3H7.09C4.05 3 2 5.5 2 8.57v6.87C2 18.51 4.05 21.01 7.09 21h9.82Z" />
  </svg>
)
export const IconLinkedin = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4v11H3v-11Zm6.5 0h3.8v1.5h.06c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.77 2.65 4.77 6.1v5.45h-4v-4.83c0-1.15-.02-2.63-1.6-2.63-1.6 0-1.85 1.25-1.85 2.55v4.91h-4v-11Z" />
  </svg>
)
export const IconTwitter = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <path d="M22 5.92a8.2 8.2 0 0 1-2.36.65 4.12 4.12 0 0 0 1.8-2.27 8.2 8.2 0 0 1-2.6 1 4.1 4.1 0 0 0-7 3.74A11.65 11.65 0 0 1 3.4 4.75a4.1 4.1 0 0 0 1.27 5.48 4.1 4.1 0 0 1-1.86-.51v.05a4.1 4.1 0 0 0 3.29 4.02 4.1 4.1 0 0 1-1.85.07 4.1 4.1 0 0 0 3.83 2.85A8.23 8.23 0 0 1 2 18.43a11.6 11.6 0 0 0 6.29 1.84c7.55 0 11.67-6.25 11.67-11.67l-.01-.53A8.3 8.3 0 0 0 22 5.92Z" />
  </svg>
)
export const IconFacebook = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.87.25-1.46 1.5-1.46h1.55V4.45A20 20 0 0 0 14.3 4.3c-2.24 0-3.78 1.37-3.78 3.88v2.32H8v3h2.52V21h2.98Z" />
  </svg>
)
export const IconInstagram = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <path d="M17.5 6.5h.01" />
  </svg>
)
export const IconYoutube = (p: P) => (
  <svg {...base(p)}>
    <rect x="2.5" y="5" width="19" height="14" rx="4" />
    <path d="m10 9.5 5 2.5-5 2.5v-5Z" fill="currentColor" />
  </svg>
)
export const IconClose = (p: P) => (
  <svg {...base(p)}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
)
