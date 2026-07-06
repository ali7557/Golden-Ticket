import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { Member } from '../../libs/dto/member/member';
import { CompleteGoogleSignupInput, GoogleLoginInput } from '../../libs/dto/auth/google-auth.input';
import { GoogleLoginPayload } from '../../libs/dto/auth/google-auth';
import { GoogleAuthService } from './google-auth.service';

@Resolver()
export class GoogleAuthResolver {
	constructor(private readonly googleAuthService: GoogleAuthService) {}

	@Mutation(() => GoogleLoginPayload)
	public async googleLogin(@Args('input') input: GoogleLoginInput): Promise<GoogleLoginPayload> {
		return await this.googleAuthService.googleLogin(input.idToken);
	}

	@Mutation(() => Member)
	public async completeGoogleSignup(@Args('input') input: CompleteGoogleSignupInput): Promise<Member> {
		return await this.googleAuthService.completeGoogleSignup(input);
	}
}
