import { Field, ObjectType } from '@nestjs/graphql';
import { Member } from '../member/member';

@ObjectType()
export class TelegramLoginPayload {
	@Field(() => Member, { nullable: true })
	member?: Member;

	@Field(() => Boolean)
	requiresNickname: boolean;

	@Field(() => String, { nullable: true })
	signupTicket?: string;
}
