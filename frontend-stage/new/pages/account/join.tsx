import React, { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { NextPage } from 'next';
import Script from 'next/script';
import useDeviceDetect from '../../libs/hooks/useDeviceDetect';
import withLayoutBasic from '../../libs/components/layout/LayoutBasic';
import { Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack } from '@mui/material';
import TelegramIcon from '@mui/icons-material/Telegram';
import { useRouter } from 'next/router';
import { completeGoogleSignUp, logIn, logInWithGoogle, signUp } from '../../libs/auth';
import { sweetMixinErrorAlert } from '../../libs/sweetAlert';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';

export const getStaticProps = async ({ locale }: any) => ({
	props: {
		...(await serverSideTranslations(locale, ['common'])),
	},
});

const features = ['Find Scholarships', 'Explore Countries', 'Meet Mentors', 'Save Opportunities'];
const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';

const getSafeRedirectTarget = (referrer: string | string[] | undefined): string =>
	typeof referrer === 'string' && referrer.startsWith('/') && !referrer.startsWith('//') ? referrer : '/';

const Join: NextPage = () => {
	const router = useRouter();
	const device = useDeviceDetect();
	const [input, setInput] = useState({ nick: '', password: '', phone: '', type: 'USER' });
	const [loginView, setLoginView] = useState<boolean>(true);
	const [googleScriptReady, setGoogleScriptReady] = useState(false);
	const [googleScriptFailed, setGoogleScriptFailed] = useState(false);
	const [googleBusy, setGoogleBusy] = useState(false);
	const [googleSignupTicket, setGoogleSignupTicket] = useState('');
	const [googleNickname, setGoogleNickname] = useState('');
	const googleButtonRefs = useRef<Array<HTMLDivElement | null>>([]);
	const googleRequestInFlight = useRef(false);

	/** HANDLERS **/
	const viewChangeHandler = (state: boolean) => {
		setLoginView(state);
	};

	const handleInput = useCallback((name: string, value: string) => {
		setInput((prev) => ({ ...prev, [name]: value }));
	}, []);

	const doLogin = useCallback(async () => {
		try {
			await logIn(input.nick, input.password);
			await router.push(`${router.query.referrer ?? '/'}`);
		} catch (err: any) {
			await sweetMixinErrorAlert(err.message);
		}
	}, [input, router]);

	const doSignUp = useCallback(async () => {
		try {
			await signUp(input.nick, input.password, input.phone, input.type);
			await router.push(`${router.query.referrer ?? '/'}`);
		} catch (err: any) {
			await sweetMixinErrorAlert(err.message);
		}
	}, [input, router]);

	const loginSubmitHandler = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		void doLogin();
	};

	const signUpSubmitHandler = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		void doSignUp();
	};

	const redirectAfterAuth = useCallback(async () => {
		await router.push(getSafeRedirectTarget(router.query.referrer));
	}, [router]);

	const googleCredentialHandler = useCallback(async (response: GoogleCredentialResponse) => {
		if (googleRequestInFlight.current) return;
		if (!response.credential) {
			await sweetMixinErrorAlert('Google did not return a valid sign-in credential.');
			return;
		}

		googleRequestInFlight.current = true;
		setGoogleBusy(true);
		try {
			const result = await logInWithGoogle(response.credential);
			if (result.requiresNickname) {
				setGoogleNickname('');
				setGoogleSignupTicket(result.signupTicket);
				return;
			}
			await redirectAfterAuth();
		} catch (err: any) {
			await sweetMixinErrorAlert(err.message ?? 'Google authentication failed.');
		} finally {
			googleRequestInFlight.current = false;
			setGoogleBusy(false);
		}
	}, [redirectAfterAuth]);

	useEffect(() => {
		if (!googleScriptReady || !googleClientId || !window.google?.accounts?.id) return;

		window.google.accounts.id.initialize({
			client_id: googleClientId,
			callback: (response) => void googleCredentialHandler(response),
			ux_mode: 'popup',
		});

		googleButtonRefs.current.forEach((container) => {
			if (!container) return;
			container.replaceChildren();
			const measuredWidth = Math.floor(container.getBoundingClientRect().width);
			window.google?.accounts.id.renderButton(container, {
				theme: 'outline',
				size: 'large',
				text: 'continue_with',
				shape: 'rectangular',
				width: Math.min(400, Math.max(200, measuredWidth)),
			});
		});
	}, [googleCredentialHandler, googleScriptReady, loginView]);

	const closeGoogleNicknameDialog = () => {
		if (googleBusy) return;
		setGoogleSignupTicket('');
		setGoogleNickname('');
	};

	const completeGoogleNickname = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const trimmedNickname = googleNickname.trim();
		if (trimmedNickname.length < 3 || trimmedNickname.length > 12) {
			await sweetMixinErrorAlert('Nickname must contain between 3 and 12 characters.');
			return;
		}

		setGoogleBusy(true);
		try {
			await completeGoogleSignUp(googleSignupTicket, trimmedNickname);
			setGoogleSignupTicket('');
			setGoogleNickname('');
			await redirectAfterAuth();
		} catch (err: any) {
			await sweetMixinErrorAlert(err.message ?? 'Google signup failed.');
		} finally {
			setGoogleBusy(false);
		}
	};

	const telegramLoginHandler = () => console.log('Telegram login coming next');

	const SocialButtons = ({ buttonIndex }: { buttonIndex: number }) => (
		<Box className={'social-login-group'}>
			<Box className={`google-login-slot ${googleBusy ? 'is-busy' : ''}`}>
				<div
					className={'google-login-button'}
					ref={(element) => { googleButtonRefs.current[buttonIndex] = element; }}
					aria-label="Continue with Google"
				/>
				{(!googleClientId || googleScriptFailed || !googleScriptReady) && (
					<Button className={'social-login-button google-login-fallback'} type="button" disabled>
						{!googleClientId || googleScriptFailed ? 'Google sign-in unavailable' : 'Loading Google sign-in...'}
					</Button>
				)}
			</Box>
			<Button className={'social-login-button'} type="button" onClick={telegramLoginHandler} startIcon={<TelegramIcon />}>
				Continue with Telegram
			</Button>
		</Box>
	);

	return (
		<Stack className={`join-page ${device === 'mobile' ? 'is-mobile' : ''}`}>
			<Script
				id="google-identity-services"
				src="https://accounts.google.com/gsi/client"
				strategy="afterInteractive"
				onReady={() => {
					setGoogleScriptFailed(false);
					setGoogleScriptReady(true);
				}}
				onError={() => {
					setGoogleScriptReady(false);
					setGoogleScriptFailed(true);
				}}
			/>
			<Stack className={'auth-shell'}>
				<Box className={'mobile-auth-brand'}>
					<img src="/img/logo/golden-ticket-logo.png" alt="Golden Ticket" />
					<span>Find. Apply. Achieve.</span>
				</Box>

				<Box className={'mobile-auth-toggle'} role="tablist" aria-label="Choose authentication view">
					<button
						type="button"
						className={loginView ? 'active' : ''}
						onClick={() => viewChangeHandler(true)}
						aria-selected={loginView}
						role="tab"
					>
						Sign In
					</button>
					<button
						type="button"
						className={!loginView ? 'active' : ''}
						onClick={() => viewChangeHandler(false)}
						aria-selected={!loginView}
						role="tab"
					>
						Sign Up
					</button>
				</Box>

				<Box className={`auth-card ${loginView ? '' : 'is-signup'}`}>
					<Box className={`form-panel sign-in-panel ${loginView ? 'is-active' : ''}`}>
						<form onSubmit={loginSubmitHandler}>
							<h1>Welcome back</h1>
							<p className={'auth-subtitle'}>Continue your scholarship journey.</p>
							<SocialButtons buttonIndex={0} />
							<div className={'auth-divider'}><span>OR</span></div>

							<Box className={'auth-fields'}>
								<label className={'auth-field'}>
									<span>Nickname</span>
									<input
										type="text"
										placeholder="Enter your nickname"
										value={input.nick}
										onChange={(event) => handleInput('nick', event.target.value)}
										autoComplete="username"
										required
									/>
								</label>
								<label className={'auth-field'}>
									<span>Password</span>
									<input
										type="password"
										placeholder="Enter your password"
										value={input.password}
										onChange={(event) => handleInput('password', event.target.value)}
										autoComplete="current-password"
										required
									/>
								</label>
							</Box>

							<Box className={'remember-row'}>
								<FormControlLabel control={<Checkbox defaultChecked size="small" />} label="Remember me" />
							</Box>

							<Button
								className={'auth-submit'}
								type="submit"
								disabled={input.nick === '' || input.password === ''}
							>
								Login
							</Button>
							<p className={'auth-switch-link'}>
								Don&apos;t have an account?{' '}
								<button type="button" onClick={() => viewChangeHandler(false)}>Sign up</button>
							</p>
						</form>
					</Box>

					<Box className={`form-panel sign-up-panel ${!loginView ? 'is-active' : ''}`}>
						<form onSubmit={signUpSubmitHandler}>
							<h1>Create your account</h1>
							<p className={'auth-subtitle'}>Start your global scholarship journey.</p>
							<SocialButtons buttonIndex={1} />
							<div className={'auth-divider'}><span>OR</span></div>

							<Box className={'auth-fields signup-fields'}>
								<label className={'auth-field'}>
									<span>Nickname</span>
									<input
										type="text"
										placeholder="Choose a nickname"
										value={input.nick}
										onChange={(event) => handleInput('nick', event.target.value)}
										autoComplete="username"
										required
									/>
								</label>
								<label className={'auth-field'}>
									<span>Password</span>
									<input
										type="password"
										placeholder="Create a password"
										value={input.password}
										onChange={(event) => handleInput('password', event.target.value)}
										autoComplete="new-password"
										required
									/>
								</label>
								<label className={'auth-field'}>
									<span>Phone</span>
									<input
										type="tel"
										placeholder="Enter your phone number"
										value={input.phone}
										onChange={(event) => handleInput('phone', event.target.value)}
										autoComplete="tel"
										required
									/>
								</label>
							</Box>

							<fieldset className={'member-type-selector'}>
								<legend>Join as</legend>
								<label className={input.type === 'USER' ? 'selected' : ''}>
									<input
										type="radio"
										name="memberType"
										value="USER"
										checked={input.type === 'USER'}
										onChange={(event) => handleInput('type', event.target.value)}
									/>
									User
								</label>
								<label className={input.type === 'AGENT' ? 'selected' : ''}>
									<input
										type="radio"
										name="memberType"
										value="AGENT"
										checked={input.type === 'AGENT'}
										onChange={(event) => handleInput('type', event.target.value)}
									/>
									Mentor
								</label>
							</fieldset>

							<Button
								className={'auth-submit'}
								type="submit"
								disabled={input.nick === '' || input.password === '' || input.phone === '' || input.type === ''}
							>
								Signup
							</Button>
							<p className={'auth-switch-link'}>
								Already have an account?{' '}
								<button type="button" onClick={() => viewChangeHandler(true)}>Login</button>
							</p>
						</form>
					</Box>

					<Box className={'auth-overlay'}>
						<Box className={'overlay-content'}>
							<img className={'overlay-logo'} src="/img/logo/golden-ticket-logo.png" alt="Golden Ticket" />
							<span className={'overlay-eyebrow'}>Find. Apply. Achieve.</span>
							<h2>{loginView ? 'Your next opportunity starts here.' : 'Welcome back, dreamer.'}</h2>
							<p>
								{loginView
									? 'Discover scholarships, connect with mentors, and make your study abroad plans real.'
									: 'Sign in to continue building your path to a global education.'}
							</p>
							<Box className={'feature-badges'}>
								{features.map((feature) => <span className={'feature-badge'} key={feature}>{feature}</span>)}
							</Box>
							<Button className={'overlay-switch-button'} type="button" onClick={() => viewChangeHandler(!loginView)}>
								{loginView ? 'Create an account' : 'Sign in'}
							</Button>
						</Box>
					</Box>
				</Box>
			</Stack>

			<Dialog
				open={Boolean(googleSignupTicket)}
				onClose={closeGoogleNicknameDialog}
				PaperProps={{ className: 'google-nickname-dialog' }}
				aria-labelledby="google-nickname-title"
			>
				<form onSubmit={completeGoogleNickname}>
					<DialogTitle id="google-nickname-title">Choose your Golden Ticket nickname</DialogTitle>
					<DialogContent className={'google-nickname-content'}>
						<p>Your Google account is verified. Pick a nickname to finish creating your account.</p>
						<label>
							<span>Nickname</span>
							<input
								type="text"
								value={googleNickname}
								onChange={(event) => setGoogleNickname(event.target.value)}
								minLength={3}
								maxLength={12}
								autoComplete="username"
								autoFocus
								required
							/>
							<small>Use 3–12 characters.</small>
						</label>
					</DialogContent>
					<DialogActions className={'google-nickname-actions'}>
						<Button type="button" onClick={closeGoogleNicknameDialog} disabled={googleBusy}>Cancel</Button>
						<Button
							type="submit"
							variant="contained"
							disabled={googleBusy || googleNickname.trim().length < 3 || googleNickname.trim().length > 12}
						>
							{googleBusy ? 'Creating account...' : 'Continue'}
						</Button>
					</DialogActions>
				</form>
			</Dialog>
		</Stack>
	);
};

export default withLayoutBasic(Join);
