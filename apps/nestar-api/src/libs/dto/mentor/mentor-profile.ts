import { Field, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { MentorStatus, MentorVerificationStatus } from '../../enums/mentor.enum';
import { TotalCounter } from '../member/member';

@ObjectType()
export class MentorProfile {
	@Field(() => String) _id: ObjectId;
	@Field(() => String) memberId: ObjectId;
	@Field(() => String, { nullable: true }) homeCountry?: string;
	@Field(() => String, { nullable: true }) biography?: string;
	@Field(() => [String], { nullable: true }) expertise?: string[];
	@Field(() => [String], { nullable: true }) languages?: string[];
	@Field(() => Boolean, { nullable: true }) availableForMentoring?: boolean;
	@Field(() => MentorVerificationStatus) verificationStatus: MentorVerificationStatus;
	@Field(() => MentorStatus) mentorStatus: MentorStatus;
	@Field(() => String, { nullable: true }) reviewedByMemberId?: ObjectId;
	@Field(() => Date, { nullable: true }) reviewedAt?: Date;
	@Field(() => String, { nullable: true }) rejectionReason?: string;
	@Field(() => Date) createdAt: Date;
	@Field(() => Date) updatedAt: Date;
}

@ObjectType()
export class MentorProfiles {
	@Field(() => [MentorProfile]) list: MentorProfile[];
	@Field(() => [TotalCounter], { nullable: true }) metaCounter: TotalCounter[];
}
