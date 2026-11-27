import type { MetadataRoute } from 'next';
import { db } from '@/lib/firebase';
import { collection, getDocs } from 'firebase/firestore';

const BASE_URL = 'https://www.loktech.store';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Static public pages
  const staticRoutes = [
    '',
    '/about',
    '/faq',
    '/terms',
    '/privacy',
    '/shipping-returns',
  ].map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: (route === '' ? 'daily' : 'monthly') as 'daily' | 'monthly',
    priority: route === '' ? 1.0 : 0.7,
  }));

  // Fetch dynamic product pages from Firestore
  let productRoutes: MetadataRoute.Sitemap = [];
  try {
    const snap = await getDocs(collection(db, 'products'));
    productRoutes = snap.docs
      .filter((d) => {
        const data = d.data();
        return data.status !== 'draft' && data.status !== 'archived';
      })
      .map((d) => {
        const data = d.data();
        const updatedAt = data.updatedAt
          ? new Date(data.updatedAt)
          : data.createdAt
          ? new Date(data.createdAt)
          : new Date();
        return {
          url: `${BASE_URL}/product/${d.id}`,
          lastModified: updatedAt,
          changeFrequency: 'weekly' as const,
          priority: 0.9,
        };
      });
  } catch (err) {
    console.error('Failed to fetch products for sitemap:', err);
  }

  return [...staticRoutes, ...productRoutes];
}
