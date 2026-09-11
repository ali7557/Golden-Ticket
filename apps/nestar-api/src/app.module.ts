import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver } from '@nestjs/apollo';
import { AppResolver } from './app.resolver';
import { ComponentsModule } from './components/components.module';
import { DatabaseModule } from './database/database.module';
import { error } from 'console';
import { T } from './libs/types/common';
import { SocketModule } from './socket/socket.module';

@Module({
	imports: [
		ConfigModule.forRoot(), // dotenv
		GraphQLModule.forRoot({
			// GraphQl
			driver: ApolloDriver,
			playground: process.env.NODE_ENV !== 'production',
			uploads: false,
			autoSchemaFile: true,
			formatError: (error: T) => {
				console.log('Error:', error);
				const graphQLFormatError = {
					code: error?.extensions.code,
					message:
						error?.extensions?.exception?.response?.message || error?.extension?.response?.message || error?.message,
				};
				console.log('GRAPHQL GLOBAL ERR:', graphQLFormatError);
				return graphQLFormatError;
			},
		}),
		ComponentsModule, // API Server HTTP
		DatabaseModule,  // Database   TCP
		SocketModule, 
	],
	controllers: [AppController],
	providers: [AppService, AppResolver],
})
export class AppModule {}
