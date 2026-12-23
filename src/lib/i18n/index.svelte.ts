import { browser } from '$app/environment';
import { studioConfig } from '$lib/config/studio.config';
import type { Locale } from '$types/studio';

const STORAGE_KEY = 'padauk_locale';

const dictionary = {
	en: {
		studioName: studioConfig.name,
		nav: {
			artworks: 'Artworks',
			lab: 'Lab',
			about: 'About',
			admin: 'Admin'
		},
		gallery: {
			featured: 'Featured',
			all: 'All',
			emptyTitle: 'No artworks yet',
			emptySubtitle: 'Paintings and visual works will appear here once published.',
			openAdmin: 'Open Admin',
			category: 'Category',
			medium: 'Medium',
			dimensions: 'Dimensions',
			year: 'Year',
			story: 'Notes',
			viewFullscreen: 'View full screen',
			closeFullscreen: 'Close full screen',
			zoomIn: 'Zoom in',
			zoomOut: 'Zoom out',
			resetZoom: 'Reset zoom',
			previousImage: 'Previous image',
			nextImage: 'Next image',
			previous: 'Previous',
			next: 'Next',
			untitled: 'Untitled'
		},
		lab: {
			title: 'Lab',
			subtitle: 'Online projects, web apps, and creative experiments.',
			visit: 'Visit project',
			emptyTitle: 'Lab is warming up',
			emptySubtitle: 'Interactive apps and web experiments will be showcased here.',
			status: {
				live: 'Live',
				experiment: 'Experiment',
				archived: 'Archived'
			}
		},
		about: {
			title: `About ${studioConfig.name}`,
			subtitle: 'Independent art studio and creative coding lab.',
			contact: 'Contact',
			socials: 'Socials'
		},
		admin: {
			title: 'Studio Admin',
			subtitle: 'Manage artworks, categories, lab showcases, and studio settings.',
			designPreview: 'Design System Preview',
			signIn: 'Sign In',
			save: 'Save changes',
			cancel: 'Cancel',
			create: 'Create'
		},
		offline: {
			title: 'No internet connection',
			subtitle:
				'Check your Wi-Fi or mobile data and try again. This page will reconnect automatically once you are back online.',
			retry: 'Try again',
			stillOffline: 'Still offline — please check your internet connection.',
			backOnline: 'Back online',
			simulatedBadge: 'Simulated offline preview',
			endSimulation: 'Go back online'
		}
	},
	my: {
		studioName: studioConfig.name,
		nav: {
			artworks: 'ပန်းချီများ',
			lab: 'Lab',
			about: 'အကြောင်း',
			admin: 'Admin'
		},
		gallery: {
			featured: 'ရွေးချယ်ထားသော',
			all: 'အားလုံး',
			emptyTitle: 'ပန်းချီကားများ မရှိသေးပါ',
			emptySubtitle: 'ပန်းချီကားများ တင်ပြီးပါက ဤနေရာတွင် ပြသပေးပါမည်။',
			openAdmin: 'Admin ဖွင့်ရန်',
			category: 'အမျိုးအစား',
			medium: 'အသုံးပြုပစ္စည်း',
			dimensions: 'အရွယ်အစား',
			year: 'ခုနှစ်',
			story: 'မှတ်စု',
			viewFullscreen: 'အပြည့်ကြည့်ရန်',
			closeFullscreen: 'အပြည့်ကြည့်မှု ပိတ်ရန်',
			zoomIn: 'ချဲ့ကြည့်ရန်',
			zoomOut: 'ချုံ့ကြည့်ရန်',
			resetZoom: 'မူလအရွယ်ပြန်ထားရန်',
			previousImage: 'ရှေ့ပုံ',
			nextImage: 'နောက်ပုံ',
			previous: 'ရှေ့ကား',
			next: 'နောက်ကား',
			untitled: 'အမည်မဲ့'
		},
		lab: {
			title: 'Lab',
			subtitle: 'အွန်လိုင်းပရောဂျက်များ၊ web app များနှင့် ဖန်တီးမှုစမ်းသပ်ချက်များ။',
			visit: 'ကြည့်ရှုရန်',
			emptyTitle: 'Lab ပရောဂျက်များ မရှိသေးပါ',
			emptySubtitle: 'အွန်လိုင်းပရောဂျက်များ ထည့်သွင်းပြီးပါက ဤနေရာတွင် ပြသပါမည်။',
			status: {
				live: 'အသုံးပြုနိုင်',
				experiment: 'စမ်းသပ်ချက်',
				archived: 'သိမ်းဆည်းထား'
			}
		},
		about: {
			title: `${studioConfig.name} အကြောင်း`,
			subtitle: 'တစ်ကိုယ်တော် ပန်းချီစတူဒီယိုနှင့် ဖန်တီးမှုစမ်းသပ်ခန်း။',
			contact: 'ဆက်သွယ်ရန်',
			socials: 'လူမှုကွန်ရက်'
		},
		admin: {
			title: 'Studio Admin',
			subtitle: 'ပန်းချီကားများ၊ အမျိုးအစားများ၊ Lab နှင့် စတူဒီယိုဆက်တင်များ စီမံရန်။',
			designPreview: 'Design System နမူနာ',
			signIn: 'ဝင်ရန်',
			save: 'သိမ်းဆည်းရန်',
			cancel: 'မလုပ်တော့ပါ',
			create: 'အသစ်ဖန်တီးရန်'
		},
		offline: {
			title: 'အင်တာနက် ချိတ်ဆက်မှု မရှိပါ',
			subtitle:
				'Wi-Fi သို့မဟုတ် မိုဘိုင်းဒေတာကို စစ်ဆေးပြီး ပြန်လည်ကြိုးစားကြည့်ပါ။ အင်တာနက် ပြန်ရပါက အလိုအလျောက် ပြန်ချိတ်ဆက်ပေးပါမည်။',
			retry: 'ပြန်ကြိုးစားရန်',
			stillOffline: 'အင်တာနက် မရသေးပါ — ချိတ်ဆက်မှုကို ပြန်စစ်ဆေးပါ။',
			backOnline: 'အင်တာနက် ပြန်ရပါပြီ',
			simulatedBadge: 'အော့ဖ်လိုင်း နမူနာကြည့်ရှုမှု',
			endSimulation: 'အွန်လိုင်း ပြန်ဖွင့်ရန်'
		}
	}
} as const;

class I18nStore {
	locale = $state<Locale>(studioConfig.defaultLocale);

	constructor() {
		if (browser) {
			const saved = localStorage.getItem(STORAGE_KEY);
			if (saved === 'en' || saved === 'my') {
				this.locale = saved;
			}
			document.documentElement.lang = this.locale;
		}
	}

	get t() {
		return dictionary[this.locale];
	}

	setLocale(next: Locale) {
		this.locale = next;
		if (browser) {
			localStorage.setItem(STORAGE_KEY, next);
			document.documentElement.lang = next;
		}
	}

	toggle() {
		this.setLocale(this.locale === 'en' ? 'my' : 'en');
	}

	pick(enText?: string | null, myText?: string | null) {
		const en = enText?.trim() ?? '';
		const my = myText?.trim() ?? '';
		if (this.locale === 'my') return my || en;
		return en || my;
	}
}

export const i18n = new I18nStore();
