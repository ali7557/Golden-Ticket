import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, Length } from 'class-validator';

@InputType()
export class GoogleLoginInput {
	@IsNotEmpty()
	@Field(() => String)
	idToken: string;
}

@InputType()
export class CompleteGoogleSignupInput {
	@IsNotEmpty()
	@Field(() => String)
	signupTicket: string;

	@IsNotEmpty()
	@Length(3, 12)
	@Field(() => String)
	memberNick: string;
}
