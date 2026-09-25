import {
	BadRequestException,
	Inject,
	Injectable,
	InternalServerErrorException,
	UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { createRemoteJWKSet, JWTPayload, jwtVerify } from 'jose';
import { Model } from 'mongoose';
import { AuthService } from '../auth/auth.service';
import { CompleteTelegramSignupInput, TelegramLoginInput } from '../../libs/dto/auth/telegram-auth.input';
import { TelegramLoginPayload } from '../../libs/dto/auth/telegram-auth';
import { Member } from '../../libs/dto/member/member';
import { MemberAuthType, MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { Message } from '../../libs/enums/common.enum';

const TELEGRAM_ISSUER = 'https://oauth.telegram.org';
const TELEGRAM_JWKS_ENDPOINT = 'https://oauth.telegram.org/.well-known/jwks.json';
export const TELEGRAM_JWT_VERIFIER = 'TELEGRAM_JWT_VERIFIER';

type TelegramProfile = JWTPayload & {
	sub: string;
	name?: string;
	picture?: string;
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
		private readonly authService: AuthService,
		private readonly signupTicketJwt: JwtService,
		@Inject(TELEGRAM_JWT_VERIFIER) private readonly telegramJwtVerify: typeof jwtVerify,
	) {}

	public async telegramLogin(input: TelegramLoginInput): Promise<TelegramLoginPayload> {
		const telegramProfile = await this.verifyTelegramIdToken(input.idToken);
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

	private getSignupTicketSecret(): string {
		const secret = process.env.TELEGRAM_SIGNUP_TOKEN_SECRET;
		if (!secret) throw new InternalServerErrorException('Telegram signup tickets are not configured.');
		return secret;
	}
}
