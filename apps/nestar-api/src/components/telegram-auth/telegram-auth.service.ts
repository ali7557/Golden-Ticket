import {
	BadRequestException,
	Inject,
	Injectable,
	InternalServerErrorException,
	UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { createHmac, timingSafeEqual } from 'crypto';
import { createRemoteJWKSet, JWTPayload, jwtVerify } from 'jose';
import { Model } from 'mongoose';
import { AuthService } from '../auth/auth.service';
import {
	CompleteTelegramSignupInput,
	TelegramLoginInput,
	TelegramMiniAppLoginInput,
} from '../../libs/dto/auth/telegram-auth.input';
import { TelegramLoginPayload } from '../../libs/dto/auth/telegram-auth';
import { Member } from '../../libs/dto/member/member';
import { MemberAuthType, MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { Message } from '../../libs/enums/common.enum';
import { TelegramMiniAppSession } from '../../schemas/TelegramMiniAppSession.model';

const TELEGRAM_ISSUER = 'https://oauth.telegram.org';
const TELEGRAM_JWKS_ENDPOINT = 'https://oauth.telegram.org/.well-known/jwks.json';
const DEFAULT_MINI_APP_AUTH_MAX_AGE_SECONDS = 3600;
const MINI_APP_CLOCK_TOLERANCE_SECONDS = 30;
export const TELEGRAM_JWT_VERIFIER = 'TELEGRAM_JWT_VERIFIER';

type TelegramProfile = JWTPayload & {
	sub: string;
	name?: string;
	picture?: string;
};

type TelegramMiniAppUser = {
	id: number;
	first_name?: string;
	last_name?: string;
	photo_url?: string;
};

type VerifiedTelegramMiniAppData = {
	profile: TelegramProfile;
	initDataHash: string;
	authDate: number;
};

type TelegramSignupTicket = {
	purpose: 'telegram_signup';
	telegramSubject: string;
	name?: string;
	picture?: string;
};

@Injectable()
export class TelegramAuthService {
	private readonly telegramJwks = createRemoteJWKSet(new URL(TELEGRAM_JWKS_ENDPOINT));

	constructor(
		@InjectModel('Member') private readonly memberModel: Model<Member>,
		@InjectModel('TelegramMiniAppSession')
		private readonly telegramMiniAppSessionModel: Model<TelegramMiniAppSession>,
		private readonly authService: AuthService,
		private readonly signupTicketJwt: JwtService,
		@Inject(TELEGRAM_JWT_VERIFIER) private readonly telegramJwtVerify: typeof jwtVerify,
	) {}

	public async telegramLogin(input: TelegramLoginInput): Promise<TelegramLoginPayload> {
		const telegramProfile = await this.verifyTelegramIdToken(input.idToken);
		return await this.loginWithVerifiedTelegramProfile(telegramProfile);
	}

	public async telegramMiniAppLogin(input: TelegramMiniAppLoginInput): Promise<TelegramLoginPayload> {
		const verifiedData = this.verifyTelegramMiniAppInitData(input.initData);
		await this.consumeTelegramMiniAppInitData(verifiedData);
		return await this.loginWithVerifiedTelegramProfile(verifiedData.profile);
	}

	public async completeTelegramSignup(input: CompleteTelegramSignupInput): Promise<Member> {
		const ticket = await this.verifySignupTicket(input.signupTicket);

		try {
			const member = await this.memberModel.create({
				memberNick: input.memberNick,
				memberTelegramId: ticket.telegramSubject,
				memberAuthType: MemberAuthType.TELEGRAM,
				memberType: MemberType.USER,
				memberFullName: ticket.name,
				memberImage: ticket.picture ?? '',
			});

			member.accessToken = await this.authService.createToken(member);
			return member;
		} catch (err: any) {
			if (err?.code === 11000) {
				throw new BadRequestException(Message.USED_MEMBER_NICK_OR_PHONE);
			}
			throw new InternalServerErrorException(Message.CREATE_FAILED);
		}
	}

	private async loginWithVerifiedTelegramProfile(telegramProfile: TelegramProfile): Promise<TelegramLoginPayload> {
		const member = await this.memberModel.findOne({ memberTelegramId: telegramProfile.sub }).exec();

		if (member) {
			this.assertMemberCanLogin(member);
			member.accessToken = await this.authService.createToken(member);
			return { member, requiresNickname: false };
		}

		const signupTicket = await this.signupTicketJwt.signAsync(
			{
				purpose: 'telegram_signup',
				telegramSubject: telegramProfile.sub,
				name: telegramProfile.name,
				picture: telegramProfile.picture,
			},
			{
				secret: this.getSignupTicketSecret(),
				expiresIn: (process.env.TELEGRAM_SIGNUP_TOKEN_TTL ?? '10m') as any,
			},
		);

		return { requiresNickname: true, signupTicket };
	}

	private async verifyTelegramIdToken(idToken: string): Promise<TelegramProfile> {
		const clientId = this.getTelegramClientId();
		try {
			const { payload } = await this.telegramJwtVerify(idToken, this.telegramJwks, {
				algorithms: ['RS256'],
				issuer: TELEGRAM_ISSUER,
				audience: clientId,
				maxTokenAge: '1h',
				clockTolerance: 5,
			});
			if (!payload.sub || typeof payload.exp !== 'number') {
				throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
			}
			return {
				...payload,
				sub: payload.sub,
				name: typeof payload.name === 'string' ? payload.name : undefined,
				picture: typeof payload.picture === 'string' ? payload.picture : undefined,
			};
		} catch (err) {
			if (err instanceof UnauthorizedException) throw err;
			throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
		}
	}

	private verifyTelegramMiniAppInitData(initData: string): VerifiedTelegramMiniAppData {
		try {
			const params = new URLSearchParams(initData);
			const receivedHash = params.get('hash');
			const authDateValue = params.get('auth_date');
			const rawUser = params.get('user');
			if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash) || !authDateValue || !rawUser) {
				throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
			}

			const dataCheckString = [...params.entries()]
				.filter(([key]) => key !== 'hash')
				.sort(([left], [right]) => left.localeCompare(right))
				.map(([key, value]) => `${key}=${value}`)
				.join('\n');
			const secretKey = createHmac('sha256', 'WebAppData').update(this.getTelegramBotToken()).digest();
			const expectedHash = createHmac('sha256', secretKey).update(dataCheckString).digest();
			const suppliedHash = Buffer.from(receivedHash, 'hex');
			if (suppliedHash.length !== expectedHash.length || !timingSafeEqual(suppliedHash, expectedHash)) {
				throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
			}

			const authDate = Number(authDateValue);
			const now = Math.floor(Date.now() / 1000);
			const maxAge = this.getMiniAppAuthMaxAgeSeconds();
			if (
				!Number.isInteger(authDate) ||
				authDate <= 0 ||
				authDate > now + MINI_APP_CLOCK_TOLERANCE_SECONDS ||
				now - authDate > maxAge
			) {
				throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
			}

			const user = JSON.parse(rawUser) as TelegramMiniAppUser;
			if (!Number.isSafeInteger(user.id) || user.id <= 0) {
				throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
			}
			const name = [user.first_name, user.last_name].filter((value) => typeof value === 'string' && value).join(' ');
			return {
				profile: {
					sub: String(user.id),
					name: name || undefined,
					picture: typeof user.photo_url === 'string' ? user.photo_url : undefined,
				},
				initDataHash: receivedHash.toLowerCase(),
				authDate,
			};
		} catch (err) {
			if (err instanceof InternalServerErrorException) throw err;
			throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
		}
	}

	private async consumeTelegramMiniAppInitData(verifiedData: VerifiedTelegramMiniAppData): Promise<void> {
		try {
			await this.telegramMiniAppSessionModel.updateOne(
				{ _id: verifiedData.initDataHash },
				{
					$setOnInsert: {
						expiresAt: new Date((verifiedData.authDate + this.getMiniAppAuthMaxAgeSeconds()) * 1000),
					},
				},
				{ upsert: true },
			);
		} catch (err: any) {
			// Concurrent upserts for the same verified initData can race on the unique _id.
			// The existing record already represents the same valid request, so this is successful idempotency.
			if (err?.code === 11000) return;
			throw new InternalServerErrorException('Telegram Mini App authentication could not be completed.');
		}
	}

	private async verifySignupTicket(signupTicket: string): Promise<TelegramSignupTicket> {
		try {
			const payload = await this.signupTicketJwt.verifyAsync<TelegramSignupTicket>(signupTicket, {
				secret: this.getSignupTicketSecret(),
			});
			if (payload.purpose !== 'telegram_signup' || !payload.telegramSubject) {
				throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
			}
			return payload;
		} catch (err) {
			if (err instanceof InternalServerErrorException) throw err;
			throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
		}
	}

	private assertMemberCanLogin(member: Member): void {
		if (member.memberStatus === MemberStatus.DELETE) {
			throw new InternalServerErrorException(Message.NO_MEMBER_NICK);
		}
		if (member.memberStatus === MemberStatus.BLOCK) {
			throw new InternalServerErrorException(Message.BLOCKED_USER);
		}
	}

	private getTelegramClientId(): string {
		const clientId = process.env.TELEGRAM_CLIENT_ID;
		if (!clientId) {
			throw new InternalServerErrorException('Telegram authentication is not configured.');
		}
		return clientId;
	}

	private getTelegramBotToken(): string {
		const botToken = process.env.TELEGRAM_BOT_TOKEN;
		if (!botToken) throw new InternalServerErrorException('Telegram Mini App authentication is not configured.');
		return botToken;
	}

	private getMiniAppAuthMaxAgeSeconds(): number {
		const configuredValue = Number(
			process.env.TELEGRAM_MINI_APP_AUTH_MAX_AGE_SECONDS ?? DEFAULT_MINI_APP_AUTH_MAX_AGE_SECONDS,
		);
		if (!Number.isInteger(configuredValue) || configuredValue <= 0) {
			throw new InternalServerErrorException('Telegram Mini App authentication is not configured.');
		}
		return configuredValue;
	}

	private getSignupTicketSecret(): string {
		const secret = process.env.TELEGRAM_SIGNUP_TOKEN_SECRET;
		if (!secret) throw new InternalServerErrorException('Telegram signup tickets are not configured.');
		return secret;
	}
}
