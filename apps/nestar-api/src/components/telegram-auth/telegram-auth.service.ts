import {
	BadRequestException,
	Inject,
	Injectable,
	InternalServerErrorException,
	Logger,
	UnauthorizedException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { createRemoteJWKSet, JWTPayload, jwtVerify } from 'jose';
import { Model } from 'mongoose';
import { firstValueFrom } from 'rxjs';
import { createHash } from 'crypto';
import { AuthService } from '../auth/auth.service';
import { CompleteTelegramSignupInput, TelegramLoginInput } from '../../libs/dto/auth/telegram-auth.input';
import { TelegramLoginPayload } from '../../libs/dto/auth/telegram-auth';
import { Member } from '../../libs/dto/member/member';
import { MemberAuthType, MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { Message } from '../../libs/enums/common.enum';

const TELEGRAM_ISSUER = 'https://oauth.telegram.org';
const TELEGRAM_TOKEN_ENDPOINT = 'https://oauth.telegram.org/token';
const TELEGRAM_JWKS_ENDPOINT = 'https://oauth.telegram.org/.well-known/jwks.json';
export const TELEGRAM_JWT_VERIFIER = 'TELEGRAM_JWT_VERIFIER';

type TelegramTokenResponse = {
	id_token?: string;
	access_token?: string;
	token_type?: string;
	error?: string;
	error_description?: string;
};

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
	private readonly logger = new Logger(TelegramAuthService.name);
	private readonly telegramJwks = createRemoteJWKSet(new URL(TELEGRAM_JWKS_ENDPOINT));

	constructor(
		@InjectModel('Member') private readonly memberModel: Model<Member>,
		private readonly authService: AuthService,
		private readonly signupTicketJwt: JwtService,
		private readonly httpService: HttpService,
		@Inject(TELEGRAM_JWT_VERIFIER) private readonly telegramJwtVerify: typeof jwtVerify,
	) {}

	public async telegramLogin(input: TelegramLoginInput): Promise<TelegramLoginPayload> {
		const idToken = await this.exchangeAuthorizationCode(input);
		const telegramProfile = await this.verifyTelegramIdToken(idToken);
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

	private async exchangeAuthorizationCode(input: TelegramLoginInput): Promise<string> {
		const { clientId, clientSecret, redirectUri } = this.getTelegramConfig();
		let responseStatus: number | undefined;
		let responseData: TelegramTokenResponse | undefined;
		const sha256 = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');
		const derivedCodeChallenge = createHash('sha256').update(input.codeVerifier, 'utf8').digest('base64url');
		const basicAuthUsername = clientId;
		const basicAuthPassword = clientSecret;
		const body = new URLSearchParams({
			grant_type: 'authorization_code',
			code: input.authorizationCode,
			redirect_uri: redirectUri,
			client_id: clientId,
			code_verifier: input.codeVerifier,
		});
		this.logger.log('Telegram OAuth exchange fingerprint', {
			traceId: input.traceId,
			clientIdLength: clientId.length,
			clientIdSha256: sha256(clientId),
			redirectUriLength: redirectUri.length,
			redirectUriSha256: sha256(redirectUri),
			codeVerifierLength: input.codeVerifier.length,
			codeVerifierSha256: sha256(input.codeVerifier),
			derivedCodeChallengeSha256: sha256(derivedCodeChallenge),
			authorizationCodeLength: input.authorizationCode.length,
			authorizationCodeSha256: sha256(input.authorizationCode),
			formFieldNames: [...body.keys()],
			basicAuthUsernameEqualsClientId: basicAuthUsername === clientId,
			clientSecretLength: clientSecret.length,
		});

		try {
			const response = await firstValueFrom(
				this.httpService.post<TelegramTokenResponse>(TELEGRAM_TOKEN_ENDPOINT, body.toString(), {
					headers: {
						Authorization: `Basic ${Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')}`,
						'Content-Type': 'application/x-www-form-urlencoded',
					},
				}),
			);
			responseStatus = response.status;
			responseData = response.data;
			this.logger.log('Telegram token exchange response', {
				traceId: input.traceId,
				status: response.status,
				hasIdToken: Boolean(response.data.id_token),
				hasAccessToken: Boolean(response.data.access_token),
				hasTokenType: Boolean(response.data.token_type),
				error: response.data.error,
				errorDescription: response.data.error_description,
			});
			if (!response.data.id_token) throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
			return response.data.id_token;
		} catch (err: any) {
			const failureStatus = err?.response?.status ?? responseStatus;
			const failureData = err?.response?.data ?? responseData;
			this.logger.error('Telegram token exchange failed', {
				traceId: input.traceId,
				status: failureStatus,
				error: failureData?.error,
				errorDescription: failureData?.error_description,
				hasIdToken: Boolean(failureData?.id_token),
				hasAccessToken: Boolean(failureData?.access_token),
				hasTokenType: Boolean(failureData?.token_type),
			});
			throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
		}
	}

	private async verifyTelegramIdToken(idToken: string): Promise<TelegramProfile> {
		const { clientId } = this.getTelegramConfig();
		try {
			const { payload } = await this.telegramJwtVerify(idToken, this.telegramJwks, {
				algorithms: ['RS256'],
				issuer: TELEGRAM_ISSUER,
				audience: clientId,
				maxTokenAge: '1h',
				clockTolerance: 5,
			});
			if (!payload.sub) throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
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

	private getTelegramConfig(): { clientId: string; clientSecret: string; redirectUri: string } {
		const clientId = process.env.TELEGRAM_CLIENT_ID;
		const clientSecret = process.env.TELEGRAM_CLIENT_SECRET;
		const redirectUri = process.env.TELEGRAM_REDIRECT_URI;
		if (!clientId || !clientSecret || !redirectUri) {
			throw new InternalServerErrorException('Telegram authentication is not configured.');
		}
		return { clientId, clientSecret, redirectUri };
	}

	private getSignupTicketSecret(): string {
		const secret = process.env.TELEGRAM_SIGNUP_TOKEN_SECRET;
		if (!secret) throw new InternalServerErrorException('Telegram signup tickets are not configured.');
		return secret;
	}
}
