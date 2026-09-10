import { Field, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsDate, IsEmail, IsNotEmpty, IsNumber, IsOptional, IsUrl, Length, Matches, MaxLength, Min } from 'class-validator';
import type { ObjectId } from 'mongoose';
import { DegreeLevel, FundingCoverage, PropertyLocation, PropertyStatus, PropertyType, ScholarshipProgram, ScholarshipStatus, ScholarshipSubmissionAction, ScholarshipType } from '../../enums/property.enum';

const imagePath = /^uploads\/property\/[A-Za-z0-9-]+\.(png|jpe?g)$/i;

@InputType()
export class PropertyUpdate {
	@IsNotEmpty() @Field(() => String) _id: ObjectId;
	@IsOptional() @Length(3, 160) @Field(() => String, { nullable: true }) scholarshipTitle?: string;
	@IsOptional() @Length(2, 160) @Field(() => String, { nullable: true }) providerName?: string;
	@IsOptional() @Matches(/^[A-Z]{2}$/) @Field(() => String, { nullable: true }) hostCountry?: string;
	@IsOptional() @ArrayMinSize(1) @ArrayMaxSize(8) @Field(() => [DegreeLevel], { nullable: true }) degreeLevels?: DegreeLevel[];
	@IsOptional() @Field(() => ScholarshipType, { nullable: true }) scholarshipType?: ScholarshipType;
	@IsOptional() @Field(() => ScholarshipProgram, { nullable: true }) scholarshipProgram?: ScholarshipProgram;
	@IsOptional() @Field(() => FundingCoverage, { nullable: true }) fundingCoverage?: FundingCoverage;
	@IsOptional() @ArrayMinSize(1) @ArrayMaxSize(20) @Field(() => [String], { nullable: true }) fieldOfStudy?: string[];
	@IsOptional() @Length(2, 500) @Field(() => String, { nullable: true }) languageRequirement?: string;
	@IsOptional() @ArrayMinSize(1) @ArrayMaxSize(250) @Matches(/^(ALL|[A-Z]{2})$/, { each: true }) @Field(() => [String], { nullable: true }) eligibleNationalities?: string[];
	@IsOptional() @Type(() => Date) @IsDate() @Field(() => Date, { nullable: true }) applicationDeadline?: Date;
	@IsOptional() @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) @Field(() => String, { nullable: true }) officialApplicationUrl?: string;
	@IsOptional() @Length(20, 10000) @Field(() => String, { nullable: true }) description?: string;
	@IsOptional() @Matches(imagePath) @Field(() => String, { nullable: true }) scholarshipLogo?: string;
	@IsOptional() @Matches(imagePath) @Field(() => String, { nullable: true }) scholarshipCoverImage?: string;
	@IsOptional() @ArrayMinSize(1) @ArrayMaxSize(5) @Matches(imagePath, { each: true }) @Field(() => [String], { nullable: true }) scholarshipImages?: string[];
	@IsOptional() @Field(() => ScholarshipSubmissionAction, { nullable: true }) submissionAction?: ScholarshipSubmissionAction;
	@IsOptional() @MaxLength(300) @Field(() => String, { nullable: true }) shortDescription?: string;
	@IsOptional() @IsNumber() @Min(0) @Field(() => Number, { nullable: true }) fundingAmount?: number;
	@IsOptional() @Matches(/^[A-Z]{3}$/) @Field(() => String, { nullable: true }) fundingCurrency?: string;
	@IsOptional() @IsNumber() @Min(0) @Field(() => Number, { nullable: true }) applicationFee?: number;
	@IsOptional() @ArrayMaxSize(30) @Field(() => [String], { nullable: true }) benefits?: string[];
	@IsOptional() @ArrayMaxSize(30) @Field(() => [String], { nullable: true }) eligibilityRequirements?: string[];
	@IsOptional() @ArrayMaxSize(30) @Field(() => [String], { nullable: true }) requiredDocuments?: string[];
	@IsOptional() @Type(() => Date) @IsDate() @Field(() => Date, { nullable: true }) applicationOpenDate?: Date;
	@IsOptional() @IsEmail() @Field(() => String, { nullable: true }) contactEmail?: string;

	// Deprecated real-estate compatibility input fields. Agent service rejects them.
	@IsOptional() @Field(() => PropertyType, { nullable: true }) propertyType?: PropertyType;
	@IsOptional() @Field(() => PropertyStatus, { nullable: true }) propertyStatus?: PropertyStatus;
	@IsOptional() @Field(() => PropertyLocation, { nullable: true }) propertyLocation?: PropertyLocation;
	@IsOptional() @Field(() => String, { nullable: true }) propertyAddress?: string;
	@IsOptional() @Field(() => String, { nullable: true }) propertyTitle?: string;
	@IsOptional() @Field(() => Number, { nullable: true }) propertyPrice?: number;
	@IsOptional() @Field(() => Number, { nullable: true }) propertySquare?: number;
	@IsOptional() @Field(() => Number, { nullable: true }) propertyBeds?: number;
	@IsOptional() @Field(() => Number, { nullable: true }) propertyRooms?: number;
	@IsOptional() @Field(() => [String], { nullable: true }) propertyImages?: string[];
	@IsOptional() @Field(() => String, { nullable: true }) propertyDesc?: string;
	@IsOptional() @Field(() => Boolean, { nullable: true }) propertyBarter?: boolean;
	@IsOptional() @Field(() => Boolean, { nullable: true }) propertyRent?: boolean;
	deletedAt?: Date;
}

@InputType()
export class AdminPropertyUpdate extends PropertyUpdate {
	@IsOptional() @Field(() => ScholarshipStatus, { nullable: true }) publicationStatus?: ScholarshipStatus;
	@IsOptional() @MaxLength(2000) @Field(() => String, { nullable: true }) adminReviewNote?: string;
	@IsOptional() @Field(() => Boolean, { nullable: true }) featured?: boolean;
}
