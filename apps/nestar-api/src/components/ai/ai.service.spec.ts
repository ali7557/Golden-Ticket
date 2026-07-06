import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AiChatInput } from '../../libs/dto/ai/ai.input';
import { MemberAuthType, MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { AiService } from './ai.service';

describe('AiService', () => {
	const responsesCreate = jest.fn();
	const openai = { responses: { create: responsesCreate } };
	const conversationJwt = { signAsync: jest.fn(), verifyAsync: jest.fn() };
	let service: AiService;

	beforeEach(() => {
		jest.clearAllMocks();
		process.env.OPENAI_MODEL = 'gpt-4.1-mini';
		process.env.AI_CONVERSATION_TOKEN_SECRET = 'conversation-secret';
		process.env.AI_CONVERSATION_TOKEN_TTL = '24h';
		service = new AiService(openai as any, conversationJwt as any);
	});

	it('returns a structured answer for a guest without retaining conversation state', async () => {
		responsesCreate.mockResolvedValue({
			id: 'resp_guest',
			output_text: JSON.stringify({ answer: 'Start with the eligibility checklist.', suggestions: ['Check documents'] }),
		});

		const result = await service.chat({ message: '  How should I begin?  ' }, null, {
			allowAccountNudge: false,
		});

		expect(result).toEqual({
			answer: 'Start with the eligibility checklist.',
			suggestions: ['Check documents'],
			conversationId: undefined,
			authenticated: false,
		});
		expect(responsesCreate).toHaveBeenCalledWith(
			expect.objectContaining({
				model: 'gpt-4.1-mini',
				input: 'How should I begin?',
				store: false,
				max_output_tokens: 500,
				previous_response_id: undefined,
				text: { format: expect.objectContaining({ type: 'json_schema', strict: true }) },
			}),
		);
	});

	it('returns a signed continuation token for an authenticated member', async () => {
		responsesCreate.mockResolvedValue({
			id: 'resp_auth',
			output_text: JSON.stringify({ answer: 'Here is a personalized checklist.', suggestions: [] }),
		});
		conversationJwt.signAsync.mockResolvedValue('signed-conversation');
		const member = {
			_id: 'member-1',
			memberNick: 'golden',
			memberFullName: 'Golden Student',
			memberType: MemberType.USER,
			memberStatus: MemberStatus.ACTIVE,
			memberAuthType: MemberAuthType.GOOGLE,
			memberPhone: 'private-phone',
			memberGoogleId: 'private-provider-id',
		} as any;

		const result = await service.chat({ message: 'Personalize my plan' }, member);

		expect(result.authenticated).toBe(true);
		expect(result.conversationId).toBe('signed-conversation');
		expect(responsesCreate).toHaveBeenCalledWith(expect.objectContaining({ store: true }));
		const instructions = responsesCreate.mock.calls[0][0].instructions as string;
		expect(instructions).toContain('golden');
		expect(instructions).toContain('Golden Student');
		expect(instructions).not.toContain('private-phone');
		expect(instructions).not.toContain('private-provider-id');
		expect(instructions).toContain('Do not infer nationality, residency, grades, degree level');
		expect(instructions).toContain('Ask the student when that information is needed');
		expect(conversationJwt.signAsync).toHaveBeenCalledWith(
			{ purpose: 'ai_conversation', memberId: 'member-1', previousResponseId: 'resp_auth' },
			expect.objectContaining({ secret: 'conversation-secret' }),
		);
	});

	it('uses a valid member-bound continuation token as previous_response_id', async () => {
		conversationJwt.verifyAsync.mockResolvedValue({
			purpose: 'ai_conversation',
			memberId: 'member-1',
			previousResponseId: 'resp_previous',
		});
		conversationJwt.signAsync.mockResolvedValue('next-conversation');
		responsesCreate.mockResolvedValue({
			id: 'resp_next',
			output_text: JSON.stringify({ answer: 'Continue with step two.', suggestions: [] }),
		});

		await service.chat(
			{ message: 'Continue', conversationId: 'signed-previous' },
			{ _id: 'member-1', memberNick: 'golden', memberType: MemberType.USER } as any,
		);

		expect(responsesCreate).toHaveBeenCalledWith(
			expect.objectContaining({ previous_response_id: 'resp_previous' }),
		);
	});

	it('rejects guest continuation and a token belonging to another member', async () => {
		await expect(
			service.chat({ message: 'Continue', conversationId: 'guest-token' }, null),
		).rejects.toBeInstanceOf(BadRequestException);

		conversationJwt.verifyAsync.mockResolvedValue({
			purpose: 'ai_conversation',
			memberId: 'another-member',
			previousResponseId: 'resp_previous',
		});
		await expect(
			service.chat(
				{ message: 'Continue', conversationId: 'wrong-member-token' },
				{ _id: 'member-1', memberNick: 'golden' } as any,
			),
		).rejects.toBeInstanceOf(BadRequestException);
	});

	it('rejects an expired or malformed authenticated conversation token', async () => {
		conversationJwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));
		await expect(
			service.chat(
				{ message: 'Continue', conversationId: 'expired-token' },
				{ _id: 'member-1', memberNick: 'golden' } as any,
			),
		).rejects.toBeInstanceOf(BadRequestException);
		expect(responsesCreate).not.toHaveBeenCalled();
	});

	it('allows the account recommendation only when guest context permits it', async () => {
		responsesCreate.mockResolvedValue({
			id: 'resp_guest',
			output_text: JSON.stringify({ answer: 'Create a checklist.', suggestions: [] }),
		});

		await service.chat({ message: 'Help me' }, null, { allowAccountNudge: true });
		const allowedInstructions = responsesCreate.mock.calls[0][0].instructions as string;
		expect(allowedInstructions).toContain('free Golden Ticket account');
		expect(allowedInstructions).toContain('at most one brief, non-intrusive sentence');

		await service.chat({ message: 'Can I use this before signing up?' }, null, {
			allowAccountNudge: false,
		});
		const disabledInstructions = responsesCreate.mock.calls[1][0].instructions as string;
		expect(disabledInstructions).toContain('Do not make an unsolicited recommendation');
		expect(disabledInstructions).toContain('directly asks about signing up');
	});

	it('supplies Golden Ticket domain, multilingual, and current-information boundaries', async () => {
		responsesCreate.mockResolvedValue({
			id: 'resp_domain',
			output_text: JSON.stringify({ answer: 'Golden Ticket guidance.', suggestions: [] }),
		});

		await service.chat({ message: 'What is GKS?' }, null, { allowAccountNudge: false });

		const instructions = responsesCreate.mock.calls[0][0].instructions as string;
		expect(instructions).toContain(
			'Golden Ticket is an AI-powered scholarship discovery and study-abroad platform for international students',
		);
		expect(instructions).toContain('GKS means Global Korea Scholarship');
		expect(instructions).toContain('Korean Government');
		expect(instructions).toContain('National Institute for International Education (NIIED)');
		expect(instructions).toContain('MEXT, DAAD, Chevening, Erasmus+, Fulbright, CSC, KAIST');
		expect(instructions).toContain("same language as the user's message");
		expect(instructions).toContain('Uzbek questions receive Uzbek answers');
		expect(instructions).toContain('Korean questions receive Korean answers');
		expect(instructions).toContain('no scholarship database retrieval, web search, browsing, tools');
		expect(instructions).toContain('government immigration authority, embassy, or consulate');
		expect(instructions).toContain('degree level, field of study, nationality or residency');
		expect(instructions).toContain('Keep every suggestion in the same language as the answer');
	});

	it('rejects empty or oversized messages before calling OpenAI', async () => {
		await expect(service.chat({ message: '   ' }, null)).rejects.toBeInstanceOf(BadRequestException);
		await expect(service.chat({ message: 'a'.repeat(2001) }, null)).rejects.toBeInstanceOf(BadRequestException);
		expect(responsesCreate).not.toHaveBeenCalled();
	});

	it('returns a safe error for malformed output or OpenAI failure', async () => {
		responsesCreate.mockResolvedValueOnce({ id: 'resp_bad', output_text: 'not-json' });
		await expect(service.chat({ message: 'Help me' }, null)).rejects.toBeInstanceOf(
			ServiceUnavailableException,
		);

		const loggerWarn = jest.spyOn((service as any).logger, 'warn').mockImplementation();
		responsesCreate.mockRejectedValueOnce(
			Object.assign(new Error('rate limit exceeded'), {
				status: 429,
				code: 'rate_limit_exceeded',
				type: 'requests',
				request: { body: 'private request body' },
				response: { data: 'private response' },
				apiKey: 'private-api-key',
				jwt: 'private-jwt',
				conversationToken: 'private-conversation-token',
			}),
		);
		await expect(service.chat({ message: 'Try again' }, null)).rejects.toMatchObject({
			message: 'AI assistant is temporarily unavailable. Please try again.',
		});
		expect(loggerWarn).toHaveBeenCalledWith({
			status: 429,
			code: 'rate_limit_exceeded',
			type: 'requests',
			message: 'rate limit exceeded',
		});
	});

	it('does not require AI configuration for service construction but fails safely when called', async () => {
		const unconfigured = new AiService(null, conversationJwt as any);
		await expect(unconfigured.chat({ message: 'Hello' }, null)).rejects.toBeInstanceOf(
			ServiceUnavailableException,
		);
	});

	it('validates whitespace and maximum length at the DTO boundary', async () => {
		const emptyErrors = await validate(plainToInstance(AiChatInput, { message: '   ' }));
		const longErrors = await validate(plainToInstance(AiChatInput, { message: 'a'.repeat(2001) }));
		expect(emptyErrors.length).toBeGreaterThan(0);
		expect(longErrors.length).toBeGreaterThan(0);
	});
});
