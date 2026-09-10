import { MemberService } from './member.service';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import * as bcrypt from 'bcryptjs';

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

	it.each([
		['omitted', undefined],
		['USER', MemberType.USER],
		['AGENT', MemberType.AGENT],
		['ADMIN', MemberType.ADMIN],
	])('forces public signup requesting %s to USER', async (_label, requestedType) => {
		mockCreatedMember();
		await service.signup({
			memberNick: 'student',
			memberPassword: 'secret1',
			memberPhone: '01000000000',
			memberType: requestedType,
		});

		expect(memberModel.create).toHaveBeenCalledWith({
			memberNick: 'student',
			memberPassword: 'hashed-password',
			memberPhone: '01000000000',
			memberType: MemberType.USER,
		});
	});

	it.each([
		['USER to AGENT', MemberType.USER, MemberType.AGENT],
		['USER to ADMIN', MemberType.USER, MemberType.ADMIN],
		['AGENT to ADMIN', MemberType.AGENT, MemberType.ADMIN],
	])('prevents %s through updateMember', async (_label, currentType, requestedType) => {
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

		const profileUpdate = {
			_id: memberId,
			memberNick: 'newnick',
			memberFullName: 'Golden Student',
			memberPhone: '01011112222',
			memberAddress: 'Seoul',
			memberDesc: 'Updated profile',
			memberImage: 'uploads/member/profile.jpg',
		};
		const result = await service.updateMember(memberId, profileUpdate);

		expect(memberModel.findOneAndUpdate).toHaveBeenCalledWith(
			{ _id: memberId, memberStatus: MemberStatus.ACTIVE },
			profileUpdate,
			{ new: true },
		);
		expect(result.accessToken).toBe('access-token');
		expect(authService.hashPassword).not.toHaveBeenCalled();
	});

	it('hashes a plaintext password before an authenticated member update', async () => {
		const plaintext = 'newSecret1';
		const hashedPassword = await bcrypt.hash(plaintext, 10);
		authService.hashPassword.mockResolvedValueOnce(hashedPassword);
		const updated = { _id: memberId, memberStatus: MemberStatus.ACTIVE };
		memberModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue(updated) });

		await service.updateMember(memberId, { _id: memberId, memberPassword: plaintext });

		expect(authService.hashPassword).toHaveBeenCalledTimes(1);
		expect(authService.hashPassword).toHaveBeenCalledWith(plaintext);
		const persistedUpdate = memberModel.findOneAndUpdate.mock.calls[0][1];
		expect(persistedUpdate.memberPassword).not.toBe(plaintext);
		await expect(bcrypt.compare(plaintext, persistedUpdate.memberPassword)).resolves.toBe(true);
	});

	it('allows the admin service operation to change role and status', async () => {
		const adminUpdate = { _id: memberId, memberType: MemberType.AGENT, memberStatus: MemberStatus.BLOCK };
		const updated = { ...adminUpdate };
		memberModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue(updated) });

		const result = await service.updateMemberByAdmin(adminUpdate);

		expect(memberModel.findOneAndUpdate).toHaveBeenCalledWith({ _id: memberId }, adminUpdate, { new: true });
		expect(result).toEqual(updated);
		expect(authService.hashPassword).not.toHaveBeenCalled();
	});

	it('hashes a plaintext password before an admin member update', async () => {
		const plaintext = 'adminSecret';
		const hashedPassword = await bcrypt.hash(plaintext, 10);
		authService.hashPassword.mockResolvedValueOnce(hashedPassword);
		const updated = { _id: memberId, memberStatus: MemberStatus.ACTIVE };
		memberModel.findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue(updated) });

		await service.updateMemberByAdmin({ _id: memberId, memberPassword: plaintext });

		expect(authService.hashPassword).toHaveBeenCalledTimes(1);
		expect(authService.hashPassword).toHaveBeenCalledWith(plaintext);
		const persistedUpdate = memberModel.findOneAndUpdate.mock.calls[0][1];
		expect(persistedUpdate.memberPassword).not.toBe(plaintext);
		await expect(bcrypt.compare(plaintext, persistedUpdate.memberPassword)).resolves.toBe(true);
	});
});
