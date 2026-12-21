export type ToastKind = 'info' | 'success' | 'error';

export interface ToastMessage {
	id: string;
	text: string;
	kind: ToastKind;
}

class ToastStore {
	items = $state<ToastMessage[]>([]);

	push(text: string, kind: ToastKind = 'info', duration = 3200) {
		const id = crypto.randomUUID();
		this.items = [...this.items, { id, text, kind }];
		setTimeout(() => this.dismiss(id), duration);
	}

	success(text: string) {
		this.push(text, 'success');
	}

	error(text: string) {
		this.push(text, 'error', 4200);
	}

	dismiss(id: string) {
		this.items = this.items.filter((t) => t.id !== id);
	}
}

export const toast = new ToastStore();
