import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import MemberSchema from '../../schemas/Member.model';
import { TelegramAuthResolver } from './telegram-auth.resolver';
import { TELEGRAM_JWT_VERIFIER, TelegramAuthService } from './telegram-auth.service';
import { jwtVerify } from 'jose';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: 'Member', schema: MemberSchema }]),
		AuthModule,
		HttpModule,
		JwtModule.register({}),
	],
	providers: [
		TelegramAuthResolver,
		TelegramAuthService,
		{ provide: TELEGRAM_JWT_VERIFIER, useValue: jwtVerify },
	],
})
export class TelegramAuthModule {}
