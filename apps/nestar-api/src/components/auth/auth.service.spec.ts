import { UnauthorizedException } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import { AuthService } from './auth.service';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';

describe('AuthService', () => {
	const jwtService = {
		signAsync: jest.fn(),
		verifyAsync: jest.fn(),
	};
	const memberModel = {
		findById: jest.fn(),
	};
	let service: AuthService;

	beforeEach(() => {
		jest.clearAllMocks();
		service = new AuthService(jwtService as any, memberModel as any);
	});

	const mockCurrentMember = (member: Record<string, unknown> | null) => {
		const exec = jest.fn().mockResolvedValue(member);
		const lean = jest.fn().mockReturnValue({ exec });
		const select = jest.fn().mockReturnValue({ lean });
		memberModel.findById.mockReturnValue({ select });
		return { select };
	};

	it('returns the existing decoded payload with current active identity fields', async () => {
		const memberId = new ObjectId();
		jwtService.verifyAsync.mockResolvedValue({
			_id: memberId.toHexString(),
			memberNick: 'golden',
			memberType: MemberType.USER,
			memberStatus: MemberStatus.ACTIVE,
			iat: 1,
			exp: 2,
		});
		const query = mockCurrentMember({
			_id: memberId,
			memberType: MemberType.USER,
			memberStatus: MemberStatus.ACTIVE,
		});

		await expect(service.verifyToken('valid-token')).resolves.toEqual({
			_id: memberId,
			memberNick: 'golden',
			memberType: MemberType.USER,
			memberStatus: MemberStatus.ACTIVE,
			iat: 1,
			exp: 2,
		});
		expect(memberModel.findById).toHaveBeenCalledWith(memberId);
		expect(query.select).toHaveBeenCalledWith('_id memberType memberStatus');
	});

	it('uses the current USER role when an ADMIN has been demoted', async () => {
		const memberId = new ObjectId();
		jwtService.verifyAsync.mockResolvedValue({
			_id: memberId.toHexString(),
			memberType: MemberType.ADMIN,
			memberStatus: MemberStatus.ACTIVE,
		});
		mockCurrentMember({ _id: memberId, memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE });

		await expect(service.verifyToken('stale-admin-token')).resolves.toEqual(expect.objectContaining({
			_id: memberId,
			memberType: MemberType.USER,
			memberStatus: MemberStatus.ACTIVE,
		}));
	});

	it.each([MemberStatus.BLOCK, MemberStatus.DELETE])('rejects a current %s member', async (memberStatus) => {
		const memberId = new ObjectId();
		jwtService.verifyAsync.mockResolvedValue({
			_id: memberId.toHexString(),
			memberType: MemberType.USER,
			memberStatus: MemberStatus.ACTIVE,
		});
		mockCurrentMember({ _id: memberId, memberType: MemberType.USER, memberStatus });

		await expect(service.verifyToken('stale-status-token')).rejects.toBeInstanceOf(UnauthorizedException);
	});

	it('rejects a token whose member no longer exists', async () => {
		const memberId = new ObjectId();
		jwtService.verifyAsync.mockResolvedValue({
			_id: memberId.toHexString(),
			memberType: MemberType.USER,
			memberStatus: MemberStatus.ACTIVE,
		});
		mockCurrentMember(null);

		await expect(service.verifyToken('missing-member-token')).rejects.toBeInstanceOf(UnauthorizedException);
	});

	it.each(['invalid-token', 'expired-token'])('preserves JWT rejection for %s', async (token) => {
		jwtService.verifyAsync.mockRejectedValue(new Error('JWT rejected'));

		await expect(service.verifyToken(token)).rejects.toThrow('JWT rejected');
		expect(memberModel.findById).not.toHaveBeenCalled();
	});
});
