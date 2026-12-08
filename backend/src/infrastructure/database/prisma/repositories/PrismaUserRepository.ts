import { Prisma } from '@prisma/client';
import { injectable } from 'tsyringe';
import { PrismaClient } from '../PrismaClient';
import { User, AuthProvider } from '@domain/entities/User';
import { IUserRepository, CreateUserDTO, UpdateUserDTO, TrialPlanUnavailableError } from '@domain/repositories/IUserRepository';

@injectable()
export class PrismaUserRepository implements IUserRepository {
  private prisma = PrismaClient.getInstance();

  async createTrialAccount(data: Pick<CreateUserDTO, 'name' | 'email' | 'password' | 'googleId' | 'picture'>): Promise<User> {
    const basic = await this.prisma.saasPlan.findUnique({
      where: { code: 'basic' },
      select: { id: true, active: true },
    });
    if (!basic?.active) throw new TrialPlanUnavailableError();

    const now = new Date();
    const trialEndsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    try {
      const user = await this.prisma.user.create({
        data: {
          ...data,
          provider: data.googleId ? AuthProvider.GOOGLE : AuthProvider.LOCAL,
          role: 'ADMIN',
          selfRegistered: true,
          subscription: {
            create: {
              planId: basic.id,
              status: 'TRIALING',
              trialEndsAt,
              currentPeriodStart: now,
              currentPeriodEnd: trialEndsAt,
            },
          },
        },
      });
      return this.mapToDomain(user);
    } catch (error) {
      // Um primeiro login repetido pode concorrer com o cadastro da mesma identidade.
      if (data.googleId && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await this.findByGoogleId(data.googleId);
        if (existing) return existing;
      }
      throw error;
    }
  }

  async create(data: CreateUserDTO): Promise<User> {
    const user = await this.prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        password: data.password || null,
        googleId: data.googleId || null,
        picture: data.picture || null,
        provider: data.provider,
        role: data.role || 'USER',
        active: data.active !== false,
      },
    });

    return this.mapToDomain(user);
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    return user ? this.mapToDomain(user) : null;
  }

  async findById(id: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    return user ? this.mapToDomain(user) : null;
  }

  async findByGoogleId(googleId: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { googleId },
    });

    return user ? this.mapToDomain(user) : null;
  }

  async update(id: string, data: UpdateUserDTO): Promise<User> {
    const user = await this.prisma.user.update({
      where: { id },
      data: {
        name: data.name,
        email: data.email,
        password: data.password,
        picture: data.picture,
        active: data.active,
        role: data.role,
      },
    });

    return this.mapToDomain(user);
  }

  async linkGoogleAccount(id: string, email: string, googleId: string, picture?: string): Promise<User> {
    const user = await this.prisma.user.update({
      where: { id, email, active: true, AND: { googleId: null } },
      data: { googleId, picture, provider: AuthProvider.GOOGLE },
    });
    return this.mapToDomain(user);
  }

  async findAll(limit: number = 50, offset: number = 0): Promise<User[]> {
    const users = await this.prisma.user.findMany({
      take: limit,
      skip: offset,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return users.map(user => this.mapToDomain(user));
  }

  private mapToDomain(user: any): User {
    return new User({
      id: user.id,
      name: user.name,
      email: user.email,
      password: user.password,
      googleId: user.googleId,
      picture: user.picture,
      provider: user.provider as AuthProvider,
      role: user.role as any,
      active: user.active,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  }
}
