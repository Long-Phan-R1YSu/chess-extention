(() => {
	"use strict";

	if (window.__CM) return;

	const CM = {
		dragging: false,
		dragHoldUntil: 0,
		lastHref: location.href,
		fen: { value: null, at: 0 },
		rect: { value: null, at: 0 },
		hrefTimer: null,

		isDragging() {
			return this.dragging || performance.now() < this.dragHoldUntil;
		},

		setDragging(on) {
			this.dragging = !!on;
			if (!on) this.dragHoldUntil = performance.now() + 90;
			else this.fen.at = 0;
		},

		invalidate() {
			this.fen.at = 0;
			this.rect.at = 0;
		},

		cachedFen(compute, maxAge = 80) {
			const now = performance.now();
			if (this.isDragging() && this.fen.value) return this.fen.value;
			if (this.fen.value && now - this.fen.at < maxAge)
				return this.fen.value;
			const next = compute();
			this.fen.value = next;
			this.fen.at = now;
			return next;
		},

		cachedRect(compute, maxAge = 120) {
			const now = performance.now();
			const age = this.isDragging() ? 32 : maxAge;
			if (this.rect.value && now - this.rect.at < age)
				return this.rect.value;
			const next = compute();
			this.rect.value = next;
			this.rect.at = now;
			return next;
		},

		onHrefChange(fn) {
			this._hrefFns = this._hrefFns || [];
			this._hrefFns.push(fn);
			if (this.hrefTimer) return;
			this.hrefTimer = setInterval(() => {
				if (location.href === this.lastHref) return;
				this.lastHref = location.href;
				this.invalidate();
				this._hrefFns.forEach((cb) => {
					try {
						cb(this.lastHref);
					} catch (_) {}
				});
			}, 800);
		},
	};

	window.__CM = CM;

	document.addEventListener(
		"pointerdown",
		(event) => {
			if (event.button !== 0) return;
			const t = event.target;
			if (!(t instanceof Element)) return;
			if (
				t.closest(
					"wc-chess-board .piece, cg-board piece, cg-board .piece, .chessboard .piece",
				)
			) {
				CM.setDragging(true);
			}
		},
		true,
	);

	const endDrag = () => CM.setDragging(false);
	document.addEventListener("pointerup", endDrag, true);
	document.addEventListener("pointercancel", endDrag, true);
	window.addEventListener("blur", endDrag);
})();
