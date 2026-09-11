import { BadRequestException, ConflictException, ForbiddenException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { Message } from '../../libs/enums/common.enum';
import { ScholarshipStatus } from '../../libs/enums/property.enum';
import { MentorReviewAction, MentorStatus, MentorVerificationStatus } from '../../libs/enums/mentor.enum';
import { MentorProfile, MentorProfiles } from '../../libs/dto/mentor/mentor-profile';
import { MentorApplicationReviewInput, MentorApplicationsInquiry, MentorProfileInput, MentorProfileUpdate } from '../../libs/dto/mentor/mentor-profile.input';
import { MentorScholarshipExperience, MentorScholarshipExperiences } from '../../libs/dto/mentor/mentor-experience';
import { MentorExperienceReviewInput, MentorExperiencesByScholarshipInput, MentorExperiencesInquiry, MentorProfilesInquiry, MentorScholarshipExperienceInput, MentorScholarshipExperienceUpdate } from '../../libs/dto/mentor/mentor-experience.input';
import { PublicMentorDetail, PublicMentorExperience, PublicMentorExperienceList, PublicMentorProfiles } from '../../libs/dto/mentor/mentor-public';
import { MemberService } from '../member/member.service';

@Injectable()
export class MentorService {
	constructor(
		@InjectModel('MentorProfile') private readonly mentorProfileModel: Model<MentorProfile>,
		@InjectModel('MentorScholarshipExperience') private readonly mentorExperienceModel: Model<MentorScholarshipExperience>,
		@InjectModel('Property') private readonly propertyModel: Model<any>,
		private readonly memberService: MemberService,
	) {}

	private profileFields(input: MentorProfileInput | MentorProfileUpdate) {
		return {
			homeCountry: input.homeCountry,
			biography: input.biography,
			expertise: input.expertise,
			languages: input.languages,
			availableForMentoring: input.availableForMentoring,
		};
	}

	private experienceFields(input: MentorScholarshipExperienceInput | MentorScholarshipExperienceUpdate) {
		this.validateExperienceYears(input);
		return {
			universityName: input.universityName,
			hostCountry: input.hostCountry,
			degreeLevel: input.degreeLevel,
			fieldOfStudy: input.fieldOfStudy,
			awardYear: input.awardYear,
			studyStartYear: input.studyStartYear,
			studyEndYear: input.studyEndYear,
			currentStatus: input.currentStatus,
			experienceTitle: input.experienceTitle,
			experienceSummary: input.experienceSummary,
			applicationTips: input.applicationTips,
			interviewTips: input.interviewTips,
			advice: input.advice,
			experienceImages: input.experienceImages,
		};
	}

	private async assertEligibleApplicant(memberId: ObjectId): Promise<void> {
		const member = await this.memberService.getMember(null as any, memberId);
		if (![MemberType.USER, MemberType.AGENT].includes(member.memberType) || member.memberStatus !== MemberStatus.ACTIVE) {
			throw new ForbiddenException(Message.NOT_ALLOWED_REQUEST);
		}
	}

	private async assertVerifiedMentor(memberId: ObjectId): Promise<MentorProfile> {
		const profile = await this.mentorProfileModel.findOne({
			memberId,
			verificationStatus: MentorVerificationStatus.VERIFIED,
			mentorStatus: MentorStatus.ACTIVE,
		}).exec();
		if (!profile) throw new ForbiddenException('A verified active mentor profile is required.');
		return profile;
	}

	public async startMentorOnboarding(memberId: ObjectId): Promise<MentorProfile> {
		await this.assertEligibleApplicant(memberId);
		const existing = await this.mentorProfileModel.findOne({ memberId }).exec();
		if (existing) return existing;
		try {
			return await this.mentorProfileModel.create({
				memberId,
				verificationStatus: MentorVerificationStatus.DRAFT,
				mentorStatus: MentorStatus.INACTIVE,
			});
		} catch (error: any) {
			if (error?.code === 11000) {
				const concurrent = await this.mentorProfileModel.findOne({ memberId }).exec();
				if (concurrent) return concurrent;
			}
			throw new BadRequestException(error?.message || Message.CREATE_FAILED);
		}
	}

	public async applyForMentor(memberId: ObjectId, input: MentorProfileInput): Promise<MentorProfile> {
		await this.assertEligibleApplicant(memberId);
		const existing = await this.mentorProfileModel.findOne({ memberId }).exec();
		if (existing) {
			if (existing.verificationStatus !== MentorVerificationStatus.DRAFT) {
				throw new ConflictException('A mentor profile already exists for this member.');
			}
			const submitted = await this.mentorProfileModel.findOneAndUpdate(
				{ memberId, verificationStatus: MentorVerificationStatus.DRAFT },
				{ $set: {
					...this.profileFields(input),
					verificationStatus: MentorVerificationStatus.PENDING,
					mentorStatus: MentorStatus.INACTIVE,
				} },
				{ new: true, runValidators: true },
			).exec();
			if (!submitted) throw new ConflictException('The mentor onboarding profile changed during submission.');
			return submitted;
		}
		try {
			return await this.mentorProfileModel.create({
				...this.profileFields(input),
				memberId,
				verificationStatus: MentorVerificationStatus.PENDING,
				mentorStatus: MentorStatus.INACTIVE,
			});
		} catch (error: any) {
			if (error?.code === 11000) throw new ConflictException('A mentor profile already exists for this member.');
			throw new BadRequestException(error?.message || Message.CREATE_FAILED);
		}
	}

	public async getMyMentorProfile(memberId: ObjectId): Promise<MentorProfile> {
		const result = await this.mentorProfileModel.findOne({ memberId }).exec();
		if (!result) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
		return result;
	}

	public async updateMyMentorProfile(memberId: ObjectId, input: MentorProfileUpdate): Promise<MentorProfile> {
		await this.assertEligibleApplicant(memberId);
		const result = await this.mentorProfileModel.findOneAndUpdate(
			{ memberId, verificationStatus: { $in: [MentorVerificationStatus.DRAFT, MentorVerificationStatus.PENDING, MentorVerificationStatus.REJECTED, MentorVerificationStatus.VERIFIED] } },
			{ $set: {
				...this.profileFields(input),
				verificationStatus: MentorVerificationStatus.PENDING,
				mentorStatus: MentorStatus.INACTIVE,
				reviewedByMemberId: null,
				reviewedAt: null,
				rejectionReason: null,
			} },
			{ new: true, runValidators: true },
		).exec();
		if (!result) throw new ForbiddenException('This mentor profile cannot be updated.');
		return result;
	}

	public async getMentorApplicationsByAdmin(input: MentorApplicationsInquiry): Promise<MentorProfiles> {
		if (input.verificationStatus === MentorVerificationStatus.DRAFT) {
			throw new BadRequestException('Draft mentor onboarding profiles are not submitted applications.');
		}
		const match = input.verificationStatus
			? { verificationStatus: input.verificationStatus }
			: { verificationStatus: { $ne: MentorVerificationStatus.DRAFT } };
		const result = await this.mentorProfileModel.aggregate([
			{ $match: match }, { $sort: { createdAt: -1 } },
			{ $facet: { list: [{ $skip: (input.page - 1) * input.limit }, { $limit: input.limit }], metaCounter: [{ $count: 'total' }] } },
		]).exec();
		return result[0] ?? { list: [], metaCounter: [] };
	}

	public async reviewMentorApplicationByAdmin(reviewerId: ObjectId, input: MentorApplicationReviewInput): Promise<MentorProfile> {
		const current: any = await this.mentorProfileModel.findById(input.profileId).lean().exec();
		if (!current) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
		if ([MentorReviewAction.APPROVE, MentorReviewAction.REJECT].includes(input.action) && current.verificationStatus !== MentorVerificationStatus.PENDING) {
			throw new BadRequestException('Only submitted pending mentor applications can be approved or rejected.');
		}
		this.validateReview(current.verificationStatus, input.action, input.reason, 'mentor application');
		const verificationStatus = this.reviewStatus(input.action);
		const mentorStatus = verificationStatus === MentorVerificationStatus.VERIFIED ? MentorStatus.ACTIVE : MentorStatus.INACTIVE;
		const result = await this.mentorProfileModel.findOneAndUpdate(
			{ _id: input.profileId, verificationStatus: current.verificationStatus },
			{ $set: {
				verificationStatus,
				mentorStatus,
				reviewedByMemberId: reviewerId,
				reviewedAt: new Date(),
				rejectionReason: input.action === MentorReviewAction.REJECT ? input.reason!.trim() : null,
			} },
			{ new: true, runValidators: true },
		).exec();
		if (!result) throw new ConflictException('The mentor application changed during review.');
		if (verificationStatus === MentorVerificationStatus.SUSPENDED) {
			await this.mentorExperienceModel.updateMany(
				{ memberId: result.memberId, verificationStatus: MentorVerificationStatus.VERIFIED },
				{ $set: { verificationStatus: MentorVerificationStatus.SUSPENDED, reviewedByMemberId: reviewerId, reviewedAt: new Date() } },
			).exec();
		}
		return result;
	}

	public async createMentorScholarshipExperience(memberId: ObjectId, input: MentorScholarshipExperienceInput): Promise<MentorScholarshipExperience> {
		await this.assertVerifiedMentor(memberId);
		const scholarship = await this.propertyModel.findOne({
			_id: input.scholarshipId,
			publicationStatus: { $in: [ScholarshipStatus.PUBLISHED, ScholarshipStatus.CLOSED] },
		}).select('_id').lean().exec();
		if (!scholarship) throw new BadRequestException('The selected official scholarship does not exist or is not public.');
		try {
			return await this.mentorExperienceModel.create({
				...this.experienceFields(input),
				memberId,
				scholarshipId: input.scholarshipId,
				verificationStatus: MentorVerificationStatus.VERIFIED,
			});
		} catch (error: any) {
			if (error?.code === 11000) throw new ConflictException('An experience for this scholarship already exists.');
			throw new BadRequestException(error?.message || Message.CREATE_FAILED);
		}
	}

	public async updateMentorScholarshipExperience(memberId: ObjectId, input: MentorScholarshipExperienceUpdate): Promise<MentorScholarshipExperience> {
		await this.assertVerifiedMentor(memberId);
		const result = await this.mentorExperienceModel.findOneAndUpdate(
			{ _id: input.experienceId, memberId, deletedAt: { $exists: false }, verificationStatus: { $in: [MentorVerificationStatus.PENDING, MentorVerificationStatus.REJECTED, MentorVerificationStatus.VERIFIED] } },
			{ $set: {
				...this.experienceFields(input),
				verificationStatus: MentorVerificationStatus.VERIFIED,
				reviewedByMemberId: null,
				reviewedAt: null,
				rejectionReason: null,
			} },
			{ new: true, runValidators: true },
		).exec();
		if (!result) throw new ForbiddenException('Only your reviewable mentor experience can be updated.');
		return result;
	}

	public async getMyMentorScholarshipExperiences(memberId: ObjectId, input: MentorExperiencesInquiry): Promise<MentorScholarshipExperiences> {
		await this.assertVerifiedMentor(memberId);
		return this.aggregateExperiences({ memberId, deletedAt: { $exists: false }, ...(input.verificationStatus && { verificationStatus: input.verificationStatus }) }, input.page, input.limit);
	}

	public async removeMentorScholarshipExperience(memberId: ObjectId, experienceId: ObjectId): Promise<MentorScholarshipExperience> {
		await this.assertVerifiedMentor(memberId);
		const result = await this.mentorExperienceModel.findOneAndUpdate(
			{ _id: experienceId, memberId, deletedAt: { $exists: false } },
			{ $set: { deletedAt: new Date() } },
			{ new: true },
		).exec();
		if (!result) throw new ForbiddenException('Only your active mentor experience can be removed.');
		return result;
	}

	public async getMentorScholarshipExperience(experienceId: ObjectId): Promise<PublicMentorExperience> {
		const result = await this.aggregatePublicExperienceList({ _id: experienceId }, 1, 1);
		const experience = result.list[0];
		if (!experience) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
		return experience;
	}

	public async getMentors(input: MentorProfilesInquiry): Promise<PublicMentorProfiles> {
		const result = await this.mentorProfileModel.aggregate([
			{ $match: { verificationStatus: MentorVerificationStatus.VERIFIED, mentorStatus: MentorStatus.ACTIVE } },
			{ $sort: { createdAt: -1 } },
			{ $lookup: { from: 'members', localField: 'memberId', foreignField: '_id', as: 'member' } },
			{ $unwind: '$member' },
			{ $match: { 'member.memberStatus': MemberStatus.ACTIVE } },
			{ $project: {
				memberId: 1, homeCountry: 1, biography: 1, expertise: 1, languages: 1, availableForMentoring: 1, createdAt: 1, updatedAt: 1,
				member: { _id: '$member._id', memberNick: '$member.memberNick', memberFullName: '$member.memberFullName', memberImage: '$member.memberImage' },
			} },
			{ $facet: { list: [{ $skip: (input.page - 1) * input.limit }, { $limit: input.limit }], metaCounter: [{ $count: 'total' }] } },
		]).exec();
		return result[0] ?? { list: [], metaCounter: [] };
	}

	public async getMentorDetail(memberId: ObjectId): Promise<PublicMentorDetail> {
		const profiles = await this.mentorProfileModel.aggregate([
			{ $match: { memberId, verificationStatus: MentorVerificationStatus.VERIFIED, mentorStatus: MentorStatus.ACTIVE } },
			{ $lookup: { from: 'members', localField: 'memberId', foreignField: '_id', as: 'member' } },
			{ $unwind: '$member' },
			{ $match: { 'member.memberStatus': MemberStatus.ACTIVE } },
			{ $project: {
				memberId: 1, homeCountry: 1, biography: 1, expertise: 1, languages: 1, availableForMentoring: 1, createdAt: 1, updatedAt: 1,
				member: { _id: '$member._id', memberNick: '$member.memberNick', memberFullName: '$member.memberFullName', memberImage: '$member.memberImage' },
			} },
		]).exec();
		if (!profiles[0]) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
		const experiences = await this.aggregatePublicExperienceList({ memberId }, 1, 100);
		return { ...profiles[0], experiences: experiences.list };
	}

	public async getMentorExperiencesByScholarship(input: MentorExperiencesByScholarshipInput): Promise<PublicMentorExperienceList> {
		return this.aggregatePublicExperienceList({ scholarshipId: input.scholarshipId }, input.page, input.limit);
	}

	public async getMentorExperiencesByAdmin(input: MentorExperiencesInquiry): Promise<MentorScholarshipExperiences> {
		return this.aggregateExperiences({ deletedAt: { $exists: false }, ...(input.verificationStatus && { verificationStatus: input.verificationStatus }) }, input.page, input.limit);
	}

	public async reviewMentorExperienceByAdmin(reviewerId: ObjectId, input: MentorExperienceReviewInput): Promise<MentorScholarshipExperience> {
		const current: any = await this.mentorExperienceModel.findOne({ _id: input.experienceId, deletedAt: { $exists: false } }).lean().exec();
		if (!current) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
		this.validateReview(current.verificationStatus, input.action, input.reason, 'mentor experience');
		const verificationStatus = this.reviewStatus(input.action);
		const result = await this.mentorExperienceModel.findOneAndUpdate(
			{ _id: input.experienceId, deletedAt: { $exists: false }, verificationStatus: current.verificationStatus },
			{ $set: {
				verificationStatus,
				reviewedByMemberId: reviewerId,
				reviewedAt: new Date(),
				rejectionReason: input.action === MentorReviewAction.REJECT ? input.reason!.trim() : null,
			} },
			{ new: true, runValidators: true },
		).exec();
		if (!result) throw new ConflictException('The mentor experience changed during review.');
		return result;
	}

	private async aggregateExperiences(match: Record<string, unknown>, page: number, limit: number): Promise<MentorScholarshipExperiences> {
		const result = await this.mentorExperienceModel.aggregate([
			{ $match: match }, { $sort: { createdAt: -1 } },
			{ $facet: { list: [
				{ $skip: (page - 1) * limit }, { $limit: limit },
				{ $lookup: { from: 'properties', localField: 'scholarshipId', foreignField: '_id', as: 'scholarship' } },
				{ $unwind: { path: '$scholarship', preserveNullAndEmptyArrays: true } },
			], metaCounter: [{ $count: 'total' }] } },
		]).exec();
		return result[0] ?? { list: [], metaCounter: [] };
	}

	private async aggregatePublicExperienceList(match: Record<string, unknown>, page: number, limit: number): Promise<PublicMentorExperienceList> {
		const publicMatch = { ...match, deletedAt: { $exists: false }, verificationStatus: MentorVerificationStatus.VERIFIED };
		const result = await this.mentorExperienceModel.aggregate([
			{ $match: publicMatch }, { $sort: { createdAt: -1 } },
			{ $lookup: { from: 'properties', localField: 'scholarshipId', foreignField: '_id', as: 'scholarship' } },
			{ $unwind: '$scholarship' },
			{ $match: { 'scholarship.publicationStatus': { $in: [ScholarshipStatus.PUBLISHED, ScholarshipStatus.CLOSED] } } },
			{ $project: {
				memberId: 1, scholarshipId: 1, universityName: 1, hostCountry: 1, degreeLevel: 1, fieldOfStudy: 1,
				awardYear: 1, studyStartYear: 1, studyEndYear: 1, currentStatus: 1, experienceTitle: 1, experienceSummary: 1,
				applicationTips: 1, interviewTips: 1, advice: 1, experienceImages: 1, createdAt: 1, updatedAt: 1,
				scholarship: { _id: '$scholarship._id', scholarshipTitle: '$scholarship.scholarshipTitle', providerName: '$scholarship.providerName', hostCountry: '$scholarship.hostCountry', scholarshipLogo: '$scholarship.scholarshipLogo', scholarshipCoverImage: '$scholarship.scholarshipCoverImage', scholarshipImages: '$scholarship.scholarshipImages', publicationStatus: '$scholarship.publicationStatus' },
			} },
			{ $facet: { list: [{ $skip: (page - 1) * limit }, { $limit: limit }], metaCounter: [{ $count: 'total' }] } },
		]).exec();
		return result[0] ?? { list: [], metaCounter: [] };
	}

	private validateExperienceYears(input: MentorScholarshipExperienceInput | MentorScholarshipExperienceUpdate): void {
		const { studyStartYear, studyEndYear, currentStatus } = input;
		if (studyStartYear && studyEndYear && studyStartYear > studyEndYear) throw new BadRequestException('Study start year cannot be after study end year.');
		if (currentStatus === 'AWARDED_NOT_STARTED' && studyEndYear) throw new BadRequestException('An awarded-not-started experience cannot have a study end year.');
		if (currentStatus === 'CURRENTLY_STUDYING' && !studyStartYear) throw new BadRequestException('A currently studying experience requires a study start year.');
		if (currentStatus === 'GRADUATED' && (!studyStartYear || !studyEndYear)) throw new BadRequestException('A graduated experience requires study start and end years.');
	}

	private validateReview(from: MentorVerificationStatus, action: MentorReviewAction, reason: string | undefined, target: string): void {
		if (action === MentorReviewAction.REJECT && !reason?.trim()) throw new BadRequestException(`A rejection reason is required for this ${target}.`);
		if ([MentorReviewAction.APPROVE, MentorReviewAction.REJECT].includes(action) && ![MentorVerificationStatus.PENDING, MentorVerificationStatus.REJECTED].includes(from)) {
			throw new BadRequestException(`Only pending or rejected ${target}s can be approved or rejected.`);
		}
		if (action === MentorReviewAction.SUSPEND && from !== MentorVerificationStatus.VERIFIED) {
			throw new BadRequestException(`Only a verified ${target} can be suspended.`);
		}
	}

	private reviewStatus(action: MentorReviewAction): MentorVerificationStatus {
		return action === MentorReviewAction.APPROVE
			? MentorVerificationStatus.VERIFIED
			: action === MentorReviewAction.REJECT ? MentorVerificationStatus.REJECTED : MentorVerificationStatus.SUSPENDED;
	}
}
