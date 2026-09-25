import { InferSchemaType, Schema } from 'mongoose';

const TelegramMiniAppSessionSchema = new Schema(
	{
		_id: {
			type: String,
			required: true,
		},
		expiresAt: {
			type: Date,
			required: true,
			expires: 0,
		},
	},
	{ timestamps: true, collection: 'telegramMiniAppAuthSessions' },
);

export type TelegramMiniAppSession = InferSchemaType<typeof TelegramMiniAppSessionSchema>;

export default TelegramMiniAppSessionSchema;