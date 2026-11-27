import type { MetadataRoute } from 'next';
import { db } from '@/lib/firebase';
import { collection, getDocs } from 'firebase/firestore';

const BASE_URL = 'https://www.loktech.store';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Static public pages
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/redotpay-promo-code`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/faq`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/terms`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/shipping-returns`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ];

  // List of test or mock IDs to strictly exclude from indexing
  const TEST_ID_PATTERNS = /^([0-9]{1,2}|prod-[0-9]+|test.*|mock.*|demo.*)$/i;

  // Fetch dynamic product pages from Firestore
  let productRoutes: MetadataRoute.Sitemap = [];
  try {
    const snap = await getDocs(collection(db, 'products'));
    productRoutes = snap.docs
      .filter((d) => {
        const id = d.id.trim();
        const data = d.data();

        // Exclude test products or test IDs
        if (TEST_ID_PATTERNS.test(id)) return false;
        if (!data.name || data.name.toLowerCase().includes('تجريب') || data.name.toLowerCase().includes('test')) return false;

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
