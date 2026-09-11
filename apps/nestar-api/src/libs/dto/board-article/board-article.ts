import { Field, Int, ObjectType } from '@nestjs/graphql';
import { BoardArticleCategory, BoardArticleStatus, BoardArticleStoryTopic } from '../../enums/board-article.enum';
import type { ObjectId } from 'mongoose';
import { TotalCounter } from '../member/member';
import { PublicMember } from '../member/member-public';
import { MeLiked } from '../like/like';

@ObjectType()
export class BoardArticle {
	@Field(() => String)
	_id: ObjectId;

	@Field(() => BoardArticleCategory)
	articleCategory: BoardArticleCategory;

	@Field(() => BoardArticleStoryTopic, { nullable: true })
	storyTopic?: BoardArticleStoryTopic | null;

	@Field(() => String, { nullable: true })
	relatedScholarshipId?: ObjectId | null;

	@Field(() => String, { nullable: true })
	youtubeUrl?: string | null;

	@Field(() => BoardArticleStatus)
	articleStatus: BoardArticleStatus;

	@Field(() => String)
	articleTitle: string;

	@Field(() => String)
	articleContent: string;

	@Field(() => String, { nullable: true })
	articleImage?: string;

	@Field(() => Int)
	articleViews: number;

	@Field(() => Int)
	articleLikes: number;

	@Field(() => Int)
	articleComments: number;

	@Field(() => String)
	memberId: ObjectId;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;

	/** from aggregation **/

	@Field(() => [MeLiked], { nullable: true })
	meLiked?: MeLiked[];

	@Field(() => PublicMember, { nullable: true })
	memberData?: PublicMember;
}

@ObjectType()
export class BoardArticles {
	@Field(() => [BoardArticle])
	list: BoardArticle[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}
