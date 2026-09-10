import { Field, InputType, Int } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsDate, IsEmail, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsUrl, Length, Matches, MaxLength, Min } from 'class-validator';
import type { ObjectId } from 'mongoose';
import { availablePropertySorts } from '../../config';
import { Direction } from '../../enums/common.enum';
import { DegreeLevel, FundingCoverage, PropertyLocation, PropertyStatus, PropertyType, ScholarshipProgram, ScholarshipStatus, ScholarshipSubmissionAction, ScholarshipType } from '../../enums/property.enum';

const country = /^(ALL|[A-Z]{2})$/;
const imagePath = /^uploads\/property\/[A-Za-z0-9-]+\.(png|jpe?g)$/i;

@InputType()
export class PropertyInput {
	@Length(3, 160) @Field(() => String) scholarshipTitle: string;
	@Length(2, 160) @Field(() => String) providerName: string;
	@Matches(/^[A-Z]{2}$/) @Field(() => String) hostCountry: string;
	@ArrayMinSize(1) @ArrayMaxSize(8) @Field(() => [DegreeLevel]) degreeLevels: DegreeLevel[];
	@Field(() => ScholarshipType) scholarshipType: ScholarshipType;
	@IsOptional() @Field(() => ScholarshipProgram, { nullable: true }) scholarshipProgram?: ScholarshipProgram;
	@Field(() => FundingCoverage) fundingCoverage: FundingCoverage;
	@ArrayMinSize(1) @ArrayMaxSize(20) @Field(() => [String]) fieldOfStudy: string[];
	@Length(2, 500) @Field(() => String) languageRequirement: string;
	@ArrayMinSize(1) @ArrayMaxSize(250) @Matches(country, { each: true }) @Field(() => [String]) eligibleNationalities: string[];
	@Type(() => Date) @IsDate() @Field(() => Date) applicationDeadline: Date;
	@IsUrl({ protocols: ['http', 'https'], require_protocol: true }) @Field(() => String) officialApplicationUrl: string;
	@Length(20, 10000) @Field(() => String) description: string;
	@IsOptional() @Matches(imagePath) @Field(() => String, { nullable: true }) scholarshipLogo?: string;
	@IsOptional() @Matches(imagePath) @Field(() => String, { nullable: true }) scholarshipCoverImage?: string;
	@ArrayMinSize(1) @ArrayMaxSize(5) @Matches(imagePath, { each: true }) @Field(() => [String]) scholarshipImages: string[];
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

	// Legacy compile/read compatibility; ignored by scholarship creation.
	@IsOptional() @Field(() => PropertyType, { nullable: true }) propertyType?: PropertyType;
	@IsOptional() @Field(() => PropertyLocation, { nullable: true }) propertyLocation?: PropertyLocation;
	@IsOptional() @Field(() => String, { nullable: true }) propertyAddress?: string;
	@IsOptional() @Field(() => String, { nullable: true }) propertyTitle?: string;
	@IsOptional() @Field(() => Number, { nullable: true }) propertyPrice?: number;
	@IsOptional() @Field(() => Number, { nullable: true }) propertySquare?: number;
	@IsOptional() @Field(() => Int, { nullable: true }) propertyBeds?: number;
	@IsOptional() @Field(() => Int, { nullable: true }) propertyRooms?: number;
	@IsOptional() @Field(() => [String], { nullable: true }) propertyImages?: string[];
	@IsOptional() @Field(() => String, { nullable: true }) propertyDesc?: string;
	@IsOptional() @Field(() => Boolean, { nullable: true }) propertyBarter?: boolean;
	@IsOptional() @Field(() => Boolean, { nullable: true }) propertyRent?: boolean;
	memberId?: ObjectId;
	publicationStatus?: ScholarshipStatus;
}

