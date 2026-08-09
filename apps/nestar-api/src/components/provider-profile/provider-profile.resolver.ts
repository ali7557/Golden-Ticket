import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import type { ObjectId } from 'mongoose';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import { MemberType } from '../../libs/enums/member.enum';
import { ProviderProfile, ProviderProfilesAdmin } from '../../libs/dto/provider-profile/provider-profile';
import { ProviderApplicationInput, ProviderApplicationsInquiry, ProviderApplicationReviewInput, ProviderApplicationUpdate } from '../../libs/dto/provider-profile/provider-profile.input';
import { ProviderProfileService } from './provider-profile.service';

@Resolver()
export class ProviderProfileResolver {
	constructor(private readonly providerProfileService: ProviderProfileService) {}

	@Roles(MemberType.USER)
	@UseGuards(RolesGuard)
	@Mutation(() => ProviderProfile)
	applyForProvider(@AuthMember('_id') memberId: ObjectId, @Args('input') input: ProviderApplicationInput): Promise<ProviderProfile> {
		return this.providerProfileService.applyForProvider(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Query(() => ProviderProfile)
	getMyProviderApplication(@AuthMember('_id') memberId: ObjectId): Promise<ProviderProfile> {
		return this.providerProfileService.getMyProviderApplication(memberId);
	}

	@Roles(MemberType.USER)
	@UseGuards(RolesGuard)
	@Mutation(() => ProviderProfile)
	updateMyProviderApplication(@AuthMember('_id') memberId: ObjectId, @Args('input') input: ProviderApplicationUpdate): Promise<ProviderProfile> {
		return this.providerProfileService.updateMyProviderApplication(memberId, input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Query(() => ProviderProfilesAdmin)
	getProviderApplicationsByAdmin(@Args('input') input: ProviderApplicationsInquiry): Promise<ProviderProfilesAdmin> {
		return this.providerProfileService.getProviderApplicationsByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Mutation(() => ProviderProfile)
	reviewProviderApplicationByAdmin(
		@AuthMember('_id') reviewerId: ObjectId,
		@Args('input') input: ProviderApplicationReviewInput,
	): Promise<ProviderProfile> {
		return this.providerProfileService.reviewProviderApplicationByAdmin(reviewerId, input);
	}
}
