import { Schema } from 'mongoose';
import { MentorStatus, MentorVerificationStatus } from '../libs/enums/mentor.enum';

const MentorProfileSchema = new Schema(
	{
		memberId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true, ref: 'Member' },
		homeCountry: { type: String, uppercase: true, trim: true },
		biography: { type: String, trim: true },
		expertise: { type: [{ type: String, trim: true }], default: undefined },
		languages: { type: [{ type: String, trim: true }], default: undefined },
		availableForMentoring: { type: Boolean },
		verificationStatus: { type: String, enum: MentorVerificationStatus, default: MentorVerificationStatus.PENDING, index: true },
		mentorStatus: { type: String, enum: MentorStatus, default: MentorStatus.INACTIVE },
		reviewedByMemberId: { type: Schema.Types.ObjectId, ref: 'Member' },
		reviewedAt: Date,
		rejectionReason: { type: String, trim: true },
	},
	{ timestamps: true, collection: 'mentorProfiles' },
);

MentorProfileSchema.index({ verificationStatus: 1, createdAt: -1 });

export default MentorProfileSchema;
