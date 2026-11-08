import type { Metadata } from 'next';
import { pageTitle } from '@/lib/page-title';

export const metadata: Metadata = {
  title: pageTitle('Articles'),
  description: 'Narrative-technical research articles themed by the Four Directions of the Medicine Wheel',
};

export default function ArticlesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