@InputType()
class PropertySearch {
	@IsOptional() @Field(() => String, { nullable: true }) memberId?: ObjectId;
	@IsOptional() @Field(() => [String], { nullable: true }) hostCountries?: string[];
	@IsOptional() @Field(() => [DegreeLevel], { nullable: true }) degreeLevels?: DegreeLevel[];
	@IsOptional() @Field(() => [ScholarshipType], { nullable: true }) scholarshipTypes?: ScholarshipType[];
	@IsOptional() @Field(() => [ScholarshipProgram], { nullable: true }) scholarshipPrograms?: ScholarshipProgram[];
	@IsOptional() @Field(() => [FundingCoverage], { nullable: true }) fundingCoverages?: FundingCoverage[];
	@IsOptional() @Field(() => [String], { nullable: true }) fieldsOfStudy?: string[];
	@IsOptional() @Field(() => String, { nullable: true }) languageRequirement?: string;
	@IsOptional() @Matches(country) @Field(() => String, { nullable: true }) eligibleNationality?: string;
	@IsOptional() @Field(() => Date, { nullable: true }) deadlineBefore?: Date;
	@IsOptional() @Field(() => Date, { nullable: true }) deadlineAfter?: Date;
	@IsOptional() @Field(() => String, { nullable: true }) providerName?: string;
	@IsOptional() @Field(() => Boolean, { nullable: true }) featured?: boolean;
	@IsOptional() @Field(() => Boolean, { nullable: true }) includeClosed?: boolean;
	@IsOptional() @Field(() => String, { nullable: true }) text?: string;
	// Legacy filters retained temporarily.
	@IsOptional() @Field(() => [PropertyLocation], { nullable: true }) locationList?: PropertyLocation[];
	@IsOptional() @Field(() => [PropertyType], { nullable: true }) typeList?: PropertyType[];
}

@InputType()
export class PropertiesInquiry {
	@Min(1) @Field(() => Int) page: number;
	@Min(1) @Field(() => Int) limit: number;
	@IsOptional() @IsIn(availablePropertySorts) @Field(() => String, { nullable: true }) sort?: string;
	@IsOptional() @Field(() => Direction, { nullable: true }) direction?: Direction;
	@Field(() => PropertySearch) search: PropertySearch;
}

@InputType()
class AgentSearch {
	@IsOptional() @Field(() => ScholarshipStatus, { nullable: true }) publicationStatus?: ScholarshipStatus;
	@IsOptional() @Field(() => String, { nullable: true }) text?: string;
	@IsOptional() @Field(() => PropertyStatus, { nullable: true }) propertyStatus?: PropertyStatus;
}

@InputType()
export class AgentPropertiesInquiry {
	@Min(1) @Field(() => Int) page: number;
	@Min(1) @Field(() => Int) limit: number;
	@IsOptional() @IsIn(availablePropertySorts) @Field(() => String, { nullable: true }) sort?: string;
	@IsOptional() @Field(() => Direction, { nullable: true }) direction?: Direction;
	@Field(() => AgentSearch) search: AgentSearch;
}

@InputType()
class AdminSearch extends AgentSearch {
	@IsOptional() @Field(() => String, { nullable: true }) memberId?: ObjectId;
	@IsOptional() @Field(() => String, { nullable: true }) providerName?: string;
	@IsOptional() @Field(() => [String], { nullable: true }) hostCountries?: string[];
	@IsOptional() @Field(() => Boolean, { nullable: true }) featured?: boolean;
}

@InputType()
export class AllPropertiesInquiry {
	@Min(1) @Field(() => Int) page: number;
	@Min(1) @Field(() => Int) limit: number;
	@IsOptional() @IsIn(availablePropertySorts) @Field(() => String, { nullable: true }) sort?: string;
	@IsOptional() @Field(() => Direction, { nullable: true }) direction?: Direction;
	@Field(() => AdminSearch) search: AdminSearch;
}

@InputType()
export class OrdinaryInquiry {
	@IsNotEmpty() @Min(1) @Field(() => Int) page: number;
	@IsNotEmpty() @Min(1) @Field(() => Int) limit: number;
}
