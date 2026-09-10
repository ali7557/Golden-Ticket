import { BadRequestException, ForbiddenException, InternalServerErrorException } from '@nestjs/common';
import { PropertyService } from './property.service';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { DegreeLevel, FundingCoverage, ScholarshipProgram, ScholarshipStatus, ScholarshipSubmissionAction, ScholarshipType } from '../../libs/enums/property.enum';

describe('PropertyService scholarship lifecycle', () => {
	const ownerId = '507f1f77bcf86cd799439011' as any;
	const propertyId = '507f1f77bcf86cd799439012' as any;
	const futureDeadline = new Date(Date.now() + 86_400_000);
	const memberService = {
		getMember: jest.fn(),
		memberStatsEditor: jest.fn(),
	};
	const providerProfileService = { assertVerifiedProvider: jest.fn() };
	const propertyModel = {
		create: jest.fn(),
		findOne: jest.fn(),
		findOneAndUpdate: jest.fn(),
	};
	const service = new PropertyService(propertyModel as any, memberService as any, {} as any, {} as any, providerProfileService as any);
	const input: any = {
		memberId: ownerId,
		scholarshipTitle: 'Global Excellence Scholarship', providerName: 'Example University', hostCountry: 'KR',
		degreeLevels: [DegreeLevel.MASTERS], scholarshipType: ScholarshipType.UNIVERSITY,
		fundingCoverage: FundingCoverage.FULLY_FUNDED, fieldOfStudy: ['Engineering'],
		languageRequirement: 'IELTS 6.5', eligibleNationalities: ['ALL'],
		applicationDeadline: futureDeadline, officialApplicationUrl: 'https://example.edu/apply',
		description: 'A fully funded international scholarship opportunity.', scholarshipImages: ['uploads/property/example.jpg'],
		scholarshipLogo: 'uploads/property/logo.png', scholarshipCoverImage: 'uploads/property/cover.jpg',
	};

	beforeEach(() => {
		jest.clearAllMocks();
		memberService.getMember.mockResolvedValue({ _id: ownerId, memberType: MemberType.AGENT, memberStatus: MemberStatus.ACTIVE });
		memberService.memberStatsEditor.mockResolvedValue({});
		providerProfileService.assertVerifiedProvider.mockResolvedValue(undefined);
	});

	function mockUpdate(currentStatus: ScholarshipStatus, overrides: Record<string, unknown> = {}) {
		const current = { _id: propertyId, memberId: ownerId, publicationStatus: currentStatus, applicationDeadline: futureDeadline, ...overrides };
		propertyModel.findOne.mockReturnValue({ lean: () => ({ exec: jest.fn().mockResolvedValue(current) }) });
		propertyModel.findOneAndUpdate.mockImplementation((_match, update) => ({
			exec: jest.fn().mockResolvedValue({ ...current, ...update.$set }),
		}));
		return current;
	}

	it('creates a draft and strips legacy real-estate fields', async () => {
		propertyModel.create.mockImplementation(async (data) => ({ ...data, memberId: ownerId }));
		await service.createProperty({ ...input, propertyPrice: 10 });
		expect(propertyModel.create).toHaveBeenCalledWith(expect.objectContaining({ publicationStatus: ScholarshipStatus.DRAFT }));
		expect(propertyModel.create.mock.calls[0][0]).not.toHaveProperty('propertyPrice');
	});

	it('allows a verified provider to create and publish directly', async () => {
		propertyModel.create.mockImplementation(async (data) => ({ ...data, memberId: ownerId }));
		await service.createProperty({ ...input, submissionAction: ScholarshipSubmissionAction.PUBLISH });
		expect(providerProfileService.assertVerifiedProvider).toHaveBeenCalledWith(ownerId);
		expect(propertyModel.create).toHaveBeenCalledWith(expect.objectContaining({ publicationStatus: ScholarshipStatus.PUBLISHED }));
	});

	it('persists separate scholarship logo and cover image fields on create', async () => {
		propertyModel.create.mockImplementation(async (data) => ({ ...data, memberId: ownerId }));
		await service.createProperty(input);
		expect(propertyModel.create).toHaveBeenCalledWith(expect.objectContaining({
			scholarshipLogo: input.scholarshipLogo,
			scholarshipCoverImage: input.scholarshipCoverImage,
			scholarshipImages: input.scholarshipImages,
		}));
	});

	it('publishes a draft directly', async () => {
		mockUpdate(ScholarshipStatus.DRAFT);
		const result = await service.updateProperty(ownerId, { _id: propertyId, submissionAction: ScholarshipSubmissionAction.PUBLISH } as any);
		expect(result.publicationStatus).toBe(ScholarshipStatus.PUBLISHED);
	});

	it('keeps a published scholarship published when edited', async () => {
		mockUpdate(ScholarshipStatus.PUBLISHED);
		const result = await service.updateProperty(ownerId, { _id: propertyId, scholarshipTitle: 'Updated scholarship' } as any);
		expect(result.publicationStatus).toBe(ScholarshipStatus.PUBLISHED);
	});

	it('persists separate scholarship logo and cover image fields on update', async () => {
		mockUpdate(ScholarshipStatus.ARCHIVED);
		await service.updateProperty(ownerId, {
			_id: propertyId,
			scholarshipLogo: 'uploads/property/new-logo.png',
			scholarshipCoverImage: 'uploads/property/new-cover.jpg',
		} as any);
		expect(propertyModel.findOneAndUpdate.mock.calls[0][1].$set).toEqual(expect.objectContaining({
			scholarshipLogo: 'uploads/property/new-logo.png',
			scholarshipCoverImage: 'uploads/property/new-cover.jpg',
			publicationStatus: ScholarshipStatus.ARCHIVED,
		}));
	});

	it('archives a published scholarship', async () => {
		mockUpdate(ScholarshipStatus.PUBLISHED);
		const result = await service.updateProperty(ownerId, { _id: propertyId, submissionAction: ScholarshipSubmissionAction.ARCHIVE } as any);
		expect(result.publicationStatus).toBe(ScholarshipStatus.ARCHIVED);
	});

	it('keeps an archived scholarship archived when edited and ignores legacy fields', async () => {
		mockUpdate(ScholarshipStatus.ARCHIVED);
		const result = await service.updateProperty(ownerId, { _id: propertyId, scholarshipTitle: 'Archived edit', propertyTitle: 'legacy' } as any);
		expect(result.publicationStatus).toBe(ScholarshipStatus.ARCHIVED);
		expect(propertyModel.findOneAndUpdate.mock.calls[0][1].$set).not.toHaveProperty('propertyTitle');
	});

	it('restores an archived scholarship directly to published', async () => {
		mockUpdate(ScholarshipStatus.ARCHIVED);
		const result = await service.updateProperty(ownerId, { _id: propertyId, submissionAction: ScholarshipSubmissionAction.PUBLISH } as any);
		expect(providerProfileService.assertVerifiedProvider).toHaveBeenCalledWith(ownerId);
		expect(result.publicationStatus).toBe(ScholarshipStatus.PUBLISHED);
	});

	it.each(['unverified', 'suspended'])('blocks publish/restore for an %s provider', async (_state) => {
		mockUpdate(ScholarshipStatus.ARCHIVED);
		providerProfileService.assertVerifiedProvider.mockRejectedValueOnce(new ForbiddenException());
		await expect(service.updateProperty(ownerId, { _id: propertyId, submissionAction: ScholarshipSubmissionAction.PUBLISH } as any))
			.rejects.toBeInstanceOf(ForbiddenException);
		expect(propertyModel.findOneAndUpdate).not.toHaveBeenCalled();
	});

	it('denies a cross-owner update', async () => {
		propertyModel.findOne.mockReturnValue({ lean: () => ({ exec: jest.fn().mockResolvedValue(null) }) });
		await expect(service.updateProperty(ownerId, { _id: propertyId, scholarshipTitle: 'Hijack' } as any))
			.rejects.toBeInstanceOf(InternalServerErrorException);
		expect(propertyModel.findOneAndUpdate).not.toHaveBeenCalled();
	});

	it('builds the public programme filter without changing other filters', () => {
		const match: any = {};
		(service as any).shapePublicMatch(match, { search: { scholarshipPrograms: [ScholarshipProgram.GKS, ScholarshipProgram.MEXT], hostCountries: ['KR'] } });
		expect(match).toEqual({ hostCountry: { $in: ['KR'] }, scholarshipProgram: { $in: [ScholarshipProgram.GKS, ScholarshipProgram.MEXT] } });
	});

	it('rejects a past deadline', async () => {
		await expect(service.createProperty({ ...input, applicationDeadline: new Date(0) })).rejects.toBeInstanceOf(BadRequestException);
		expect(propertyModel.create).not.toHaveBeenCalled();
	});

	it('rejects non-agent creation even if a caller bypasses the resolver guard', async () => {
		memberService.getMember.mockResolvedValueOnce({ memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE });
		await expect(service.createProperty(input)).rejects.toThrow();
		expect(propertyModel.create).not.toHaveBeenCalled();
	});
});
