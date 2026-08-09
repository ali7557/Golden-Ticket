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
import { MentorExperienceReviewInput, MentorExperiencesByScholarshipInput, MentorExperiencesInquiry, MentorScholarshipExperienceInput, MentorScholarshipExperienceUpdate } from '../../libs/dto/mentor/mentor-experience.input';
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
			biography: input.biography,
			expertise: input.expertise,
			languages: input.languages,
			availableForMentoring: input.availableForMentoring,
		};
	}

	private experienceFields(input: MentorScholarshipExperienceInput | MentorScholarshipExperienceUpdate) {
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
				verificationStatus: MentorVerificationStatus.PENDING,
			});
		} catch (error: any) {
			if (error?.code === 11000) throw new ConflictException('An experience for this scholarship already exists.');
			throw new BadRequestException(error?.message || Message.CREATE_FAILED);
		}
	}

	public async updateMentorScholarshipExperience(memberId: ObjectId, input: MentorScholarshipExperienceUpdate): Promise<MentorScholarshipExperience> {
		await this.assertVerifiedMentor(memberId);
		const result = await this.mentorExperienceModel.findOneAndUpdate(
			{ _id: input.experienceId, memberId, verificationStatus: { $in: [MentorVerificationStatus.PENDING, MentorVerificationStatus.REJECTED, MentorVerificationStatus.VERIFIED] } },
			{ $set: {
				...this.experienceFields(input),
				verificationStatus: MentorVerificationStatus.PENDING,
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
		return this.aggregateExperiences({ memberId, ...(input.verificationStatus && { verificationStatus: input.verificationStatus }) }, input.page, input.limit);
	}

	public async getMentorScholarshipExperience(experienceId: ObjectId): Promise<MentorScholarshipExperience> {
		const result = await this.mentorExperienceModel.findOne({ _id: experienceId, verificationStatus: MentorVerificationStatus.VERIFIED }).exec();
		if (!result) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
		return result;
	}

	public async getMentorExperiencesByScholarship(input: MentorExperiencesByScholarshipInput): Promise<MentorScholarshipExperiences> {
		return this.aggregateExperiences({ scholarshipId: input.scholarshipId, verificationStatus: MentorVerificationStatus.VERIFIED }, input.page, input.limit);
	}

	public async getMentorExperiencesByAdmin(input: MentorExperiencesInquiry): Promise<MentorScholarshipExperiences> {
		return this.aggregateExperiences(input.verificationStatus ? { verificationStatus: input.verificationStatus } : {}, input.page, input.limit);
	}

	public async reviewMentorExperienceByAdmin(reviewerId: ObjectId, input: MentorExperienceReviewInput): Promise<MentorScholarshipExperience> {
		const current: any = await this.mentorExperienceModel.findById(input.experienceId).lean().exec();
		if (!current) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
		this.validateReview(current.verificationStatus, input.action, input.reason, 'mentor experience');
		const verificationStatus = this.reviewStatus(input.action);
		const result = await this.mentorExperienceModel.findOneAndUpdate(
			{ _id: input.experienceId, verificationStatus: current.verificationStatus },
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
			{ $facet: { list: [{ $skip: (page - 1) * limit }, { $limit: limit }], metaCounter: [{ $count: 'total' }] } },
		]).exec();
		return result[0] ?? { list: [], metaCounter: [] };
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
