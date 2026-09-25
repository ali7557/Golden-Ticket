import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsString, Length, MaxLength } from 'class-validator';

@InputType()
export class TelegramLoginInput {
	@IsNotEmpty()
	@Field(() => String)
	idToken: string;
}
@InputType()
export class TelegramMiniAppLoginInput {
	@IsString()
	@IsNotEmpty()
	@MaxLength(16384)
	@Field(() => String)
	initData: string;
}

@InputType()
export class CompleteTelegramSignupInput {
	@IsNotEmpty()
	@Field(() => String)
	signupTicket: string;

	@IsNotEmpty()
	@Length(3, 12)
	@Field(() => String)
	memberNick: string;
}
