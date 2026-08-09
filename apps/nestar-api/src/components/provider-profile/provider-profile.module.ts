import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import ProviderProfileSchema from '../../schemas/ProviderProfile.model';
import { AuthModule } from '../auth/auth.module';
import { MemberModule } from '../member/member.module';
import { ProviderProfileResolver } from './provider-profile.resolver';
import { ProviderProfileService } from './provider-profile.service';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: 'ProviderProfile', schema: ProviderProfileSchema }]),
		AuthModule,
		MemberModule,
	],
	providers: [ProviderProfileResolver, ProviderProfileService],
	exports: [ProviderProfileService],
})
export class ProviderProfileModule {}
