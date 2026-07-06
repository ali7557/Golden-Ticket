import {
	BadRequestException,
	Injectable,
	InternalServerErrorException,
	UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { OAuth2Client, TokenPayload } from 'google-auth-library';
import { Model } from 'mongoose';
import { AuthService } from '../auth/auth.service';
import { CompleteGoogleSignupInput } from '../../libs/dto/auth/google-auth.input';
import { GoogleLoginPayload } from '../../libs/dto/auth/google-auth';
import { Member } from '../../libs/dto/member/member';
import { MemberAuthType, MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { Message } from '../../libs/enums/common.enum';

type GoogleSignupTicket = {
	purpose: 'google_signup';
	googleSubject: string;
	name?: string;
	picture?: string;
};

@Injectable()
export class GoogleAuthService {
	private readonly googleClient = new OAuth2Client();

	constructor(
		@InjectModel('Member') private readonly memberModel: Model<Member>,
		private readonly authService: AuthService,
		private readonly signupTicketJwt: JwtService,
	) {}

	public async googleLogin(idToken: string): Promise<GoogleLoginPayload> {
		const googleProfile = await this.verifyGoogleIdToken(idToken);
		const member = await this.memberModel.findOne({ memberGoogleId: googleProfile.sub }).exec();

		if (member) {
			this.assertMemberCanLogin(member);
			member.accessToken = await this.authService.createToken(member);
			return { member, requiresNickname: false };
		}

		const signupTicket = await this.signupTicketJwt.signAsync(
			{
				purpose: 'google_signup',
				googleSubject: googleProfile.sub,
				name: googleProfile.name,
				picture: googleProfile.picture,
			},
			{
				secret: this.getSignupTicketSecret(),
				expiresIn: (process.env.GOOGLE_SIGNUP_TOKEN_TTL ?? '10m') as any,
			},
		);

		return { requiresNickname: true, signupTicket };
	}

	public async completeGoogleSignup(input: CompleteGoogleSignupInput): Promise<Member> {
		const ticket = await this.verifySignupTicket(input.signupTicket);

		try {
			const member = await this.memberModel.create({
				memberNick: input.memberNick,
				memberGoogleId: ticket.googleSubject,
				memberAuthType: MemberAuthType.GOOGLE,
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

	private async verifyGoogleIdToken(idToken: string): Promise<TokenPayload & { sub: string }> {
		const clientId = process.env.GOOGLE_CLIENT_ID;
		if (!clientId) throw new InternalServerErrorException('Google authentication is not configured.');

		try {
			const loginTicket = await this.googleClient.verifyIdToken({ idToken, audience: clientId });
			const payload = loginTicket.getPayload();
			if (!payload?.sub) throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
			return payload as TokenPayload & { sub: string };
		} catch (err) {
			if (err instanceof UnauthorizedException) throw err;
			throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
		}
	}

	private async verifySignupTicket(signupTicket: string): Promise<GoogleSignupTicket> {
		try {
			const payload = await this.signupTicketJwt.verifyAsync<GoogleSignupTicket>(signupTicket, {
				secret: this.getSignupTicketSecret(),
			});
			if (payload.purpose !== 'google_signup' || !payload.googleSubject) {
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

	private getSignupTicketSecret(): string {
		const secret = process.env.GOOGLE_SIGNUP_TOKEN_SECRET;
		if (!secret) throw new InternalServerErrorException('Google signup tickets are not configured.');
		return secret;
	}
}
