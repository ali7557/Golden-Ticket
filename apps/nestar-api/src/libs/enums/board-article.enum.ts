import { registerEnumType } from '@nestjs/graphql';

export enum BoardArticleCategory {
	FREE = 'FREE',
	RECOMMEND = 'RECOMMEND',
	NEWS = 'NEWS',
	HUMOR = 'HUMOR',
}
registerEnumType(BoardArticleCategory, {
	name: 'BoardArticleCategory',
});

export enum BoardArticleStoryTopic {
	LIFE_ABROAD = 'LIFE_ABROAD',
	SCHOLARSHIP_JOURNEY = 'SCHOLARSHIP_JOURNEY',
	ACADEMICS = 'ACADEMICS',
	CAREER = 'CAREER',
	CULTURE = 'CULTURE',
	MONEY_BUDGET = 'MONEY_BUDGET',
	HOUSING = 'HOUSING',
	VISA_ARRIVAL = 'VISA_ARRIVAL',
	STUDENT_TIPS = 'STUDENT_TIPS',
}
registerEnumType(BoardArticleStoryTopic, {
	name: 'BoardArticleStoryTopic',
});

export enum BoardArticleStatus {
	ACTIVE = 'ACTIVE',
	DELETE = 'DELETE',
}
registerEnumType(BoardArticleStatus, {
	name: 'BoardArticleStatus',
});
