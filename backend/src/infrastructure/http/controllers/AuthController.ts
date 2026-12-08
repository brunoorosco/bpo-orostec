import { Request, Response } from 'express'
import { PrismaClient } from '../../../infrastructure/database/prisma/PrismaClient'
import bcrypt from 'bcryptjs'
import jwt, { type SignOptions } from 'jsonwebtoken'
import { z } from 'zod'
import { subscriptionRequired } from '../middlewares/subscriptionAccess'
import { AppError } from '../middlewares/errorHandler'
import { container } from 'tsyringe'
import { LoginGoogleUsecase } from '@domain/use-cases/auth/google'

const prisma = PrismaClient.getInstance()

const loginSchema = z.object({
  email: z.string().trim().email().transform(email => email.toLowerCase()),
  password: z.string().min(6),
})

const registerSchema = z.object({
  name: z.string().min(3),
  email: z.string().trim().email().transform(email => email.toLowerCase()),
  password: z.string().min(6),
})

export class AuthController {
  async login(req: Request, res: Response) {
    const { email, password } = loginSchema.parse(req.body)

    const user = await prisma.user.findUnique({
      where: { email },
    })

    if (!user) {
      throw new AppError('Credenciais inválidas', 401)
    }

    if (!user.active) {
      throw new AppError('Usuário inativo', 401)
    }

    const passwordMatch = user.password && await bcrypt.compare(password, user.password)

    if (!passwordMatch) {
      throw new AppError('Credenciais inválidas', 401)
    }

    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET!,
      {
        expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as SignOptions['expiresIn'],
      },
    )

    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      token,
    })
  }

  async register(req: Request, res: Response) {
    const data = registerSchema.parse(req.body)

    const userExists = await prisma.user.findUnique({
      where: { email: data.email },
    })

    if (userExists) {
      throw new AppError('Email já cadastrado', 400)
    }

    const basic = await prisma.saasPlan.findUnique({ where: { code: 'basic' } })
    if (!basic?.active) throw new AppError('Cadastro temporariamente indisponível', 503)

    const passwordHash = await bcrypt.hash(data.password, 10)
    const now = new Date()
    const trialEndsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    const user = await prisma.user.create({
      data: {
        ...data,
        password: passwordHash,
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
      select: { id: true, name: true, email: true, role: true },
    })

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET!, {
      expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as SignOptions['expiresIn'],
    })
    return res.status(201).json({ user, token })
  }

  async me(req: Request, res: Response) {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        selfRegistered: true,
        createdAt: true,
      },
    })

    return res.json({ ...user, requiresSubscription: subscriptionRequired(req.user!) })
  }

  async google(req: Request, res: Response) {
    try {
      const { credential } = z
        .object({ credential: z.string().min(1, 'Credential é obrigatório') })
        .parse(req.body)

      if (!credential) {
        throw new AppError('Token do Google é obrigatório', 400)
      }

      console.log(
        `[Auth Controller] Recebido credential com ${credential.length} caracteres`
      )

      let loginGoogleUsecase: LoginGoogleUsecase
      try {
        loginGoogleUsecase = container.resolve(LoginGoogleUsecase)
      } catch (containerError) {
        console.error('Container resolution error:', containerError)
        throw new AppError(
          'Erro ao carregar dependências. Tente novamente',
          500
        )
      }

      const result = await loginGoogleUsecase.auth({ token: credential })

      console.log(
        `[Auth Controller] Autenticação bem-sucedida para ${result.user.email}`
      )

      const jwtToken = jwt.sign(
        {
          userId: result.user.id,
          email: result.user.email,
          role: result.user.role,
          provider: 'google',
        },
        process.env.JWT_SECRET!,
        {
          expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as SignOptions['expiresIn'],
        },
      )

      return res.json({
        user: result.user,
        token: jwtToken,
      })
    } catch (error) {
      console.error('Google auth error:', error)

      if (error instanceof z.ZodError) {
        throw new AppError(`Erro de validação: ${error.errors[0]?.message}`, 400)
      }

      if (error instanceof AppError) {
        throw error
      }

      if (error instanceof Error) {
        console.error(`[Auth Controller] Erro durante auth: ${error.message}`)
        throw new AppError(error.message || 'Falha na autenticação com Google', 401)
      }

      throw new AppError('Falha na autenticação com Google', 401)
    }
  }
}
