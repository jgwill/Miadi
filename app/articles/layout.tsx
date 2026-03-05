import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Articles — Miadi',
  description: 'Narrative-technical research articles themed by the Four Directions of the Medicine Wheel',
};

export default function ArticlesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
