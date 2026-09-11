import { BadRequestException, ForbiddenException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import { Properties, Property } from '../../libs/dto/property/property';
import { Direction, Message } from '../../libs/enums/common.enum';
import { AgentPropertiesInquiry, AllPropertiesInquiry, OrdinaryInquiry, PropertiesInquiry, PropertyInput } from '../../libs/dto/property/property.input';
import { AdminPropertyUpdate, PropertyUpdate } from '../../libs/dto/property/property.update';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { ScholarshipStatus, ScholarshipSubmissionAction } from '../../libs/enums/property.enum';
import { StatisticModifier, T } from '../../libs/types/common';
import { lookupAuthMemberLiked, lookupMember, shapeIntoMongoObjectId } from '../../libs/config';
import { MemberService } from '../member/member.service';
import { ViewService } from '../view/view.service';
import { LikeService } from '../like/like.service';
import { ViewGroup } from '../../libs/enums/view.enum';
import { LikeGroup } from '../../libs/enums/like.enum';
import { LikeInput } from '../../libs/dto/like/like.input';
import { ProviderProfileService } from '../provider-profile/provider-profile.service';

const PUBLIC_STATUSES = [ScholarshipStatus.PUBLISHED, ScholarshipStatus.CLOSED];
const isPublicStatus = (status?: ScholarshipStatus): boolean => status === ScholarshipStatus.PUBLISHED || status === ScholarshipStatus.CLOSED;
const LEGACY_UPDATE_FIELDS = new Set([
	'propertyType', 'propertyStatus', 'propertyLocation', 'propertyAddress', 'propertyTitle', 'propertyPrice',
	'propertySquare', 'propertyBeds', 'propertyRooms', 'propertyImages', 'propertyDesc', 'propertyBarter', 'propertyRent',
]);

@Injectable()
export class PropertyService {
	constructor(
		@InjectModel('Property') private readonly propertyModel: Model<Property>,
		private memberService: MemberService,
		private viewService: ViewService,
		private likeService: LikeService,
		private providerProfileService: ProviderProfileService,
	) {}

	private async assertActiveAgent(memberId: ObjectId): Promise<void> {
		const member = await this.memberService.getMember(null as any, memberId);
		if (member.memberType !== MemberType.AGENT || member.memberStatus !== MemberStatus.ACTIVE) {
			throw new ForbiddenException(Message.NOT_ALLOWED_REQUEST);
		}
	}

	private validateDates(deadline?: Date, openDate?: Date): void {
		if (deadline && Number.isNaN(new Date(deadline).getTime())) throw new BadRequestException('Invalid application deadline.');
		if (deadline && new Date(deadline).getTime() <= Date.now()) throw new BadRequestException('Application deadline must be in the future.');
		if (deadline && openDate && new Date(openDate).getTime() > new Date(deadline).getTime()) {
			throw new BadRequestException('Application open date must not be after the deadline.');
		}
	}

	public async createProperty(input: PropertyInput): Promise<Property> {
		await this.assertActiveAgent(input.memberId!);
		this.validateDates(input.applicationDeadline, input.applicationOpenDate);
		const { submissionAction = ScholarshipSubmissionAction.SAVE_DRAFT, ...data } = input;
		for (const field of LEGACY_UPDATE_FIELDS) delete (data as T)[field];
		const publish = submissionAction === ScholarshipSubmissionAction.PUBLISH || submissionAction === ScholarshipSubmissionAction.SUBMIT_FOR_REVIEW;
		if (publish) await this.providerProfileService.assertVerifiedProvider(input.memberId!);
		(data as T).publicationStatus = publish ? ScholarshipStatus.PUBLISHED : ScholarshipStatus.DRAFT;
		try {
			const result = await this.propertyModel.create(data);
			await this.memberService.memberStatsEditor({ _id: result.memberId, targetKey: 'memberProperties', modifier: 1 });
			return result;
		} catch (error) {
			if (error instanceof BadRequestException || error instanceof ForbiddenException) throw error;
			throw new BadRequestException((error as Error).message || Message.SOMETHING_WENT_WRONG);
		}
	}

	public async getProperty(memberId: ObjectId, propertyId: ObjectId): Promise<Property> {
		const target: any = await this.propertyModel.findById(propertyId).lean().exec();
		if (!target) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
		let authorized = isPublicStatus(target.publicationStatus);
		if (memberId) {
			const member = await this.memberService.getMember(null as any, memberId).catch(() => null);
			authorized ||= String(target.memberId) === String(memberId) || member?.memberType === MemberType.ADMIN;
		}
		if (!authorized) throw new InternalServerErrorException(Message.NO_DATA_FOUND);

		if (memberId && isPublicStatus(target.publicationStatus)) {
			const recorded = await this.viewService.recordView({ memberId, viewRefId: propertyId, viewGroup: ViewGroup.PROPERTY });
			if (recorded) { await this.propertyStatsEditor({ _id: propertyId, targetKey: 'propertyViews', modifier: 1 }); target.propertyViews++; }
			target.meLiked = await this.likeService.checkLikeExistence({ memberId, likeRefId: propertyId, likeGroup: LikeGroup.PROPERTY });
		}
		target.memberData = await this.memberService.getPublicMember(null as any, target.memberId).catch((error) => {
			if (error instanceof InternalServerErrorException && error.message === Message.NO_DATA_FOUND) return undefined;
			throw error;
		});
		return target;
	}

	public async updateProperty(memberId: ObjectId, input: PropertyUpdate): Promise<Property> {
		await this.assertActiveAgent(memberId);
		const current: any = await this.propertyModel.findOne({ _id: input._id, memberId }).lean().exec();
		if (!current) throw new InternalServerErrorException(Message.UPDATE_FAILED);
		if (current.publicationStatus === ScholarshipStatus.PENDING_REVIEW) throw new BadRequestException('Scholarships pending review cannot be edited.');
		if (current.publicationStatus === ScholarshipStatus.CLOSED) throw new BadRequestException('Closed scholarships can only be reopened by an administrator.');
		const { submissionAction, ...changes } = input as T;
		delete changes._id;
		for (const field of LEGACY_UPDATE_FIELDS) delete changes[field];
		this.validateDates(changes.applicationDeadline, changes.applicationOpenDate);
		let next: ScholarshipStatus = current.publicationStatus;
		if (submissionAction === ScholarshipSubmissionAction.ARCHIVE) {
			if (![ScholarshipStatus.DRAFT, ScholarshipStatus.REJECTED, ScholarshipStatus.PUBLISHED].includes(current.publicationStatus)) throw new BadRequestException('This scholarship cannot be archived.');
			next = ScholarshipStatus.ARCHIVED;
		} else if (submissionAction === ScholarshipSubmissionAction.PUBLISH || submissionAction === ScholarshipSubmissionAction.SUBMIT_FOR_REVIEW) {
			if (![ScholarshipStatus.DRAFT, ScholarshipStatus.REJECTED, ScholarshipStatus.ARCHIVED, ScholarshipStatus.PUBLISHED].includes(current.publicationStatus)) throw new BadRequestException('This scholarship cannot be published.');
			this.validateDates(changes.applicationDeadline ?? current.applicationDeadline, changes.applicationOpenDate ?? current.applicationOpenDate);
			next = ScholarshipStatus.PUBLISHED;
		} else if (current.publicationStatus === ScholarshipStatus.REJECTED) {
			next = ScholarshipStatus.DRAFT;
		}
		if (next === ScholarshipStatus.PUBLISHED) await this.providerProfileService.assertVerifiedProvider(memberId);
		changes.publicationStatus = next;
		if (next !== ScholarshipStatus.REJECTED) changes.adminReviewNote = null;
		const result = await this.propertyModel.findOneAndUpdate({ _id: input._id, memberId, publicationStatus: current.publicationStatus }, { $set: changes }, { new: true, runValidators: true }).exec();
		if (!result) throw new InternalServerErrorException(Message.UPDATE_FAILED);
		return result;
	}

	public async getProperties(memberId: ObjectId, input: PropertiesInquiry): Promise<Properties> {
		const match: T = { publicationStatus: input.search.includeClosed ? { $in: PUBLIC_STATUSES } : ScholarshipStatus.PUBLISHED };
		this.shapePublicMatch(match, input);
		return this.aggregateProperties(match, input.page, input.limit, input.sort, input.direction, memberId);
	}

	private shapePublicMatch(match: T, input: PropertiesInquiry): void {
		const s = input.search;
		if (s.memberId) match.memberId = shapeIntoMongoObjectId(s.memberId);
		if (s.hostCountries?.length) match.hostCountry = { $in: s.hostCountries };
		if (s.degreeLevels?.length) match.degreeLevels = { $in: s.degreeLevels };
		if (s.scholarshipTypes?.length) match.scholarshipType = { $in: s.scholarshipTypes };
		if (s.scholarshipPrograms?.length) match.scholarshipProgram = { $in: s.scholarshipPrograms };
		if (s.fundingCoverages?.length) match.fundingCoverage = { $in: s.fundingCoverages };
		if (s.fieldsOfStudy?.length) match.fieldOfStudy = { $in: s.fieldsOfStudy };
		if (s.languageRequirement) match.languageRequirement = { $regex: s.languageRequirement, $options: 'i' };
		if (s.eligibleNationality) match.eligibleNationalities = { $in: [s.eligibleNationality, 'ALL'] };
		if (s.deadlineBefore || s.deadlineAfter) match.applicationDeadline = { ...(s.deadlineAfter && { $gte: s.deadlineAfter }), ...(s.deadlineBefore && { $lte: s.deadlineBefore }) };
		if (s.providerName) match.providerName = { $regex: s.providerName, $options: 'i' };
		if (s.featured !== undefined) match.featured = s.featured;
		if (s.text) match.$text = { $search: s.text };
	}

	private async aggregateProperties(match: T, page: number, limit: number, sortName?: string, direction?: Direction, memberId?: ObjectId): Promise<Properties> {
		const sort: T = { [sortName ?? 'createdAt']: direction ?? Direction.DESC };
		const list: any[] = [{ $skip: (page - 1) * limit }, { $limit: limit }];
		if (memberId) list.push(lookupAuthMemberLiked(memberId));
		list.push(lookupMember, { $unwind: { path: '$memberData', preserveNullAndEmptyArrays: true } });
		const result = await this.propertyModel.aggregate([{ $match: match }, { $sort: sort }, { $facet: { list, metaCounter: [{ $count: 'total' }] } }]).exec();
		return result[0] ?? { list: [], metaCounter: [] };
	}

	public async getAgentProperties(memberId: ObjectId, input: AgentPropertiesInquiry): Promise<Properties> {
		await this.assertActiveAgent(memberId);
		const match: T = { memberId };
		if (input.search.publicationStatus) match.publicationStatus = input.search.publicationStatus;
		if (input.search.text) match.$text = { $search: input.search.text };
		return this.aggregateProperties(match, input.page, input.limit, input.sort, input.direction);
	}

	public async getAllPropertiesByAdmin(input: AllPropertiesInquiry): Promise<Properties> {
		const s = input.search; const match: T = {};
		if (s.publicationStatus) match.publicationStatus = s.publicationStatus;
		if (s.memberId) match.memberId = shapeIntoMongoObjectId(s.memberId);
		if (s.providerName) match.providerName = { $regex: s.providerName, $options: 'i' };
		if (s.hostCountries?.length) match.hostCountry = { $in: s.hostCountries };
		if (s.featured !== undefined) match.featured = s.featured;
		if (s.text) match.$text = { $search: s.text };
		return this.aggregateProperties(match, input.page, input.limit, input.sort, input.direction);
	}

	public async updatePropertyByAdmin(input: AdminPropertyUpdate): Promise<Property> {
		const current: any = await this.propertyModel.findById(input._id).lean().exec();
		if (!current) throw new InternalServerErrorException(Message.UPDATE_FAILED);
		const { _id, publicationStatus, ...changes } = input as T;
		if (publicationStatus && publicationStatus !== current.publicationStatus) this.validateAdminTransition(current.publicationStatus, publicationStatus, input);
		this.validateDates(input.applicationDeadline, input.applicationOpenDate);
		if (publicationStatus) changes.publicationStatus = publicationStatus;
		if (publicationStatus !== ScholarshipStatus.REJECTED && publicationStatus) changes.adminReviewNote = null;
		const result = await this.propertyModel.findByIdAndUpdate(_id, { $set: changes }, { new: true, runValidators: true }).exec();
		if (!result) throw new InternalServerErrorException(Message.UPDATE_FAILED);
		return result;
	}

	private validateAdminTransition(from: ScholarshipStatus, to: ScholarshipStatus, input: AdminPropertyUpdate): void {
		const allowed: Record<ScholarshipStatus, ScholarshipStatus[]> = {
			DRAFT: [ScholarshipStatus.PENDING_REVIEW, ScholarshipStatus.ARCHIVED],
			PENDING_REVIEW: [ScholarshipStatus.PUBLISHED, ScholarshipStatus.REJECTED, ScholarshipStatus.ARCHIVED],
			PUBLISHED: [ScholarshipStatus.ARCHIVED, ScholarshipStatus.CLOSED],
			REJECTED: [ScholarshipStatus.DRAFT, ScholarshipStatus.ARCHIVED],
			ARCHIVED: [ScholarshipStatus.DRAFT, ScholarshipStatus.PENDING_REVIEW, ScholarshipStatus.PUBLISHED],
			CLOSED: [ScholarshipStatus.PUBLISHED, ScholarshipStatus.ARCHIVED],
		};
		if (!allowed[from]?.includes(to)) throw new BadRequestException(`Invalid scholarship status transition: ${from} to ${to}.`);
		if (to === ScholarshipStatus.REJECTED && !input.adminReviewNote?.trim()) throw new BadRequestException('A review reason is required when rejecting a scholarship.');
		if (to === ScholarshipStatus.PUBLISHED) {
			const deadline = input.applicationDeadline;
			if (from === ScholarshipStatus.CLOSED && (!deadline || new Date(deadline).getTime() <= Date.now())) throw new BadRequestException('Reopening requires a future application deadline.');
		}
	}

	public async removePropertyByAdmin(propertyId: ObjectId): Promise<Property> {
		const result = await this.propertyModel.findOneAndDelete({ _id: propertyId, publicationStatus: { $in: [ScholarshipStatus.ARCHIVED, ScholarshipStatus.REJECTED] } }).exec();
		if (!result) throw new InternalServerErrorException(Message.REMOVE_FAILED);
		await this.memberService.memberStatsEditor({ _id: result.memberId, targetKey: 'memberProperties', modifier: -1 });
		return result;
	}

	public async likeTargetProperty(memberId: ObjectId, likeRefId: ObjectId): Promise<Property> {
		const target = await this.propertyModel.findOne({ _id: likeRefId, publicationStatus: { $in: PUBLIC_STATUSES } }).exec();
		if (!target) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
		const modifier = await this.likeService.toggleLike({ memberId, likeRefId, likeGroup: LikeGroup.PROPERTY } as LikeInput);
		return this.propertyStatsEditor({ _id: likeRefId, targetKey: 'propertyLikes', modifier });
	}

	public async getFavorites(memberId: ObjectId, input: OrdinaryInquiry): Promise<Properties> {
		return this.likeService.getFavoriteProperties(memberId, input);
	}

	public async getVisited(memberId: ObjectId, input: OrdinaryInquiry): Promise<Properties> {
		return this.viewService.getVisitedProperties(memberId, input);
	}

	public async propertyStatsEditor(input: StatisticModifier): Promise<Property> {
		const result = await this.propertyModel.findByIdAndUpdate(input._id, { $inc: { [input.targetKey]: input.modifier } }, { new: true }).exec();
		if (!result) throw new InternalServerErrorException(Message.UPDATE_FAILED);
		return result;
	}
}
