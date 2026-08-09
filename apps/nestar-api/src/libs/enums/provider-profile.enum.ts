import { registerEnumType } from '@nestjs/graphql';

export enum ProviderOrganizationType {
	GOVERNMENT = 'GOVERNMENT',
	UNIVERSITY = 'UNIVERSITY',
	FOUNDATION = 'FOUNDATION',
	NONPROFIT = 'NONPROFIT',
	PRIVATE_ORGANIZATION = 'PRIVATE_ORGANIZATION',
	OTHER = 'OTHER',
}
registerEnumType(ProviderOrganizationType, { name: 'ProviderOrganizationType' });

export enum ProviderVerificationStatus {
	PENDING = 'PENDING',
	VERIFIED = 'VERIFIED',
	REJECTED = 'REJECTED',
	SUSPENDED = 'SUSPENDED',
}
registerEnumType(ProviderVerificationStatus, { name: 'ProviderVerificationStatus' });

export enum ProviderReviewAction {
	APPROVE = 'APPROVE',
	REJECT = 'REJECT',
	SUSPEND = 'SUSPEND',
}
registerEnumType(ProviderReviewAction, { name: 'ProviderReviewAction' });
