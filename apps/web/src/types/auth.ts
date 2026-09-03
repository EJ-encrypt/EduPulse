export type UserRole =
  | "SCHOOL_ADMIN"
  | "TEACHER"
  | "STUDENT";


export interface AuthResponse {

  accessToken: string;

  user: {

    id: string;

    email: string;

    role: UserRole;

  };

}