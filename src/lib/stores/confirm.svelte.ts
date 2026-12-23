export type ConfirmTone = 'default' | 'warning' | 'danger';

export interface ConfirmOptions {
	title: string;
	message: string;
	confirmText?: string;
	cancelText?: string;
	tone?: ConfirmTone;
	requireText?: string;
}

interface PendingConfirm extends ConfirmOptions {
	resolve: (result: boolean) => void;
}

class ConfirmStore {
	current = $state<PendingConfirm | null>(null);

	ask(options: ConfirmOptions): Promise<boolean> {
		if (this.current) {
			this.current.resolve(false);
		}
		return new Promise<boolean>((resolve) => {
			this.current = {
				confirmText: options.tone === 'danger' ? 'Delete' : 'Confirm',
				cancelText: 'Cancel',
				tone: 'default',
				...options,
				resolve
			};
		});
	}

	accept() {
		const pending = this.current;
		this.current = null;
		pending?.resolve(true);
	}

	cancel() {
		const pending = this.current;
		this.current = null;
		pending?.resolve(false);
	}
}

export const confirmDialog = new ConfirmStore();
