import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import { BoardArticle, BoardArticles } from '../../libs/dto/board-article/board-article';
import { MemberService } from '../member/member.service';
import { ViewService } from '../view/view.service';
import { AllBoardArticlesInquiry, BoardArticleInput, BoardArticlesInquiry } from '../../libs/dto/board-article/board-article.input';
import { Direction, Message } from '../../libs/enums/common.enum';
import { StatisticModifier, T } from '../../libs/types/common';
import { BoardArticleStatus } from '../../libs/enums/board-article.enum';
import { ViewGroup } from '../../libs/enums/view.enum';
import { BoardArticleUpdate } from '../../libs/dto/board-article/board-article.update';
import { lookupAuthMemberLiked, lookupMember, shapeIntoMongoObjectId } from '../../libs/config';
import { LikeInput } from '../../libs/dto/like/like.input';
import { LikeGroup } from '../../libs/enums/like.enum';
import { LikeService } from '../like/like.service';

@Injectable()
export class BoardArticleService {
    constructor(
        @InjectModel('BoardArticle') private readonly boardArticleModel: Model<BoardArticle>,
        @InjectModel('Property') private readonly propertyModel: Model<T>,
        private memberService: MemberService,
        private viewService: ViewService,
        private likeService: LikeService,
    ) {}

    public async createBoardArticle(memberId: ObjectId, input: BoardArticleInput): Promise<BoardArticle> {
        await this.validateStoryFields(input);
        input.memberId = memberId;
        try {
            const result = await this.boardArticleModel.create(input);
            console.log("result:", result);
            
            await this.memberService.memberStatsEditor({
                _id: memberId,
                targetKey: "memberArticles",
                modifier: 1,
            });

            return result;
        } catch (err) {
            console.log("Error, service. createBoardArticle:", err.message);
            throw new BadRequestException(Message.CREATE_FAILED);
        }
    }

    public async getBoardArticle(memberId: ObjectId, articleId: ObjectId): Promise<BoardArticle> {
        const search: T = {
            _id: articleId,
            articleStatus: BoardArticleStatus.ACTIVE,
        };

        const targetBoardArticle = await this.boardArticleModel.findOne(search).lean().exec();
        if (!targetBoardArticle) throw new InternalServerErrorException(Message.NO_DATA_FOUND);

        if(memberId) {
            const viewInput = { memberId: memberId, viewRefId: articleId, viewGroup: ViewGroup.ARTICLE};
            const newView = await this.viewService.recordView(viewInput);
            if(newView) {
                await this.boardArticleStatsEditor({ _id: articleId, targetKey: "articleViews", modifier: 1 });
                targetBoardArticle.articleViews++;
            }

            const likeInput = {memberId: memberId, likeRefId: articleId, likeGroup: LikeGroup.ARTICLE};
			//@ts-ignore
			targetBoardArticle.meLiked = await this.likeService.checkLikeExistence(likeInput);
        }

        //@ts-ignore
        targetBoardArticle.memberData = await this.memberService.getPublicMember(null, targetBoardArticle.memberId);
        return targetBoardArticle;
    }

    public async getMyBoardArticle(memberId: ObjectId, articleId: ObjectId): Promise<BoardArticle> {
        const search: T = {
            _id: articleId,
            memberId,
            articleStatus: BoardArticleStatus.ACTIVE,
        };

        const targetBoardArticle = await this.boardArticleModel.findOne(search).lean().exec();
        if (!targetBoardArticle) throw new InternalServerErrorException(Message.NO_DATA_FOUND);
        return targetBoardArticle;
    }

    public async updateBoardArticle(memberId: ObjectId, input: BoardArticleUpdate): Promise<BoardArticle> {
        const { _id, articleStatus } = input;
        await this.validateStoryFields(input);

        const result = await this.boardArticleModel
            .findOneAndUpdate({
                _id: _id, memberId: memberId, articleStatus: BoardArticleStatus.ACTIVE
            }, 
            input, 
            { new: true })
            .exec();
        
        if(!result) throw new InternalServerErrorException(Message.UPDATE_FAILED);

        if(articleStatus === BoardArticleStatus.DELETE) {
            await this.memberService.memberStatsEditor({
                _id: memberId,
                targetKey: "memberArticles",
                modifier: -1,
            });
        }

        return result;
    }

    public async getBoardArticles(memberId: ObjectId, input: BoardArticlesInquiry): Promise<BoardArticles> {
        const { articleCategory, storyTopic, relatedScholarshipId, scholarshipProgram, text } = input.search;
        const match: T = { articleStatus: BoardArticleStatus.ACTIVE };
        const sort: T = { [input?.sort ?? "createdAt"]: input?.direction ?? Direction.DESC };

        if(articleCategory) match.articleCategory = articleCategory;
        if(storyTopic) match.storyTopic = storyTopic;
        let relatedScholarshipObjectId: ObjectId | undefined;
        if(relatedScholarshipId) {
            try {
                relatedScholarshipObjectId = shapeIntoMongoObjectId(relatedScholarshipId);
                match.relatedScholarshipId = relatedScholarshipObjectId;
            } catch {
                throw new BadRequestException('Invalid scholarship reference.');
            }
        }
        if (scholarshipProgram) {
            let scholarshipIds = await this.propertyModel.distinct('_id', { scholarshipProgram }).exec();
            if (relatedScholarshipObjectId) {
                scholarshipIds = scholarshipIds.filter((id) => String(id) === String(relatedScholarshipObjectId));
            }
            if (!scholarshipIds.length) return { list: [], metaCounter: [] };
            match.relatedScholarshipId = { $in: scholarshipIds };
        }
        if(text) match.articleTitle = { $regex: new RegExp(text, "i") };
        if(input.search?.memberId) {
            match.memberId = shapeIntoMongoObjectId(input.search.memberId);
        }
        console.log("match:", match);
        
        const result = await this.boardArticleModel
            .aggregate([
                {$match: match},
                {$sort: sort},
                {
                    $facet: {
                        list: [
                            { $skip: (input.page - 1) * input.limit }, 
                            { $limit: input.limit },
                            lookupAuthMemberLiked(memberId),
                            lookupMember,
                            { $unwind: "$memberData" },
                        ],
                        metaCounter: [{ $count: "total" }],
                    },
                },
            ])
            .exec();
        if(!result.length) throw new InternalServerErrorException(Message.NO_DATA_FOUND);

        return result[0];
    }

