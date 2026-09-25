#!/usr/bin/env node

const { createHash, randomBytes } = require('crypto');
const { mkdir, readFile, unlink, writeFile } = require('fs/promises');
const { tmpdir } = require('os');
const { join } = require('path');

const AUTHORIZATION_ENDPOINT = 'https://oauth.telegram.org/auth';
const TOKEN_ENDPOINT = 'https://oauth.telegram.org/token';
const REDIRECT_URI = 'https://goldenticket.uz/account/telegram/callback';
const STORE_DIRECTORY = join(tmpdir(), 'golden-ticket-telegram-oidc');

const sha256Hex = (value) => createHash('sha256').update(value, 'utf8').digest('hex');
const deriveCodeChallenge = (verifier) =>
	createHash('sha256').update(verifier, 'utf8').digest('base64url');

const requireRuntimeConfig = () => {
	const clientId = process.env.TELEGRAM_CLIENT_ID;
	const clientSecret = process.env.TELEGRAM_CLIENT_SECRET;
	if (!clientId || !clientSecret) {
		throw new Error('TELEGRAM_CLIENT_ID and TELEGRAM_CLIENT_SECRET must exist in the runtime environment.');
	}
	return { clientId, clientSecret };
};

const diagnosticPath = (traceId) => {
	if (!/^[A-Za-z0-9_-]{16,128}$/.test(traceId)) throw new Error('Invalid traceId.');
	return join(STORE_DIRECTORY, `${traceId}.json`);
};

const readStdin = async () => {
	const chunks = [];
	for await (const chunk of process.stdin) chunks.push(chunk);
	return Buffer.concat(chunks).toString('utf8').trim();
};

const generate = async () => {
	const { clientId } = requireRuntimeConfig();
	const traceId = randomBytes(16).toString('base64url');
	const codeVerifier = randomBytes(64).toString('base64url');
	const codeChallenge = deriveCodeChallenge(codeVerifier);
	const state = randomBytes(32).toString('base64url');
	const authorizationUrl = new URL(AUTHORIZATION_ENDPOINT);

	authorizationUrl.searchParams.set('client_id', clientId);
	authorizationUrl.searchParams.set('redirect_uri', REDIRECT_URI);
	authorizationUrl.searchParams.set('response_type', 'code');
	authorizationUrl.searchParams.set('scope', 'openid profile');
	authorizationUrl.searchParams.set('state', state);
	authorizationUrl.searchParams.set('code_challenge', codeChallenge);
	authorizationUrl.searchParams.set('code_challenge_method', 'S256');

	await mkdir(STORE_DIRECTORY, { recursive: true, mode: 0o700 });
	await writeFile(
		diagnosticPath(traceId),
		JSON.stringify({ traceId, codeVerifier, state, createdAt: new Date().toISOString() }),
		{ encoding: 'utf8', mode: 0o600, flag: 'wx' },
	);

	console.log(JSON.stringify({
		traceId,
		authorizationUrl: authorizationUrl.toString(),
		clientIdLength: clientId.length,
		clientIdSha256: sha256Hex(clientId),
		redirectUriLength: REDIRECT_URI.length,
		redirectUriSha256: sha256Hex(REDIRECT_URI),
		verifierLength: codeVerifier.length,
		verifierSha256: sha256Hex(codeVerifier),
		derivedCodeChallengeSha256: sha256Hex(codeChallenge),
	}, null, 2));
};

const exchange = async (traceId) => {
	const { clientId, clientSecret } = requireRuntimeConfig();
	const authorizationCode = await readStdin();
	if (!authorizationCode) throw new Error('Provide the returned authorization code on stdin.');

	const stored = JSON.parse(await readFile(diagnosticPath(traceId), 'utf8'));
	if (stored.traceId !== traceId || typeof stored.codeVerifier !== 'string') {
		throw new Error('The stored diagnostic session is invalid.');
	}

	const codeChallenge = deriveCodeChallenge(stored.codeVerifier);
	const body = new URLSearchParams({
		grant_type: 'authorization_code',
		code: authorizationCode,
		redirect_uri: REDIRECT_URI,
		client_id: clientId,
		code_verifier: stored.codeVerifier,
	});
	const authorization = `Basic ${Buffer.from(`${clientId}:${clientSecret}`, 'utf8').toString('base64')}`;
	const response = await fetch(TOKEN_ENDPOINT, {
		method: 'POST',
		headers: {
			Authorization: authorization,
			'Content-Type': 'application/x-www-form-urlencoded',
		},
		body: body.toString(),
	});
	const responseData = await response.json().catch(() => ({}));

	console.log(JSON.stringify({
		traceId,
		clientIdLength: clientId.length,
		clientIdSha256: sha256Hex(clientId),
		redirectUriLength: REDIRECT_URI.length,
		redirectUriSha256: sha256Hex(REDIRECT_URI),
		verifierLength: stored.codeVerifier.length,
		verifierSha256: sha256Hex(stored.codeVerifier),
		derivedCodeChallengeSha256: sha256Hex(codeChallenge),
		authorizationCodeLength: authorizationCode.length,
		authorizationCodeSha256: sha256Hex(authorizationCode),
		status: response.status,
		error: typeof responseData.error === 'string' ? responseData.error : undefined,
		errorDescription:
			typeof responseData.error_description === 'string' ? responseData.error_description : undefined,
		hasIdToken: Boolean(responseData.id_token),
		hasAccessToken: Boolean(responseData.access_token),
		hasTokenType: Boolean(responseData.token_type),
	}, null, 2));

	await unlink(diagnosticPath(traceId));
};

const main = async () => {
	const [command, traceId] = process.argv.slice(2);
	if (command === 'generate') return generate();
	if (command === 'exchange' && traceId) return exchange(traceId);
	throw new Error(
		'Usage: node scripts/telegram-oidc-diagnostic.js generate | exchange <traceId>',
	);
};

main().catch((error) => {
	console.error(error instanceof Error ? error.message : 'Telegram OIDC diagnostic failed.');
	process.exitCode = 1;
});
