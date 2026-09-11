import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { ObjectId } from 'bson';
import { BoardArticleService } from './board-article.service';
import { BoardArticleCategory, BoardArticleStoryTopic } from '../../libs/enums/board-article.enum';
import { Direction } from '../../libs/enums/common.enum';
import { ScholarshipProgram } from '../../libs/enums/property.enum';

describe('BoardArticleService student stories contract', () => {
	const memberId = new ObjectId();
	const articleId = new ObjectId();
	const scholarshipId = new ObjectId();
	const createdArticle = { _id: articleId, articleCategory: BoardArticleCategory.FREE };
	const exec: jest.Mock = jest.fn();
	const aggregate: jest.Mock = jest.fn(() => ({ exec }));
	const findOneAndUpdate: jest.Mock = jest.fn(() => ({ exec }));
	const findOne: jest.Mock = jest.fn(() => ({ lean: () => ({ exec }) }));
	const findByIdAndUpdate: jest.Mock = jest.fn(() => ({ exec }));
	const distinctExec: jest.Mock = jest.fn();
	const distinct: jest.Mock = jest.fn(() => ({ exec: distinctExec }));
	const boardArticleModel = {
		create: jest.fn(),
		findOne,
		findByIdAndUpdate,
		findOneAndUpdate,
		aggregate,
	};
	const propertyModel = { exists: jest.fn(), distinct };
	const memberService = { memberStatsEditor: jest.fn(), getPublicMember: jest.fn() };
	const viewService = { recordView: jest.fn() };
	const likeService = { checkLikeExistence: jest.fn() };
	const service = new BoardArticleService(
		boardArticleModel as any,
		propertyModel as any,
		memberService as any,
		viewService as any,
		likeService as any,
	);
	const legacyInput = {
		articleCategory: BoardArticleCategory.FREE,
		articleTitle: 'Legacy article',
		articleContent: 'Legacy article content',
	};

	beforeEach(() => {
		jest.clearAllMocks();
		boardArticleModel.create.mockResolvedValue(createdArticle);
		memberService.memberStatsEditor.mockResolvedValue({});
		propertyModel.exists.mockResolvedValue(true);
		findOneAndUpdate.mockReturnValue({ exec });
		aggregate.mockReturnValue({ exec });
		findOne.mockReturnValue({ lean: () => ({ exec }) });
		findByIdAndUpdate.mockReturnValue({ exec });
		viewService.recordView.mockResolvedValue(false);
		likeService.checkLikeExistence.mockResolvedValue(false);
		memberService.getPublicMember.mockResolvedValue({ _id: memberId });
		exec.mockResolvedValue(createdArticle);
		distinctExec.mockResolvedValue([]);
	});

	it('returns an ACTIVE article to its owner without recording a view', async () => {
		const ownerArticle = { ...createdArticle, memberId, articleStatus: 'ACTIVE', articleViews: 0 };
		exec.mockResolvedValueOnce(ownerArticle);

		await expect(service.getMyBoardArticle(memberId as any, articleId as any)).resolves.toBe(ownerArticle);
		expect(findOne).toHaveBeenCalledWith({ _id: articleId, memberId, articleStatus: 'ACTIVE' });
		expect(viewService.recordView).not.toHaveBeenCalled();
		expect(findByIdAndUpdate).not.toHaveBeenCalled();
	});

	it("does not return another member's article", async () => {
		const otherMemberId = new ObjectId();
		exec.mockResolvedValueOnce(null);

		await expect(service.getMyBoardArticle(otherMemberId as any, articleId as any)).rejects.toBeInstanceOf(
			InternalServerErrorException,
		);
		expect(findOne).toHaveBeenCalledWith({ _id: articleId, memberId: otherMemberId, articleStatus: 'ACTIVE' });
		expect(viewService.recordView).not.toHaveBeenCalled();
	});

	it('does not return a deleted article through the owner query', async () => {
		exec.mockResolvedValueOnce(null);

		await expect(service.getMyBoardArticle(memberId as any, articleId as any)).rejects.toBeInstanceOf(
			InternalServerErrorException,
		);
		expect(findOne).toHaveBeenCalledWith({ _id: articleId, memberId, articleStatus: 'ACTIVE' });
		expect(viewService.recordView).not.toHaveBeenCalled();
	});

	it('keeps public article view recording and increment behavior unchanged', async () => {
		const publicArticle = { ...createdArticle, memberId, articleStatus: 'ACTIVE', articleViews: 0 };
		viewService.recordView.mockResolvedValueOnce(true);
		exec.mockResolvedValueOnce(publicArticle).mockResolvedValueOnce({ ...publicArticle, articleViews: 1 });

		await service.getBoardArticle(memberId as any, articleId as any);
		expect(findOne).toHaveBeenCalledWith({ _id: articleId, articleStatus: 'ACTIVE' });
		expect(viewService.recordView).toHaveBeenCalledWith({
			memberId,
			viewRefId: articleId,
			viewGroup: 'ARTICLE',
		});
		expect(findByIdAndUpdate).toHaveBeenCalledWith(articleId, { $inc: { articleViews: 1 } }, { new: true });
	});
	it('creates a legacy article without new fields', async () => {
		await expect(service.createBoardArticle(memberId as any, { ...legacyInput } as any)).resolves.toBe(createdArticle);
		expect(boardArticleModel.create).toHaveBeenCalledWith(expect.objectContaining(legacyInput));
		expect(propertyModel.exists).not.toHaveBeenCalled();
	});

	it('creates an article with a story topic', async () => {
		const input = { ...legacyInput, storyTopic: BoardArticleStoryTopic.LIFE_ABROAD };
		await service.createBoardArticle(memberId as any, input as any);
		expect(boardArticleModel.create).toHaveBeenCalledWith(expect.objectContaining(input));
	});

	it('creates an article with an existing scholarship reference', async () => {
		await service.createBoardArticle(memberId as any, { ...legacyInput, relatedScholarshipId: scholarshipId.toHexString() } as any);
		expect(propertyModel.exists).toHaveBeenCalledWith({ _id: scholarshipId });
		expect(boardArticleModel.create).toHaveBeenCalledWith(expect.objectContaining({ relatedScholarshipId: scholarshipId }));
	});

	it('rejects malformed and nonexistent scholarship references', async () => {
		await expect(
			service.createBoardArticle(memberId as any, { ...legacyInput, relatedScholarshipId: 'invalid' } as any),
		).rejects.toBeInstanceOf(BadRequestException);
		propertyModel.exists.mockResolvedValueOnce(false);
		await expect(
			service.createBoardArticle(memberId as any, { ...legacyInput, relatedScholarshipId: scholarshipId.toHexString() } as any),
		).rejects.toBeInstanceOf(BadRequestException);
	});

	it.each([
		'https://youtube.com/watch?v=abc',
		'https://www.youtube.com/watch?v=abc&list=123#fragment',
		'https://m.youtube.com/watch?v=abc',
		'https://youtu.be/abc?t=10#fragment',
	])('accepts supported YouTube URL %s unchanged', async (youtubeUrl) => {
		await service.createBoardArticle(memberId as any, { ...legacyInput, youtubeUrl } as any);
		expect(boardArticleModel.create).toHaveBeenCalledWith(expect.objectContaining({ youtubeUrl }));
	});

	it.each([
		'http://youtube.com/watch?v=abc',
		'https://music.youtube.com/watch?v=abc',
		'https://user:pass@youtube.com/watch?v=abc',
		'https://youtube.com:443/watch?v=abc',
		'https://youtube.com:444/watch?v=abc',
		'https://youtube.com/watch?v=',
		'https://youtube.com/embed/abc',
		'https://youtube.com/shorts/abc',
		'https://youtube.com/live/abc',
		'https://youtu.be/',
		'https://youtu.be/abc/extra',
	])('rejects unsupported YouTube URL %s', async (youtubeUrl) => {
		await expect(
			service.createBoardArticle(memberId as any, { ...legacyInput, youtubeUrl } as any),
		).rejects.toBeInstanceOf(BadRequestException);
	});

	it.each([
		['storyTopic', BoardArticleStoryTopic.CAREER],
		['relatedScholarshipId', scholarshipId.toHexString()],
		['youtubeUrl', 'https://youtu.be/update-video'],
	])('updates %s', async (field, value) => {
		await service.updateBoardArticle(memberId as any, { _id: articleId, [field]: value } as any);
		const update = findOneAndUpdate.mock.calls[0][1];
		expect(update).toEqual(expect.objectContaining({ [field]: field === 'relatedScholarshipId' ? scholarshipId : value }));
	});

	it.each(['storyTopic', 'relatedScholarshipId', 'youtubeUrl'])('clears %s with explicit null', async (field) => {
		await service.updateBoardArticle(memberId as any, { _id: articleId, [field]: null } as any);
		expect(findOneAndUpdate.mock.calls[0][1]).toEqual(expect.objectContaining({ [field]: null }));
		expect(propertyModel.exists).not.toHaveBeenCalled();
	});

	it('validates student-story fields on admin updates', async () => {
		await expect(
			service.updateBoardArticleByAdmin({ _id: articleId, youtubeUrl: 'https://youtube.com/shorts/nope' } as any),
		).rejects.toBeInstanceOf(BadRequestException);
		expect(findOneAndUpdate).not.toHaveBeenCalled();
	});

	it('combines new and legacy filters without changing paging or sorting', async () => {
		exec.mockResolvedValueOnce([{ list: [], metaCounter: [{ total: 0 }] }]);
		await service.getBoardArticles(memberId as any, {
			page: 2,
			limit: 5,
			sort: 'articleViews',
			direction: Direction.ASC,
			search: {
				articleCategory: BoardArticleCategory.NEWS,
				storyTopic: BoardArticleStoryTopic.ACADEMICS,
				relatedScholarshipId: scholarshipId.toHexString(),
				text: 'award',
				memberId: memberId.toHexString(),
			},
		} as any);
		const pipeline = aggregate.mock.calls[0][0];
		expect(pipeline[0].$match).toEqual({
			articleStatus: 'ACTIVE',
			articleCategory: BoardArticleCategory.NEWS,
			storyTopic: BoardArticleStoryTopic.ACADEMICS,
			relatedScholarshipId: scholarshipId,
			articleTitle: { $regex: expect.any(RegExp) },
			memberId,
		});
		expect(pipeline[1]).toEqual({ $sort: { articleViews: Direction.ASC } });
		expect(pipeline[2].$facet.list.slice(0, 2)).toEqual([{ $skip: 5 }, { $limit: 5 }]);
	});

	it.each([
		['storyTopic', BoardArticleStoryTopic.STUDENT_TIPS],
		['relatedScholarshipId', scholarshipId.toHexString()],
		['articleCategory', BoardArticleCategory.RECOMMEND],
	])('filters independently by %s', async (field, value) => {
		exec.mockResolvedValueOnce([{ list: [], metaCounter: [] }]);
		await service.getBoardArticles(memberId as any, { page: 1, limit: 10, search: { [field]: value } } as any);
		const match = aggregate.mock.calls[0][0][0].$match;
		expect(match[field]).toEqual(field === 'relatedScholarshipId' ? scholarshipId : value);
	});

	it('resolves every scholarship ID for a programme and filters stories with $in', async () => {
		const secondScholarshipId = new ObjectId();
		distinctExec.mockResolvedValueOnce([scholarshipId, secondScholarshipId]);
		exec.mockResolvedValueOnce([{ list: [], metaCounter: [] }]);

		await service.getBoardArticles(memberId as any, {
			page: 1,
			limit: 10,
			search: { scholarshipProgram: ScholarshipProgram.GKS },
		} as any);

		expect(distinct).toHaveBeenCalledWith('_id', { scholarshipProgram: ScholarshipProgram.GKS });
		expect(distinct.mock.calls[0][1]).not.toHaveProperty('scholarshipTitle');
		expect(distinct.mock.calls[0][1]).not.toHaveProperty('providerName');
		expect(aggregate.mock.calls[0][0][0].$match).toEqual({
			articleStatus: 'ACTIVE',
			relatedScholarshipId: { $in: [scholarshipId, secondScholarshipId] },
		});
	});

	it('returns an empty article result when no scholarships match the programme', async () => {
		distinctExec.mockResolvedValueOnce([]);

		await expect(service.getBoardArticles(memberId as any, {
			page: 1,
			limit: 10,
			search: { scholarshipProgram: ScholarshipProgram.DAAD },
		} as any)).resolves.toEqual({ list: [], metaCounter: [] });

		expect(distinct).toHaveBeenCalledWith('_id', { scholarshipProgram: ScholarshipProgram.DAAD });
		expect(aggregate).not.toHaveBeenCalled();
	});

	it('keeps default sorting and pagination unchanged without new filters', async () => {
		exec.mockResolvedValueOnce([{ list: [], metaCounter: [] }]);
		await service.getBoardArticles(memberId as any, { page: 1, limit: 10, search: {} } as any);
		const pipeline = aggregate.mock.calls[0][0];
		expect(pipeline[0]).toEqual({ $match: { articleStatus: 'ACTIVE' } });
		expect(pipeline[1]).toEqual({ $sort: { createdAt: Direction.DESC } });
		expect(pipeline[2].$facet.list.slice(0, 2)).toEqual([{ $skip: 0 }, { $limit: 10 }]);
	});
});
