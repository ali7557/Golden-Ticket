import { HttpException } from '@nestjs/common';
import { AiRateLimitService } from './ai-rate-limit.service';
import { AiGuestRateLimitGuard } from './ai-rate-limit.guard';

describe('AiRateLimitService', () => {
	let service: AiRateLimitService;

	beforeEach(() => {
		service = new AiRateLimitService();
		process.env.AI_GUEST_RATE_LIMIT = '5';
		process.env.AI_GUEST_RATE_WINDOW_MS = '600000';
	});

	it('allows five guest requests and rejects the sixth within the window', () => {
		for (let count = 0; count < 5; count += 1) {
			expect(() => service.consumeGuestRequest('127.0.0.1', 1000)).not.toThrow();
		}
		expect(() => service.consumeGuestRequest('127.0.0.1', 1000)).toThrow(HttpException);
	});

	it('permits an account nudge only on the third request in a window', () => {
		expect(service.consumeGuestRequest('127.0.0.1', 1000).allowAccountNudge).toBe(false);
		expect(service.consumeGuestRequest('127.0.0.1', 1000).allowAccountNudge).toBe(false);
		expect(service.consumeGuestRequest('127.0.0.1', 1000).allowAccountNudge).toBe(true);
		expect(service.consumeGuestRequest('127.0.0.1', 1000).allowAccountNudge).toBe(false);
	});

	it('starts a new allowance after the configured window expires', () => {
		for (let count = 0; count < 5; count += 1) service.consumeGuestRequest('127.0.0.1', 1000);
		expect(() => service.consumeGuestRequest('127.0.0.1', 601001)).not.toThrow();
	});

	it('bypasses guest rate consumption when optional auth resolved a member', () => {
		const consumeGuestRequest = jest.spyOn(service, 'consumeGuestRequest');
		const guard = new AiGuestRateLimitGuard(service);
		const context = {
			contextType: 'graphql',
			getArgByIndex: () => ({ req: { body: { authMember: { _id: 'member-1' } } } }),
		};

		expect(guard.canActivate(context as any)).toBe(true);
		expect(consumeGuestRequest).not.toHaveBeenCalled();
	});
});
