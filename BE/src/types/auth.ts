export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "USER" | "ADMIN";
}

export interface SignUpInput {
  name: string;
  email: string;
  phone: string | null;
  password: string;
}

declare module "express-serve-static-core" {
  interface Request {
    authUser?: AuthUser;
  }
}
