import { registerEnumType } from '@nestjs/graphql';

/** @deprecated Real-estate compatibility only. */
export enum PropertyType { APARTMENT = 'APARTMENT', VILLA = 'VILLA', HOUSE = 'HOUSE' }
registerEnumType(PropertyType, { name: 'PropertyType', description: 'Deprecated real-estate compatibility enum.' });

/** @deprecated Use ScholarshipStatus/publicationStatus. */
export enum PropertyStatus { ACTIVE = 'ACTIVE', SOLD = 'SOLD', DELETE = 'DELETE' }
registerEnumType(PropertyStatus, { name: 'PropertyStatus', description: 'Deprecated real-estate compatibility enum.' });

/** @deprecated Use hostCountry. */
export enum PropertyLocation {
	SEOUL = 'SEOUL', BUSAN = 'BUSAN', INCHEON = 'INCHEON', DAEGU = 'DAEGU', GYEONGJU = 'GYEONGJU',
	GWANGJU = 'GWANGJU', CHONJU = 'CHONJU', DAEJON = 'DAEJON', JEJU = 'JEJU',
}
registerEnumType(PropertyLocation, { name: 'PropertyLocation', description: 'Deprecated real-estate compatibility enum.' });

export enum DegreeLevel {
	UNDERGRADUATE = 'UNDERGRADUATE', MASTERS = 'MASTERS', PHD = 'PHD', RESEARCH = 'RESEARCH',
	EXCHANGE = 'EXCHANGE', FELLOWSHIP = 'FELLOWSHIP', OTHER = 'OTHER',
}
registerEnumType(DegreeLevel, { name: 'DegreeLevel' });

export enum ScholarshipType {
	GOVERNMENT = 'GOVERNMENT', UNIVERSITY = 'UNIVERSITY', PRIVATE = 'PRIVATE', RESEARCH = 'RESEARCH',
	EXCHANGE = 'EXCHANGE', FELLOWSHIP = 'FELLOWSHIP', OTHER = 'OTHER',
}
registerEnumType(ScholarshipType, { name: 'ScholarshipType' });

export enum ScholarshipProgram {
	GKS = 'GKS', MEXT = 'MEXT', ERASMUS_PLUS = 'ERASMUS_PLUS', CHEVENING = 'CHEVENING',
	FULBRIGHT = 'FULBRIGHT', DAAD = 'DAAD', STIPENDIUM_HUNGARICUM = 'STIPENDIUM_HUNGARICUM',
	TURKIYE_SCHOLARSHIPS = 'TURKIYE_SCHOLARSHIPS', CSC = 'CSC', AUSTRALIA_AWARDS = 'AUSTRALIA_AWARDS', OTHER = 'OTHER',
}
registerEnumType(ScholarshipProgram, { name: 'ScholarshipProgram' });

export enum FundingCoverage {
	FULLY_FUNDED = 'FULLY_FUNDED', PARTIALLY_FUNDED = 'PARTIALLY_FUNDED', TUITION_ONLY = 'TUITION_ONLY',
	STIPEND = 'STIPEND', TRAVEL_SUPPORT = 'TRAVEL_SUPPORT', OTHER = 'OTHER',
}
registerEnumType(FundingCoverage, { name: 'FundingCoverage' });

export enum ScholarshipStatus {
	DRAFT = 'DRAFT', PENDING_REVIEW = 'PENDING_REVIEW', PUBLISHED = 'PUBLISHED', REJECTED = 'REJECTED',
	ARCHIVED = 'ARCHIVED', CLOSED = 'CLOSED',
}
registerEnumType(ScholarshipStatus, { name: 'ScholarshipStatus' });

export enum ScholarshipSubmissionAction {
	SAVE_DRAFT = 'SAVE_DRAFT',
	PUBLISH = 'PUBLISH',
	/** @deprecated Verified providers publish directly. Retained for client compatibility. */
	SUBMIT_FOR_REVIEW = 'SUBMIT_FOR_REVIEW',
	ARCHIVE = 'ARCHIVE',
}
registerEnumType(ScholarshipSubmissionAction, { name: 'ScholarshipSubmissionAction' });
