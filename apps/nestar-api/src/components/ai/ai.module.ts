import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import OpenAI from 'openai';
import { AuthModule } from '../auth/auth.module';
import { AiGuestRateLimitGuard } from './ai-rate-limit.guard';
import { AiRateLimitService } from './ai-rate-limit.service';
import { AiResolver } from './ai.resolver';
import { AI_OPENAI_CLIENT, AiService } from './ai.service';

@Module({
	imports: [AuthModule, JwtModule.register({})],
	providers: [
		AiResolver,
		AiService,
		AiRateLimitService,
		AiGuestRateLimitGuard,
		{
			provide: AI_OPENAI_CLIENT,
			useFactory: (): OpenAI | null => {
				const apiKey = process.env.OPENAI_API_KEY;
				return apiKey ? new OpenAI({ apiKey }) : null;
			},
		},
	],
})
export class AiModule {}
