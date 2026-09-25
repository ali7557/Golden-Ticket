import { createHmac } from 'crypto';
import { BadRequestException, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { TelegramAuthService } from './telegram-auth.service';
import { MemberAuthType, MemberStatus, MemberType } from '../../libs/enums/member.enum';

describe('TelegramAuthService', () => {
	const memberModel = {
		findOne: jest.fn(),
		create: jest.fn(),
	};
	const telegramMiniAppSessionModel = { updateOne: jest.fn() };
	const authService = { createToken: jest.fn() };
	const signupTicketJwt = { signAsync: jest.fn(), verifyAsync: jest.fn() };
	const telegramJwtVerify = jest.fn();
	const loginInput = { idToken: 'telegram-id-token' };
	const createMiniAppInitData = (user: Record<string, unknown>, authDate = Math.floor(Date.now() / 1000)): string => {
		const values = new URLSearchParams({
			auth_date: String(authDate),
			query_id: 'mini-app-query',
			user: JSON.stringify(user),
		});
		const dataCheckString = [...values.entries()]
			.sort(([left], [right]) => left.localeCompare(right))
			.map(([key, value]) => `${key}=${value}`)
			.join('\n');
		const secretKey = createHmac('sha256', 'WebAppData').update(process.env.TELEGRAM_BOT_TOKEN!).digest();
		values.set('hash', createHmac('sha256', secretKey).update(dataCheckString).digest('hex'));
		return values.toString();
	};
	let service: TelegramAuthService;

	beforeEach(() => {
		jest.clearAllMocks();
		process.env.TELEGRAM_CLIENT_ID = '123456789';
		process.env.TELEGRAM_BOT_TOKEN = '123456789:test-bot-token';
		process.env.TELEGRAM_MINI_APP_AUTH_MAX_AGE_SECONDS = '3600';
		telegramMiniAppSessionModel.updateOne.mockResolvedValue({ acknowledged: true, upsertedCount: 1 });
		process.env.TELEGRAM_SIGNUP_TOKEN_SECRET = 'telegram-signup-secret';
		service = new TelegramAuthService(
			memberModel as any,
			telegramMiniAppSessionModel as any,
			authService as any,
			signupTicketJwt as any,
			telegramJwtVerify as any,
		);
	});

	it('verifies the library ID token and returns a signup ticket for a new Telegram identity', async () => {
		telegramJwtVerify.mockResolvedValue({
			payload: {
				sub: 'telegram-123',
				exp: Math.floor(Date.now() / 1000) + 3600,
				name: 'Golden Student',
				picture: 'https://example.com/avatar.png',
			},
		});
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
		signupTicketJwt.signAsync.mockResolvedValue('signup-ticket');

		await expect(service.telegramLogin(loginInput)).resolves.toEqual({
			requiresNickname: true,
			signupTicket: 'signup-ticket',
		});
		expect(telegramJwtVerify).toHaveBeenCalledWith('telegram-id-token', expect.any(Function), {
			algorithms: ['RS256'],
			issuer: 'https://oauth.telegram.org',
			audience: '123456789',
			maxTokenAge: '1h',
			clockTolerance: 5,
		});
		expect(memberModel.findOne).toHaveBeenCalledWith({ memberTelegramId: 'telegram-123' });
		expect(memberModel.create).not.toHaveBeenCalled();
		expect(signupTicketJwt.signAsync).toHaveBeenCalledWith(
			expect.objectContaining({
				purpose: 'telegram_signup',
				telegramSubject: 'telegram-123',
				picture: 'https://example.com/avatar.png',
			}),
			expect.objectContaining({ secret: 'telegram-signup-secret' }),
		);
	});

	it('uses only the verified immutable subject to find an existing Telegram member', async () => {
		const member = { memberStatus: MemberStatus.ACTIVE, memberNick: 'golden' };
		telegramJwtVerify.mockResolvedValue({
			payload: {
				sub: 'telegram-123',
				exp: Math.floor(Date.now() / 1000) + 3600,
				preferred_username: 'changeable_username',
			},
		});
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(member) });
		authService.createToken.mockResolvedValue('project-jwt');

		const result = await service.telegramLogin(loginInput);

		expect(memberModel.findOne).toHaveBeenCalledWith({ memberTelegramId: 'telegram-123' });
		expect(result).toEqual({ member: { ...member, accessToken: 'project-jwt' }, requiresNickname: false });
		expect(authService.createToken).toHaveBeenCalledWith(member);
	});

	it('validates Mini App initData and uses the verified user ID for the existing login flow', async () => {
		const initData = createMiniAppInitData({
			id: 987654321,
			first_name: 'Golden',
			last_name: 'Student',
			username: 'mutable_username',
			photo_url: 'https://example.com/telegram-avatar.png',
		});
		const member = { memberStatus: MemberStatus.ACTIVE, memberNick: 'golden' };
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(member) });
		authService.createToken.mockResolvedValue('project-jwt');

		await expect(service.telegramMiniAppLogin({ initData })).resolves.toEqual({
			member: { ...member, accessToken: 'project-jwt' },
			requiresNickname: false,
		});
		expect(telegramMiniAppSessionModel.updateOne).toHaveBeenCalledWith(
			{ _id: expect.stringMatching(/^[a-f0-9]{64}$/) },
			{ $setOnInsert: { expiresAt: expect.any(Date) } },
			{ upsert: true },
		);
		expect(memberModel.findOne).toHaveBeenCalledWith({ memberTelegramId: '987654321' });
		expect(telegramJwtVerify).not.toHaveBeenCalled();
	});

	it('does not overwrite an existing member image from a verified Mini App photo', async () => {
		const initData = createMiniAppInitData({
			id: 987654321,
			first_name: 'Golden',
			photo_url: 'https://example.com/telegram-avatar.png',
		});
		const member = {
			memberStatus: MemberStatus.ACTIVE,
			memberNick: 'golden',
			memberImage: 'https://example.com/chosen-avatar.png',
		};
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(member) });
		authService.createToken.mockResolvedValue('project-jwt');

		await service.telegramMiniAppLogin({ initData });

		expect(member.memberImage).toBe('https://example.com/chosen-avatar.png');
		expect(memberModel.create).not.toHaveBeenCalled();
		expect(signupTicketJwt.signAsync).not.toHaveBeenCalled();
	});

	it('returns the existing Telegram signup ticket flow for a new Mini App identity', async () => {
		const initData = createMiniAppInitData({
			id: 987654321,
			first_name: 'Golden',
			last_name: 'Student',
			photo_url: 'https://example.com/telegram-avatar.png',
		});
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
		signupTicketJwt.signAsync.mockResolvedValue('signup-ticket');

		await expect(service.telegramMiniAppLogin({ initData })).resolves.toEqual({
			requiresNickname: true,
			signupTicket: 'signup-ticket',
		});
		expect(signupTicketJwt.signAsync).toHaveBeenCalledWith(
			expect.objectContaining({
				purpose: 'telegram_signup',
				telegramSubject: '987654321',
				name: 'Golden Student',
				picture: 'https://example.com/telegram-avatar.png',
			}),
			expect.any(Object),
		);
	});

	it('keeps the Mini App signup ticket picture empty when photo_url is unavailable', async () => {
		const initData = createMiniAppInitData({ id: 987654321, first_name: 'Golden' });
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
		signupTicketJwt.signAsync.mockResolvedValue('signup-ticket');

		await expect(service.telegramMiniAppLogin({ initData })).resolves.toEqual({
			requiresNickname: true,
			signupTicket: 'signup-ticket',
		});
		expect(signupTicketJwt.signAsync).toHaveBeenCalledWith(
			expect.objectContaining({
				telegramSubject: '987654321',
				picture: undefined,
			}),
			expect.any(Object),
		);
	});

	it('rejects tampered Mini App initData before parsing or member lookup', async () => {
		const initData = new URLSearchParams(createMiniAppInitData({ id: 987654321, first_name: 'Golden' }));
		initData.set('user', JSON.stringify({ id: 111111111, first_name: 'Attacker' }));

		await expect(service.telegramMiniAppLogin({ initData: initData.toString() })).rejects.toBeInstanceOf(
			UnauthorizedException,
		);
		expect(telegramMiniAppSessionModel.updateOne).not.toHaveBeenCalled();
		expect(memberModel.findOne).not.toHaveBeenCalled();
	});

	it('rejects stale Mini App initData', async () => {
		const initData = createMiniAppInitData(
			{ id: 987654321, first_name: 'Golden' },
			Math.floor(Date.now() / 1000) - 3601,
		);

		await expect(service.telegramMiniAppLogin({ initData })).rejects.toBeInstanceOf(UnauthorizedException);
		expect(telegramMiniAppSessionModel.updateOne).not.toHaveBeenCalled();
		expect(memberModel.findOne).not.toHaveBeenCalled();
	});

	it('accepts the same valid Mini App initData repeatedly', async () => {
		const initData = createMiniAppInitData({ id: 987654321, first_name: 'Golden' });
		const member = { memberStatus: MemberStatus.ACTIVE, memberNick: 'golden' };
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(member) });
		authService.createToken.mockResolvedValue('project-jwt');

		await expect(service.telegramMiniAppLogin({ initData })).resolves.toEqual({
			member: { ...member, accessToken: 'project-jwt' },
			requiresNickname: false,
		});
		telegramMiniAppSessionModel.updateOne.mockResolvedValue({ acknowledged: true, matchedCount: 1 });
		await expect(service.telegramMiniAppLogin({ initData })).resolves.toEqual({
			member: { ...member, accessToken: 'project-jwt' },
			requiresNickname: false,
		});
		expect(telegramMiniAppSessionModel.updateOne).toHaveBeenCalledTimes(2);
	});

	it('treats a duplicate-key upsert race for verified Mini App initData as success', async () => {
		const initData = createMiniAppInitData({ id: 987654321, first_name: 'Golden' });
		const member = { memberStatus: MemberStatus.ACTIVE, memberNick: 'golden' };
		telegramMiniAppSessionModel.updateOne.mockRejectedValue({ code: 11000 });
		memberModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(member) });
		authService.createToken.mockResolvedValue('project-jwt');

		await expect(service.telegramMiniAppLogin({ initData })).resolves.toEqual({
			member: { ...member, accessToken: 'project-jwt' },
			requiresNickname: false,
		});
	});

	it('rejects Mini App initData dated beyond the clock tolerance', async () => {
		const initData = createMiniAppInitData({ id: 987654321, first_name: 'Golden' }, Math.floor(Date.now() / 1000) + 31);

		await expect(service.telegramMiniAppLogin({ initData })).rejects.toBeInstanceOf(UnauthorizedException);
		expect(telegramMiniAppSessionModel.updateOne).not.toHaveBeenCalled();
		expect(memberModel.findOne).not.toHaveBeenCalled();
	});

	it('does not parse malformed Mini App user data until after a valid hash', async () => {
		const params = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: '{bad-json' });
		params.set('hash', '0'.repeat(64));

		await expect(service.telegramMiniAppLogin({ initData: params.toString() })).rejects.toBeInstanceOf(
			UnauthorizedException,
		);
		expect(telegramMiniAppSessionModel.updateOne).not.toHaveBeenCalled();
		expect(memberModel.findOne).not.toHaveBeenCalled();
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

	it('creates a Telegram member with an empty image when the verified profile has no picture', async () => {
		signupTicketJwt.verifyAsync.mockResolvedValue({
			purpose: 'telegram_signup',
			telegramSubject: 'telegram-123',
			name: 'Golden Student',
		});
		const member = { memberNick: 'golden', memberImage: '' };
		memberModel.create.mockResolvedValue(member);
		authService.createToken.mockResolvedValue('project-jwt');

		await service.completeTelegramSignup({ signupTicket: 'signup-ticket', memberNick: 'golden' });

		expect(memberModel.create).toHaveBeenCalledWith(expect.objectContaining({ memberImage: '' }));
	});

	it.each(['invalid signature', 'expired token', 'wrong issuer', 'wrong audience'])(
		'rejects an ID token with %s',
		async () => {
			telegramJwtVerify.mockRejectedValue(new Error('invalid token'));
			await expect(service.telegramLogin(loginInput)).rejects.toBeInstanceOf(UnauthorizedException);
			expect(memberModel.findOne).not.toHaveBeenCalled();
		},
	);

	it('rejects an ID token without an immutable subject', async () => {
		telegramJwtVerify.mockResolvedValue({ payload: { name: 'Untrusted' } });
		await expect(service.telegramLogin(loginInput)).rejects.toBeInstanceOf(UnauthorizedException);
		expect(memberModel.findOne).not.toHaveBeenCalled();
	});

	it.each([MemberStatus.BLOCK, MemberStatus.DELETE])('rejects a %s Telegram member', async (memberStatus) => {
		telegramJwtVerify.mockResolvedValue({
			payload: { sub: 'telegram-123', exp: Math.floor(Date.now() / 1000) + 3600 },
		});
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
