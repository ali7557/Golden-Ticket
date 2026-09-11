import { Module } from '@nestjs/common';
import { InjectConnection, MongooseModule } from "@nestjs/mongoose";
import { Connection } from 'mongoose';

@Module({
    imports: [
        MongooseModule.forRootAsync({
            useFactory: () => {
                const variableName = process.env.NODE_ENV === 'production' ? 'MONGO_PROD' : 'MONGO_DEV';
                const uri = process.env[variableName]?.trim();
                if (!uri) throw new Error(`${variableName} environment variable is required and must not be empty.`);
                return { uri };
            }
        })
    ],
    exports: [MongooseModule],
})
export class DatabaseModule {
    constructor(@InjectConnection() private readonly connection: Connection) {
        if(connection.readyState === 1) {
            console.log(
                `MongoDB is connected into ${process.env.NODE_ENV === 'production' ? 'production' : 'development'} db`,
            );
        } else {
            console.log('DB is not connected!');
        }
    }
}
