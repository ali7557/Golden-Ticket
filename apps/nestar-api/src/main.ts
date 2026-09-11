import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';
import { LoggingInterceptor } from './libs/interceptor/Logging.interceptor';
import { graphqlUploadExpress } from 'graphql-upload';
import * as express from 'express';
import { WsAdapter } from '@nestjs/platform-ws';

async function bootstrap() {
	const isProduction = process.env.NODE_ENV === 'production';
	const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS ?? '')
		.split(',')
		.map((origin) => origin.trim())
		.filter(Boolean);

	if (isProduction && allowedOrigins.length === 0) {
		throw new Error('CORS_ALLOWED_ORIGINS environment variable is required in production.');
	}

	const app = await NestFactory.create(AppModule);
	app.useGlobalPipes(new ValidationPipe({
		exceptionFactory: (validationErrors: ValidationError[] = []) => {
			const sanitize = ({ property, constraints, children = [] }: ValidationError): ValidationError => ({
				property,
				constraints,
				children: children.map(sanitize),
			});
			const flatten = (errors: ValidationError[], parentPath = ''): string[] => errors.flatMap((error) => {
				const path = parentPath ? `${parentPath}.${error.property}` : error.property;
				return [
					...Object.values(error.constraints ?? {}).map((message) => `${path}: ${message}`),
					...flatten(error.children ?? [], path),
				];
			});
			const errors = validationErrors.map(sanitize);
			const messages = flatten(errors);

			console.log('===== VALIDATION PIPE ERRORS =====');
			console.dir(errors, { depth: null, colors: true });
			console.log(JSON.stringify(messages, null, 2));
			console.log('===== END VALIDATION PIPE ERRORS =====');
			process.stdout.write(
				`\n===== VALIDATION PIPE ERRORS =====\n${JSON.stringify(messages, null, 2)}\n===== END VALIDATION PIPE ERRORS =====\n`,
			);

			return new BadRequestException(messages);
		},
	})); // middleware integration
	app.useGlobalInterceptors(new LoggingInterceptor()); // middleware integration
	app.enableCors({ origin: isProduction ? allowedOrigins : true, credentials: true });

	app.use(graphqlUploadExpress({ maxFileSize: 15000000, maxFiles: 10 }));
	app.use('/uploads', express.static('./uploads'));

	app.useWebSocketAdapter(new WsAdapter(app));
	const port = process.env.PORT_API?.trim() || process.env.PORT?.trim() || '3000';
	await app.listen(port);
}
bootstrap();
