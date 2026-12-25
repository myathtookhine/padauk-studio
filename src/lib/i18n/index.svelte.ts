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
			products: 'Products',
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
			artist: 'Artist',
			medium: 'Medium',
			dimensions: 'Dimensions',
			year: 'Year',
			edition: 'Edition',
			price: 'Price',
			status: 'Status',
			story: 'Notes',
			availability: {
				available: 'Available',
				sold: 'Sold',
				not_for_sale: 'Not For Sale',
				reserved: 'Reserved'
			},
			inquire: 'Inquire about this artwork',
			inquireTitle: 'Inquire about this artwork',
			inquireSubtitle: 'Connect directly with the studio to ask about availability, framing, or shipping.',
			inquireCopyRef: 'Copy artwork reference',
			inquireRefCopied: 'Artwork title & link copied',
			inquireNoContacts: 'No contact links have been added yet.',
			viewFullscreen: 'View full screen',
			closeFullscreen: 'Close full screen',
			zoomIn: 'Zoom in',
			zoomOut: 'Zoom out',
			resetZoom: 'Reset zoom',
			previousImage: 'Previous image',
			nextImage: 'Next image',
			previous: 'Previous',
			next: 'Next',
			untitled: 'Untitled',
			share: 'Share',
			shareArtwork: 'Share Artwork',
			copyLink: 'Copy link',
			copied: 'Copied',
			linkCopied: 'Artwork link copied to clipboard',
			copyFailed: 'Could not copy link',
			moreShareOptions: 'More share options',
			viewStudio: 'Studio',
			viewHall: 'Gallery',
			viewGrid: 'Grid',
			openingStudio: 'Opening Home Studio…',
			openingGallery: 'Opening Gallery…',
			studioKicker: 'HOME STUDIO',
			hallKicker: 'GALLERY',
			studioHelpTitle: 'How to explore',
			studioHelpLookTitle: 'Look around',
			studioHelpLookDesc: 'Drag or swipe in any direction to look around the studio.',
			studioHelpWalkTitle: 'Walk through the room',
			studioHelpWalkDesc: 'Tap the floor, scroll, or use arrow/WASD keys to move forward.',
			studioHelpZoomTitle: 'Inspect a painting',
			studioHelpZoomDesc: 'Tap any painting to zoom in, then tap again for full details.',
			studioHelpStart: 'Enter Studio',
			studioTourLook: 'Swipe to look',
			studioTourWalk: 'Tap or scroll',
			studioTourZoom: 'Tap artwork to zoom',
			hallTourScroll: 'Scroll to walk',
			hallTourZoom: 'Tap artwork to zoom',
			welcomeTitle: 'Warmly welcome to Padauk Studio',
			welcomeSubtitle: 'Greetings from MHK',
			viewAllInGallery: 'View all {count} in Gallery',
			artworksNavLabel: 'Displayed artworks',
			closeDialog: 'Close dialog',
			pressEnterToOpen: 'Press Enter to open',
			lofiPlay: 'Play lofi',
			lofiPause: 'Pause lofi',
			lofiPlaying: 'Lofi playing...',
			blankCanvasTitle: 'Blank Canvas',
			blankCanvasNote: 'An unpainted linen canvas waiting for the next piece. Leave a brushstroke while you visit.',
			blankCanvasClear: 'Clear',
			balconyViewLabel: 'Kalaw Morning View',
			hallHintWalk1: 'Scroll to walk around',
			hallHintWalk2: 'Click a painting to look closer',
			hallHintFocus1: 'Click again to open artwork',
			hallHintFocus2: 'Esc or tap away to step back',
			viewArtwork: 'View Artwork',
			stepBack: 'Step back',
			artworksCount: 'artworks',
			musicPlay: 'Play gallery music',
			musicPause: 'Pause gallery music'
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
				archived: 'Archived',
				draft: 'Draft'
			}
		},
		products: {
			title: 'Products',
			subtitle: 'Products built by the studio and upcoming releases.',
			emptyTitle: 'Products coming soon',
			emptySubtitle: 'Apps, tools, and studio releases will appear here once launched.'
		},
		about: {
			title: `About ${studioConfig.name}`,
			subtitle: 'Independent art studio and creative coding lab.',
			artistLabel: 'Artist',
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
			title: 'No Internet Connection',
			retry: 'Try again',
			stillOffline: 'Still offline — please check your internet connection.',
			backOnline: 'Back online',
			poems: [
				{
					text: '“Confused by thoughts,\nwe experience duality in life.\nUnencumbered by ideas,\nthe enlightened see the one Reality.”',
					author: '– Hui-Neng'
				},
				{
					text: 'Drink your tea slowly and reverently,\nas if it is the axis\non which the world earth revolves\n– slowly, evenly, without\nrushing toward the future;\nLive the actual moment.\nOnly this moment is life.',
					author: '– Thich Nhat Hanh'
				},
				{
					text: 'Chasing after the world\nBrings chaos.\nAllowing it all to come to me\nBrings peace.',
					author: '— Zen Gatha'
				}
			]
		}
	},
	my: {
		studioName: 'ပိတောက်စတူဒီယို',
		nav: {
			artworks: 'ပန်းချီများ',
			lab: 'Lab',
			products: 'Products',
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
			artist: 'Artist',
			medium: 'အသုံးပြုပစ္စည်း',
			dimensions: 'အရွယ်အစား',
			year: 'ခုနှစ်',
			edition: 'Edition',
			price: 'ဈေးနှုန်း',
			status: 'အခြေအနေ',
			story: 'မှတ်စု',
			availability: {
				available: 'ဝယ်ယူနိုင်',
				sold: 'ရောင်းပြီး',
				not_for_sale: 'Not For Sale',
				reserved: 'ကြိုတင်မှာထား'
			},
			inquire: 'ဤပန်းချီကားအကြောင်း မေးမြန်းရန်',
			inquireTitle: 'ပန်းချီကားအကြောင်း မေးမြန်းရန်',
			inquireSubtitle: 'ပန်းချီကားအခြေအနေ၊ ဘောင်ခတ်ခြင်းနှင့် ပို့ဆောင်ရေးအတွက် စတူဒီယိုသို့ တိုက်ရိုက်ဆက်သွယ်နိုင်ပါသည်။',
			inquireCopyRef: 'ပန်းချီကားအမည်နှင့် လင့်ခ်ကူးယူရန်',
			inquireRefCopied: 'ပန်းချီကားအမည်နှင့် လင့်ခ်ကို ကူးယူပြီးပါပြီ',
			inquireNoContacts: 'ဆက်သွယ်ရန်လင့်ခ်များ မထည့်သွင်းရသေးပါ။',
			viewFullscreen: 'အပြည့်ကြည့်ရန်',
			closeFullscreen: 'အပြည့်ကြည့်မှု ပိတ်ရန်',
			zoomIn: 'ချဲ့ကြည့်ရန်',
			zoomOut: 'ချုံ့ကြည့်ရန်',
			resetZoom: 'မူလအရွယ်ပြန်ထားရန်',
			previousImage: 'ရှေ့ပုံ',
			nextImage: 'နောက်ပုံ',
			previous: 'ရှေ့ကား',
			next: 'နောက်ကား',
			untitled: 'Untitled',
			share: 'မျှဝေရန်',
			shareArtwork: 'ပန်းချီကား မျှဝေရန်',
			copyLink: 'လင့်ခ်ကူးယူရန်',
			copied: 'ကူးယူပြီး',
			linkCopied: 'ပန်းချီကားလင့်ခ်ကို ကူးယူပြီးပါပြီ',
			copyFailed: 'လင့်ခ်ကူးယူ၍ မရပါ',
			moreShareOptions: 'အခြားနည်းလမ်းဖြင့် မျှဝေရန်',
			viewStudio: 'Studio',
			viewHall: 'Gallery',
			viewGrid: 'Grid',
			openingStudio: 'စတူဒီယိုခန်း ဖွင့်နေပါသည်…',
			openingGallery: 'ပြခန်းဖွင့်နေပါသည်…',
			studioKicker: 'HOME STUDIO',
			hallKicker: 'ပန်းချီပြခန်း',
			studioHelpTitle: 'လှည့်ပတ်ကြည့်ရှုနည်း',
			studioHelpLookTitle: 'ပတ်ဝန်းကျင်လှည့်ကြည့်ရန်',
			studioHelpLookDesc: 'စခရင်ကို ဘယ်ညာ အပေါ်အောက် ပွတ်ဆွဲ၍ လှည့်ပတ်ကြည့်နိုင်ပါသည်။',
			studioHelpWalkTitle: 'အခန်းထဲလမ်းလျှောက်ရန်',
			studioHelpWalkDesc: 'ကြမ်းပြင်ကိုထောက်၍ဖြစ်စေ၊ Scroll ဆွဲ၍ဖြစ်စေ ရှေ့သို့တိုးသွားနိုင်ပါသည်။',
			studioHelpZoomTitle: 'ပန်းချီကားအနီးကပ်ကြည့်ရန်',
			studioHelpZoomDesc: 'ပန်းချီကားကိုထောက်လျှင် Zoom ဆွဲပြပြီး ထပ်နှိပ်လျှင် အသေးစိတ်ကြည့်နိုင်ပါသည်။',
			studioHelpStart: 'စတူဒီယိုထဲဝင်ရန်',
			studioTourLook: 'ပွတ်ဆွဲ၍ လှည့်ကြည့်',
			studioTourWalk: 'ထောက်၍ လျှောက်',
			studioTourZoom: 'ပန်းချီကိုထောက်၍ ချဲ့',
			hallTourScroll: 'စခရင်ကိုပွတ်ဆွဲ၍ လျှောက်ကြည့်ပါ',
			hallTourZoom: 'ပန်းချီကိုထောက်၍ ချဲ့',
			welcomeTitle: 'Warmly welcome to Padauk Studio',
			welcomeSubtitle: 'Greetings from MHK',
			viewAllInGallery: 'ပြခန်းတွင် {count} ကားလုံးကြည့်ရန်',
			artworksNavLabel: 'ပြသထားသော ပန်းချီကားများ',
			closeDialog: 'ပိတ်ရန်',
			pressEnterToOpen: 'အသေးစိတ်ကြည့်ရန် Enter နှိပ်ပါ',
			lofiPlay: 'Lofi ဖွင့်ရန်',
			lofiPause: 'Lofi ခဏရပ်ရန်',
			lofiPlaying: 'Lofi playing...',
			blankCanvasTitle: 'မဆွဲရသေးသော ပန်းချီကားအလွတ်',
			blankCanvasNote: 'နောက်ထပ်ဖန်တီးမှုအတွက် အသင့်ပြင်ထားတဲ့ ပန်းချီကားအလွတ်လေးပါ။ အမှတ်တရ စုတ်ချက်လေး ဆွဲသွားနိုင်ပါတယ်။',
			blankCanvasClear: 'ပြန်ဖျက်ရန်',
			balconyViewLabel: 'ကလော နံနက်ခင်းမြင်ကွင်း',
			hallHintWalk1: 'စခရင်ကိုပွတ်ဆွဲ၍ လျှောက်ကြည့်ပါ',
			hallHintWalk2: 'ပန်းချီကားကို နှိပ်၍ အနီးကပ်ကြည့်ပါ',
			hallHintFocus1: 'အသေးစိတ်ကြည့်ရန် ထပ်နှိပ်ပါ',
			hallHintFocus2: 'ပြန်ဆုတ်ရန် Esc (သို့) အလွတ်နေရာနှိပ်ပါ',
			viewArtwork: 'အသေးစိတ်ကြည့်ရန်',
			stepBack: 'ပြန်ဆုတ်ရန်',
			artworksCount: 'ကား',
			musicPlay: 'ပြခန်းနောက်ခံတေးဂီတ ဖွင့်ရန်',
			musicPause: 'ပြခန်းနောက်ခံတေးဂီတ ခဏရပ်ရန်'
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
				archived: 'သိမ်းဆည်းထား',
				draft: 'မူကြမ်း'
			}
		},
		products: {
			title: 'Products',
			subtitle: 'စတူဒီယိုမှ ဖန်တီးထားသော Product များနှင့် မကြာမီထွက်ရှိမည့် အသစ်များ။',
			emptyTitle: 'Products များ မကြာမီလာမည်',
			emptySubtitle: 'App များနှင့် စတူဒီယိုထုတ်ကုန်များ ထွက်ရှိပြီးပါက ဤနေရာတွင် ပြသပေးပါမည်။'
		},
		about: {
			title: 'ပိတောက်စတူဒီယို အကြောင်း',
			subtitle: 'တစ်ကိုယ်တော် ပန်းချီစတူဒီယိုနှင့် ဖန်တီးမှုစမ်းသပ်ခန်း။',
			artistLabel: 'Artist',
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
			title: 'အင်တာနက်ကွန်နက်ရှင်မမိပါ',
			retry: 'ပြန်ကြိုးစားရန်',
			stillOffline: 'အင်တာနက် မရသေးပါ — ချိတ်ဆက်မှုကို ပြန်စစ်ဆေးပါ။',
			backOnline: 'အင်တာနက် ပြန်ရပါပြီ',
			poems: [
				{
					text: '“အတွေးအမြင်တို့ဖြင့် ရှုပ်ထွေးတွေဝေနေသောအခါ\nကျွန်ုပ်တို့သည် ဘဝ၌ ဒွိဟဖြစ်မှု (နှစ်မျိုးနှစ်ခွ ကွဲပြားမှု) ကို ခံစားရ၏။\nစိတ်ကူးအယူအဆတို့မှ ကင်းလွတ်သွားသောအခါ\nဉာဏ်အလင်းပွင့်သူတို့သည် တစ်ခုတည်းသော ပရမတ်အမှန်တရားကို မြင်တွေ့ကြ၏။”',
					author: '– ဟွေ့နန် (Hui-Neng)'
				},
				{
					text: 'သင်၏ လက်ဖက်ရည်ကို ဖြည်းညင်းစွာနှင့် ရိုသေလေးမြတ်စွာ သောက်သုံးပါ၊\n၎င်းသည် ဤကမ္ဘာမြေကြီး လည်ပတ်နေသည့်\nဗဟိုဝင်ရိုးတစ်ခုဖြစ်သည့်အလား သဘောထား၍ —\nအနာဂတ်ဆီသို့ အလျင်စလို ပြေးလွှားမနေဘဲ\nဖြည်းညင်းစွာ၊ ညီညာစွာ သောက်သုံးပါလေ။\nလက်ရှိအမှန်တကယ် ဖြစ်ပျက်နေသော အခိုက်အတန့်၌သာ နေထိုင်ပါ။\nဤပစ္စုပ္ပန် အခိုက်အတန့်လေးသည်သာလျှင် ဘဝအစစ်အမှန် ဖြစ်၏။',
					author: '– သစ်နတ်ဟန် (Thich Nhat Hanh)'
				},
				{
					text: 'လောကနောက်သို့ တကောက်ကောက် လိုက်နေခြင်းသည်\nရှုပ်ထွေးပွေလီမှုကို ဖြစ်စေ၏။\nအလုံးစုံသော အရာတို့ကို မိမိထံသို့ သဘာဝအတိုင်း လာခွင့်ပြုလိုက်ခြင်းသည်\nငြိမ်းချမ်းမှုကို ဆောင်ကြဉ်းပေး၏။',
					author: '— ဇင် ဂါထာ (Zen Gatha)'
				}
			]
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
