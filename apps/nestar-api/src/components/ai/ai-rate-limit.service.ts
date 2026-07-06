import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

type GuestRateEntry = {
	windowStartedAt: number;
	count: number;
};

export type AiGuestRequestContext = {
	allowAccountNudge: boolean;
};

@Injectable()
export class AiRateLimitService {
	private readonly guestRequests = new Map<string, GuestRateEntry>();

	public consumeGuestRequest(clientKey: string, now = Date.now()): AiGuestRequestContext {
		const limit = this.getPositiveInteger(process.env.AI_GUEST_RATE_LIMIT, 5);
		const windowMs = this.getPositiveInteger(process.env.AI_GUEST_RATE_WINDOW_MS, 600000);
		const existing = this.guestRequests.get(clientKey);
		const entry = !existing || now - existing.windowStartedAt >= windowMs
			? { windowStartedAt: now, count: 0 }
			: existing;

		if (entry.count >= limit) {
			throw new HttpException('AI guest limit reached. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
		}

		entry.count += 1;
		this.guestRequests.set(clientKey, entry);
		this.pruneExpiredEntries(now, windowMs);

		return { allowAccountNudge: entry.count === 3 };
	}

	private pruneExpiredEntries(now: number, windowMs: number): void {
		if (this.guestRequests.size < 1000) return;
		for (const [key, entry] of this.guestRequests.entries()) {
			if (now - entry.windowStartedAt >= windowMs) this.guestRequests.delete(key);
		}
	}

	private getPositiveInteger(value: string | undefined, fallback: number): number {
		const parsed = Number(value);
		return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
	}
}
