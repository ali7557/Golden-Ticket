import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

@InputType()
export class AiChatInput {
	@IsString()
	@IsNotEmpty()
	@Matches(/\S/)
	@MaxLength(2000)
	@Field(() => String)
	message: string;

	@IsOptional()
	@IsString()
	@IsNotEmpty()
	@Field(() => String, { nullable: true })
	conversationId?: string;
}
