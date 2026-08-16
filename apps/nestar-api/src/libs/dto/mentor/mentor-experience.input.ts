import { Field, InputType, Int, OmitType } from '@nestjs/graphql';
import { ArrayMaxSize, IsInt, IsOptional, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import type { ObjectId } from 'mongoose';
import { DegreeLevel } from '../../enums/property.enum';
import { MentorExperienceCurrentStatus, MentorReviewAction, MentorVerificationStatus } from '../../enums/mentor.enum';

const currentYear = new Date().getFullYear();
const mentorImagePath = /^uploads\/mentor-experience\/[A-Za-z0-9-]+\.(png|jpe?g)$/i;

@InputType()
export class MentorScholarshipExperienceInput {
	@Field(() => String) scholarshipId: ObjectId;
	@Length(2, 160) @Field(() => String) universityName: string;
	@Matches(/^[A-Z]{2}$/) @Field(() => String) hostCountry: string;
	@Field(() => DegreeLevel) degreeLevel: DegreeLevel;
	@Length(2, 160) @Field(() => String) fieldOfStudy: string;
	@IsInt() @Min(1950) @Max(currentYear + 5) @Field(() => Int) awardYear: number;
	@IsOptional() @IsInt() @Min(1950) @Max(currentYear + 10) @Field(() => Int, { nullable: true }) studyStartYear?: number;
	@IsOptional() @IsInt() @Min(1950) @Max(currentYear + 10) @Field(() => Int, { nullable: true }) studyEndYear?: number;
	@Field(() => MentorExperienceCurrentStatus) currentStatus: MentorExperienceCurrentStatus;
	@Length(3, 160) @Field(() => String) experienceTitle: string;
	@Length(20, 10000) @Field(() => String) experienceSummary: string;
	@IsOptional() @MaxLength(5000) @Field(() => String, { nullable: true }) applicationTips?: string;
	@IsOptional() @MaxLength(5000) @Field(() => String, { nullable: true }) interviewTips?: string;
	@IsOptional() @MaxLength(5000) @Field(() => String, { nullable: true }) advice?: string;
	@IsOptional() @ArrayMaxSize(5) @Matches(mentorImagePath, { each: true }) @Field(() => [String], { nullable: true }) experienceImages?: string[];
}

@InputType()
export class MentorScholarshipExperienceUpdate extends OmitType(MentorScholarshipExperienceInput, ['scholarshipId'] as const, InputType) {
	@Field(() => String) experienceId: ObjectId;
}

@InputType()
export class MentorExperiencesInquiry {
	@Min(1) @Field(() => Int) page: number;
	@Min(1) @Field(() => Int) limit: number;
	@IsOptional() @Field(() => MentorVerificationStatus, { nullable: true }) verificationStatus?: MentorVerificationStatus;
}

@InputType()
export class MentorProfilesInquiry {
	@Min(1) @Field(() => Int) page: number;
	@Min(1) @Field(() => Int) limit: number;
}

@InputType()
export class MentorExperiencesByScholarshipInput {
	@Field(() => String) scholarshipId: ObjectId;
	@Min(1) @Field(() => Int) page: number;
	@Min(1) @Field(() => Int) limit: number;
}

@InputType()
export class MentorExperienceReviewInput {
	@Field(() => String) experienceId: ObjectId;
	@Field(() => MentorReviewAction) action: MentorReviewAction;
	@IsOptional() @MaxLength(2000) @Field(() => String, { nullable: true }) reason?: string;
}
