import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import type { ObjectId } from 'mongoose';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { WithoutGuard } from '../auth/guards/without.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import { MemberType } from '../../libs/enums/member.enum';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { MentorProfile, MentorProfiles } from '../../libs/dto/mentor/mentor-profile';
import { MentorApplicationReviewInput, MentorApplicationsInquiry, MentorProfileInput, MentorProfileUpdate } from '../../libs/dto/mentor/mentor-profile.input';
import { MentorScholarshipExperience, MentorScholarshipExperiences } from '../../libs/dto/mentor/mentor-experience';
import { MentorExperienceReviewInput, MentorExperiencesByScholarshipInput, MentorExperiencesInquiry, MentorProfilesInquiry, MentorScholarshipExperienceInput, MentorScholarshipExperienceUpdate } from '../../libs/dto/mentor/mentor-experience.input';
import { PublicMentorDetail, PublicMentorExperience, PublicMentorExperienceList, PublicMentorProfiles } from '../../libs/dto/mentor/mentor-public';
import { MentorService } from './mentor.service';

@Resolver()
export class MentorResolver {
	constructor(private readonly mentorService: MentorService) {}

	@Roles(MemberType.USER, MemberType.AGENT)
	@UseGuards(RolesGuard)
	@Mutation(() => MentorProfile)
	startMentorOnboarding(@AuthMember('_id') memberId: ObjectId) {
		return this.mentorService.startMentorOnboarding(memberId);
	}

	@Roles(MemberType.USER, MemberType.AGENT)
	@UseGuards(RolesGuard)
	@Mutation(() => MentorProfile)
	applyForMentor(@AuthMember('_id') memberId: ObjectId, @Args('input') input: MentorProfileInput) {
		return this.mentorService.applyForMentor(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Query(() => MentorProfile)
	getMyMentorProfile(@AuthMember('_id') memberId: ObjectId) {
		return this.mentorService.getMyMentorProfile(memberId);
	}

	@Roles(MemberType.USER, MemberType.AGENT)
	@UseGuards(RolesGuard)
	@Mutation(() => MentorProfile)
	updateMyMentorProfile(@AuthMember('_id') memberId: ObjectId, @Args('input') input: MentorProfileUpdate) {
		return this.mentorService.updateMyMentorProfile(memberId, input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Query(() => MentorProfiles)
	getMentorApplicationsByAdmin(@Args('input') input: MentorApplicationsInquiry) {
		return this.mentorService.getMentorApplicationsByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Mutation(() => MentorProfile)
	reviewMentorApplicationByAdmin(@AuthMember('_id') reviewerId: ObjectId, @Args('input') input: MentorApplicationReviewInput) {
		return this.mentorService.reviewMentorApplicationByAdmin(reviewerId, input);
	}

	@Roles(MemberType.USER, MemberType.AGENT)
	@UseGuards(RolesGuard)
	@Mutation(() => MentorScholarshipExperience)
	createMentorScholarshipExperience(@AuthMember('_id') memberId: ObjectId, @Args('input') input: MentorScholarshipExperienceInput) {
		input.scholarshipId = shapeIntoMongoObjectId(input.scholarshipId);
		return this.mentorService.createMentorScholarshipExperience(memberId, input);
	}

	@Roles(MemberType.USER, MemberType.AGENT)
	@UseGuards(RolesGuard)
	@Mutation(() => MentorScholarshipExperience)
	updateMentorScholarshipExperience(@AuthMember('_id') memberId: ObjectId, @Args('input') input: MentorScholarshipExperienceUpdate) {
		input.experienceId = shapeIntoMongoObjectId(input.experienceId);
		return this.mentorService.updateMentorScholarshipExperience(memberId, input);
	}

	@Roles(MemberType.USER, MemberType.AGENT)
	@UseGuards(RolesGuard)
	@Query(() => MentorScholarshipExperiences)
	getMyMentorScholarshipExperiences(@AuthMember('_id') memberId: ObjectId, @Args('input') input: MentorExperiencesInquiry) {
		return this.mentorService.getMyMentorScholarshipExperiences(memberId, input);
	}

	@UseGuards(WithoutGuard)
	@Query(() => PublicMentorExperience)
	getMentorScholarshipExperience(@Args('experienceId') input: string) {
		return this.mentorService.getMentorScholarshipExperience(shapeIntoMongoObjectId(input));
	}

	@UseGuards(WithoutGuard)
	@Query(() => PublicMentorExperienceList)
	getMentorExperiencesByScholarship(@Args('input') input: MentorExperiencesByScholarshipInput) {
		input.scholarshipId = shapeIntoMongoObjectId(input.scholarshipId);
		return this.mentorService.getMentorExperiencesByScholarship(input);
	}

	@UseGuards(WithoutGuard)
	@Query(() => PublicMentorProfiles)
	getMentors(@Args('input') input: MentorProfilesInquiry) {
		return this.mentorService.getMentors(input);
	}

	@UseGuards(WithoutGuard)
	@Query(() => PublicMentorDetail)
	getMentorDetail(@Args('memberId') input: string) {
		return this.mentorService.getMentorDetail(shapeIntoMongoObjectId(input));
	}

	@Roles(MemberType.USER, MemberType.AGENT)
	@UseGuards(RolesGuard)
	@Mutation(() => MentorScholarshipExperience)
	removeMentorScholarshipExperience(@AuthMember('_id') memberId: ObjectId, @Args('experienceId') input: string) {
		return this.mentorService.removeMentorScholarshipExperience(memberId, shapeIntoMongoObjectId(input));
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Query(() => MentorScholarshipExperiences)
	getMentorExperiencesByAdmin(@Args('input') input: MentorExperiencesInquiry) {
		return this.mentorService.getMentorExperiencesByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Mutation(() => MentorScholarshipExperience)
	reviewMentorExperienceByAdmin(@AuthMember('_id') reviewerId: ObjectId, @Args('input') input: MentorExperienceReviewInput) {
		input.experienceId = shapeIntoMongoObjectId(input.experienceId);
		return this.mentorService.reviewMentorExperienceByAdmin(reviewerId, input);
	}
}
