import { User } from '../entities/User';

export interface CreateUserDTO {
  name: string;
  email: string;
  password?: string;
  googleId?: string;
  picture?: string;
  provider: string;
  role?: User['role'];
  active?: boolean;
}

export interface UpdateUserDTO {
  name?: string;
  email?: string;
  password?: string;
  picture?: string;
  active?: boolean;
  role?: User['role'];
}

export class TrialPlanUnavailableError extends Error {
  constructor() {
    super('Cadastro temporariamente indisponível');
  }
}

export interface IUserRepository {
  createTrialAccount(data: Pick<CreateUserDTO, 'name' | 'email' | 'password' | 'googleId' | 'picture'>): Promise<User>;
  create(data: CreateUserDTO): Promise<User>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  findByGoogleId(googleId: string): Promise<User | null>;
  update(id: string, data: UpdateUserDTO): Promise<User>;
  linkGoogleAccount(id: string, email: string, googleId: string, picture?: string): Promise<User>;
  findAll(limit?: number, offset?: number): Promise<User[]>;
}
