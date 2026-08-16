import { Field, InputType, Int } from '@nestjs/graphql';
import { ArrayMaxSize, ArrayMinSize, IsBoolean, IsOptional, Length, Matches, MaxLength, Min } from 'class-validator';
import type { ObjectId } from 'mongoose';
import { MentorReviewAction, MentorVerificationStatus } from '../../enums/mentor.enum';

@InputType()
export class MentorProfileInput {
	@Matches(/^[A-Z]{2}$/) @Field(() => String) homeCountry: string;
	@Length(20, 3000) @Field(() => String) biography: string;
	@ArrayMinSize(1) @ArrayMaxSize(20) @Field(() => [String]) expertise: string[];
	@ArrayMinSize(1) @ArrayMaxSize(10) @Field(() => [String]) languages: string[];
	@IsBoolean() @Field(() => Boolean) availableForMentoring: boolean;
}

@InputType()
export class MentorProfileUpdate extends MentorProfileInput {}

@InputType()
export class MentorApplicationsInquiry {
	@Min(1) @Field(() => Int) page: number;
	@Min(1) @Field(() => Int) limit: number;
	@IsOptional() @Field(() => MentorVerificationStatus, { nullable: true }) verificationStatus?: MentorVerificationStatus;
}

@InputType()
export class MentorApplicationReviewInput {
	@Field(() => String) profileId: ObjectId;
	@Field(() => MentorReviewAction) action: MentorReviewAction;
	@IsOptional() @MaxLength(2000) @Field(() => String, { nullable: true }) reason?: string;
}
