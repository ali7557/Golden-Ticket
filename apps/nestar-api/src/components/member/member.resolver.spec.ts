import { BadRequestException } from '@nestjs/common';
import { Readable, Writable } from 'stream';
import { createWriteStream, mkdirSync } from 'fs';
import { MemberResolver } from './member.resolver';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { MentorStatus, MentorVerificationStatus } from '../../libs/enums/mentor.enum';

jest.mock('../auth/guards/auth.guard', () => ({ AuthGuard: class {} }));
jest.mock('../auth/guards/roles.guard', () => ({ RolesGuard: class {} }));
jest.mock('../auth/guards/without.guard', () => ({ WithoutGuard: class {} }));

jest.mock('fs', () => ({
	...jest.requireActual('fs'),
	createWriteStream: jest.fn(),
	mkdirSync: jest.fn(),
	unlinkSync: jest.fn(),
}));

describe('MemberResolver scoped provider uploads', () => {
	const mentorProfileModel = { findOne: jest.fn() };
	const memberService = { getMember: jest.fn() };
	const resolver = new MemberResolver(memberService as any, mentorProfileModel as any);
	const activeUser = { memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE } as any;
	const activeAdmin = { memberType: MemberType.ADMIN, memberStatus: MemberStatus.ACTIVE } as any;
	const activeAgent = { memberType: MemberType.AGENT, memberStatus: MemberStatus.ACTIVE } as any;

	beforeEach(() => {
		jest.clearAllMocks();
		memberService.getMember.mockResolvedValue({ memberStatus: MemberStatus.ACTIVE });
		mentorProfileModel.findOne.mockReturnValue({ select: () => ({ lean: () => ({ exec: jest.fn().mockResolvedValue({ _id: 'mentor-profile-id' }) }) }) });
		(createWriteStream as jest.Mock).mockImplementation(() => new Writable({ write(_chunk, _encoding, callback) { callback(); } }));
	});

	const upload = (filename: string, mimetype: string, bytes = 1) => ({
		filename,
		mimetype,
		createReadStream: () => Readable.from([Buffer.alloc(bytes)]),
	});

	it.each([
		['provider-verification', activeUser],
		['provider-verification', activeAdmin],
		['provider-logo', activeUser],
		['provider-logo', activeAdmin],
	])('allows scoped target %s for an authorized account', async (target, member) => {
		const mimetype = target === 'provider-verification' ? 'application/pdf' : 'image/png';
		const filename = target === 'provider-verification' ? 'proof.pdf' : 'logo.png';

		await expect(resolver.imageUploader(upload(filename, mimetype) as any, target, member)).resolves.toMatch(
			new RegExp(`^uploads/${target}/[0-9a-f-]{36}\\.(pdf|png)$`),
		);
	});

	it.each([
		[{ memberType: MemberType.AGENT, memberStatus: MemberStatus.ACTIVE }, 'provider-verification'],
		[{ memberType: MemberType.USER, memberStatus: MemberStatus.BLOCK }, 'provider-logo'],
		[{ memberType: MemberType.ADMIN, memberStatus: MemberStatus.BLOCK }, 'provider-verification'],
	])('rejects provider uploads for unauthorized role/status %#', async (member, target) => {
		await expect(resolver.imageUploader(upload('proof.pdf', 'application/pdf') as any, target, member as any))
			.rejects.toBeInstanceOf(BadRequestException);
	});

	it('never includes the client basename or directory in the generated path', async () => {
		const path = await resolver.imageUploader(upload('private-organization-proof.pdf', 'application/pdf') as any, 'provider-verification', activeUser);

		expect(path).toMatch(/^uploads\/provider-verification\/[0-9a-f-]{36}\.pdf$/);
		expect(path).not.toContain('private-organization-proof');
		expect(mkdirSync).toHaveBeenCalledWith('uploads/provider-verification', { recursive: true });
	});

	it.each([
		['../proof.pdf', 'application/pdf', 'provider-verification'],
		['folder/proof.pdf', 'application/pdf', 'provider-verification'],
		['proof.exe', 'application/pdf', 'provider-verification'],
		['proof.pdf', 'image/png', 'provider-verification'],
		['logo.pdf', 'application/pdf', 'provider-logo'],
		['logo.jpg', 'image/png', 'provider-logo'],
	])('rejects unsafe or MIME-mismatched file %s', async (filename, mimetype, target) => {
		await expect(resolver.imageUploader(upload(filename, mimetype) as any, target, activeUser))
			.rejects.toBeInstanceOf(BadRequestException);
		expect(createWriteStream).not.toHaveBeenCalled();
	});

	it('retains the five MB per-file limit', async () => {
		await expect(resolver.imageUploader(
			upload('proof.pdf', 'application/pdf', 5 * 1024 * 1024 + 1) as any,
			'provider-verification',
			activeUser,
		)).rejects.toBeInstanceOf(BadRequestException);
	});

	it('allows at most ten provider verification documents', async () => {
		const elevenFiles = Array.from({ length: 11 }, () => Promise.resolve(upload('proof.pdf', 'application/pdf') as any));

		await expect(resolver.imagesUploader(elevenFiles, 'provider-verification', activeUser)).rejects.toBeInstanceOf(BadRequestException);
	});

	it('restricts provider logos to the single-file mutation', async () => {
		const files = [Promise.resolve(upload('logo.png', 'image/png') as any)];

		await expect(resolver.imagesUploader(files, 'provider-logo', activeUser)).rejects.toBeInstanceOf(BadRequestException);
	});

	it('preserves an existing legacy image target and server-generated filename', async () => {
		const path = await resolver.imageUploader(upload('avatar.jpg', 'image/jpeg') as any, 'member', activeAgent);

		expect(path).toMatch(/^uploads\/member\/[0-9a-f-]{36}\.jpg$/);
		expect(path).not.toContain('avatar');
	});

	it.each([MemberType.USER, MemberType.AGENT])('allows verified active %s mentors to upload experience images', async (memberType) => {
		const mentor = { _id: 'mentor-member-id', memberType, memberStatus: MemberStatus.ACTIVE } as any;
		const paths = await resolver.imagesUploader(
			[Promise.resolve(upload('journey.jpg', 'image/jpeg') as any)],
			'mentor-experience',
			mentor,
		);

		expect(mentorProfileModel.findOne).toHaveBeenCalledWith({
			memberId: mentor._id,
			verificationStatus: MentorVerificationStatus.VERIFIED,
			mentorStatus: MentorStatus.ACTIVE,
		});
		expect(paths[0]).toMatch(/^uploads\/mentor-experience\/[0-9a-f-]{36}\.jpg$/);
		expect(paths[0]).not.toContain('journey');
		expect(mkdirSync).toHaveBeenCalledWith('uploads/mentor-experience', { recursive: true });
	});

	it.each(['missing', 'PENDING', 'SUSPENDED', 'inactive'])('rejects experience uploads for a %s mentor profile', async () => {
		mentorProfileModel.findOne.mockReturnValue({ select: () => ({ lean: () => ({ exec: jest.fn().mockResolvedValue(null) }) }) });

		await expect(resolver.imagesUploader(
			[Promise.resolve(upload('journey.png', 'image/png') as any)],
			'mentor-experience',
			activeUser,
		)).rejects.toBeInstanceOf(BadRequestException);
		expect(createWriteStream).not.toHaveBeenCalled();
	});

	it('rejects experience uploads when the current database Member is inactive', async () => {
		const inactiveMentor = { _id: 'mentor-member-id', memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE } as any;
		memberService.getMember.mockResolvedValue({ memberStatus: MemberStatus.BLOCK });

		await expect(resolver.imagesUploader(
			[Promise.resolve(upload('journey.png', 'image/png') as any)],
			'mentor-experience',
			inactiveMentor,
		)).rejects.toBeInstanceOf(BadRequestException);
		expect(memberService.getMember).toHaveBeenCalledWith(null, inactiveMentor._id);
		expect(mentorProfileModel.findOne).not.toHaveBeenCalled();
		expect(createWriteStream).not.toHaveBeenCalled();
	});

	it.each([
		['journey.pdf', 'application/pdf'],
		['journey.svg', 'image/svg+xml'],
		['journey.jpg', 'image/png'],
		['../journey.png', 'image/png'],
	])('rejects unsafe or unsupported mentor image %s', async (filename, mimetype) => {
		const mentor = { _id: 'mentor-member-id', memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE } as any;

		await expect(resolver.imagesUploader(
			[Promise.resolve(upload(filename, mimetype) as any)],
			'mentor-experience',
			mentor,
		)).rejects.toBeInstanceOf(BadRequestException);
		expect(createWriteStream).not.toHaveBeenCalled();
	});

	it('retains the five MB limit for mentor experience images', async () => {
		const mentor = { _id: 'mentor-member-id', memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE } as any;

		await expect(resolver.imagesUploader(
			[Promise.resolve(upload('journey.png', 'image/png', 5 * 1024 * 1024 + 1) as any)],
			'mentor-experience',
			mentor,
		)).rejects.toBeInstanceOf(BadRequestException);
	});

	it('allows at most five mentor experience images per upload', async () => {
		const mentor = { _id: 'mentor-member-id', memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE } as any;
		const sixFiles = Array.from({ length: 6 }, () => Promise.resolve(upload('journey.png', 'image/png') as any));

		await expect(resolver.imagesUploader(sixFiles, 'mentor-experience', mentor)).rejects.toBeInstanceOf(BadRequestException);
		expect(createWriteStream).not.toHaveBeenCalled();
	});
});
