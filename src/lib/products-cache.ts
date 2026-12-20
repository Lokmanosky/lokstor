import { collection, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';

type ProductsListener = (products: any[]) => void;

let cachedProducts: any[] | null = null;
const listeners = new Set<ProductsListener>();
let unsubFirestore: (() => void) | null = null;

/**
 * Single shared Firestore realtime listener for `products` across
 * layout, mobile nav, and homepage so the collection is only fetched once.
 */
export function subscribeProducts(cb: ProductsListener): () => void {
  listeners.add(cb);

  if (cachedProducts !== null) {
    cb(cachedProducts);
  }

  if (!unsubFirestore) {
    unsubFirestore = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        const list: any[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        cachedProducts = list;
        listeners.forEach((fn) => fn(list));
      },
      (err) => {
        console.error('Shared products listener error:', err);
      }
    );
  }

  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && unsubFirestore) {
      unsubFirestore();
      unsubFirestore = null;
      cachedProducts = null;
    }
  };
}
