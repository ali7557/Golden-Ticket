import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { MemberService } from './member.service';
import { BadRequestException, InternalServerErrorException, UseGuards } from '@nestjs/common';
import { AgentsInquiry, LoginInput, MemberInput, MembersInquiry } from '../../libs/dto/member/member.input';
import { Member, Members } from '../../libs/dto/member/member';
import { PublicMember, PublicMembers } from '../../libs/dto/member/member-public';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import type { ObjectId } from 'mongoose';
import { Roles } from '../auth/decorators/roles.decorator';
import { MemberType } from '../../libs/enums/member.enum';
import { RolesGuard } from '../auth/guards/roles.guard';
import { MemberUpdate } from '../../libs/dto/member/member.update';
import { getSerialForImage, MAX_IMAGE_BYTES, MAX_PROPERTY_IMAGES, shapeIntoMongoObjectId, validMimeTypes } from '../../libs/config';
import { WithoutGuard } from '../auth/guards/without.guard';
import { GraphQLUpload, FileUpload } from 'graphql-upload';
import { createWriteStream, mkdirSync, unlinkSync } from 'fs';
import { dirname } from 'path';
import { Message } from '../../libs/enums/common.enum';
import { MemberStatus } from '../../libs/enums/member.enum';
import { MentorStatus, MentorVerificationStatus } from '../../libs/enums/mentor.enum';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { MentorProfile } from '../../libs/dto/mentor/mentor-profile';

const PROVIDER_VERIFICATION_TARGET = 'provider-verification';
const PROVIDER_LOGO_TARGET = 'provider-logo';
const MENTOR_EXPERIENCE_TARGET = 'mentor-experience';
const PROVIDER_VERIFICATION_MAX_FILES = 10;

const uploadDirectories: Record<string, string> = {
    member: 'uploads/member',
    property: 'uploads/property',
    article: 'uploads/article',
    [PROVIDER_VERIFICATION_TARGET]: 'uploads/provider-verification',
    [PROVIDER_LOGO_TARGET]: 'uploads/provider-logo',
    [MENTOR_EXPERIENCE_TARGET]: 'uploads/mentor-experience',
};

@Resolver()
export class MemberResolver {
    constructor (
        private readonly memberService: MemberService,
        @InjectModel('MentorProfile') private readonly mentorProfileModel: Model<MentorProfile>,
    ) {}

    private async validateUploadTarget(target: String, member: Member): Promise<string> {
        const normalized = String(target);
        if (!uploadDirectories[normalized]) {
            throw new BadRequestException('Invalid upload target.');
        }
		if ([PROVIDER_VERIFICATION_TARGET, PROVIDER_LOGO_TARGET].includes(normalized)) {
			const allowedRole = member.memberType === MemberType.USER || member.memberType === MemberType.ADMIN;
			if (!allowedRole || member.memberStatus !== MemberStatus.ACTIVE) {
				throw new BadRequestException('Only active users and administrators may upload provider files.');
			}
		}
		if (normalized === MENTOR_EXPERIENCE_TARGET) {
			const currentMember = await this.memberService.getMember(null as any, member._id);
			if (currentMember.memberStatus !== MemberStatus.ACTIVE) throw new BadRequestException('Only verified active mentors may upload experience images.');
			const profile = await this.mentorProfileModel.findOne({
				memberId: member._id,
				verificationStatus: MentorVerificationStatus.VERIFIED,
				mentorStatus: MentorStatus.ACTIVE,
			}).select('_id').lean().exec();
			if (!profile) throw new BadRequestException('Only verified active mentors may upload experience images.');
		}
        if (normalized === 'property' && (member.memberType === MemberType.USER || member.memberStatus !== MemberStatus.ACTIVE)) {
            throw new BadRequestException('Only active agents and administrators may upload scholarship images.');
        }
        return normalized;
    }

	private validateUploadFile(filename: string, mimetype: string, target: string): string {
		if (!filename || /[\\/]/.test(filename)) throw new BadRequestException(Message.PROVIDE_ALLOWED_FORMAT);
		const extension = filename.toLowerCase().split('.').pop();
		const imageExtensionValid = mimetype === 'image/png'
			? extension === 'png'
			: (mimetype === 'image/jpg' || mimetype === 'image/jpeg') && (extension === 'jpg' || extension === 'jpeg');
		if (imageExtensionValid) return `.${extension}`;
		if (target === PROVIDER_VERIFICATION_TARGET && mimetype === 'application/pdf' && extension === 'pdf') return '.pdf';
		throw new BadRequestException(Message.PROVIDE_ALLOWED_FORMAT);
	}

	private buildUploadPath(target: string, extension: string): string {
		return `${uploadDirectories[target]}/${getSerialForImage(`upload${extension}`)}`;
	}

    private async saveUpload(file: FileUpload, target: string): Promise<string> {
        const { filename, mimetype, createReadStream } = file;
		if (!filename) throw new BadRequestException(Message.UPLOAD_FAILED);
		const allowedMimeTypes = target === PROVIDER_VERIFICATION_TARGET ? [...validMimeTypes, 'application/pdf'] : validMimeTypes;
		if (!allowedMimeTypes.includes(mimetype)) throw new BadRequestException(Message.PROVIDE_ALLOWED_FORMAT);
		const extension = this.validateUploadFile(filename, mimetype, target);
		const url = this.buildUploadPath(target, extension);
        mkdirSync(dirname(url), { recursive: true });
        const stream = createReadStream();
        const output = createWriteStream(url);
        let size = 0;

        try {
            await new Promise<void>((resolve, reject) => {
                stream.on('data', (chunk) => {
                    size += chunk.length;
                    if (size > MAX_IMAGE_BYTES) stream.destroy(new BadRequestException('Images must be 5 MB or smaller.'));
                });
                stream.on('error', reject);
                output.on('error', reject);
                output.on('finish', resolve);
                stream.pipe(output);
            });
        } catch (error) {
            output.destroy();
            try { unlinkSync(url); } catch {}
            throw error;
        }
        return url;
    }

