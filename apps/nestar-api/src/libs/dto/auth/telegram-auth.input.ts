import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, Length, Matches } from 'class-validator';

@InputType()
export class TelegramLoginInput {
	@IsNotEmpty()
	@Field(() => String)
	authorizationCode: string;

	@IsNotEmpty()
	@Length(43, 128)
	@Matches(/^[A-Za-z0-9\-._~]+$/)
	@Field(() => String)
	codeVerifier: string;

	@IsOptional()
	@Length(16, 128)
	@Matches(/^[A-Za-z0-9_-]+$/)
	@Field(() => String, { nullable: true })
	traceId?: string;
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
