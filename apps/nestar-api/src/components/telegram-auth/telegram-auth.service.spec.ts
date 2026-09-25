import { BadRequestException, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { TelegramAuthService } from './telegram-auth.service';
import { MemberAuthType, MemberStatus, MemberType } from '../../libs/enums/member.enum';

describe('TelegramAuthService', () => {
	const memberModel = {
		findOne: jest.fn(),
		create: jest.fn(),
	};
	const authService = { createToken: jest.fn() };
	const signupTicketJwt = { signAsync: jest.fn(), verifyAsync: jest.fn() };
	const httpService = { post: jest.fn() };
	const telegramJwtVerify = jest.fn();
	const originalFetch = global.fetch;
	const loginInput = {
		authorizationCode: 'telegram-code',
		codeVerifier: 'a'.repeat(43),
		traceId: 'trace_id_1234567890',
	};
	let service: TelegramAuthService;

	beforeEach(() => {
		jest.clearAllMocks();
		process.env.TELEGRAM_CLIENT_ID = '123456789';
		process.env.TELEGRAM_CLIENT_SECRET = 'telegram-client-secret';
		process.env.TELEGRAM_REDIRECT_URI = 'https://golden-ticket.example/auth/telegram/callback';
		process.env.TELEGRAM_SIGNUP_TOKEN_SECRET = 'telegram-signup-secret';
		delete process.env.TELEGRAM_OAUTH_DEBUG_TRANSPORT;
		global.fetch = originalFetch;
		service = new TelegramAuthService(
			memberModel as any,
			authService as any,
			signupTicketJwt as any,
			httpService as any,
			telegramJwtVerify as any,
		);
	});

	afterAll(() => {
		global.fetch = originalFetch;
	});

	it('returns a signup ticket without creating a member for a new Telegram identity', async () => {
		jest.spyOn(service as any, 'exchangeAuthorizationCode').mockResolvedValue('telegram-id-token');
		jest.spyOn(service as any, 'verifyTelegramIdToken').mockResolvedValue({
			sub: 'telegram-123',
			name: 'Golden Student',
			picture: 'https://example.com/avatar.png',
		});
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
		signupTicketJwt.signAsync.mockResolvedValue('signup-ticket');

		await expect(service.telegramLogin(loginInput)).resolves.toEqual({
			requiresNickname: true,
			signupTicket: 'signup-ticket',
		});
		expect(memberModel.create).not.toHaveBeenCalled();
		expect(signupTicketJwt.signAsync).toHaveBeenCalledWith(
			expect.objectContaining({ purpose: 'telegram_signup', telegramSubject: 'telegram-123' }),
			expect.objectContaining({ secret: 'telegram-signup-secret' }),
		);
	});

	it('uses only the immutable subject to find an existing Telegram member', async () => {
		const member = { memberStatus: MemberStatus.ACTIVE, memberNick: 'golden' };
		jest.spyOn(service as any, 'exchangeAuthorizationCode').mockResolvedValue('telegram-id-token');
		jest.spyOn(service as any, 'verifyTelegramIdToken').mockResolvedValue({
			sub: 'telegram-123',
			preferred_username: 'changeable_username',
		});
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(member) });
		authService.createToken.mockResolvedValue('project-jwt');

		const result = await service.telegramLogin(loginInput);

		expect(memberModel.findOne).toHaveBeenCalledWith({ memberTelegramId: 'telegram-123' });
		expect(result).toEqual({ member: { ...member, accessToken: 'project-jwt' }, requiresNickname: false });
		expect(authService.createToken).toHaveBeenCalledWith(member);
	});

	it('creates a Telegram member without phone or password and returns the project JWT', async () => {
		signupTicketJwt.verifyAsync.mockResolvedValue({
			purpose: 'telegram_signup',
			telegramSubject: 'telegram-123',
			name: 'Golden Student',
			picture: 'https://example.com/avatar.png',
		});
		const member = { memberNick: 'golden' };
		memberModel.create.mockResolvedValue(member);
		authService.createToken.mockResolvedValue('project-jwt');

		const result = await service.completeTelegramSignup({ signupTicket: 'signup-ticket', memberNick: 'golden' });

		expect(memberModel.create).toHaveBeenCalledWith({
			memberNick: 'golden',
			memberTelegramId: 'telegram-123',
			memberAuthType: MemberAuthType.TELEGRAM,
			memberType: MemberType.USER,
			memberFullName: 'Golden Student',
			memberImage: 'https://example.com/avatar.png',
		});
		expect(memberModel.create.mock.calls[0][0]).not.toHaveProperty('memberPhone');
		expect(memberModel.create.mock.calls[0][0]).not.toHaveProperty('memberPassword');
		expect(result.accessToken).toBe('project-jwt');
	});

	it('exchanges the authorization code with PKCE and fixed configured redirect URI', async () => {
		const loggerLog = jest.spyOn((service as any).logger, 'log').mockImplementation();
		httpService.post.mockReturnValue(
			of({
				status: 200,
				data: {
					id_token: 'telegram-id-token',
					access_token: 'telegram-access-token',
					token_type: 'Bearer',
				},
			}),
		);

		await expect((service as any).exchangeAuthorizationCode(loginInput)).resolves.toBe('telegram-id-token');

		const [url, encodedBody, config] = httpService.post.mock.calls[0];
		const body = new URLSearchParams(encodedBody);
		expect(url).toBe('https://oauth.telegram.org/token');
		expect(body.get('grant_type')).toBe('authorization_code');
		expect(body.get('code')).toBe('telegram-code');
		expect(body.get('code_verifier')).toBe('a'.repeat(43));
		expect(body.get('client_id')).toBe('123456789');
		expect(body.get('redirect_uri')).toBe('https://golden-ticket.example/auth/telegram/callback');
		expect(config.headers.Authorization).toBe(
			`Basic ${Buffer.from('123456789:telegram-client-secret').toString('base64')}`,
		);
		expect(loggerLog).toHaveBeenCalledWith('Telegram OAuth exchange fingerprint', {
			traceId: 'trace_id_1234567890',
			clientIdLength: 9,
			clientIdSha256: expect.any(String),
			redirectUriLength: 52,
			redirectUriSha256: expect.any(String),
			codeVerifierLength: 43,
			codeVerifierSha256: expect.any(String),
			derivedCodeChallengeSha256: expect.any(String),
			authorizationCodeLength: 13,
			authorizationCodeSha256: expect.any(String),
			formFieldNames: ['grant_type', 'code', 'redirect_uri', 'client_id', 'code_verifier'],
			basicAuthUsernameEqualsClientId: true,
			clientSecretLength: 22,
		});
		expect(loggerLog).toHaveBeenCalledWith('Telegram OAuth transport result', {
			traceId: 'trace_id_1234567890',
			transport: 'axios',
			status: 200,
			error: undefined,
			errorDescription: undefined,
			hasIdToken: true,
			hasAccessToken: true,
			hasTokenType: true,
		});
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('telegram-id-token');
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('telegram-access-token');
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('telegram-code');
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('a'.repeat(43));
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('telegram-client-secret');
	});

	it('verifies Telegram signature and required OIDC claims', async () => {
		telegramJwtVerify.mockResolvedValue({
			payload: { sub: 'telegram-123', name: 'Golden Student', picture: 'https://example.com/avatar.png' },
		});

		await expect((service as any).verifyTelegramIdToken('telegram-id-token')).resolves.toEqual(
			expect.objectContaining({ sub: 'telegram-123', name: 'Golden Student' }),
		);
		expect(telegramJwtVerify).toHaveBeenCalledWith(
			'telegram-id-token',
			expect.any(Function),
			{
				algorithms: ['RS256'],
				issuer: 'https://oauth.telegram.org',
				audience: '123456789',
				maxTokenAge: '1h',
				clockTolerance: 5,
			},
		);
	});

	it.each(['invalid signature', 'expired token', 'wrong issuer', 'wrong audience'])(
		'rejects an ID token with %s',
		async () => {
			telegramJwtVerify.mockRejectedValue(new Error('invalid token'));
			await expect((service as any).verifyTelegramIdToken('invalid')).rejects.toBeInstanceOf(
				UnauthorizedException,
			);
		},
	);

	it('rejects a failed or replayed authorization code', async () => {
		const loggerLog = jest.spyOn((service as any).logger, 'log').mockImplementation();
		httpService.post.mockReturnValue(
			throwError(() => ({
				response: {
					status: 400,
					data: {
						error: 'invalid_grant',
						error_description: 'Authorization code is invalid',
						access_token: 'must-not-be-logged',
					},
				},
				config: { headers: { Authorization: 'must-not-be-logged' } },
			})),
		);
		await expect((service as any).exchangeAuthorizationCode(loginInput)).rejects.toBeInstanceOf(
			UnauthorizedException,
		);
		expect(loggerLog).toHaveBeenCalledWith('Telegram OAuth transport result', {
			traceId: 'trace_id_1234567890',
			transport: 'axios',
			status: 400,
			error: 'invalid_grant',
			errorDescription: 'Authorization code is invalid',
			hasIdToken: false,
			hasAccessToken: true,
			hasTokenType: false,
		});
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('telegram-code');
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('a'.repeat(43));
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('telegram-client-secret');
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('must-not-be-logged');
	});

	it('uses native fetch only when the temporary debug transport is selected', async () => {
		process.env.TELEGRAM_OAUTH_DEBUG_TRANSPORT = 'fetch';
		const loggerLog = jest.spyOn((service as any).logger, 'log').mockImplementation();
		const fetchMock = jest.fn().mockResolvedValue({
			status: 400,
			json: jest.fn().mockResolvedValue({
				error: 'invalid_client',
				error_description: 'Client authentication failed',
			}),
		});
		global.fetch = fetchMock as any;

		await expect((service as any).exchangeAuthorizationCode(loginInput)).rejects.toBeInstanceOf(
			UnauthorizedException,
		);

		expect(httpService.post).not.toHaveBeenCalled();
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [url, request] = fetchMock.mock.calls[0];
		const body = new URLSearchParams(request.body);
		expect(url).toBe('https://oauth.telegram.org/token');
		expect([...body.keys()]).toEqual(['grant_type', 'code', 'redirect_uri', 'client_id', 'code_verifier']);
		expect(body.get('code')).toBe(loginInput.authorizationCode);
		expect(body.get('code_verifier')).toBe(loginInput.codeVerifier);
		expect(request.headers.Authorization).toBe(
			`Basic ${Buffer.from('123456789:telegram-client-secret').toString('base64')}`,
		);
		expect(loggerLog).toHaveBeenCalledWith('Telegram OAuth transport result', {
			traceId: 'trace_id_1234567890',
			transport: 'fetch',
			status: 400,
			error: 'invalid_client',
			errorDescription: 'Client authentication failed',
			hasIdToken: false,
			hasAccessToken: false,
			hasTokenType: false,
		});
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('telegram-code');
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('a'.repeat(43));
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('telegram-client-secret');
	});

	it('rejects a token exchange response without an ID token', async () => {
		const loggerLog = jest.spyOn((service as any).logger, 'log').mockImplementation();
		httpService.post.mockReturnValue(
			of({ status: 200, data: { access_token: 'not-used', token_type: 'Bearer' } }),
		);
		await expect((service as any).exchangeAuthorizationCode(loginInput)).rejects.toBeInstanceOf(
			UnauthorizedException,
		);
		expect(loggerLog).toHaveBeenCalledWith('Telegram OAuth transport result', {
			traceId: 'trace_id_1234567890',
			transport: 'axios',
			status: 200,
			error: undefined,
			errorDescription: undefined,
			hasIdToken: false,
			hasAccessToken: true,
			hasTokenType: true,
		});
		expect(JSON.stringify(loggerLog.mock.calls)).not.toContain('not-used');
	});

	it.each([MemberStatus.BLOCK, MemberStatus.DELETE])('rejects a %s Telegram member', async (memberStatus) => {
		jest.spyOn(service as any, 'exchangeAuthorizationCode').mockResolvedValue('telegram-id-token');
		jest.spyOn(service as any, 'verifyTelegramIdToken').mockResolvedValue({ sub: 'telegram-123' });
		memberModel.findOne.mockReturnValue({
			exec: jest.fn().mockResolvedValue({ memberStatus, memberNick: 'unavailable' }),
		});

		await expect(service.telegramLogin(loginInput)).rejects.toBeInstanceOf(InternalServerErrorException);
		expect(authService.createToken).not.toHaveBeenCalled();
	});

	it('rejects a signup ticket with the wrong purpose', async () => {
		signupTicketJwt.verifyAsync.mockResolvedValue({ purpose: 'other', telegramSubject: 'telegram-123' });
		await expect(
			service.completeTelegramSignup({ signupTicket: 'invalid-ticket', memberNick: 'golden' }),
		).rejects.toBeInstanceOf(UnauthorizedException);
	});

	it('rejects an expired signup ticket', async () => {
		signupTicketJwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));
		await expect(
			service.completeTelegramSignup({ signupTicket: 'expired-ticket', memberNick: 'golden' }),
		).rejects.toBeInstanceOf(UnauthorizedException);
	});

	it('maps duplicate nickname or Telegram subject conflicts to the existing signup error', async () => {
		signupTicketJwt.verifyAsync.mockResolvedValue({
			purpose: 'telegram_signup',
			telegramSubject: 'telegram-123',
		});
		memberModel.create.mockRejectedValue({ code: 11000 });

		await expect(
			service.completeTelegramSignup({ signupTicket: 'signup-ticket', memberNick: 'taken' }),
		).rejects.toBeInstanceOf(BadRequestException);
	});
});
