import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { ForbiddenException, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { User } from './models/user.model';
import { PaginatedUsers } from './models/paginated-users.model';
import { CreateUserInput } from './dto/create-user.input';
import { UpdateUserInput } from './dto/update-user.input';
import { UsersFilterInput } from './dto/users-filter.input';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { User as PrismaUser } from '@prisma/client';

@Resolver(() => User)
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersResolver {
  constructor(private readonly usersService: UsersService) {}

  @Query(() => PaginatedUsers, { name: 'users' })
  findAll(@Args('filter', { nullable: true }) filter: UsersFilterInput = {}) {
    return this.usersService.findAll(filter);
  }

  @Query(() => User, { name: 'user' })
  findOne(@Args('id', { type: () => Int }) id: number) {
    return this.usersService.findOne(id);
  }

  @Roles(Role.ADMIN)
  @Mutation(() => User)
  createUser(@Args('input') input: CreateUserInput) {
    return this.usersService.create(input);
  }

  @Mutation(() => User)
  updateUser(
    @Args('input') input: UpdateUserInput,
    @CurrentUser() currentUser: PrismaUser,
  ) {
    const isSelf = currentUser.id === input.id;
    const isAdmin = currentUser.role === Role.ADMIN;
    if (!isSelf && !isAdmin) throw new ForbiddenException();
    return this.usersService.update(input.id, input);
  }

  @Roles(Role.ADMIN)
  @Mutation(() => User)
  removeUser(@Args('id', { type: () => Int }) id: number) {
    return this.usersService.remove(id);
  }
}
