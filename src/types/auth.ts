export type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  type?: undefined;
};

// /api/mobile/auth/login-pin doesn't return an id for the staff user.
export type StaffUser = {
  name: string;
  role: string;
  storeId: number;
  storeName: string;
  type: 'staff';
};

export type AuthUser = AdminUser | StaffUser;

export type AuthSession = {
  token: string;
  user: AuthUser;
};

export type AdminLoginPayload = {
  email: string;
  password: string;
};

export type StaffLoginPayload = {
  storeName: string;
  pin: string;
};
