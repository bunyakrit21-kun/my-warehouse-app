import type { AuthUser } from '@/types/auth';

export type Role = 'admin' | 'manager' | 'staff';

export function roleOf(user: AuthUser | null): Role {
  if (!user) return 'staff';
  if (user.type === 'staff') return user.role === 'manager' ? 'manager' : 'staff';
  // admin token (email login) — role field from backend, default admin
  return (user.role as Role) === 'manager' ? 'manager' : 'admin';
}

export function isAdmin(user: AuthUser | null): boolean {
  return roleOf(user) === 'admin';
}

/** admin หรือ manager — เข้าถึงเมนูการเงิน/บัญชี/เงินเดือน/ปิดยอดได้ */
export function isManagerOrAdmin(user: AuthUser | null): boolean {
  const r = roleOf(user);
  return r === 'admin' || r === 'manager';
}

// ฟีเจอร์ในแอปกับสิทธิ์ที่เข้าถึงได้ (ให้ nav/หน้าจอเช็คตรงกลางที่เดียว)
export type Feature =
  | 'home' | 'stock' | 'movements' | 'settings'   // ทุกคน
  | 'handoff' | 'closing'                          // ทุกคน (นับเปลี่ยนกะ/ปิดยอด ใช้ PIN ยืนยัน)
  | 'my'                                           // พนักงานดูของตัวเอง
  | 'closingHistory' | 'accounting' | 'payroll' | 'schedule' // manager + admin
  | 'storeSettings' | 'members';                  // admin เท่านั้น

const MANAGER_PLUS: Feature[] = ['closingHistory', 'accounting', 'payroll', 'schedule'];
const ADMIN_ONLY: Feature[] = ['storeSettings', 'members'];

export function canAccess(user: AuthUser | null, feature: Feature): boolean {
  if (ADMIN_ONLY.includes(feature)) return isAdmin(user);
  if (MANAGER_PLUS.includes(feature)) return isManagerOrAdmin(user);
  return true; // ฟีเจอร์พื้นฐาน + งานประจำวัน เข้าได้ทุก role
}

export function roleLabelKey(user: AuthUser | null): string {
  const r = roleOf(user);
  return r === 'admin' ? 'roles.admin' : r === 'manager' ? 'roles.manager' : 'roles.staff';
}
