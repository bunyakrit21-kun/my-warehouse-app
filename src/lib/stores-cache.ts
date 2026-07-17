import type { Store } from '@/types/inventory';

// แคชรายชื่อร้านระดับโมดูล (ล้างตอน login/logout เพื่อไม่ให้ค้างข้ามผู้ใช้)
let cache: Store[] | null = null;
export function getStoresCache() { return cache; }
export function setStoresCache(v: Store[]) { cache = v; }
export function clearStoresCache() { cache = null; }
