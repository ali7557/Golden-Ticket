import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { jwtVerify } from 'jose';
import { AuthModule } from '../auth/auth.module';
import MemberSchema from '../../schemas/Member.model';
import TelegramMiniAppSessionSchema from '../../schemas/TelegramMiniAppSession.model';
import { TelegramAuthResolver } from './telegram-auth.resolver';
import { TELEGRAM_JWT_VERIFIER, TelegramAuthService } from './telegram-auth.service';

@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: 'Member', schema: MemberSchema },
			{ name: 'TelegramMiniAppSession', schema: TelegramMiniAppSessionSchema },
		]),
		AuthModule,
		JwtModule.register({}),
	],
	providers: [TelegramAuthResolver, TelegramAuthService, { provide: TELEGRAM_JWT_VERIFIER, useValue: jwtVerify }],
})
export class TelegramAuthModule {}
