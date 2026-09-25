import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { Member } from '../../libs/dto/member/member';
import {
	CompleteTelegramSignupInput,
	TelegramLoginInput,
	TelegramMiniAppLoginInput,
} from '../../libs/dto/auth/telegram-auth.input';
import { TelegramLoginPayload } from '../../libs/dto/auth/telegram-auth';
import { TelegramAuthService } from './telegram-auth.service';

@Resolver()
export class TelegramAuthResolver {
	constructor(private readonly telegramAuthService: TelegramAuthService) {}

	@Mutation(() => TelegramLoginPayload)
	public async telegramLogin(@Args('input') input: TelegramLoginInput): Promise<TelegramLoginPayload> {
		return await this.telegramAuthService.telegramLogin(input);
	}

	@Mutation(() => TelegramLoginPayload)
	public async telegramMiniAppLogin(@Args('input') input: TelegramMiniAppLoginInput): Promise<TelegramLoginPayload> {
		return await this.telegramAuthService.telegramMiniAppLogin(input);
	}

	@Mutation(() => Member)
	public async completeTelegramSignup(@Args('input') input: CompleteTelegramSignupInput): Promise<Member> {
		return await this.telegramAuthService.completeTelegramSignup(input);
	}
}
