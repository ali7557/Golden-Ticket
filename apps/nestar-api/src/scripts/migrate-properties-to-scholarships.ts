import { existsSync, readFileSync, writeFileSync } from 'fs';
import mongoose from 'mongoose';
import { ScholarshipStatus } from '../libs/enums/property.enum';

if (existsSync('.env')) {
	for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
		const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
		if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
	}
}
const apply = process.argv.includes('--apply');
const version = 'property-scholarship-v1';

async function run(): Promise<void> {
	const uri = process.env.NODE_ENV === 'production' ? process.env.MONGO_PROD : process.env.MONGO_DEV;
	if (!uri) throw new Error('MongoDB URI is not configured.');
	await mongoose.connect(uri);
	const collection = mongoose.connection.db!.collection('properties');
	const [count, indexes, statusDistribution, fields] = await Promise.all([
		collection.countDocuments(),
		collection.indexes(),
		collection.aggregate([{ $group: { _id: { publicationStatus: '$publicationStatus', propertyStatus: '$propertyStatus' }, count: { $sum: 1 } } }]).toArray(),
		collection.aggregate([
			{ $project: { fields: { $objectToArray: '$$ROOT' } } }, { $unwind: '$fields' },
			{ $group: { _id: '$fields.k', present: { $sum: 1 } } }, { $sort: { _id: 1 } },
		]).toArray(),
	]);
	const scholarshipQuery = {
		scholarshipTitle: { $type: 'string' }, providerName: { $type: 'string' }, hostCountry: { $type: 'string' },
		applicationDeadline: { $type: 'date' }, officialApplicationUrl: { $type: 'string' }, description: { $type: 'string' },
	};
	const scholarshipShaped = await collection.countDocuments(scholarshipQuery);
	const legacyOnly = count - scholarshipShaped;
	const report = { mode: apply ? 'apply' : 'dry-run', version, count, scholarshipShaped, legacyOnly, statusDistribution, fields, indexes: indexes.map(({ name, key, unique }) => ({ name, key, unique: !!unique })) };
	console.log(JSON.stringify(report, null, 2));
	if (!apply) return;

	const rollback = await collection.find({ migrationVersion: { $ne: version } }).project({
		_id: 1, scholarshipTitle: 1, description: 1, scholarshipImages: 1, publicationStatus: 1,
		migrationReviewRequired: 1, migrationVersion: 1,
	}).toArray();
	writeFileSync(`property-scholarship-${Date.now()}-rollback.json`, JSON.stringify(rollback, null, 2));

	await collection.updateMany(
		{ migrationVersion: { $ne: version } },
		[
			{ $set: {
				scholarshipTitle: { $ifNull: ['$scholarshipTitle', '$propertyTitle'] },
				description: { $ifNull: ['$description', '$propertyDesc'] },
				scholarshipImages: { $ifNull: ['$scholarshipImages', '$propertyImages'] },
				publicationStatus: ScholarshipStatus.DRAFT,
				migrationReviewRequired: true,
				migrationVersion: version,
			} },
		],
	);
	console.log('Backfill complete. No document was published and no legacy field was removed.');
}

run().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => mongoose.disconnect());
