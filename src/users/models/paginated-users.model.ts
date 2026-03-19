import { ObjectType } from '@nestjs/graphql';
import { Paginated } from '../../common/models/paginated.model';
import { User } from './user.model';

@ObjectType()
export class PaginatedUsers extends Paginated(User) {}
