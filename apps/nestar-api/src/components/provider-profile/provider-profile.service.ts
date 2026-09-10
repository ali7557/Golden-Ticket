import { BadRequestException, ConflictException, ForbiddenException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { Message } from '../../libs/enums/common.enum';
import { ProviderReviewAction, ProviderVerificationStatus } from '../../libs/enums/provider-profile.enum';
import { ProviderProfile, ProviderProfilesAdmin } from '../../libs/dto/provider-profile/provider-profile';
import { ProviderApplicationInput, ProviderApplicationsInquiry, ProviderApplicationReviewInput, ProviderApplicationUpdate } from '../../libs/dto/provider-profile/provider-profile.input';
import { MemberService } from '../member/member.service';

@Injectable()
export class ProviderProfileService {
	constructor(
		@InjectModel('ProviderProfile') private readonly providerProfileModel: Model<ProviderProfile>,
		private readonly memberService: MemberService,
	) {}

	private applicationFields(input: ProviderApplicationInput | ProviderApplicationUpdate) {
		return {
			organizationName: input.organizationName,
			organizationType: input.organizationType,
			officialWebsite: input.officialWebsite,
			country: input.country,
			officialEmail: input.officialEmail,
			organizationDescription: input.organizationDescription,
			contactPersonName: input.contactPersonName,
			contactPersonTitle: input.contactPersonTitle,
			contactPhone: input.contactPhone,
			organizationLogo: input.organizationLogo,
			verificationDocuments: input.verificationDocuments,
		};
	}

	private async assertApplicant(memberId: ObjectId): Promise<void> {
		const member = await this.memberService.getMember(null as any, memberId);
		if (member.memberType !== MemberType.USER || member.memberStatus !== MemberStatus.ACTIVE) {
			throw new ForbiddenException(Message.NOT_ALLOWED_REQUEST);
		}
	}

	public async applyForProvider(memberId: ObjectId, input: ProviderApplicationInput): Promise<ProviderProfile> {
		await this.assertApplicant(memberId);
		try {
			return await this.providerProfileModel.create({
				...this.applicationFields(input),
				memberId,
				verificationStatus: ProviderVerificationStatus.PENDING,
			});
		} catch (error: any) {
			if (error?.code === 11000) throw new ConflictException('A provider application already exists for this member.');
			throw new BadRequestException(error?.message || Message.CREATE_FAILED);
		}
	}

	public async getMyProviderApplication(memberId: ObjectId): Promise<ProviderProfile> {
		const result = await this.providerProfileModel.findOne({ memberId }).exec();
		if (!result) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
		return result;
	}

	public async assertVerifiedProvider(memberId: ObjectId): Promise<void> {
		const provider = await this.providerProfileModel.findOne({ memberId, verificationStatus: ProviderVerificationStatus.VERIFIED }).select('_id').lean().exec();
		if (!provider) throw new ForbiddenException('A verified provider organization is required to publish scholarships.');
	}

	public async updateMyProviderApplication(memberId: ObjectId, input: ProviderApplicationUpdate): Promise<ProviderProfile> {
		await this.assertApplicant(memberId);
		const result = await this.providerProfileModel.findOneAndUpdate(
			{ memberId, verificationStatus: { $in: [ProviderVerificationStatus.PENDING, ProviderVerificationStatus.REJECTED] } },
			{ $set: { ...this.applicationFields(input), verificationStatus: ProviderVerificationStatus.PENDING, reviewedByMemberId: null, reviewedAt: null, rejectionReason: null } },
			{ new: true, runValidators: true },
		).exec();
		if (!result) throw new ForbiddenException('Only your pending or rejected provider application can be updated.');
		return result;
	}

	public async getProviderApplicationsByAdmin(input: ProviderApplicationsInquiry): Promise<ProviderProfilesAdmin> {
		const match = input.verificationStatus ? { verificationStatus: input.verificationStatus } : {};
		const result = await this.providerProfileModel.aggregate([
			{ $match: match },
			{ $sort: { createdAt: -1 } },
			{ $facet: {
				list: [{ $skip: (input.page - 1) * input.limit }, { $limit: input.limit }],
				metaCounter: [{ $count: 'total' }],
			} },
		]).exec();
		return result[0] ?? { list: [], metaCounter: [] };
	}

	public async reviewProviderApplicationByAdmin(reviewerId: ObjectId, input: ProviderApplicationReviewInput): Promise<ProviderProfile> {
		const current: any = await this.providerProfileModel.findById(input.profileId).lean().exec();
		if (!current) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
		if (input.action === ProviderReviewAction.REJECT && !input.reason?.trim()) {
			throw new BadRequestException('A rejection reason is required.');
		}
		if (input.action === ProviderReviewAction.APPROVE && ![ProviderVerificationStatus.PENDING, ProviderVerificationStatus.REJECTED].includes(current.verificationStatus)) {
			throw new BadRequestException('Only pending or rejected applications can be approved.');
		}
		if (input.action === ProviderReviewAction.REJECT && ![ProviderVerificationStatus.PENDING, ProviderVerificationStatus.REJECTED].includes(current.verificationStatus)) {
			throw new BadRequestException('Only pending or rejected applications can be rejected.');
		}
		if (input.action === ProviderReviewAction.SUSPEND && current.verificationStatus !== ProviderVerificationStatus.VERIFIED) {
			throw new BadRequestException('Only verified providers can be suspended.');
		}

		const status = input.action === ProviderReviewAction.APPROVE
			? ProviderVerificationStatus.VERIFIED
			: input.action === ProviderReviewAction.REJECT ? ProviderVerificationStatus.REJECTED : ProviderVerificationStatus.SUSPENDED;
		const changes = {
			verificationStatus: status,
			reviewedByMemberId: reviewerId,
			reviewedAt: new Date(),
			rejectionReason: input.action === ProviderReviewAction.REJECT ? input.reason!.trim() : null,
		};
		const result = await this.providerProfileModel.findOneAndUpdate(
			{ _id: input.profileId, verificationStatus: current.verificationStatus },
			{ $set: changes },
			{ new: true, runValidators: true },
		).exec();
		if (!result) throw new ConflictException('The provider application changed during review.');

		const roleAfterReview = status === ProviderVerificationStatus.VERIFIED
			? MemberType.AGENT
			: status === ProviderVerificationStatus.SUSPENDED ? MemberType.USER : null;
		if (roleAfterReview) {
			try {
				await this.memberService.updateMemberByAdmin({ _id: result.memberId, memberType: roleAfterReview });
			} catch (error) {
				await this.providerProfileModel.findByIdAndUpdate(input.profileId, { $set: {
					verificationStatus: current.verificationStatus,
					reviewedByMemberId: current.reviewedByMemberId ?? null,
					reviewedAt: current.reviewedAt ?? null,
					rejectionReason: current.rejectionReason ?? null,
				} }).exec();
				throw error;
			}
		}
		return result;
	}
}
