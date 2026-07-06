import React, { FormEvent, useCallback, useState } from 'react';
import { NextPage } from 'next';
import useDeviceDetect from '../../libs/hooks/useDeviceDetect';
import withLayoutBasic from '../../libs/components/layout/LayoutBasic';
import { Box, Button, Checkbox, FormControlLabel, Stack } from '@mui/material';
import GoogleIcon from '@mui/icons-material/Google';
import TelegramIcon from '@mui/icons-material/Telegram';
import { useRouter } from 'next/router';
import { logIn, signUp } from '../../libs/auth';
import { sweetMixinErrorAlert } from '../../libs/sweetAlert';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';

export const getStaticProps = async ({ locale }: any) => ({
	props: {
		...(await serverSideTranslations(locale, ['common'])),
	},
});

const features = ['Find Scholarships', 'Explore Countries', 'Meet Mentors', 'Save Opportunities'];

const Join: NextPage = () => {
	const router = useRouter();
	const device = useDeviceDetect();
	const [input, setInput] = useState({ nick: '', password: '', phone: '', type: 'USER' });
	const [loginView, setLoginView] = useState<boolean>(true);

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

	const googleLoginHandler = () => console.log('Google login coming next');
	const telegramLoginHandler = () => console.log('Telegram login coming next');

	const SocialButtons = () => (
		<Box className={'social-login-group'}>
			<Button className={'social-login-button'} type="button" onClick={googleLoginHandler} startIcon={<GoogleIcon />}>
				Continue with Google
			</Button>
			<Button className={'social-login-button'} type="button" onClick={telegramLoginHandler} startIcon={<TelegramIcon />}>
				Continue with Telegram
			</Button>
		</Box>
	);

	return (
		<Stack className={`join-page ${device === 'mobile' ? 'is-mobile' : ''}`}>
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
							<SocialButtons />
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
							<SocialButtons />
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
		</Stack>
	);
};

export default withLayoutBasic(Join);
