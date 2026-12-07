import { z } from 'zod';
import { inject, injectable } from 'tsyringe';
import type { ILoginGoogleUsecase, TLoginGoogleUsecase } from './ILoginGoogleUsecase';
import type { IUserRepository } from '@domain/repositories/IUserRepository';

const googleProfile = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  email_verified: z.literal(true),
  picture: z.string().optional(),
});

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
    if (!response.ok) throw new Error('Credencial do Google inválida');

    const profile = googleProfile.safeParse(await response.json());
    if (!profile.success) throw new Error('Conta do Google sem email verificado');

    const { sub, email, picture } = profile.data;
    let user = await this.userRepository.findByGoogleId(sub);
    if (!user) {
      user = await this.userRepository.findByEmail(email.toLowerCase());
      if (!user?.active || user.googleId) {
        throw new Error('Conta sem acesso liberado');
      }
      user = await this.userRepository.linkGoogleAccount(user.id, user.email, sub, picture);
    }
    if (!user.active) throw new Error('Conta sem acesso liberado');

    return {
      user: { id: user.id, name: user.name, email: user.email, picture: user.picture, role: user.role },
    };
  }
}
