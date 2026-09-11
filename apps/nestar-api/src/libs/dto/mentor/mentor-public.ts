import { Field, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { DegreeLevel, ScholarshipStatus } from '../../enums/property.enum';
import { MentorExperienceCurrentStatus } from '../../enums/mentor.enum';
import { TotalCounter } from '../member/member';

@ObjectType()
export class PublicMentorIdentity {
	@Field(() => String) _id: ObjectId;
	@Field(() => String) memberNick: string;
	@Field(() => String, { nullable: true }) memberFullName?: string;
	@Field(() => String) memberImage: string;
}

@ObjectType()
export class MentorScholarshipSummary {
	@Field(() => String) _id: ObjectId;
	@Field(() => String, { nullable: true }) scholarshipTitle?: string;
	@Field(() => String, { nullable: true }) providerName?: string;
	@Field(() => String, { nullable: true }) hostCountry?: string;
	@Field(() => String, { nullable: true }) scholarshipLogo?: string;
	@Field(() => String, { nullable: true }) scholarshipCoverImage?: string;
	@Field(() => [String], { nullable: true }) scholarshipImages?: string[];
	@Field(() => ScholarshipStatus, { nullable: true }) publicationStatus?: ScholarshipStatus;
}

@ObjectType()
export class PublicMentorExperience {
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
	@Field(() => MentorScholarshipSummary) scholarship: MentorScholarshipSummary;
	@Field(() => Date) createdAt: Date;
	@Field(() => Date) updatedAt: Date;
}

@ObjectType()
export class PublicMentorExperienceList {
	@Field(() => [PublicMentorExperience]) list: PublicMentorExperience[];
	@Field(() => [TotalCounter], { nullable: true }) metaCounter: TotalCounter[];
}

@ObjectType()
export class PublicMentorProfile {
	@Field(() => String) _id: ObjectId;
	@Field(() => String) memberId: ObjectId;
	@Field(() => String, { nullable: true }) homeCountry?: string;
	@Field(() => String, { nullable: true }) biography?: string;
	@Field(() => [String], { nullable: true }) expertise?: string[];
	@Field(() => [String], { nullable: true }) languages?: string[];
	@Field(() => Boolean, { nullable: true }) availableForMentoring?: boolean;
	@Field(() => PublicMentorIdentity) member: PublicMentorIdentity;
	@Field(() => Date) createdAt: Date;
	@Field(() => Date) updatedAt: Date;
}

@ObjectType()
export class PublicMentorProfiles {
	@Field(() => [PublicMentorProfile]) list: PublicMentorProfile[];
	@Field(() => [TotalCounter], { nullable: true }) metaCounter: TotalCounter[];
}

@ObjectType()
export class PublicMentorDetail extends PublicMentorProfile {
	@Field(() => [PublicMentorExperience]) experiences: PublicMentorExperience[];
}
