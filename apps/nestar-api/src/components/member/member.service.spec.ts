import { MemberService } from './member.service';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';

describe('MemberService authorization hardening', () => {
	const memberId = '507f1f77bcf86cd799439011' as any;
	const memberModel = {
		create: jest.fn(),
		findOneAndUpdate: jest.fn(),
	};
	const authService = {
		hashPassword: jest.fn().mockResolvedValue('hashed-password'),
		createToken: jest.fn().mockResolvedValue('access-token'),
	};
	const service = new MemberService(memberModel as any, {} as any, authService as any, {} as any, {} as any);

	beforeEach(() => {
		jest.clearAllMocks();
	});

	const mockCreatedMember = () => {
		const member = { memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE, accessToken: undefined };
		memberModel.create.mockResolvedValue(member);
		return member;
	};

	it.each([MemberType.AGENT, MemberType.ADMIN])('forces public signup requesting %s to USER', async (requestedType) => {
		mockCreatedMember();
		await service.signup({
			memberNick: 'student',
			memberPassword: 'secret1',
			memberPhone: '01000000000',
			memberType: requestedType,
		});

		expect(memberModel.create).toHaveBeenCalledWith(expect.objectContaining({ memberType: MemberType.USER }));
		expect(memberModel.create).not.toHaveBeenCalledWith(expect.objectContaining({ memberType: requestedType }));
	});

	it.each([
		['USER', MemberType.USER, MemberType.AGENT],
		['AGENT', MemberType.AGENT, MemberType.ADMIN],
	])('prevents a %s from changing role through updateMember', async (_label, currentType, requestedType) => {
		const updated = { _id: memberId, memberType: currentType, memberStatus: MemberStatus.ACTIVE, memberNick: 'updated' };
		const exec = jest.fn().mockResolvedValue(updated);
		memberModel.findOneAndUpdate.mockReturnValue({ exec });

		await service.updateMember(memberId, {
			_id: memberId,
			memberNick: 'updated',
			memberType: requestedType,
			memberStatus: MemberStatus.BLOCK,
		});

		expect(memberModel.findOneAndUpdate).toHaveBeenCalledWith(
			{ _id: memberId, memberStatus: MemberStatus.ACTIVE },
			{ _id: memberId, memberNick: 'updated' },
			{ new: true },
		);
	});

	it('allows ordinary profile updates', async () => {
		const updated = { _id: memberId, memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE, memberNick: 'newnick' };
		memberModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue(updated) });

		const result = await service.updateMember(memberId, { _id: memberId, memberNick: 'newnick', memberDesc: 'Updated profile' });

		expect(memberModel.findOneAndUpdate).toHaveBeenCalledWith(
			{ _id: memberId, memberStatus: MemberStatus.ACTIVE },
			{ _id: memberId, memberNick: 'newnick', memberDesc: 'Updated profile' },
			{ new: true },
		);
		expect(result.accessToken).toBe('access-token');
	});

	it('allows the admin service operation to change role and status', async () => {
		const adminUpdate = { _id: memberId, memberType: MemberType.AGENT, memberStatus: MemberStatus.BLOCK };
		const updated = { ...adminUpdate };
		memberModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue(updated) });

		const result = await service.updateMemberByAdmin(adminUpdate);

		expect(memberModel.findOneAndUpdate).toHaveBeenCalledWith({ _id: memberId }, adminUpdate, { new: true });
		expect(result).toEqual(updated);
	});
});
