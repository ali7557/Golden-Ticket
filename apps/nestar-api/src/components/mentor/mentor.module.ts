import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import MentorProfileSchema from '../../schemas/MentorProfile.model';
import MentorScholarshipExperienceSchema from '../../schemas/MentorScholarshipExperience.model';
import PropertySchema from '../../schemas/Property.model';
import { AuthModule } from '../auth/auth.module';
import { MemberModule } from '../member/member.module';
import { MentorResolver } from './mentor.resolver';
import { MentorService } from './mentor.service';

@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: 'MentorProfile', schema: MentorProfileSchema },
			{ name: 'MentorScholarshipExperience', schema: MentorScholarshipExperienceSchema },
			{ name: 'Property', schema: PropertySchema },
		]),
		AuthModule,
		MemberModule,
	],
	providers: [MentorResolver, MentorService],
	exports: [MentorService],
})
export class MentorModule {}
