import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserInput } from './dto/create-user.input';
import { UpdateUserInput } from './dto/update-user.input';
import { UsersFilterInput } from './dto/users-filter.input';
import { PaginatedUsers } from './models/paginated-users.model';
import { BCRYPT_SALT_ROUNDS } from '../common/constants';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(filter: UsersFilterInput): Promise<PaginatedUsers> {
    const skip = filter.skip ?? 0;
    const take = Math.min(filter.take ?? 20, 100);

    const where: Prisma.UserWhereInput = {};
    if (filter.name) {
      where.name = { contains: filter.name, mode: 'insensitive' };
    }
    if (filter.email) {
      where.email = { contains: filter.email, mode: 'insensitive' };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({ where, skip, take }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total, skip, take };
  }

  async findOne(id: number): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException(`User #${id} not found`);
    return user;
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async create(input: CreateUserInput): Promise<User> {
    const exists = await this.findByEmail(input.email);
    if (exists) throw new ConflictException('Email already exists');

    const hashedPassword = await bcrypt.hash(
      input.password,
      BCRYPT_SALT_ROUNDS,
    );
    const user = await this.prisma.user.create({
      data: { ...input, password: hashedPassword },
    });
    this.logger.log(`User created: ${user.email}`);
    return user;
  }

  async update(id: number, input: UpdateUserInput): Promise<User> {
    const current = await this.findOne(id);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id: _id, password, ...rest } = input;
    const data: Prisma.UserUpdateInput = { ...rest };

    if (rest.email && rest.email !== current.email) {
      const existing = await this.findByEmail(rest.email);
      if (existing) throw new ConflictException('Email already exists');
    }

    if (password) {
      data.password = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    }

    return this.prisma.user.update({ where: { id }, data });
  }

  async remove(id: number): Promise<User> {
    await this.findOne(id);
    return this.prisma.user.delete({ where: { id } });
  }

  updateRefreshToken(id: number, refreshToken: string | null): Promise<User> {
    return this.prisma.user.update({ where: { id }, data: { refreshToken } });
  }
}
