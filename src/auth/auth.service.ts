import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import type { User } from '@prisma/client';
import { UsersService } from '../users/users.service';
import { AuthPayload } from './models/auth.model';
import { RegisterInput } from './dto/register.input';
import { LoginInput } from './dto/login.input';
import { RefreshTokenInput } from './dto/refresh-token.input';
import {
  BCRYPT_SALT_ROUNDS,
  ACCESS_TOKEN_EXPIRES,
  REFRESH_TOKEN_EXPIRES,
} from '../common/constants';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(input: RegisterInput): Promise<AuthPayload> {
    const user = await this.usersService.create(input);
    this.logger.log(`User registered: ${user.email}`);
    return this.generateTokens(user);
  }

  async login(input: LoginInput): Promise<AuthPayload> {
    const user = await this.usersService.findByEmail(input.email);
    if (!user) throw new UnauthorizedException('Invalid email or password');

    const isValid = await bcrypt.compare(input.password, user.password);
    if (!isValid) throw new UnauthorizedException('Invalid email or password');

    this.logger.log(`User logged in: ${user.email}`);
    return this.generateTokens(user);
  }

  async refresh(input: RefreshTokenInput): Promise<AuthPayload> {
    let payload: { sub: number };
    try {
      payload = this.jwtService.verify(input.refreshToken, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    let user: User;
    try {
      user = await this.usersService.findOne(payload.sub);
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (!user.refreshToken)
      throw new UnauthorizedException('Invalid refresh token');

    const isValid = await bcrypt.compare(input.refreshToken, user.refreshToken);
    if (!isValid) throw new UnauthorizedException('Invalid refresh token');

    this.logger.log(`Token refreshed for user: ${user.email}`);
    return this.generateTokens(user);
  }

  async logout(userId: number): Promise<boolean> {
    await this.usersService.updateRefreshToken(userId, null);
    this.logger.log(`User logged out: ${userId}`);
    return true;
  }

  private async generateTokens(user: User): Promise<AuthPayload> {
    const accessToken = this.jwtService.sign(
      { sub: user.id, email: user.email },
      { expiresIn: ACCESS_TOKEN_EXPIRES },
    );

    const refreshToken = this.jwtService.sign(
      { sub: user.id },
      {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: REFRESH_TOKEN_EXPIRES,
      },
    );

    const hashedRefreshToken = await bcrypt.hash(
      refreshToken,
      BCRYPT_SALT_ROUNDS,
    );
    await this.usersService.updateRefreshToken(user.id, hashedRefreshToken);

    return { accessToken, refreshToken, user };
  }
}
