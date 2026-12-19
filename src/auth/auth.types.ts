import type { UserRole } from './roles';

export type AuthenticatedIdentity = {
  id: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
};

export type ApplicationUser = {
  id: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  role: UserRole;
};

export type AuthenticatedRequest = {
  headers: {
    authorization?: string;
  };
  user?: ApplicationUser;
  authIdentity?: AuthenticatedIdentity;
};
