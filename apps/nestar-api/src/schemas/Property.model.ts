import { Schema } from 'mongoose';
import { DegreeLevel, FundingCoverage, PropertyLocation, PropertyStatus, PropertyType, ScholarshipProgram, ScholarshipStatus, ScholarshipType } from '../libs/enums/property.enum';

const PropertySchema = new Schema(
	{
		// Scholarship domain
		scholarshipTitle: { type: String, trim: true },
		providerName: { type: String, trim: true },
		hostCountry: { type: String, uppercase: true, trim: true },
		degreeLevels: [{ type: String, enum: DegreeLevel }],
		scholarshipType: { type: String, enum: ScholarshipType },
		scholarshipProgram: { type: String, enum: ScholarshipProgram },
		fundingCoverage: { type: String, enum: FundingCoverage },
		fieldOfStudy: [{ type: String, trim: true }],
		languageRequirement: { type: String, trim: true },
		eligibleNationalities: [{ type: String, uppercase: true, trim: true }],
		applicationDeadline: { type: Date },
		officialApplicationUrl: { type: String, trim: true },
		description: { type: String, trim: true },
		scholarshipLogo: { type: String, trim: true },
		scholarshipCoverImage: { type: String, trim: true },
		scholarshipImages: [{ type: String }],
		publicationStatus: { type: String, enum: ScholarshipStatus, default: ScholarshipStatus.DRAFT, index: true },
		shortDescription: { type: String, trim: true },
		fundingAmount: { type: Number, min: 0 },
		fundingCurrency: { type: String, uppercase: true, trim: true },
		applicationFee: { type: Number, min: 0 },
		benefits: [{ type: String, trim: true }],
		eligibilityRequirements: [{ type: String, trim: true }],
		requiredDocuments: [{ type: String, trim: true }],
		applicationOpenDate: { type: Date },
		contactEmail: { type: String, lowercase: true, trim: true },
		adminReviewNote: { type: String, trim: true },
		featured: { type: Boolean, default: false },
		migrationReviewRequired: { type: Boolean, default: false },
		migrationVersion: { type: String },

		// Legacy compatibility fields; never required for new scholarships.
		propertyType: { type: String, enum: PropertyType },
		propertyStatus: { type: String, enum: PropertyStatus },
		propertyLocation: { type: String, enum: PropertyLocation },
		propertyAddress: String,
		propertyTitle: String,
		propertyPrice: Number,
		propertySquare: Number,
		propertyBeds: Number,
		propertyRooms: Number,
		propertyImages: [String],
		propertyDesc: String,
		propertyBarter: Boolean,
		propertyRent: Boolean,
		constructedAt: Date,
		soldAt: Date,

		propertyViews: { type: Number, default: 0 },
		propertyLikes: { type: Number, default: 0 },
		propertyComments: { type: Number, default: 0 },
		propertyRank: { type: Number, default: 0 },
		memberId: { type: Schema.Types.ObjectId, required: true, ref: 'Member' },
		deletedAt: Date,
	},
	{ timestamps: true, collection: 'properties' },
);

PropertySchema.index({ publicationStatus: 1, applicationDeadline: 1 });
PropertySchema.index({ memberId: 1, publicationStatus: 1, updatedAt: -1 });
PropertySchema.index({ hostCountry: 1, degreeLevels: 1, scholarshipType: 1, fundingCoverage: 1 });
PropertySchema.index({ providerName: 1, publicationStatus: 1 });
PropertySchema.index({ scholarshipProgram: 1, publicationStatus: 1 });
PropertySchema.index({ featured: 1, publicationStatus: 1, propertyRank: -1 });
PropertySchema.index({ scholarshipTitle: 'text', providerName: 'text', description: 'text', fieldOfStudy: 'text' });

export default PropertySchema;