    @Mutation(() => Member)
    public async signup (@Args("input") input: MemberInput): Promise<Member> {
        console.log("Mutation: signup");
        return await this.memberService.signup(input);
    }

    @Mutation(() => Member)
    public async login (@Args("input") input: LoginInput): Promise<Member> {
        console.log("Mutation: login");
        return await this.memberService.login(input);
    }

    @UseGuards(AuthGuard)
    @Query(() => String)
    public async checkAuth (@AuthMember('memberNick') memberNick: ObjectId): Promise<string> {
        console.log("Query: checkAuth");
        console.log("memberNick:", memberNick);
        return `Hi, ${memberNick}`;
    }

    @Roles(MemberType.USER, MemberType.AGENT)
    @UseGuards(RolesGuard)
    @Query(() => String)
    public async checkAuthRoles (@AuthMember() authMember: Member): Promise<string> {
        console.log("Query: checkAuthRoles");
        return `Hi, ${authMember.memberNick}, you are ${authMember.memberType} (memberId: ${authMember._id})`;
    }
    
    @UseGuards(AuthGuard)
    @Mutation(() => Member)
    public async updateMember(
        @Args("input") input: MemberUpdate,
        @AuthMember('_id') memberId: ObjectId,
    ): Promise<Member> {
        console.log("Mutation: updateMember");
        delete input._id;
        return await this.memberService.updateMember(memberId, input);
    }

    @UseGuards(WithoutGuard)
    @Query(() => PublicMember)
    public async getMember (
        @Args("memberId") input: string,
        @AuthMember('_id') memberId: ObjectId,
    ): Promise<PublicMember> {
        console.log("Query: getMember");
        const targetId = shapeIntoMongoObjectId(input);
        return await this.memberService.getPublicMember(memberId, targetId);
    }

    @UseGuards(WithoutGuard)
    @Query(() => PublicMembers)
    public async getAgents(
        @Args('input') input: AgentsInquiry, 
        @AuthMember('_id') memberId: ObjectId
    ): Promise<PublicMembers> {
        console.log("Query: getagents");
        return await this.memberService.getAgents(memberId, input);
    }

    @UseGuards(AuthGuard)
    @Mutation(() => Member)
    public async likeTargetMember(
        @Args('memberId') input: string, 
        @AuthMember('_id') memberId: ObjectId
    ): Promise<Member> {
        console.log("Mutation: likeTargetMember");
        const likeRefId = shapeIntoMongoObjectId(input);
        return await this.memberService.likeTargetMember(memberId, likeRefId);
    }

    /** ADMIN */

    // Authorization: ADMIN
    @Roles(MemberType.ADMIN)
    @UseGuards(RolesGuard)
    @Query(() => Members)
    public async getAllMembersByAdmin(
        @Args('input') input: MembersInquiry
    ): Promise<Members> {
        return await this.memberService.getAllMembersByAdmin(input);
    }

    // Authorization: ADMIN
    @Roles(MemberType.ADMIN)
    @UseGuards(RolesGuard)
    @Mutation(() => Member)
    public async updateMemberByAdmin(@Args('input') input: MemberUpdate): Promise<Member> {
        console.log("Mutation: updateMemberByAdmin");
        return await this.memberService.updateMemberByAdmin(input);
    }

    @UseGuards(AuthGuard)
    @Mutation((returns) => String)
    public async imageUploader(
        @Args({ name: 'file', type: () => GraphQLUpload })
        { createReadStream, filename, mimetype }: FileUpload,
        @Args('target') target: String,
        @AuthMember() member: Member,
        ): Promise<string> {
            console.log('Mutation: imageUploader');

            if (!filename) throw new BadRequestException(Message.UPLOAD_FAILED);
        return this.saveUpload({ createReadStream, filename, mimetype } as FileUpload, await this.validateUploadTarget(target, member));
    }

    @UseGuards(AuthGuard)
    @Mutation((returns) => [String])
    public async imagesUploader(
	@Args('files', { type: () => [GraphQLUpload] })
    files: Promise<FileUpload>[],
    @Args('target') target: String,
    @AuthMember() member: Member,
    ): Promise<string[]> {
        console.log('Mutation: imagesUploader');
        const safeTarget = await this.validateUploadTarget(target, member);
		if (safeTarget === PROVIDER_LOGO_TARGET) throw new BadRequestException('Provider logos must be uploaded one file at a time.');
		const maxFiles = safeTarget === PROVIDER_VERIFICATION_TARGET ? PROVIDER_VERIFICATION_MAX_FILES : MAX_PROPERTY_IMAGES;
		if (!files.length || files.length > maxFiles) throw new BadRequestException(`Upload between 1 and ${maxFiles} files.`);
        const uploaded: string[] = [];
        try {
            for (const file of files) uploaded.push(await this.saveUpload(await file, safeTarget));
            return uploaded;
        } catch (error) {
            for (const path of uploaded) { try { unlinkSync(path); } catch {} }
            throw error;
        }
    }
}
