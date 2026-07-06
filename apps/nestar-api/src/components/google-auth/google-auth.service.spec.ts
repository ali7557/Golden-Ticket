import { BadRequestException, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { GoogleAuthService } from './google-auth.service';
import { MemberAuthType, MemberStatus, MemberType } from '../../libs/enums/member.enum';

describe('GoogleAuthService', () => {
	const memberModel = {
		findOne: jest.fn(),
		create: jest.fn(),
	};
	const authService = { createToken: jest.fn() };
	const signupTicketJwt = { signAsync: jest.fn(), verifyAsync: jest.fn() };
	let service: GoogleAuthService;
	let verifyIdToken: jest.Mock;

	beforeEach(() => {
		jest.clearAllMocks();
		process.env.GOOGLE_CLIENT_ID = 'google-client-id';
		process.env.GOOGLE_SIGNUP_TOKEN_SECRET = 'signup-secret';
		verifyIdToken = jest.fn();
		service = new GoogleAuthService(memberModel as any, authService as any, signupTicketJwt as any);
		(service as any).googleClient = { verifyIdToken };
	});

	it('returns a signup ticket without creating a member for a new Google identity', async () => {
		verifyIdToken.mockResolvedValue({
			getPayload: () => ({ sub: 'google-123', name: 'Golden Student', picture: 'https://example.com/avatar.png' }),
		});
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
		signupTicketJwt.signAsync.mockResolvedValue('signup-ticket');

		await expect(service.googleLogin('google-id-token')).resolves.toEqual({
			requiresNickname: true,
			signupTicket: 'signup-ticket',
		});
		expect(memberModel.create).not.toHaveBeenCalled();
		expect(signupTicketJwt.signAsync).toHaveBeenCalledWith(
			expect.objectContaining({ purpose: 'google_signup', googleSubject: 'google-123' }),
			expect.objectContaining({ secret: 'signup-secret' }),
		);
	});

	it('returns the existing project JWT for an active Google member', async () => {
		const member = { memberStatus: MemberStatus.ACTIVE, memberNick: 'golden' };
		verifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'google-123' }) });
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(member) });
		authService.createToken.mockResolvedValue('project-jwt');

		const result = await service.googleLogin('google-id-token');

		expect(result).toEqual({ member: { ...member, accessToken: 'project-jwt' }, requiresNickname: false });
		expect(authService.createToken).toHaveBeenCalledWith(member);
	});

	it('creates a Google member without phone or password and returns the project JWT', async () => {
		signupTicketJwt.verifyAsync.mockResolvedValue({
			purpose: 'google_signup',
			googleSubject: 'google-123',
			name: 'Golden Student',
			picture: 'https://example.com/avatar.png',
		});
		const member = { memberNick: 'golden' };
		memberModel.create.mockResolvedValue(member);
		authService.createToken.mockResolvedValue('project-jwt');

		const result = await service.completeGoogleSignup({ signupTicket: 'signup-ticket', memberNick: 'golden' });

		expect(memberModel.create).toHaveBeenCalledWith({
			memberNick: 'golden',
			memberGoogleId: 'google-123',
			memberAuthType: MemberAuthType.GOOGLE,
			memberType: MemberType.USER,
			memberFullName: 'Golden Student',
			memberImage: 'https://example.com/avatar.png',
		});
		expect(memberModel.create.mock.calls[0][0]).not.toHaveProperty('memberPhone');
		expect(memberModel.create.mock.calls[0][0]).not.toHaveProperty('memberPassword');
		expect(result.accessToken).toBe('project-jwt');
	});

	it('rejects an invalid Google ID token', async () => {
		verifyIdToken.mockRejectedValue(new Error('invalid token'));

		await expect(service.googleLogin('invalid')).rejects.toBeInstanceOf(UnauthorizedException);
	});

	it('rejects blocked Google members using the existing login behavior', async () => {
		verifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'google-123' }) });
		memberModel.findOne.mockReturnValue({
			exec: jest.fn().mockResolvedValue({ memberStatus: MemberStatus.BLOCK, memberNick: 'blocked' }),
		});

		await expect(service.googleLogin('google-id-token')).rejects.toBeInstanceOf(InternalServerErrorException);
		expect(authService.createToken).not.toHaveBeenCalled();
	});

	it('rejects deleted Google members using the existing login behavior', async () => {
		verifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'google-123' }) });
		memberModel.findOne.mockReturnValue({
			exec: jest.fn().mockResolvedValue({ memberStatus: MemberStatus.DELETE, memberNick: 'deleted' }),
		});

		await expect(service.googleLogin('google-id-token')).rejects.toBeInstanceOf(InternalServerErrorException);
		expect(authService.createToken).not.toHaveBeenCalled();
	});

	it('rejects a signup ticket with the wrong purpose', async () => {
		signupTicketJwt.verifyAsync.mockResolvedValue({ purpose: 'other', googleSubject: 'google-123' });

		await expect(
			service.completeGoogleSignup({ signupTicket: 'invalid-ticket', memberNick: 'golden' }),
		).rejects.toBeInstanceOf(UnauthorizedException);
	});

	it('rejects an expired signup ticket', async () => {
		signupTicketJwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));

		await expect(
			service.completeGoogleSignup({ signupTicket: 'expired-ticket', memberNick: 'golden' }),
		).rejects.toBeInstanceOf(UnauthorizedException);
	});

	it('maps duplicate nickname or Google subject conflicts to the existing signup error', async () => {
		signupTicketJwt.verifyAsync.mockResolvedValue({
			purpose: 'google_signup',
			googleSubject: 'google-123',
		});
		memberModel.create.mockRejectedValue({ code: 11000 });

		await expect(
			service.completeGoogleSignup({ signupTicket: 'signup-ticket', memberNick: 'taken' }),
		).rejects.toBeInstanceOf(BadRequestException);
	});
});
