import { Schema } from 'mongoose';
import { DegreeLevel } from '../libs/enums/property.enum';
import { MentorExperienceCurrentStatus, MentorVerificationStatus } from '../libs/enums/mentor.enum';

const MentorScholarshipExperienceSchema = new Schema(
	{
		memberId: { type: Schema.Types.ObjectId, required: true, ref: 'Member', index: true },
		scholarshipId: { type: Schema.Types.ObjectId, required: true, ref: 'Property', index: true },
		universityName: { type: String, required: true, trim: true },
		hostCountry: { type: String, required: true, uppercase: true, trim: true },
		degreeLevel: { type: String, required: true, enum: DegreeLevel },
		fieldOfStudy: { type: String, required: true, trim: true },
		awardYear: { type: Number, required: true },
		studyStartYear: Number,
		studyEndYear: Number,
		currentStatus: { type: String, required: true, enum: MentorExperienceCurrentStatus },
		experienceTitle: { type: String, required: true, trim: true },
		experienceSummary: { type: String, required: true, trim: true },
		applicationTips: { type: String, trim: true },
		interviewTips: { type: String, trim: true },
		advice: { type: String, trim: true },
		experienceImages: [{ type: String }],
		verificationStatus: { type: String, enum: MentorVerificationStatus, default: MentorVerificationStatus.PENDING, index: true },
		reviewedByMemberId: { type: Schema.Types.ObjectId, ref: 'Member' },
		reviewedAt: Date,
		rejectionReason: { type: String, trim: true },
		deletedAt: Date,
	},
	{ timestamps: true, collection: 'mentorScholarshipExperiences' },
);

MentorScholarshipExperienceSchema.index(
	{ memberId: 1, scholarshipId: 1 },
	{
		unique: true,
		name: 'unique_active_mentor_scholarship',
		// MongoDB partial indexes do not support $exists: false. Equality to null
		// includes active documents where deletedAt is null or absent.
		partialFilterExpression: { deletedAt: null },
	},
);
MentorScholarshipExperienceSchema.index({ scholarshipId: 1, verificationStatus: 1, createdAt: -1 });

export default MentorScholarshipExperienceSchema;
