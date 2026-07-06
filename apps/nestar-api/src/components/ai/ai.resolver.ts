import { Args, Context, Mutation, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import { WithoutGuard } from '../auth/guards/without.guard';
import { Member } from '../../libs/dto/member/member';
import { AiChatInput } from '../../libs/dto/ai/ai.input';
import { AiChatPayload } from '../../libs/dto/ai/ai';
import { AiGuestRateLimitGuard } from './ai-rate-limit.guard';
import { AiGuestRequestContext } from './ai-rate-limit.service';
import { AiService } from './ai.service';

@Resolver()
export class AiResolver {
	constructor(private readonly aiService: AiService) {}

	@UseGuards(WithoutGuard, AiGuestRateLimitGuard)
	@Mutation(() => AiChatPayload)
	public async aiChat(
		@Args('input') input: AiChatInput,
		@AuthMember() authMember: Member | null,
		@Context() context: any,
	): Promise<AiChatPayload> {
		const guestContext: AiGuestRequestContext | undefined = context.req.body.aiGuestContext;
		return await this.aiService.chat(input, authMember, guestContext);
	}
}
