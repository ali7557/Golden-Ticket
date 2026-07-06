declare module "*.scss";
declare module "*.sass";
declare module "*.css";

// Swiper CSS modules
declare module 'swiper/css';
declare module 'swiper/css/pagination';
declare module 'swiper/css/navigation';

interface GoogleCredentialResponse {
	credential?: string;
}

interface GoogleIdConfiguration {
	client_id: string;
	callback: (response: GoogleCredentialResponse) => void;
	ux_mode?: 'popup' | 'redirect';
}

interface GoogleButtonConfiguration {
	theme?: 'outline' | 'filled_blue' | 'filled_black';
	size?: 'large' | 'medium' | 'small';
	text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
	shape?: 'rectangular' | 'pill' | 'circle' | 'square';
	width?: number;
}

interface Window {
	google?: {
		accounts: {
			id: {
				initialize: (configuration: GoogleIdConfiguration) => void;
				renderButton: (parent: HTMLElement, configuration: GoogleButtonConfiguration) => void;
			};
		};
	};
}
