import { Field, Int, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { DegreeLevel, FundingCoverage, PropertyLocation, PropertyStatus, PropertyType, ScholarshipProgram, ScholarshipStatus, ScholarshipType } from '../../enums/property.enum';
import { TotalCounter } from '../member/member';
import { PublicMember } from '../member/member-public';
import { MeLiked } from '../like/like';

const deprecated = 'Deprecated real-estate compatibility field; use scholarship fields.';

@ObjectType()
export class Property {
	@Field(() => String) _id: ObjectId;
	@Field(() => String, { nullable: true }) scholarshipTitle?: string;
	@Field(() => String, { nullable: true }) providerName?: string;
	@Field(() => String, { nullable: true }) hostCountry?: string;
	@Field(() => [DegreeLevel], { nullable: true }) degreeLevels?: DegreeLevel[];
	@Field(() => ScholarshipType, { nullable: true }) scholarshipType?: ScholarshipType;
	@Field(() => ScholarshipProgram, { nullable: true }) scholarshipProgram?: ScholarshipProgram;
	@Field(() => FundingCoverage, { nullable: true }) fundingCoverage?: FundingCoverage;
	@Field(() => [String], { nullable: true }) fieldOfStudy?: string[];
	@Field(() => String, { nullable: true }) languageRequirement?: string;
	@Field(() => [String], { nullable: true }) eligibleNationalities?: string[];
	@Field(() => Date, { nullable: true }) applicationDeadline?: Date;
	@Field(() => String, { nullable: true }) officialApplicationUrl?: string;
	@Field(() => String, { nullable: true }) description?: string;
	@Field(() => String, { nullable: true }) scholarshipLogo?: string;
	@Field(() => String, { nullable: true }) scholarshipCoverImage?: string;
	@Field(() => [String], { nullable: true }) scholarshipImages?: string[];
	@Field(() => ScholarshipStatus, { nullable: true }) publicationStatus?: ScholarshipStatus;
	@Field(() => String, { nullable: true }) shortDescription?: string;
	@Field(() => Number, { nullable: true }) fundingAmount?: number;
	@Field(() => String, { nullable: true }) fundingCurrency?: string;
	@Field(() => Number, { nullable: true }) applicationFee?: number;
	@Field(() => [String], { nullable: true }) benefits?: string[];
	@Field(() => [String], { nullable: true }) eligibilityRequirements?: string[];
	@Field(() => [String], { nullable: true }) requiredDocuments?: string[];
	@Field(() => Date, { nullable: true }) applicationOpenDate?: Date;
	@Field(() => String, { nullable: true }) contactEmail?: string;
	@Field(() => String, { nullable: true }) adminReviewNote?: string;
	@Field(() => Boolean) featured: boolean;

	@Field(() => PropertyType, { nullable: true, deprecationReason: deprecated }) propertyType?: PropertyType;
	@Field(() => PropertyStatus, { nullable: true, deprecationReason: deprecated }) propertyStatus?: PropertyStatus;
	@Field(() => PropertyLocation, { nullable: true, deprecationReason: deprecated }) propertyLocation?: PropertyLocation;
	@Field(() => String, { nullable: true, deprecationReason: deprecated }) propertyAddress?: string;
	@Field(() => String, { nullable: true, deprecationReason: deprecated }) propertyTitle?: string;
	@Field(() => Number, { nullable: true, deprecationReason: deprecated }) propertyPrice?: number;
	@Field(() => Number, { nullable: true, deprecationReason: deprecated }) propertySquare?: number;
	@Field(() => Int, { nullable: true, deprecationReason: deprecated }) propertyBeds?: number;
	@Field(() => Int, { nullable: true, deprecationReason: deprecated }) propertyRooms?: number;
	@Field(() => [String], { nullable: true, deprecationReason: deprecated }) propertyImages?: string[];
	@Field(() => String, { nullable: true, deprecationReason: deprecated }) propertyDesc?: string;
	@Field(() => Boolean, { nullable: true, deprecationReason: deprecated }) propertyBarter?: boolean;
	@Field(() => Boolean, { nullable: true, deprecationReason: deprecated }) propertyRent?: boolean;
	@Field(() => Date, { nullable: true, deprecationReason: deprecated }) soldAt?: Date;
	@Field(() => Date, { nullable: true, deprecationReason: deprecated }) constructedAt?: Date;

	@Field(() => Int) propertyViews: number;
	@Field(() => Int) propertyLikes: number;
	@Field(() => Int) propertyComments: number;
	@Field(() => Int) propertyRank: number;
	@Field(() => String) memberId: ObjectId;
	@Field(() => Date, { nullable: true }) deletedAt?: Date;
	@Field(() => Date) createdAt: Date;
	@Field(() => Date) updatedAt: Date;
	@Field(() => [MeLiked], { nullable: true }) meLiked?: MeLiked[];
	@Field(() => PublicMember, { nullable: true }) memberData?: PublicMember;
}

@ObjectType()
export class Properties {
	@Field(() => [Property]) list: Property[];
	@Field(() => [TotalCounter], { nullable: true }) metaCounter: TotalCounter[];
}
