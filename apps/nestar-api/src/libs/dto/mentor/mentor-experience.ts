import { Field, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { DegreeLevel } from '../../enums/property.enum';
import { MentorExperienceCurrentStatus, MentorVerificationStatus } from '../../enums/mentor.enum';
import { TotalCounter } from '../member/member';
import { MentorScholarshipSummary } from './mentor-public';

@ObjectType()
export class MentorScholarshipExperience {
	@Field(() => String) _id: ObjectId;
	@Field(() => String) memberId: ObjectId;
	@Field(() => String) scholarshipId: ObjectId;
	@Field(() => String) universityName: string;
	@Field(() => String) hostCountry: string;
	@Field(() => DegreeLevel) degreeLevel: DegreeLevel;
	@Field(() => String) fieldOfStudy: string;
	@Field(() => Number) awardYear: number;
	@Field(() => Number, { nullable: true }) studyStartYear?: number;
	@Field(() => Number, { nullable: true }) studyEndYear?: number;
	@Field(() => MentorExperienceCurrentStatus) currentStatus: MentorExperienceCurrentStatus;
	@Field(() => String) experienceTitle: string;
	@Field(() => String) experienceSummary: string;
	@Field(() => String, { nullable: true }) applicationTips?: string;
	@Field(() => String, { nullable: true }) interviewTips?: string;
	@Field(() => String, { nullable: true }) advice?: string;
	@Field(() => [String], { nullable: true }) experienceImages?: string[];
	@Field(() => MentorVerificationStatus) verificationStatus: MentorVerificationStatus;
	@Field(() => String, { nullable: true }) reviewedByMemberId?: ObjectId;
	@Field(() => Date, { nullable: true }) reviewedAt?: Date;
	@Field(() => String, { nullable: true }) rejectionReason?: string;
	@Field(() => Date, { nullable: true }) deletedAt?: Date;
	@Field(() => Date) createdAt: Date;
	@Field(() => Date) updatedAt: Date;
	@Field(() => MentorScholarshipSummary, { nullable: true }) scholarship?: MentorScholarshipSummary;
}

@ObjectType()
export class MentorScholarshipExperiences {
	@Field(() => [MentorScholarshipExperience]) list: MentorScholarshipExperience[];
	@Field(() => [TotalCounter], { nullable: true }) metaCounter: TotalCounter[];
}
