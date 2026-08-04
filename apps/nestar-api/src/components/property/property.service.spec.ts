import { BadRequestException } from '@nestjs/common';
import { PropertyService } from './property.service';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { DegreeLevel, FundingCoverage, ScholarshipStatus, ScholarshipSubmissionAction, ScholarshipType } from '../../libs/enums/property.enum';

describe('PropertyService scholarship lifecycle', () => {
	const ownerId = '507f1f77bcf86cd799439011' as any;
	const memberService = {
		getMember: jest.fn().mockResolvedValue({ _id: ownerId, memberType: MemberType.AGENT, memberStatus: MemberStatus.ACTIVE }),
		memberStatsEditor: jest.fn().mockResolvedValue({}),
	};
	const propertyModel = { create: jest.fn() };
	const service = new PropertyService(propertyModel as any, memberService as any, {} as any, {} as any);
	const input: any = {
		memberId: ownerId,
		scholarshipTitle: 'Global Excellence Scholarship', providerName: 'Example University', hostCountry: 'KR',
		degreeLevels: [DegreeLevel.MASTERS], scholarshipType: ScholarshipType.UNIVERSITY,
		fundingCoverage: FundingCoverage.FULLY_FUNDED, fieldOfStudy: ['Engineering'],
		languageRequirement: 'IELTS 6.5', eligibleNationalities: ['ALL'],
		applicationDeadline: new Date(Date.now() + 86_400_000), officialApplicationUrl: 'https://example.edu/apply',
		description: 'A fully funded international scholarship opportunity.', scholarshipImages: ['uploads/property/example.jpg'],
	};

	beforeEach(() => jest.clearAllMocks());

	it('creates a draft and strips legacy real-estate fields', async () => {
		propertyModel.create.mockImplementation(async (data) => ({ ...data, memberId: ownerId }));
		await service.createProperty({ ...input, propertyPrice: 10 });
		expect(propertyModel.create).toHaveBeenCalledWith(expect.objectContaining({ publicationStatus: ScholarshipStatus.DRAFT }));
		expect(propertyModel.create.mock.calls[0][0]).not.toHaveProperty('propertyPrice');
	});

	it('creates a pending record only through the submit action', async () => {
		propertyModel.create.mockImplementation(async (data) => ({ ...data, memberId: ownerId }));
		await service.createProperty({ ...input, submissionAction: ScholarshipSubmissionAction.SUBMIT_FOR_REVIEW });
		expect(propertyModel.create).toHaveBeenCalledWith(expect.objectContaining({ publicationStatus: ScholarshipStatus.PENDING_REVIEW }));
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
