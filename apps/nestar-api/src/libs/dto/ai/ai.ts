import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AiChatPayload {
	@Field(() => String)
	answer: string;

	@Field(() => [String], { nullable: true })
	suggestions?: string[];

	@Field(() => String, { nullable: true })
	conversationId?: string;

	@Field(() => Boolean)
	authenticated: boolean;
}
