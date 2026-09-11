import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs'
import { Member } from '../../libs/dto/member/member';
import { T } from '../../libs/types/common';
import { JwtService } from '@nestjs/jwt';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { MemberStatus } from '../../libs/enums/member.enum';

@Injectable()
export class AuthService {
    constructor(
        private jwtService: JwtService,
        @InjectModel('Member') private readonly memberModel: Model<Member>,
    ) {}

    public async hashPassword(memberPassword: string): Promise<string> {
       const salt = await bcrypt.genSalt();
       return await bcrypt.hash(memberPassword, salt);
    }

    public async comparePasswords(password: string, hashedPassword: string): Promise<boolean> {
        return await bcrypt.compare(password, hashedPassword);
    }

    public async createToken(member: Member): Promise<string> {
        const payload: T = {};
        Object.keys(member['_doc'] ? member['_doc'] : member).map((ele) => {
            payload[`${ele}`] = member[`${ele}`];
        });
        delete payload.memberPassword;

        return await this.jwtService.signAsync(payload);
    }

    public async verifyToken(token: string): Promise<Member> {
        const member = await this.jwtService.verifyAsync(token);
        const memberId = shapeIntoMongoObjectId(member._id);
        const currentMember = await this.memberModel
            .findById(memberId)
            .select('_id memberType memberStatus')
            .lean()
            .exec();

        if (!currentMember || currentMember.memberStatus !== MemberStatus.ACTIVE) {
            throw new UnauthorizedException();
        }

        return {
            ...member,
            _id: currentMember._id,
            memberType: currentMember.memberType,
            memberStatus: currentMember.memberStatus,
        } as Member;
    }
}
