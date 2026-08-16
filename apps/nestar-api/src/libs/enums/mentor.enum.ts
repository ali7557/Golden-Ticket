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
	AWARDED_NOT_STARTED = 'AWARDED_NOT_STARTED',
	CURRENTLY_STUDYING = 'CURRENTLY_STUDYING',
	GRADUATED = 'GRADUATED',
}
registerEnumType(MentorExperienceCurrentStatus, { name: 'MentorExperienceCurrentStatus' });
