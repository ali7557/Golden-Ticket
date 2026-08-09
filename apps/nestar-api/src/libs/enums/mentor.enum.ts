import { registerEnumType } from '@nestjs/graphql';

export enum MentorVerificationStatus {
	DRAFT = 'DRAFT',
	PENDING = 'PENDING',
	VERIFIED = 'VERIFIED',
	REJECTED = 'REJECTED',
	SUSPENDED = 'SUSPENDED',
}
registerEnumType(MentorVerificationStatus, { name: 'MentorVerificationStatus' });

export enum MentorStatus { INACTIVE = 'INACTIVE', ACTIVE = 'ACTIVE' }
registerEnumType(MentorStatus, { name: 'MentorStatus' });

export enum MentorReviewAction { APPROVE = 'APPROVE', REJECT = 'REJECT', SUSPEND = 'SUSPEND' }
registerEnumType(MentorReviewAction, { name: 'MentorReviewAction' });

export enum MentorExperienceCurrentStatus {
	CURRENT_STUDENT = 'CURRENT_STUDENT',
	ALUMNI = 'ALUMNI',
	AWARDEE = 'AWARDEE',
}
registerEnumType(MentorExperienceCurrentStatus, { name: 'MentorExperienceCurrentStatus' });
