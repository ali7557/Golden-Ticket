import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ProviderProfileService } from './provider-profile.service';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { ProviderOrganizationType, ProviderReviewAction, ProviderVerificationStatus } from '../../libs/enums/provider-profile.enum';
import { ProviderApplicationInput } from '../../libs/dto/provider-profile/provider-profile.input';
import { validate } from 'class-validator';

describe('ProviderProfileService', () => {
	const memberId = '507f1f77bcf86cd799439011' as any;
	const otherMemberId = '507f191e810c19729de860ea' as any;
	const reviewerId = '507f1f77bcf86cd799439012' as any;
	const profileId = '507f1f77bcf86cd799439013' as any;
	const providerProfileModel = {
		create: jest.fn(),
		findOne: jest.fn(),
		findOneAndUpdate: jest.fn(),
		findById: jest.fn(),
		findByIdAndUpdate: jest.fn(),
		aggregate: jest.fn(),
	};
	const memberService = {
		getMember: jest.fn(),
		updateMemberByAdmin: jest.fn(),
	};
	const service = new ProviderProfileService(providerProfileModel as any, memberService as any);
	const application = {
		organizationName: 'Global Scholarship Foundation',
		organizationType: ProviderOrganizationType.FOUNDATION,
		officialWebsite: 'https://scholarships.example.org',
		country: 'KR',
		officialEmail: 'official@example.org',
		verificationDocuments: ['uploads/provider-verification/proof.pdf'],
	};

	beforeEach(() => {
		jest.clearAllMocks();
		memberService.getMember.mockResolvedValue({ _id: memberId, memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE });
	});

	it('allows a USER to submit a pending provider application', async () => {
		providerProfileModel.create.mockImplementation(async (data) => ({ _id: profileId, ...data }));

		const result = await service.applyForProvider(memberId, application);

		expect(providerProfileModel.create).toHaveBeenCalledWith(expect.objectContaining({
			memberId,
			verificationStatus: ProviderVerificationStatus.PENDING,
		}));
		expect(result.verificationStatus).toBe(ProviderVerificationStatus.PENDING);
	});

	it('accepts all optional organization identity fields', async () => {
		providerProfileModel.create.mockImplementation(async (data) => ({ _id: profileId, ...data }));
		const extendedApplication = {
			...application,
			organizationDescription: 'A global organization supporting international students.',
			contactPersonName: 'Jane Partner',
			contactPersonTitle: 'Scholarship Director',
			contactPhone: '+82 2 1234 5678',
			organizationLogo: 'uploads/provider-logo/550e8400-e29b-41d4-a716-446655440000.png',
		};

		await service.applyForProvider(memberId, extendedApplication);

		expect(providerProfileModel.create).toHaveBeenCalledWith(expect.objectContaining(extendedApplication));
	});

	it('keeps every new organization field optional', async () => {
		const input = Object.assign(new ProviderApplicationInput(), application);

		expect(await validate(input)).toEqual([]);
	});

	it('keeps verification documents required', async () => {
		const { verificationDocuments: _verificationDocuments, ...withoutDocuments } = application;
		const input = Object.assign(new ProviderApplicationInput(), withoutDocuments);

		expect(await validate(input)).not.toEqual([]);
	});

	it('rejects a duplicate provider application', async () => {
		providerProfileModel.create.mockRejectedValue({ code: 11000 });

		await expect(service.applyForProvider(memberId, application)).rejects.toBeInstanceOf(ConflictException);
	});

	it('does not allow an applicant to set VERIFIED or review metadata', async () => {
		providerProfileModel.create.mockImplementation(async (data) => data);

		await service.applyForProvider(memberId, {
			...application,
			verificationStatus: ProviderVerificationStatus.VERIFIED,
			reviewedByMemberId: reviewerId,
		} as any);

		expect(providerProfileModel.create).toHaveBeenCalledWith(expect.objectContaining({ verificationStatus: ProviderVerificationStatus.PENDING }));
		expect(providerProfileModel.create.mock.calls[0][0]).not.toHaveProperty('reviewedByMemberId');
	});

	it('cannot update another member application or change ownership', async () => {
		providerProfileModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

		await expect(service.updateMyProviderApplication(memberId, { ...application, memberId: otherMemberId } as any))
			.rejects.toBeInstanceOf(ForbiddenException);
		expect(providerProfileModel.findOneAndUpdate.mock.calls[0][0]).toEqual({
			memberId,
			verificationStatus: { $in: [ProviderVerificationStatus.PENDING, ProviderVerificationStatus.REJECTED] },
		});
		expect(providerProfileModel.findOneAndUpdate.mock.calls[0][1].$set).not.toHaveProperty('memberId');
	});

	it('allows an ADMIN review to approve and promote USER to AGENT', async () => {
		const current = { _id: profileId, memberId, verificationStatus: ProviderVerificationStatus.PENDING };
		providerProfileModel.findById.mockReturnValue({ lean: () => ({ exec: jest.fn().mockResolvedValue(current) }) });
		providerProfileModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue({ ...current, verificationStatus: ProviderVerificationStatus.VERIFIED }) });
		memberService.updateMemberByAdmin.mockResolvedValue({ _id: memberId, memberType: MemberType.AGENT });

		const result = await service.reviewProviderApplicationByAdmin(reviewerId, { profileId, action: ProviderReviewAction.APPROVE });

		expect(result.verificationStatus).toBe(ProviderVerificationStatus.VERIFIED);
		expect(memberService.updateMemberByAdmin).toHaveBeenCalledWith({ _id: memberId, memberType: MemberType.AGENT });
	});

	it('allows ADMIN to reject only with a reason', async () => {
		const current = { _id: profileId, memberId, verificationStatus: ProviderVerificationStatus.PENDING };
		providerProfileModel.findById.mockReturnValue({ lean: () => ({ exec: jest.fn().mockResolvedValue(current) }) });
		providerProfileModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue({ ...current, verificationStatus: ProviderVerificationStatus.REJECTED, rejectionReason: 'Invalid proof' }) });

		const result = await service.reviewProviderApplicationByAdmin(reviewerId, {
			profileId,
			action: ProviderReviewAction.REJECT,
			reason: 'Invalid proof',
		});

		expect(result.verificationStatus).toBe(ProviderVerificationStatus.REJECTED);
		expect(providerProfileModel.findOneAndUpdate.mock.calls[0][1].$set.rejectionReason).toBe('Invalid proof');
	});

	it('keeps suspension behavior and demotes the verified provider to USER', async () => {
		const current = { _id: profileId, memberId, verificationStatus: ProviderVerificationStatus.VERIFIED };
		providerProfileModel.findById.mockReturnValue({ lean: () => ({ exec: jest.fn().mockResolvedValue(current) }) });
		providerProfileModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue({ ...current, verificationStatus: ProviderVerificationStatus.SUSPENDED }) });
		memberService.updateMemberByAdmin.mockResolvedValue({ _id: memberId, memberType: MemberType.USER });

		await service.reviewProviderApplicationByAdmin(reviewerId, { profileId, action: ProviderReviewAction.SUSPEND });

		expect(memberService.updateMemberByAdmin).toHaveBeenCalledWith({ _id: memberId, memberType: MemberType.USER });
	});

	it('allows a rejected USER to revise and resubmit as PENDING', async () => {
		const revised = { ...application, organizationName: 'Revised Foundation' };
		providerProfileModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue({ memberId, ...revised, verificationStatus: ProviderVerificationStatus.PENDING }) });

		const result = await service.updateMyProviderApplication(memberId, revised);

		expect(result.verificationStatus).toBe(ProviderVerificationStatus.PENDING);
		expect(providerProfileModel.findOneAndUpdate.mock.calls[0][1].$set).toEqual(expect.objectContaining({
			organizationName: 'Revised Foundation',
			verificationStatus: ProviderVerificationStatus.PENDING,
			rejectionReason: null,
		}));
	});

	it.each([MemberType.AGENT, MemberType.ADMIN])('rejects %s accounts from creating provider applications', async (memberType) => {
		memberService.getMember.mockResolvedValue({ _id: memberId, memberType, memberStatus: MemberStatus.ACTIVE });

		await expect(service.applyForProvider(memberId, application)).rejects.toBeInstanceOf(ForbiddenException);
		expect(providerProfileModel.create).not.toHaveBeenCalled();
	});

	it.each([
		['uploads/provider-verification/proof.pdf'],
		['uploads/provider-verification/proof.png'],
		['uploads/provider-verification/proof.jpg'],
		['uploads/provider-verification/proof.jpeg'],
	])('accepts controlled verification document path %s', async (verificationDocument) => {
		const input = Object.assign(new ProviderApplicationInput(), { ...application, verificationDocuments: [verificationDocument] });

		expect(await validate(input)).toEqual([]);
	});

	it.each([
		['uploads/provider-verification/proof.exe'],
		['uploads/provider-verification/proof.svg'],
		['uploads/other/proof.pdf'],
		['../provider-verification/proof.pdf'],
	])('rejects invalid verification document path %s', async (verificationDocument) => {
		const input = Object.assign(new ProviderApplicationInput(), { ...application, verificationDocuments: [verificationDocument] });

		expect(await validate(input)).not.toEqual([]);
	});

	it('rejects an organization logo outside the controlled provider-logo path', async () => {
		const input = Object.assign(new ProviderApplicationInput(), { ...application, organizationLogo: 'uploads/member/logo.png' });

		expect(await validate(input)).not.toEqual([]);
	});
});
