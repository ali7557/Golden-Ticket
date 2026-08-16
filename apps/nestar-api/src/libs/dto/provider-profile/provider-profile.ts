import { Field, Int, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { ProviderOrganizationType, ProviderVerificationStatus } from '../../enums/provider-profile.enum';
import { TotalCounter } from '../member/member';

@ObjectType()
export class ProviderProfile {
	@Field(() => String) _id: ObjectId;
	@Field(() => String) memberId: ObjectId;
	@Field(() => String) organizationName: string;
	@Field(() => ProviderOrganizationType) organizationType: ProviderOrganizationType;
	@Field(() => String) officialWebsite: string;
	@Field(() => String) country: string;
	@Field(() => String) officialEmail: string;
	@Field(() => String, { nullable: true }) organizationDescription?: string;
	@Field(() => String, { nullable: true }) contactPersonName?: string;
	@Field(() => String, { nullable: true }) contactPersonTitle?: string;
	@Field(() => String, { nullable: true }) contactPhone?: string;
	@Field(() => String, { nullable: true }) organizationLogo?: string;
	@Field(() => ProviderVerificationStatus) verificationStatus: ProviderVerificationStatus;
	@Field(() => String, { nullable: true }) reviewedByMemberId?: ObjectId;
	@Field(() => Date, { nullable: true }) reviewedAt?: Date;
	@Field(() => String, { nullable: true }) rejectionReason?: string;
	@Field(() => Date) createdAt: Date;
	@Field(() => Date) updatedAt: Date;

	// verificationDocuments is deliberately private and omitted from GraphQL output.
	verificationDocuments: string[];
}

@ObjectType()
export class ProviderProfiles {
	@Field(() => [ProviderProfile]) list: ProviderProfile[];
	@Field(() => [TotalCounter], { nullable: true }) metaCounter: TotalCounter[];
}

@ObjectType()
export class ProviderProfileAdmin extends ProviderProfile {
	@Field(() => [String]) verificationDocuments: string[] = [];
}

@ObjectType()
export class ProviderProfilesAdmin {
	@Field(() => [ProviderProfileAdmin]) list: ProviderProfileAdmin[];
	@Field(() => [TotalCounter], { nullable: true }) metaCounter: TotalCounter[];
}
