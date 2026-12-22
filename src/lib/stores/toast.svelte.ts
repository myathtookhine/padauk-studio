export type ToastKind = 'info' | 'success' | 'warning' | 'error';

export interface ToastMessage {
	id: string;
	text: string;
	kind: ToastKind;
}

class ToastStore {
	items = $state<ToastMessage[]>([]);

	push(text: string, kind: ToastKind = 'info', duration = 3400) {
		const id = crypto.randomUUID();
		this.items = [...this.items, { id, text, kind }];
		setTimeout(() => this.dismiss(id), duration);
	}

	info(text: string) {
		this.push(text, 'info');
	}

	success(text: string) {
		this.push(text, 'success');
	}

	warning(text: string) {
		this.push(text, 'warning', 4200);
	}

	error(text: string) {
		this.push(text, 'error', 4600);
	}

	dismiss(id: string) {
		this.items = this.items.filter((t) => t.id !== id);
	}
}

export const toast = new ToastStore();
