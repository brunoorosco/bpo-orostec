import { z } from 'zod';
import { inject, injectable } from 'tsyringe';
import type { ILoginGoogleUsecase, TLoginGoogleUsecase } from './ILoginGoogleUsecase';
import type { IUserRepository } from '@domain/repositories/IUserRepository';

const googleProfile = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  email_verified: z.literal(true),
  name: z.string().trim().min(1).optional(),
  picture: z.string().optional(),
});

export class GoogleAccessError extends Error {}

@injectable()
export class LoginGoogleUsecase implements ILoginGoogleUsecase {
  constructor(
    @inject('PrismaUserRepository')
    private readonly userRepository: IUserRepository,
  ) {}

  async auth({ token }: TLoginGoogleUsecase.Params): Promise<TLoginGoogleUsecase.Result> {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new GoogleAccessError('Credencial do Google inválida');

    const profile = googleProfile.safeParse(await response.json());
    if (!profile.success) throw new GoogleAccessError('Conta do Google sem email verificado');

    const { sub, name, picture } = profile.data;
    const email = profile.data.email.toLowerCase();
    let user = await this.userRepository.findByGoogleId(sub);
    if (!user) {
      const existing = await this.userRepository.findByEmail(email);
      if (existing) {
        if (!existing.active || (existing.googleId && existing.googleId !== sub)) {
          throw new GoogleAccessError('Conta sem acesso liberado');
        }
        user = existing.googleId === sub
          ? existing
          : await this.userRepository.linkGoogleAccount(existing.id, existing.email, sub, picture);
      } else {
        user = await this.userRepository.createTrialAccount({
          name: name ?? email.split('@')[0],
          email,
          googleId: sub,
          picture,
        });
      }
    }
    if (!user.active) throw new GoogleAccessError('Conta sem acesso liberado');

    return {
      user: { id: user.id, name: user.name, email: user.email, picture: user.picture, role: user.role },
    };
  }
}
