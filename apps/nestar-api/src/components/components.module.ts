import { Module } from '@nestjs/common';
import { MemberModule } from './member/member.module';
import { PropertyModule } from './property/property.module';
import { AuthModule } from './auth/auth.module';
import { CommentModule } from './comment/comment.module';
import { LikeModule } from './like/like.module';
import { ViewModule } from './view/view.module';
import { FollowModule } from './follow/follow.module';
import { BoardArticleModule } from './board-article/board-article.module';
import { GoogleAuthModule } from './google-auth/google-auth.module';
import { TelegramAuthModule } from './telegram-auth/telegram-auth.module';
import { AiModule } from './ai/ai.module';
import { MentorModule } from './mentor/mentor.module';
import { ProviderProfileModule } from './provider-profile/provider-profile.module';

@Module({
  imports: [
    MemberModule, 
    AuthModule, 
    PropertyModule, 
    BoardArticleModule,
    LikeModule, 
    ViewModule, 
    CommentModule,
    FollowModule,
    GoogleAuthModule,
    TelegramAuthModule,
    AiModule,
    MentorModule,
    ProviderProfileModule,
  ],
})
export class ComponentsModule {}
