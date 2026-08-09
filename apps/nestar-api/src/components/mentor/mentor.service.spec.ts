import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { MentorService } from './mentor.service';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { DegreeLevel, ScholarshipStatus } from '../../libs/enums/property.enum';
import { MentorExperienceCurrentStatus, MentorReviewAction, MentorStatus, MentorVerificationStatus } from '../../libs/enums/mentor.enum';
import { validate } from 'class-validator';
import { MentorProfileInput } from '../../libs/dto/mentor/mentor-profile.input';

describe('MentorService', () => {
	const memberId = '507f1f77bcf86cd799439011' as any;
	const otherMemberId = '507f191e810c19729de860ea' as any;
	const reviewerId = '507f1f77bcf86cd799439012' as any;
	const profileId = '507f1f77bcf86cd799439013' as any;
	const scholarshipId = '507f1f77bcf86cd799439014' as any;
	const experienceId = '507f1f77bcf86cd799439015' as any;
	const mentorProfileModel = {
		create: jest.fn(), findOne: jest.fn(), findOneAndUpdate: jest.fn(), findById: jest.fn(), aggregate: jest.fn(),
	};
	const mentorExperienceModel = {
		create: jest.fn(), findOne: jest.fn(), findOneAndUpdate: jest.fn(), findById: jest.fn(), aggregate: jest.fn(), updateMany: jest.fn(),
	};
	const propertyModel = { findOne: jest.fn(), create: jest.fn() };
	const memberService = { getMember: jest.fn(), updateMemberByAdmin: jest.fn() };
	const service = new MentorService(mentorProfileModel as any, mentorExperienceModel as any, propertyModel as any, memberService as any);
	const profileInput = {
		biography: 'I help international students prepare strong scholarship applications.',
		expertise: ['Scholarship essays'],
		languages: ['English'],
		availableForMentoring: true,
	};
	const experienceInput = {
		scholarshipId,
		universityName: 'Example University',
		hostCountry: 'KR',
		degreeLevel: DegreeLevel.MASTERS,
		fieldOfStudy: 'Engineering',
		awardYear: 2025,
		studyStartYear: 2025,
		currentStatus: MentorExperienceCurrentStatus.CURRENT_STUDENT,
		experienceTitle: 'My scholarship journey',
		experienceSummary: 'A detailed account of preparing and applying for this scholarship.',
		experienceImages: ['uploads/mentor-experience/example.jpg'],
	};

	beforeEach(() => {
		jest.clearAllMocks();
		memberService.getMember.mockResolvedValue({ _id: memberId, memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE });
		mentorProfileModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
	});

	function mockVerifiedMentor() {
		mentorProfileModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({
			_id: profileId,
			memberId,
			verificationStatus: MentorVerificationStatus.VERIFIED,
			mentorStatus: MentorStatus.ACTIVE,
		}) });
	}

	it('allows a USER to apply without changing MemberType', async () => {
		mentorProfileModel.create.mockImplementation(async (data) => ({ _id: profileId, ...data }));

		const result = await service.applyForMentor(memberId, profileInput);

		expect(result.verificationStatus).toBe(MentorVerificationStatus.PENDING);
		expect(result.mentorStatus).toBe(MentorStatus.INACTIVE);
		expect(memberService.updateMemberByAdmin).not.toHaveBeenCalled();
	});

	it('allows a USER to start mentor onboarding as DRAFT and INACTIVE without changing MemberType', async () => {
		mentorProfileModel.create.mockImplementation(async (data) => ({ _id: profileId, ...data }));

		const result = await service.startMentorOnboarding(memberId);

		expect(result).toEqual(expect.objectContaining({
			memberId,
			verificationStatus: MentorVerificationStatus.DRAFT,
			mentorStatus: MentorStatus.INACTIVE,
		}));
		expect(mentorProfileModel.create.mock.calls[0][0]).not.toHaveProperty('biography');
		expect(memberService.updateMemberByAdmin).not.toHaveBeenCalled();
	});

	it('returns an existing mentor profile when onboarding is started again', async () => {
		const existing = { _id: profileId, memberId, verificationStatus: MentorVerificationStatus.DRAFT, mentorStatus: MentorStatus.INACTIVE };
		mentorProfileModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(existing) });

		const result = await service.startMentorOnboarding(memberId);

		expect(result).toBe(existing);
		expect(mentorProfileModel.create).not.toHaveBeenCalled();
	});

	it('submits a completed DRAFT mentor profile as PENDING', async () => {
		const draft = { _id: profileId, memberId, verificationStatus: MentorVerificationStatus.DRAFT, mentorStatus: MentorStatus.INACTIVE };
		mentorProfileModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(draft) });
		mentorProfileModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue({
			...draft,
			...profileInput,
			verificationStatus: MentorVerificationStatus.PENDING,
		}) });

		const result = await service.applyForMentor(memberId, profileInput);

		expect(result.verificationStatus).toBe(MentorVerificationStatus.PENDING);
		expect(mentorProfileModel.findOneAndUpdate.mock.calls[0][0]).toEqual({
			memberId,
			verificationStatus: MentorVerificationStatus.DRAFT,
		});
	});

	it('keeps completed mentor application fields required', async () => {
		const incomplete = Object.assign(new MentorProfileInput(), {
			biography: 'short',
			expertise: [],
			languages: [],
		});

		const errors = await validate(incomplete);

		expect(errors.map((error) => error.property)).toEqual(expect.arrayContaining([
			'biography', 'expertise', 'languages', 'availableForMentoring',
		]));
	});

	it('rejects a duplicate mentor profile', async () => {
		mentorProfileModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({
			_id: profileId,
			memberId,
			verificationStatus: MentorVerificationStatus.PENDING,
		}) });

		await expect(service.applyForMentor(memberId, profileInput)).rejects.toBeInstanceOf(ConflictException);
	});

	it('does not allow an applicant to self-verify or set reviewer fields', async () => {
		mentorProfileModel.create.mockImplementation(async (data) => data);

		await service.applyForMentor(memberId, {
			...profileInput,
			verificationStatus: MentorVerificationStatus.VERIFIED,
			reviewedByMemberId: reviewerId,
		} as any);

		expect(mentorProfileModel.create).toHaveBeenCalledWith(expect.objectContaining({
			verificationStatus: MentorVerificationStatus.PENDING,
			mentorStatus: MentorStatus.INACTIVE,
		}));
		expect(mentorProfileModel.create.mock.calls[0][0]).not.toHaveProperty('reviewedByMemberId');
	});

	it('allows ADMIN to verify a mentor while the member remains USER', async () => {
		const current = { _id: profileId, memberId, verificationStatus: MentorVerificationStatus.PENDING };
		mentorProfileModel.findById.mockReturnValue({ lean: () => ({ exec: jest.fn().mockResolvedValue(current) }) });
		mentorProfileModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue({
			...current,
			verificationStatus: MentorVerificationStatus.VERIFIED,
			mentorStatus: MentorStatus.ACTIVE,
		}) });

		const result = await service.reviewMentorApplicationByAdmin(reviewerId, { profileId, action: MentorReviewAction.APPROVE });

		expect(result.verificationStatus).toBe(MentorVerificationStatus.VERIFIED);
		expect(memberService.updateMemberByAdmin).not.toHaveBeenCalled();
	});

	it('prevents an unverified USER from creating an experience', async () => {
		mentorProfileModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

		await expect(service.createMentorScholarshipExperience(memberId, experienceInput)).rejects.toBeInstanceOf(ForbiddenException);
		expect(mentorExperienceModel.create).not.toHaveBeenCalled();
	});

	it('prevents a DRAFT mentor profile from creating an experience', async () => {
		mentorProfileModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

		await expect(service.createMentorScholarshipExperience(memberId, experienceInput)).rejects.toBeInstanceOf(ForbiddenException);
		expect(mentorExperienceModel.create).not.toHaveBeenCalled();
	});

	it('allows a verified mentor to create an experience linked to an official scholarship only', async () => {
		mockVerifiedMentor();
		propertyModel.findOne.mockReturnValue({ select: () => ({ lean: () => ({ exec: jest.fn().mockResolvedValue({ _id: scholarshipId, publicationStatus: ScholarshipStatus.PUBLISHED }) }) }) });
		mentorExperienceModel.create.mockImplementation(async (data) => ({ _id: experienceId, ...data }));

		const result = await service.createMentorScholarshipExperience(memberId, experienceInput);

		expect(result).toEqual(expect.objectContaining({ memberId, scholarshipId, verificationStatus: MentorVerificationStatus.PENDING }));
		expect(propertyModel.create).not.toHaveBeenCalled();
	});

	it('rejects an experience when the official scholarship does not exist', async () => {
		mockVerifiedMentor();
		propertyModel.findOne.mockReturnValue({ select: () => ({ lean: () => ({ exec: jest.fn().mockResolvedValue(null) }) }) });

		await expect(service.createMentorScholarshipExperience(memberId, experienceInput)).rejects.toBeInstanceOf(BadRequestException);
		expect(mentorExperienceModel.create).not.toHaveBeenCalled();
	});

	it('does not let a mentor edit another mentor experience', async () => {
		mockVerifiedMentor();
		mentorExperienceModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

		await expect(service.updateMentorScholarshipExperience(memberId, {
			...experienceInput,
			experienceId,
		} as any)).rejects.toBeInstanceOf(ForbiddenException);
		expect(mentorExperienceModel.findOneAndUpdate.mock.calls[0][0]).toEqual(expect.objectContaining({ _id: experienceId, memberId }));
	});

	it('public scholarship mentor query filters to VERIFIED experiences', async () => {
		mentorExperienceModel.aggregate.mockReturnValue({ exec: jest.fn().mockResolvedValue([{ list: [], metaCounter: [] }]) });

		await service.getMentorExperiencesByScholarship({ scholarshipId, page: 1, limit: 10 });

		expect(mentorExperienceModel.aggregate.mock.calls[0][0][0]).toEqual({
			$match: { scholarshipId, verificationStatus: MentorVerificationStatus.VERIFIED },
		});
	});

	it('suspension disables mentor capability and public verified experiences', async () => {
		const current = { _id: profileId, memberId, verificationStatus: MentorVerificationStatus.VERIFIED };
		mentorProfileModel.findById.mockReturnValue({ lean: () => ({ exec: jest.fn().mockResolvedValue(current) }) });
		mentorProfileModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue({
			...current,
			verificationStatus: MentorVerificationStatus.SUSPENDED,
			mentorStatus: MentorStatus.INACTIVE,
		}) });
		mentorExperienceModel.updateMany.mockReturnValue({ exec: jest.fn().mockResolvedValue({ modifiedCount: 1 }) });

		await service.reviewMentorApplicationByAdmin(reviewerId, { profileId, action: MentorReviewAction.SUSPEND });

		expect(mentorExperienceModel.updateMany).toHaveBeenCalledWith(
			{ memberId, verificationStatus: MentorVerificationStatus.VERIFIED },
			expect.objectContaining({ $set: expect.objectContaining({ verificationStatus: MentorVerificationStatus.SUSPENDED }) }),
		);
	});

	it('keeps provider authority separate while allowing an AGENT to apply for mentor capability', async () => {
		memberService.getMember.mockResolvedValue({ _id: memberId, memberType: MemberType.AGENT, memberStatus: MemberStatus.ACTIVE });
		mentorProfileModel.create.mockImplementation(async (data) => ({ _id: profileId, ...data }));

		await service.applyForMentor(memberId, profileInput);

		expect(memberService.updateMemberByAdmin).not.toHaveBeenCalled();
	});

	it('allows an AGENT to start onboarding without changing provider authority', async () => {
		memberService.getMember.mockResolvedValue({ _id: memberId, memberType: MemberType.AGENT, memberStatus: MemberStatus.ACTIVE });
		mentorProfileModel.create.mockImplementation(async (data) => ({ _id: profileId, ...data }));

		await service.startMentorOnboarding(memberId);

		expect(memberService.updateMemberByAdmin).not.toHaveBeenCalled();
	});
});
