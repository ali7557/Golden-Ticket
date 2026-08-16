import { Schema } from 'mongoose';
import { ProviderOrganizationType, ProviderVerificationStatus } from '../libs/enums/provider-profile.enum';

const ProviderProfileSchema = new Schema(
	{
		memberId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true, ref: 'Member' },
		organizationName: { type: String, required: true, trim: true },
		organizationType: { type: String, required: true, enum: ProviderOrganizationType },
		officialWebsite: { type: String, required: true, trim: true },
		country: { type: String, required: true, uppercase: true, trim: true },
		officialEmail: { type: String, required: true, lowercase: true, trim: true },
		organizationDescription: { type: String, trim: true, maxlength: 2000 },
		contactPersonName: { type: String, trim: true, maxlength: 160 },
		contactPersonTitle: { type: String, trim: true, maxlength: 160 },
		contactPhone: { type: String, trim: true, maxlength: 50 },
		organizationLogo: { type: String, trim: true },
		verificationStatus: { type: String, enum: ProviderVerificationStatus, default: ProviderVerificationStatus.PENDING, index: true },
		verificationDocuments: [{ type: String, required: true }],
		reviewedByMemberId: { type: Schema.Types.ObjectId, ref: 'Member' },
		reviewedAt: Date,
		rejectionReason: { type: String, trim: true },
	},
	{ timestamps: true, collection: 'providerProfiles' },
);

ProviderProfileSchema.index({ verificationStatus: 1, createdAt: -1 });

export default ProviderProfileSchema;
