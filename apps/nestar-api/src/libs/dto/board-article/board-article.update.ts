import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, Length } from 'class-validator';
import { BoardArticleStatus, BoardArticleStoryTopic } from '../../enums/board-article.enum';
import type { ObjectId } from 'mongoose';

@InputType()
export class BoardArticleUpdate {
	@IsNotEmpty()
	@Field(() => String)
	_id: ObjectId;

	@IsOptional()
	@Field(() => BoardArticleStatus, { nullable: true })
	articleStatus?: BoardArticleStatus;

	@IsOptional()
	@Field(() => BoardArticleStoryTopic, { nullable: true })
	storyTopic?: BoardArticleStoryTopic | null;

	@IsOptional()
	@Field(() => String, { nullable: true })
	relatedScholarshipId?: ObjectId | null;

	@IsOptional()
	@Field(() => String, { nullable: true })
	youtubeUrl?: string | null;

	@IsOptional()
	@Length(3, 120)
	@Field(() => String, { nullable: true })
	articleTitle?: string;

	@IsOptional()
	@Length(3, 10000)
	@Field(() => String, { nullable: true })
	articleContent?: string;

	@IsOptional()
	@Field(() => String, { nullable: true })
	articleImage?: string;
}
