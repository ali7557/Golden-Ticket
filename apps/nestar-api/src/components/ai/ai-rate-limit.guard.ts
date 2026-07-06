import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AiRateLimitService } from './ai-rate-limit.service';

@Injectable()
export class AiGuestRateLimitGuard implements CanActivate {
	constructor(private readonly rateLimitService: AiRateLimitService) {}

	public canActivate(context: ExecutionContext | any): boolean {
		if (context.contextType !== 'graphql') return false;

		const request = context.getArgByIndex(2).req;
		if (request.body.authMember) return true;

		const clientKey = request.ip || request.socket?.remoteAddress || 'unknown';
		request.body.aiGuestContext = this.rateLimitService.consumeGuestRequest(clientKey);
		return true;
	}
}
