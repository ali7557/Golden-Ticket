import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import MemberSchema from '../../schemas/Member.model';
import { GoogleAuthResolver } from './google-auth.resolver';
import { GoogleAuthService } from './google-auth.service';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: 'Member', schema: MemberSchema }]),
		AuthModule,
		JwtModule.register({}),
	],
	providers: [GoogleAuthResolver, GoogleAuthService],
})
export class GoogleAuthModule {}