    public async likeTargetBoardArticle(memberId: ObjectId, likeRefId: ObjectId): Promise<BoardArticle> {
        const target = await this.boardArticleModel
             .findOne({ _id: likeRefId, articleStatus: BoardArticleStatus.ACTIVE })
             .exec();
        if(!target) throw new InternalServerErrorException(Message.NO_DATA_FOUND);

        const input: LikeInput = {
            memberId: memberId,
            likeRefId: likeRefId,
            likeGroup: LikeGroup.ARTICLE
        };

        const modifier: number = await this.likeService.toggleLike(input);
        const result = await this.boardArticleStatsEditor({ _id: likeRefId, targetKey: "articleLikes", modifier: modifier });

        if(!result) throw new InternalServerErrorException(Message.SOMETHING_WENT_WRONG);
        return result;
    }

    public async getAllBoardArticlesByAdmin(input: AllBoardArticlesInquiry): Promise<BoardArticles> {
        const { articleCategory, articleStatus } = input.search;
        const match: T = {};
        const sort: T = { [input?.sort ?? "createdAt"]: input?.direction ?? Direction.DESC };

        if(articleStatus) match.articleStatus = articleStatus;
        if(articleCategory) match.articleCategory = articleCategory;
        
        const result = await this.boardArticleModel
            .aggregate([
                {$match: match},
                {$sort: sort},
                {
                    $facet: {
                        list: [
                            { $skip: (input.page - 1) * input.limit }, 
                            { $limit: input.limit },
                            lookupMember,
                            { $unwind: "$memberData" },
                        ],
                        metaCounter: [{ $count: "total" }],
                    },
                },
            ])
            .exec();
        if(!result.length) throw new InternalServerErrorException(Message.NO_DATA_FOUND);

        return result[0];
    }

    public async updateBoardArticleByAdmin(input: BoardArticleUpdate): Promise<BoardArticle> {
        const { _id, articleStatus } = input;
        await this.validateStoryFields(input);

        const result = await this.boardArticleModel
            .findOneAndUpdate({
                _id: _id, articleStatus: BoardArticleStatus.ACTIVE
            }, 
            input, 
            { new: true })
            .exec();
        
        if(!result) throw new InternalServerErrorException(Message.UPDATE_FAILED);

        if(articleStatus === BoardArticleStatus.DELETE) {
            await this.memberService.memberStatsEditor({
                _id: result.memberId,
                targetKey: "memberArticles",
                modifier: -1,
            });
        }

        return result;
    }

    public async removeBoardArticleByAdmin(articleId: ObjectId): Promise<BoardArticle> {
        const search: T = {_id: articleId, articleStatus: BoardArticleStatus.DELETE};
        const result = await this.boardArticleModel.findOneAndDelete(search).exec();
        if (!result) throw new InternalServerErrorException(Message.REMOVE_FAILED);

        return result;
    }

    public async boardArticleStatsEditor(input: StatisticModifier): Promise<BoardArticle> {
        const { _id, targetKey, modifier } = input;
		const result = await this.boardArticleModel
			.findByIdAndUpdate(
				_id, 
				{
					$inc: { [targetKey]: modifier }, 
				}, 
				{ new: true }
			)
			.exec();
		if (!result) {
			throw new InternalServerErrorException(Message.UPDATE_FAILED);
		}

		return result;
    }

    private async validateStoryFields(input: BoardArticleInput | BoardArticleUpdate): Promise<void> {
        if (input.relatedScholarshipId !== undefined && input.relatedScholarshipId !== null) {
            try {
                input.relatedScholarshipId = shapeIntoMongoObjectId(input.relatedScholarshipId);
            } catch {
                throw new BadRequestException('Invalid scholarship reference.');
            }
            if (!(await this.propertyModel.exists({ _id: input.relatedScholarshipId }))) {
                throw new BadRequestException('Scholarship reference not found.');
            }
        }

        if (input.youtubeUrl !== undefined && input.youtubeUrl !== null && !this.isYoutubeUrl(input.youtubeUrl)) {
            throw new BadRequestException('Invalid YouTube URL.');
        }
    }

    private isYoutubeUrl(value: string): boolean {
        try {
            const url = new URL(value);
            const authority = value.slice(value.indexOf('//') + 2).split(/[/?#]/, 1)[0];
            if (authority.includes(':')) return false;
            if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
            if (url.hostname === 'youtu.be') {
                return url.pathname.split('/').filter(Boolean).length === 1;
            }
            if (!['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) return false;
            return url.pathname === '/watch' && Boolean(url.searchParams.get('v')?.trim());
        } catch {
            return false;
        }
    }
}
