export interface NavLinkItem {
  id: string;
  label: string;
  shortLabel: string;
  href: string;
  mobileOrder?: number;
  mobileDelayMs?: number;
}

export const NAV_LINKS: NavLinkItem[] = [
  {
    id: 'home',
    label: 'Home',
    shortLabel: 'Home',
    href: '/',
    mobileOrder: 0,
    mobileDelayMs: 120,
  },
  {
    id: 'projects',
    label: 'Projects',
    shortLabel: 'Work',
    href: '/projects',
    mobileOrder: 1,
    mobileDelayMs: 90,
  },
  {
    id: 'journey',
    label: 'Journey',
    shortLabel: 'Story',
    href: '/journey',
    mobileOrder: 2,
    mobileDelayMs: 60,
  },
  {
    id: 'skills',
    label: 'Skills',
    shortLabel: 'Stack',
    href: '/skills',
    mobileOrder: 3,
    mobileDelayMs: 30,
  },
  {
    id: 'watch',
    label: 'Watch',
    shortLabel: 'Watch',
    href: '/watch',
    mobileOrder: 4,
    mobileDelayMs: 0,
  },
  {
    id: 'resume',
    label: 'Resume',
    shortLabel: 'CV',
    href: '/resume',
  },
];

export const MOBILE_NAV_LINKS: NavLinkItem[] = NAV_LINKS.filter(
  (item) => item.mobileOrder !== undefined
).sort((a, b) => (a.mobileOrder ?? 0) - (b.mobileOrder ?? 0));

export function isNavActive(pathname: string, href: string): boolean {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (href === '/') return clean === '/';
  return clean === href || clean.startsWith(`${href}/`);
}
