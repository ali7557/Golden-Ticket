import { Field, InputType, Int } from '@nestjs/graphql';
import { ArrayMaxSize, ArrayMinSize, IsEmail, IsOptional, IsUrl, Length, Matches, MaxLength, Min } from 'class-validator';
import type { ObjectId } from 'mongoose';
import { ProviderOrganizationType, ProviderReviewAction, ProviderVerificationStatus } from '../../enums/provider-profile.enum';

const verificationDocumentPath = /^uploads\/provider-verification\/[A-Za-z0-9-]+\.(pdf|png|jpe?g)$/i;
const providerLogoPath = /^uploads\/provider-logo\/[A-Za-z0-9-]+\.(png|jpe?g)$/i;

@InputType()
export class ProviderApplicationInput {
	@Length(2, 160) @Field(() => String) organizationName: string;
	@Field(() => ProviderOrganizationType) organizationType: ProviderOrganizationType;
	@IsUrl({ protocols: ['https'], require_protocol: true }) @Matches(/^https:\/\//i) @Field(() => String) officialWebsite: string;
	@Matches(/^[A-Z]{2}$/) @Field(() => String) country: string;
	@IsEmail() @Field(() => String) officialEmail: string;
	@IsOptional() @MaxLength(2000) @Field(() => String, { nullable: true }) organizationDescription?: string;
	@IsOptional() @MaxLength(160) @Field(() => String, { nullable: true }) contactPersonName?: string;
	@IsOptional() @MaxLength(160) @Field(() => String, { nullable: true }) contactPersonTitle?: string;
	@IsOptional() @MaxLength(50) @Field(() => String, { nullable: true }) contactPhone?: string;
	@IsOptional() @Matches(providerLogoPath) @Field(() => String, { nullable: true }) organizationLogo?: string;
	@ArrayMinSize(1) @ArrayMaxSize(10) @Matches(verificationDocumentPath, { each: true })
	@Field(() => [String]) verificationDocuments: string[];
}

@InputType()
export class ProviderApplicationUpdate extends ProviderApplicationInput {}

@InputType()
export class ProviderApplicationsInquiry {
	@Min(1) @Field(() => Int) page: number;
	@Min(1) @Field(() => Int) limit: number;
	@IsOptional() @Field(() => ProviderVerificationStatus, { nullable: true }) verificationStatus?: ProviderVerificationStatus;
}

@InputType()
export class ProviderApplicationReviewInput {
	@Field(() => String) profileId: ObjectId;
	@Field(() => ProviderReviewAction) action: ProviderReviewAction;
	@IsOptional() @MaxLength(2000) @Field(() => String, { nullable: true }) reason?: string;
}
