import { InputType, Field } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty } from 'class-validator';
import { Transform } from 'class-transformer';

@InputType()
export class LoginInput {
  @Field()
  @IsEmail({}, { message: 'Invalid email format' })
  @Transform(({ value }: { value: string }) => value.toLowerCase().trim())
  email: string;

  @Field()
  @IsNotEmpty({ message: 'Password is required' })
  password: string;
}
