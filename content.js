// ===== EXTENSION CONTEXT GUARD =====
function isExtensionContextValid() {
	try {
		return !!chrome?.runtime?.id;
	} catch (e) {
		return false;
	}
}
function guardExtensionCall(fn) {
	if (!isExtensionContextValid()) return undefined;
	try {
		return fn();
	} catch (e) {
		if (
			String(e?.message || e).includes(
				"Extension context invalidated",
			)
		) {
			cleanupExtensionContext();
		}
		return undefined;
	}
}
const __cmObservers = new Set();
const __cmTimers = new Set();
function trackObserver(obs) {
	__cmObservers.add(obs);
	return obs;
}
function trackTimer(id) {
	__cmTimers.add(id);
	return id;
}
function cleanupExtensionContext() {
	for (const obs of __cmObservers) {
		try {
			obs.disconnect();
		} catch (e) {}
	}
	__cmObservers.clear();
	for (const t of __cmTimers) {
		try {
			clearTimeout(t);
			clearInterval(t);
		} catch (e) {}
	}
	__cmTimers.clear();
}
// ===== FOUC SHIELD =====
(function () {
	const shield = document.createElement("div");
	shield.id = "martin-fouc-shield";
	shield.style.cssText = `
    position:fixed;inset:0;
    background-color:#000;
    z-index:999999;
    transition:opacity 0.25s ease;
  `;
	document.documentElement.appendChild(shield);
	window._martinRemoveShield = function () {
		shield.style.opacity = "0";
		setTimeout(() => shield.remove(), 260);
	};
})();
(function () {
	let fakeName = "Chess Extentions";

	// 1. H�m th?c hi?n thay d?i t�n
	function spoofUsername() {
		const el = document.querySelector(
			".board-layout-bottom .cc-user-username-component, .board-layout-bottom .user-tagline-username",
		);
		if (el && el.textContent !== fakeName) {
			window.__CM.hideOpponent.rememberSpoofedName(el, fakeName);
			el.textContent = fakeName;
		}
	}

	// 2. L?y t�n d� luu t? Storage khi v?a load trang
	chrome.storage.sync.get(["fakeUsername"], (data) => {
		if (data.fakeUsername) {
			fakeName = data.fakeUsername;
			spoofUsername();
		}
	});

	// 3. L?ng nghe tin nh?n t? Popup (Khi nh?n Save s? d?i ngay kh�ng c?n F5)
	chrome.runtime.onMessage.addListener((request) => {
		if (request.action === "updateSettings" && request.fakeUsername) {
			fakeName = request.fakeUsername;
			spoofUsername();
		}
	});

	// 4. Quan s�t s? thay d?i c?a DOM (Gi?ng code b?n dua)
	function tickSpoof() {
		if (window.__CM?.isDragging()) return;
		spoofUsername();
	}

	setInterval(tickSpoof, 750);
	window.__CM?.onHrefChange(tickSpoof);
	tickSpoof();
})();

const fakeRating = Math.floor(Math.random() * 151) + 3000;
function spoofRating() {
	if (window.__CM?.isDragging()) return;
	const el = document.querySelector(
		'.board-layout-bottom [data-cy="user-tagline-rating"]',
	);
	if (!el) return;
	const next = `(${fakeRating})`;
	if (el.textContent !== next) el.textContent = next;
}

setInterval(spoofRating, 3000);
spoofRating();

// ===== FULLSCREEN BUTTON =====
const btn = document.createElement("button");
btn.innerHTML = `<svg xmlns="http://w3.org" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`;
btn.title = "Fullscreen";
btn.className = "martin-fullscreen";
btn.type = "button";
btn.setAttribute("aria-label", "Toggle fullscreen");

btn.onclick = () => {
	if (!document.fullscreenElement)
		document.documentElement.requestFullscreen();
	else document.exitFullscreen();
};
document.body.appendChild(btn);

let currentSettings = {};
let lastAppliedKey = "";

const CURSOR_ASSETS = {
	default: "assets/cursor/Cursor=Default.svg",
	open: "assets/cursor/Cursor=Hand-(Open).svg",
	grabbing: "assets/cursor/Cursor=Hand-(Grabbing).svg",
};
let cursorSvgPromise;
let cursorUpdateVersion = 0;

function loadCursorSvgs() {
	if (!cursorSvgPromise) {
		cursorSvgPromise = Promise.all(
			Object.entries(CURSOR_ASSETS).map(async ([state, path]) => {
				const response = await fetch(
					chrome.runtime.getURL(path),
				);
				if (!response.ok) {
					throw new Error(
						`Failed to load cursor asset ${path}: ${response.status}`,
					);
				}
				return [state, await response.text()];
			}),
		).then(Object.fromEntries);
	}
	return cursorSvgPromise;
}

function cursorDataUrl(svg, size) {
	const sizedSvg = svg.replace(/<svg\b[^>]*>/, (tag) =>
		tag
			.replace(/\bwidth="[^"]+"/, `width="${size}"`)
			.replace(/\bheight="[^"]+"/, `height="${size}"`),
	);
	return `data:image/svg+xml,${encodeURIComponent(sizedSvg)}`;
}

function removeCustomCursor() {
	document.documentElement.classList.remove(
		"martin-custom-cursor",
		"martin-cursor-grabbing",
	);
	document.getElementById("martin-custom-cursor-style")?.remove();
}

async function applyCustomCursor(enabled, requestedSize) {
	const version = ++cursorUpdateVersion;
	if (!enabled) {
		removeCustomCursor();
		return;
	}

	const size = Math.min(64, Math.max(16, Number(requestedSize) || 32));
	try {
		const svgs = await loadCursorSvgs();
		if (version !== cursorUpdateVersion) return;

		const defaultHotspotX = Math.round((size * 15) / 32);
		const defaultHotspotY = Math.round((size * 14) / 32);
		const handHotspot = Math.round(size / 2);
		const defaultCursor = `url("${cursorDataUrl(svgs.default, size)}") ${defaultHotspotX} ${defaultHotspotY}, auto`;
		const openCursor = `url("${cursorDataUrl(svgs.open, size)}") ${handHotspot} ${handHotspot}, pointer`;
		const grabbingCursor = `url("${cursorDataUrl(svgs.grabbing, size)}") ${handHotspot} ${handHotspot}, grabbing`;
		let style = document.getElementById("martin-custom-cursor-style");
		if (!style) {
			style = document.createElement("style");
			style.id = "martin-custom-cursor-style";
			document.head.appendChild(style);
		}
		style.textContent = `
			html.martin-custom-cursor,
			html.martin-custom-cursor body,
			html.martin-custom-cursor body * {
				cursor: ${defaultCursor} !important;
			}
			html.martin-custom-cursor body :where(
				a, button, [role="button"], [tabindex]:not([tabindex="-1"]),
				input[type="button"], input[type="submit"], input[type="reset"],
				input[type="checkbox"], input[type="radio"], input[type="range"],
				select, summary, [draggable="true"], .piece, .square-55d63
			):hover {
				cursor: ${openCursor} !important;
			}
			html.martin-custom-cursor.martin-cursor-grabbing,
			html.martin-custom-cursor.martin-cursor-grabbing body,
			html.martin-custom-cursor.martin-cursor-grabbing body * {
				cursor: ${grabbingCursor} !important;
			}
		`;
		document.documentElement.classList.add("martin-custom-cursor");
	} catch (error) {
		if (version !== cursorUpdateVersion) return;
		removeCustomCursor();
		console.error(
			"[ChessModder] Unable to apply custom cursor assets:",
			error,
		);
	}
}

// ===== SQUARE COORDINATES =====
(function () {
	let enabled = false;
	let board = null;
	let rectElement = null;
	let boardRect = null;
	let coordinateEl = null;
	let resizeObserver = null;
	let domObserver = null;
	let shownSquare = null;
	let shownX = NaN;
	let shownY = NaN;
	let coordinateVisible = false;

	function hideCoordinate() {
		if (coordinateVisible && coordinateEl) {
			coordinateEl.style.display = "none";
		}
		coordinateVisible = false;
		shownSquare = null;
	}

	function resetBoard() {
		resizeObserver?.disconnect();
		resizeObserver = null;
		domObserver?.disconnect();
		domObserver = null;
		board = null;
		rectElement = null;
		boardRect = null;
		hideCoordinate();
	}

	function invalidateGeometry() {
		boardRect = null;
		hideCoordinate();
	}

	function ensureCoordinate() {
		if (coordinateEl?.isConnected) return;
		coordinateEl = document.createElement("span");
		coordinateEl.id = "martin-square-coordinate";
		coordinateEl.setAttribute("aria-hidden", "true");
		coordinateEl.style.cssText = `
			position: fixed;
			display: none;
			pointer-events: none;
			user-select: none;
			background: transparent;
			border: none;
			box-shadow: none;
			transition: none;
			animation: none;
			transform: translate(-50%, -50%);
			z-index: 9999;
			color: rgba(255, 255, 255, 0.65);
			font-family: inherit;
			font-weight: 500;
			line-height: 1;
			text-align: center;
			white-space: nowrap;
		`;
		document.documentElement.appendChild(coordinateEl);
	}

	function boardFromTarget(target) {
		if (!(target instanceof Element)) return null;
		return target.closest("wc-chess-board, cg-board");
	}

	function attachBoard(nextBoard) {
		resetBoard();
		board = nextBoard;
		rectElement = board.matches("wc-chess-board")
			? board.querySelector(".board") || board
			: board;
		ensureCoordinate();

		resizeObserver = new ResizeObserver(invalidateGeometry);
		resizeObserver.observe(board);
		if (rectElement !== board) resizeObserver.observe(rectElement);

		domObserver = new MutationObserver(onBoardMutations);
		domObserver.observe(board, {
			attributes: true,
			attributeFilter: ["class", "style"],
		});
		if (rectElement !== board) {
			domObserver.observe(rectElement, {
				attributes: true,
				attributeFilter: ["class", "style"],
			});
		}
		for (
			let ancestor = board.parentElement;
			ancestor;
			ancestor = ancestor.parentElement
		) {
			domObserver.observe(ancestor, {
				childList: true,
				attributes: true,
				attributeFilter: ["class", "style"],
			});
		}
	}

	function isFlipped() {
		if (
			board.classList.contains("flipped") ||
			board.classList.contains("orientation-black")
		) {
			return true;
		}
		return !!board
			.closest(".cg-wrap")
			?.classList.contains("orientation-black");
	}

	function showCoordinate(event, targetBoard) {
		if (targetBoard !== board) attachBoard(targetBoard);
		if (!rectElement?.isConnected) attachBoard(targetBoard);

		if (!boardRect) {
			const nextRect = rectElement.getBoundingClientRect();
			if (
				!nextRect.width ||
				!nextRect.height ||
				Math.abs(nextRect.width - nextRect.height) > 1
			) {
				hideCoordinate();
				return;
			}
			boardRect = nextRect;
		}

		const rect = boardRect;
		if (
			event.clientX < rect.left ||
			event.clientX >= rect.right ||
			event.clientY < rect.top ||
			event.clientY >= rect.bottom
		) {
			hideCoordinate();
			return;
		}

		const cell = rect.width / 8;
		const fileIndex = Math.floor((event.clientX - rect.left) / cell);
		const rankIndex = Math.floor((event.clientY - rect.top) / cell);
		if (
			fileIndex < 0 ||
			fileIndex > 7 ||
			rankIndex < 0 ||
			rankIndex > 7
		) {
			hideCoordinate();
			return;
		}

		const flipped = isFlipped();
		const file = flipped ? 7 - fileIndex : fileIndex;
		const rank = flipped ? rankIndex + 1 : 8 - rankIndex;
		const square = String.fromCharCode(65 + file) + rank;
		const x = rect.left + (fileIndex + 0.5) * cell;
		const y = rect.top + (rankIndex + 0.5) * cell;

		ensureCoordinate();
		if (shownSquare !== square || shownX !== x || shownY !== y) {
			coordinateEl.textContent = square;
			coordinateEl.style.left = `${x}px`;
			coordinateEl.style.top = `${y}px`;
			coordinateEl.style.fontSize = `${3 * Math.min(16, Math.max(10, cell * 0.22))}px`;
			shownSquare = square;
			shownX = x;
			shownY = y;
		}
		if (!coordinateVisible) {
			coordinateEl.style.display = "block";
			coordinateVisible = true;
		}
	}

	function onPointerMove(event) {
		if (!enabled) return;
		const targetBoard = boardFromTarget(event.target);
		if (!targetBoard) {
			hideCoordinate();
			return;
		}
		showCoordinate(event, targetBoard);
	}

	function onPointerOut(event) {
		if (
			boardFromTarget(event.target) &&
			!boardFromTarget(event.relatedTarget)
		) {
			hideCoordinate();
		}
	}

	function onPointerUp(event) {
		const targetBoard = boardFromTarget(event.target);
		if (!targetBoard) {
			hideCoordinate();
			return;
		}
		showCoordinate(event, targetBoard);
	}

	function onPointerCancel() {
		hideCoordinate();
	}

	function onKeyDown(event) {
		if (event.key === "Escape") hideCoordinate();
	}

	function onBoardMutations(records) {
		if (board && !board.isConnected) {
			resetBoard();
			return;
		}
		if (
			board &&
			records.some(
				(record) =>
					record.target instanceof Element &&
					((record.target === board &&
						record.type === "attributes") ||
						(record.target === rectElement &&
							record.type === "attributes") ||
						(record.target !== board &&
							record.target !== rectElement &&
							record.target.contains(board))),
			)
		) {
			invalidateGeometry();
		}
	}

	function setEnabled(nextEnabled) {
		if (enabled === nextEnabled) return;
		enabled = nextEnabled;
		if (enabled) {
			document.addEventListener("pointermove", onPointerMove, {
				passive: true,
			});
			document.addEventListener("pointerout", onPointerOut, {
				passive: true,
			});
			document.addEventListener("pointerup", onPointerUp, {
				passive: true,
			});
			document.addEventListener("pointercancel", onPointerCancel, {
				passive: true,
			});
			document.addEventListener("keydown", onKeyDown);
			window.addEventListener("blur", onPointerCancel);
			window.addEventListener("resize", invalidateGeometry);
			window.addEventListener("scroll", invalidateGeometry, true);
		} else {
			document.removeEventListener("pointermove", onPointerMove);
			document.removeEventListener("pointerout", onPointerOut);
			document.removeEventListener("pointerup", onPointerUp);
			document.removeEventListener(
				"pointercancel",
				onPointerCancel,
			);
			document.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("blur", onPointerCancel);
			window.removeEventListener("resize", invalidateGeometry);
			window.removeEventListener(
				"scroll",
				invalidateGeometry,
				true,
			);
			domObserver?.disconnect();
			domObserver = null;
			resetBoard();
		}
	}

	window._martinSetSquareCoordinates = setEnabled;
	window.__CM?.onHrefChange(() => {
		if (enabled) resetBoard();
	});
})();

document.addEventListener(
	"pointerdown",
	() => {
		if (currentSettings.customCursor) {
			document.documentElement.classList.add(
				"martin-cursor-grabbing",
			);
		}
	},
	true,
);
window.addEventListener(
	"pointerup",
	() => document.documentElement.classList.remove("martin-cursor-grabbing"),
	true,
);
window.addEventListener(
	"pointercancel",
	() => document.documentElement.classList.remove("martin-cursor-grabbing"),
	true,
);
window.addEventListener("blur", () =>
	document.documentElement.classList.remove("martin-cursor-grabbing"),
);

function effectiveSettings(raw) {
	const s = { ...raw };
	if (!s.maxPerformance) return s;
	s.glowEffect = false;
	s.opponentStats = false;
	s.mirrorBoard = false;
	return s;
}

// ===== APPLY SETTINGS =====
function applySettings(settings) {
	const s = effectiveSettings(settings);
	const key = [
		s.largerClock,
		s.glowEffect,
		s.hideGameMessages,
		s.cleanUI,
		s.mirrorBoard,
		s.arrowStyle,
		s.lastMoveHighlight,
		s.checkHighlight,
		s.customClock,
		s.opponentPanel,
		s.sessionHUD,
		s.chatTranslate,
		s.chatLang,
		s.boardCoordinates,
		s.pieceScale,
		s.boardTheme,
		s.pieceSet,
		s.moveColors,
		s.fakeTitle,
		s.maxPerformance,
		s.customCursor,
		s.customCursorSize,
		s.squareCoordinates,
	].join("|");
	if (key === lastAppliedKey) return;
	lastAppliedKey = key;

	applyCustomCursor(!!s.customCursor, s.customCursorSize);
	window._martinSetSquareCoordinates?.(!!s.squareCoordinates);
	document.body.classList.toggle("martin-large-clock", !!s.largerClock);
	document.body.classList.toggle("martin-glow-active", !!s.glowEffect);
	document.body.classList.toggle(
		"martin-hide-game-messages",
		!!s.hideGameMessages,
	);
	const isClean = !!s.cleanUI;
	document.body.classList.toggle("martin-clean", isClean);
	document.body.classList.toggle("martin-hide-logo", isClean);
	document.body.classList.toggle("martin-hide-ads", isClean);

	window._martinSetCustomClock?.(!!s.customClock);
	window._martinSetMirrorBoard?.(!!s.mirrorBoard);
	window._martinSetArrowStyle?.(s.arrowStyle || "default");
	window._martinSetLastMoveHighlight?.(!!s.lastMoveHighlight);
	window._martinSetCheckHighlight?.(!!s.checkHighlight);
	window._martinSetOpponentPanel?.(!!s.opponentPanel);
	window._martinSetSessionHUD?.(!!s.sessionHUD);
	window._martinSetChatTranslate?.(!!s.chatTranslate, s.chatLang || "vi");
	window._martinSetBoardCoordinates?.(!!s.boardCoordinates);

	applyPieceScale(s.pieceScale || 1.0);
	applyTheme(s.boardTheme || "default", s.pieceSet || "default");

	window._martinSetMoveHistory?.(!!s.moveColors);

	window._martinSetFakeTitle?.(s.fakeTitle || "none");
}

// ===== LISTEN FOR REAL-TIME UPDATE =====
chrome.runtime.onMessage.addListener((message) => {
	if (message.action === "updateSettings") {
		const { action, ...newSettings } = message;
		currentSettings = { ...currentSettings, ...newSettings };
		applySettings(currentSettings);
	}
});

// ===== LOAD SETTINGS ON PAGE LOAD =====
chrome.storage.sync.get(
	[
		"cleanUI",
		"hideGameMessages",
		"opponentStats",
		"boardTheme",
		"pieceSet",
		"mirrorBoard",
		"arrowStyle",
		"pieceScale",
		"lastMoveHighlight",
		"checkHighlight",
		"moveColors",
		"sessionHUD",
		"fakeTitle",
		"chatTranslate",
		"chatLang",
		"boardCoordinates",
		"opponentPanel",
		"glowEffect",
		"largerClock",
		"customClock",
		"customCursor",
		"customCursorSize",
		"squareCoordinates",
		"maxPerformance",
	],
	(data) => {
		currentSettings = data;
		const boardTheme = normalizeBoardTheme(currentSettings.boardTheme);
		if (
			currentSettings.boardTheme !== undefined &&
			currentSettings.boardTheme !== boardTheme
		) {
			currentSettings.boardTheme = boardTheme;
			chrome.storage.sync.set({ boardTheme });
		}
		applySettings(currentSettings);
		setTimeout(() => window._martinRemoveShield?.(), 400);
	},
);

window.__CM?.onHrefChange(() => {
	lastAppliedKey = "";
	try {
		applySettings(currentSettings);
	} catch (e) {
		if (e.message?.includes("Extension context")) return;
	}
});

// ===== SHARED FEN ACCESS =====
(function () {
	function getFen() {
		try {
			const urlParams = new URLSearchParams(window.location.search);
			if (urlParams.get("fen")) return urlParams.get("fen");

			const board = Array(8)
				.fill(null)
				.map(() => Array(8).fill(null));
			const pieceMap = {
				pawn: "p",
				knight: "n",
				bishop: "b",
				rook: "r",
				queen: "q",
				king: "k",
				white: (s) => s.toUpperCase(),
				black: (s) => s.toLowerCase(),
			};

			// T�m t?t c? c�c qu�n c? dang hi?n th?
			const pieces = document.querySelectorAll(".piece");
			if (pieces.length === 0) return null;

			pieces.forEach((p) => {
				const classes = p.className.split(" ");
				const typeClass = classes.find(
					(c) => c.length === 2 && !c.includes("-"),
				);
				const posClass = classes.find((c) =>
					c.startsWith("square-"),
				);

				if (typeClass && posClass) {
					const color =
						typeClass[0] === "w" ? "white" : "black";
					const type = typeClass[1];
					const col = parseInt(posClass[7]) - 1;
					const row = 8 - parseInt(posClass[8]);

					let pieceChar = type;
					if (color === "white")
						pieceChar = pieceChar.toUpperCase();
					board[row][col] = pieceChar;
				}
			});

			// Chuy?n m?ng th�nh chu?i FEN chu?n
			let fenRows = [];
			for (let r = 0; r < 8; r++) {
				let empty = 0,
					rowStr = "";
				for (let c = 0; c < 8; c++) {
					if (board[r][c] === null) {
						empty++;
					} else {
						if (empty > 0) {
							rowStr += empty;
							empty = 0;
						}
						rowStr += board[r][c];
					}
				}
				if (empty > 0) rowStr += empty;
				fenRows.push(rowStr);
			}

			return fenRows.join("/") + " w KQkq - 0 1";
		} catch (e) {
			console.error("L?i trong khi qu�t FEN:", e);
			return null;
		}
	}

	window.martinGetFen = function () {
		return window.__CM ? window.__CM.cachedFen(getFen, 80) : getFen();
	};
})();

// ===== GLOW EFFECT HOVER =====
(function () {
	function getBoardRect(board) {
		const inner = board.querySelector(".board");
		return (inner || board).getBoundingClientRect();
	}

	function getFlipped(board) {
		return board.classList.contains("flipped");
	}

	function squareFromPointer(event, board) {
		const rect = getBoardRect(board);
		if (
			event.clientX < rect.left ||
			event.clientX > rect.right ||
			event.clientY < rect.top ||
			event.clientY > rect.bottom
		)
			return null;

		const cell = rect.width / 8;
		const fileIndex = Math.floor((event.clientX - rect.left) / cell);
		const rankIndex = Math.floor((event.clientY - rect.top) / cell);
		const flipped = getFlipped(board);
		const file = flipped ? 7 - fileIndex : fileIndex;
		const rank = flipped ? rankIndex + 1 : 8 - rankIndex;
		if (file < 0 || file > 7 || rank < 1 || rank > 8) return null;
		return String.fromCharCode(97 + file) + rank;
	}

	function init() {
		const board = document.querySelector("wc-chess-board");
		if (!board) {
			setTimeout(init, 500);
			return;
		}
		if (board._martinGlowPtr) return;
		board._martinGlowPtr = true;

		let hoveredSquare = null;
		function hideOutline() {
			hoveredSquare = null;
			const outline = document.getElementById(
				"martin-hover-outline",
			);
			if (outline) outline.style.display = "none";
		}

		function showOutline(square) {
			let outline = document.getElementById("martin-hover-outline");
			if (hoveredSquare === square && outline) return;
			hoveredSquare = square;
			if (!outline) {
				outline = document.createElement("div");
				outline.id = "martin-hover-outline";
				document.body.appendChild(outline);
			}

			const rect = getBoardRect(board);
			const flipped = getFlipped(board);
			const file = square.charCodeAt(0) - 97;
			const rank = Number(square[1]) - 1;
			const cell = rect.width / 8;
			const col = flipped ? 7 - file : file;
			const row = flipped ? rank : 7 - rank;
			outline.style.display = "block";
			outline.style.left = `${rect.left + col * cell}px`;
			outline.style.top = `${rect.top + row * cell}px`;
			outline.style.width = `${cell}px`;
			outline.style.height = `${cell}px`;
		}

		board.addEventListener("pointermove", (event) => {
			if (!currentSettings.glowEffect || event.buttons !== 0) {
				hideOutline();
				return;
			}
			const square = squareFromPointer(event, board);
			const file = square ? square.charCodeAt(0) - 96 : 0;
			if (
				square &&
				board.querySelector(`.piece.square-${file}${square[1]}`)
			) {
				showOutline(square);
			} else {
				hideOutline();
			}
		});
		board.addEventListener("pointerup", hideOutline);
		board.addEventListener("pointercancel", hideOutline);
		board.addEventListener("pointerleave", hideOutline);
	}

	if (document.readyState === "loading")
		document.addEventListener("DOMContentLoaded", init);
	else init();
})();

// ===== RISK ANALYZER HUD (REPLACES OPPONENT STATS HUD) =====
(function () {
	let isEnabled = false;
	let targetMode = "opponent"; // 'opponent' | 'self'
	let currentUsername = null;
	let panelEl = null;
	let analyzeInterval = null;
	let analysisRequest = 0;

	// Thresholds: Rating -> Accuracy
	const ACC_THRESHOLDS = {
		bullet: { 0: 76, 1000: 79, 1500: 82, 2000: 85, 2500: 89, 3000: 89 },
		blitz: { 0: 76, 1000: 80, 1500: 83, 2000: 86, 2500: 89, 3000: 89 },
		rapid: { 0: 75, 1000: 80, 1500: 84, 2000: 88, 2500: 92, 3000: 92 },
	};

	function getThreshold(rating, mode) {
		const table = ACC_THRESHOLDS[mode] || ACC_THRESHOLDS.blitz;
		let th = 76;
		const keys = Object.keys(table)
			.map(Number)
			.sort((a, b) => a - b);
		for (let k of keys) {
			if (rating >= k) th = table[k];
		}
		return th;
	}

	chrome.storage.sync.get(["opponentStats"], (data) => {
		isEnabled = !!data.opponentStats;
		if (isEnabled) initAnalyzer();
	});

	chrome.runtime.onMessage.addListener((request) => {
		if (request.action === "updateSettings") {
			isEnabled = !!request.opponentStats;
			if (isEnabled) initAnalyzer();
			else hidePanel();
		}
	});

	function getUsernameByTarget() {
		const verifiedUsername = window.__CM.hideOpponent.getPlayerUsername(targetMode);
		if (verifiedUsername) return verifiedUsername;
		const topEl = document.querySelector(
			".board-layout-top .user-tagline-username, .player-top .user-tagline-username",
		);
		const botEl = document.querySelector(
			".board-layout-bottom .user-tagline-username, .player-bottom .user-tagline-username",
		);
		if (targetMode === "opponent") {
			return topEl?.innerText?.trim() || null;
		} else {
			return botEl?.innerText?.trim() || null;
		}
	}

	function detectMode() {
		const title = document.title || "";
		if (/bullet/i.test(title)) return "bullet";
		if (/rapid/i.test(title)) return "rapid";
		return "blitz";
	}

	async function fetchRecentData(username) {
		try {
			const archRes = await fetch(
				`https://api.chess.com/pub/player/${username}/games/archives?_=${Date.now()}`,
				{ cache: "no-cache" },
			);
			if (!archRes.ok) return null;
			const archData = await archRes.json();
			const urls = archData.archives.slice(-2); // Last 2 months

			let totalGames = 0,
				wins = 0;
			let accSum = 0,
				accCount = 0;

			for (let url of urls) {
				const res = await fetch(`${url}?_=${Date.now()}`, {
					cache: "no-cache",
				});
				if (!res.ok) continue;
				const data = await res.json();
				for (let g of data.games) {
					if (g.rules !== "chess") continue;
					totalGames++;
					const isWhite =
						g.white.username.toLowerCase() ===
						username.toLowerCase();
					const me = isWhite ? g.white : g.black;
					if (me.result === "win") wins++;
					if (g.accuracies) {
						accSum += isWhite
							? g.accuracies.white
							: g.accuracies.black;
						accCount++;
					}
				}
			}
			return {
				rwr: totalGames > 0 ? (wins / totalGames) * 100 : 0,
				acc: accCount > 0 ? accSum / accCount : null,
				gamesRWR: totalGames,
				gamesACC: accCount,
			};
		} catch (e) {
			return null;
		}
	}

	async function runAnalysis(username) {
		if (!username) return;
		currentUsername = username;
		showLoading(username);
		const request = ++analysisRequest;

		try {
			// 1. Fetch Profile & Stats via background (to bypass some limits if needed, but direct fetch is fine too)
			const p1 = fetch(
				`https://api.chess.com/pub/player/${username}?_=${Date.now()}`,
				{ cache: "no-cache" },
			).then((r) => r.json());
			const p2 = fetch(
				`https://api.chess.com/pub/player/${username}/stats?_=${Date.now()}`,
				{ cache: "no-cache" },
			).then((r) => r.json());
			const p3 = fetchRecentData(username);

			const [profile, stats, recent] = await Promise.all([
				p1,
				p2,
				p3,
			]);
			if (request !== analysisRequest) return;

			// 2. Extract Base Data
			const joinedDays = profile.joined
				? (Date.now() / 1000 - profile.joined) / 86400
				: 365;
			const isTitled = [
				"GM",
				"IM",
				"WGM",
				"WIM",
				"FM",
				"CM",
			].includes(profile.title?.toUpperCase());

			const mode = detectMode();
			const modeKey = `chess_${mode}`;
			const statData = stats[modeKey];

			const rating = statData?.last?.rating || 1200;
			const w = statData?.record?.win || 0;
			const d = statData?.record?.draw || 0;
			const l = statData?.record?.loss || 0;
			const totalHistory = w + d + l;
			const owr = totalHistory > 0 ? (w / totalHistory) * 100 : 0;

			const rwr = recent?.rwr || owr;
			const acc = recent?.acc || null;

			// 3. Compute Formula: Risk = AgeFactor * (0.35*OWR + 0.30*RWR + 0.35*ACC) * RatingDampener
			let ageFactor =
				joinedDays < 365 ? 1 + 4 * (1 - joinedDays / 365) : 1; // 0 days = 5x, 365 days = 1x
			let dampener = isTitled
				? 0.2
				: rating > 2500 && totalHistory > 5000
					? 0.6
					: 1.0;

			let owrRisk = Math.max(0, ((owr - 55) / 45) * 100);
			let rwrRisk = Math.max(0, ((rwr - 55) / 45) * 100);

			let accRisk = 0;
			let accDisplay = "N/A";
			let thresh = getThreshold(rating, mode);
			if (acc !== null) {
				accDisplay = acc.toFixed(1) + "%";
				if (acc > thresh) {
					accRisk = Math.min(
						100,
						((acc - thresh) / (100 - thresh)) *
							100 *
							1.5,
					);
				}
			}

			// Adjust weights if ACC is missing
			let baseRisk = 0;
			if (acc !== null) {
				baseRisk =
					0.35 * owrRisk + 0.3 * rwrRisk + 0.35 * accRisk;
			} else {
				baseRisk = 0.5 * owrRisk + 0.5 * rwrRisk; // redistribute
			}

			let finalRisk = Math.min(
				100,
				Math.round(baseRisk * ageFactor * dampener),
			);

			// Render
			renderPanel(username, finalRisk, {
				owr: owr.toFixed(1),
				rwr: rwr.toFixed(1),
				acc: accDisplay,
				thresh,
				rating,
				mode,
			});
		} catch (e) {
			if (request === analysisRequest) showError("Analysis failed.");
		}
	}

	function getRiskColor(score) {
		if (score < 30) return "#22c55e"; // Green
		if (score < 60) return "#eab308"; // Yellow
		if (score < 80) return "#f97316"; // Orange
		return "#ef4444"; // Red
	}

	function buildUI() {
		if (panelEl) return;
		panelEl = document.createElement("div");
		panelEl.id = "martin-risk-panel";
		panelEl.style.cssText = `
            position: fixed;
            right: 20px;
            top: 100px;
            width: 280px;
            background: var(--cm-surface);
            border: 1px solid var(--cm-border);
            border-radius: var(--cm-radius-panel);
            box-shadow: none;
            box-sizing: border-box;
            color: #fff;
            font-family: var(--cm-font);
            z-index: 999999;
            display: flex;
            flex-direction: column;
            overflow: hidden;
        `;

		const header = document.createElement("div");
		header.style.cssText = `
            background: var(--cm-raised);
            padding: 10px 15px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            cursor: grab;
            border-bottom: 1px solid var(--cm-border);
        `;
		header.innerHTML = `
            <div style="font-weight: 600; font-size: 13px; color: var(--cm-text);">Risk Analyzer</div>
            <button id="mrp-target-btn" style="background: var(--cm-accent-soft); border: 1px solid var(--cm-accent-border); color: var(--cm-accent); padding:5px 8px; border-radius: var(--cm-radius-control); cursor:pointer; font-size:11px;">T: OPP</button>
        `;

		const body = document.createElement("div");
		body.id = "mrp-body";
		body.style.padding = "15px";
		body.setAttribute("aria-live", "polite");

		panelEl.appendChild(header);
		panelEl.appendChild(body);
		document.body.appendChild(panelEl);

		// Drag logic
		let isDragging = false,
			startX,
			startY,
			initX,
			initY;
		header.addEventListener("mousedown", (e) => {
			if (e.target.tagName === "BUTTON") return;
			isDragging = true;
			startX = e.clientX;
			startY = e.clientY;
			const rect = panelEl.getBoundingClientRect();
			initX = rect.left;
			initY = rect.top;
			header.style.cursor = "grabbing";
		});
		window.addEventListener("mousemove", (e) => {
			if (!isDragging) return;
			panelEl.style.left = initX + e.clientX - startX + "px";
			panelEl.style.top = initY + e.clientY - startY + "px";
			panelEl.style.right = "auto";
		});
		window.addEventListener("mouseup", () => {
			isDragging = false;
			header.style.cursor = "grab";
		});

		// Toggle Target
		panelEl
			.querySelector("#mrp-target-btn")
			.addEventListener("click", () => {
				targetMode =
					targetMode === "opponent" ? "self" : "opponent";
				panelEl.querySelector("#mrp-target-btn").innerText =
					targetMode === "opponent" ? "T: OPP" : "T: SELF";
				const uname = getUsernameByTarget();
				if (uname) runAnalysis(uname);
			});
	}

	function showLoading(username) {
		buildUI();
		panelEl.style.display = "flex";
		const body = panelEl.querySelector("#mrp-body");
		body.innerHTML = `
            <div style="text-align: center; color: var(--cm-muted); font-size: 13px; padding: 20px 0;">
                <div>gang ph�n t�ch <b>${username}</b>...</div>
                <div style="font-size: 10px; margin-top: 5px;">Retrieving API data...</div>
            </div>
        `;
	}

	function showError(msg) {
		buildUI();
		panelEl.style.display = "flex";
		const body = panelEl.querySelector("#mrp-body");
		const notice = document.createElement("p");
		notice.className = "martin-risk-error";
		notice.textContent = msg;
		body.replaceChildren(notice);
	}

	function renderPanel(username, score, stats) {
		const body = panelEl.querySelector("#mrp-body");
		const color = getRiskColor(score);
		body.innerHTML = `
            <div style="display:flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                <div>
                    <div style="font-weight: 500; font-size: 14px;">${username}</div>
                    <div style="font-size: 11px; color: var(--cm-secondary);">${stats.mode.toUpperCase()} - ${stats.rating} ELO</div>
                </div>
                <div style="text-align: center;">
                    <div style="font-size: 22px; font-weight: 500; color: ${color};">${score}</div>
                    <div style="font-size: 9px; color: var(--cm-muted); letter-spacing: 1px;">RISK IDX</div>
                </div>
            </div>
            
            <div style="display:flex; flex-direction: column; gap: 8px; font-size: 12px; border-top: 1px solid var(--cm-border); padding-top: 8px;">
                <div style="display:flex; justify-content: space-between;">
                    <span style="color: var(--cm-secondary);">Overall Win Rate:</span>
                    <span style="font-weight:600;">${stats.owr}%</span>
                </div>
                <div style="display:flex; justify-content: space-between;">
                    <span style="color: var(--cm-secondary);">Recent Win Rate (2m):</span>
                    <span style="font-weight:600;">${stats.rwr}%</span>
                </div>
                <div style="display:flex; justify-content: space-between;">
                    <span style="color: var(--cm-secondary);">Avg Accuracy:</span>
                    <span style="font-weight:600; color: ${stats.acc !== "N/A" && parseFloat(stats.acc) > stats.thresh ? "#ef4444" : "#fff"}">${stats.acc}</span>
                </div>
                <div style="font-size: 10px; color: var(--cm-muted); text-align: right;">Threshold: ${stats.thresh}%</div>
            </div>

            <div style="font-size: 9px; color: var(--cm-muted); margin-top: 12px; text-align: center; line-height: 1.4;">
                Disclaimer: g�y ch? l� ch? s? r?i ro (Risk Index) u?c t�nh b?ng thu?t to�n n?i b?. Kh�ng ph?i b?ng ch?ng gian l?n.
            </div>
        `;
	}

	function hidePanel() {
		analysisRequest++;
		if (panelEl) panelEl.style.display = "none";
		currentUsername = null;
	}

	function checkAndRun() {
		if (!isEnabled) return;
		const uname = getUsernameByTarget();
		if (uname && uname !== currentUsername) {
			runAnalysis(uname);
		}
	}

	function initAnalyzer() {
		if (analyzeInterval) clearInterval(analyzeInterval);
		analyzeInterval = setInterval(checkAndRun, 2500);
		checkAndRun();
	}

	// Keyboard manual trigger
	document.addEventListener("keydown", (e) => {
		if (e.altKey && e.key.toLowerCase() === "c") {
			e.preventDefault();
			if (!isEnabled) return;
			const uname = getUsernameByTarget();
			if (uname) runAnalysis(uname);
		}
	});
})();

// ===== APPLY THEME =====
function applyPieceImagesDirectly() {
	const pieceMap = {
		bp: "http://i.imgur.com/aa6QP4R.png",
		br: "http://i.imgur.com/CoPuqNE.png",
		bn: "http://i.imgur.com/L4XnSl3.png",
		bb: "http://i.imgur.com/1R69Ds7.png",
		bq: "http://i.imgur.com/ASZchmH.png",
		bk: "http://i.imgur.com/uYRhxal.png",
		wp: "http://i.imgur.com/nuOcoiW.png",
		wr: "http://i.imgur.com/iWoqzCN.png",
		wn: "http://i.imgur.com/W0bpOJB.png",
		wb: "http://i.imgur.com/ZONm1wW.png",
		wq: "http://i.imgur.com/tqkM0k9.png",
		wk: "http://i.imgur.com/SoEozuN.png",
	};

	const board = document.querySelector("wc-chess-board");
	if (!board) return;

	// T�m t?t c? piece elements v� set tr?c ti?p
	for (const [code, url] of Object.entries(pieceMap)) {
		board.querySelectorAll(`.piece.${code}`).forEach((el) => {
			el.style.setProperty(
				"background-image",
				`url("${url}")`,
				"important",
			);
		});
	}
}

// Observer d? b?t khi qu�n c? du?c render/re-render
let pieceObserver = null;

function startPieceObserver() {
	const board = document.querySelector("wc-chess-board");
	if (!board) return;

	pieceObserver = new MutationObserver(() => {
		applyPieceImagesDirectly();
	});

	pieceObserver.observe(board, {
		subtree: true,
		childList: true,
		attributes: true,
		attributeFilter: ["class", "style"],
	});

	// Apply ngay l?n d?u
	applyPieceImagesDirectly();
}

function stopPieceObserver() {
	pieceObserver?.disconnect();
	pieceObserver = null;

	// Reset l?i style
	document.querySelectorAll("wc-chess-board .piece").forEach((el) => {
		el.style.removeProperty("background-image");
	});
}

const BOARD_THEME_VALUES = new Set([
	"default",
	"wood_premium",
	"fritz",
	"online_wood",
]);

function normalizeBoardTheme(boardValue) {
	return BOARD_THEME_VALUES.has(boardValue) ? boardValue : "default";
}

function applyTheme(boardValue, pieceValue) {
	boardValue = normalizeBoardTheme(boardValue);
	let styleEl = document.getElementById("martin-theme-overrides");
	if (!styleEl) {
		styleEl = document.createElement("style");
		styleEl.id = "martin-theme-overrides";
		document.head.appendChild(styleEl);
	}

	let css = "";

	if (boardValue === "wood_premium") {
		css += `
        wc-chess-board {
            background-image: url("https://i.imgur.com/Io7cpFa.jpg") !important;
            background-size: cover !important;
            background-position: center !important;
        }
        wc-chess-board svg.coordinates {
            opacity: 0.6 !important;
        }
    `;
	} else if (boardValue === "fritz") {
		css += `
        wc-chess-board {
            background-image: url("https://images.chesscomfiles.com/uploads/v1/images_users/tiny_mce/Agiota_do_Artenio/phpVWAQ2e.jpg") !important;
            background-size: 100% !important;
            background-position: 0 0 !important;
        }
        wc-chess-board svg.coordinates text {
            fill: #c56c3a !important;
            opacity: 0.85 !important;
        }
    `;
	}
	// Online Wood - g? n�u ?m
	else if (boardValue === "online_wood") {
		css += `
        wc-chess-board {
            background-image: url("https://images.chesscomfiles.com/uploads/v1/images_users/tiny_mce/Agiota_do_Artenio/phplJLNmp.jpg") !important;
            background-size: 100% !important;
            background-position: 0 0 !important;
        }
        wc-chess-board svg.coordinates text {
            fill: #d28456 !important;
            opacity: 0.85 !important;
        }
    `;
	}

	if (pieceValue === "shadow") {
		css += `
        wc-chess-board .piece {
            filter: drop-shadow(2px 4px 6px rgba(0,0,0,0.7)) !important;
        }
    `;
	} else if (pieceValue === "neo_custom") {
		css += `
        .piece.wp, .promotion-piece.wp { background-image: url("https://i.imgur.com/DjCKKYN.png") !important; }
        .piece.wn, .promotion-piece.wn { background-image: url("https://i.imgur.com/RNsTmEW.png") !important; }
        .piece.wb, .promotion-piece.wb { background-image: url("https://i.imgur.com/fRplOUQ.png") !important; }
        .piece.wr, .promotion-piece.wr { background-image: url("https://i.imgur.com/slzILd1.png") !important; }
        .piece.wq, .promotion-piece.wq { background-image: url("https://i.imgur.com/wTj4X48.png") !important; }
        .piece.wk, .promotion-piece.wk { background-image: url("https://i.imgur.com/0FdRIHg.png") !important; }
        .piece.bp, .promotion-piece.bp { background-image: url("https://i.imgur.com/7bZESur.png") !important; }
        .piece.bn, .promotion-piece.bn { background-image: url("https://i.imgur.com/wWR8jGH.png") !important; }
        .piece.bb, .promotion-piece.bb { background-image: url("https://i.imgur.com/pwsxxEq.png") !important; }
        .piece.br, .promotion-piece.br { background-image: url("https://i.imgur.com/GrmgNSd.png") !important; }
        .piece.bq, .promotion-piece.bq { background-image: url("https://i.imgur.com/pc1nijw.png") !important; }
        .piece.bk, .promotion-piece.bk { background-image: url("https://i.imgur.com/WEUrraI.png") !important; }
    `;
	} else if (pieceValue === "piecesFritz") {
		css += `
        div [style*="bp.png"], div [class^="piece bp"], .piece.bp, .promotion-piece.bp { background-image: url("http://i.imgur.com/aa6QP4R.png") !important; }
        div [style*="br.png"], div [class^="piece br"], .piece.br, .promotion-piece.br { background-image: url("http://i.imgur.com/CoPuqNE.png") !important; }
        div [style*="bn.png"], div [class^="piece bn"], .piece.bn, .promotion-piece.bn { background-image: url("http://i.imgur.com/L4XnSl3.png") !important; }
        div [style*="bb.png"], div [class^="piece bb"], .piece.bb, .promotion-piece.bb { background-image: url("http://i.imgur.com/1R69Ds7.png") !important; }
        div [style*="bq.png"], div [class^="piece bq"], .piece.bq, .promotion-piece.bq { background-image: url("http://i.imgur.com/ASZchmH.png") !important; }
        div [style*="bk.png"], div [class^="piece bk"], .piece.bk, .promotion-piece.bk { background-image: url("http://i.imgur.com/uYRhxal.png") !important; }
        div [style*="wp.png"], div [class^="piece wp"], .piece.wp, .promotion-piece.wp { background-image: url("http://i.imgur.com/nuOcoiW.png") !important; }
        div [style*="wr.png"], div [class^="piece wr"], .piece.wr, .promotion-piece.wr { background-image: url("http://i.imgur.com/iWoqzCN.png") !important; }
        div [style*="wn.png"], div [class^="piece wn"], .piece.wn, .promotion-piece.wn { background-image: url("http://i.imgur.com/W0bpOJB.png") !important; }
        div [style*="wb.png"], div [class^="piece wb"], .piece.wb, .promotion-piece.wb { background-image: url("http://i.imgur.com/ZONm1wW.png") !important; }
        div [style*="wq.png"], div [class^="piece wq"], .piece.wq, .promotion-piece.wq { background-image: url("http://i.imgur.com/tqkM0k9.png") !important; }
        div [style*="wk.png"], div [class^="piece wk"], .piece.wk, .promotion-piece.wk { background-image: url("http://i.imgur.com/SoEozuN.png") !important; }
    `;
	}

	styleEl.innerHTML = css;
}
// ===== MIRRORBOARD � Tactical Command Center =====
(function () {
	let enabled = false;
	let mirrorEl = null;
	let lastRenderedFen = null;
	let mirrorGameIdentity = null;
	let previousPosition = null;
	let observedBoard = null;
	let mirrorFenObs = null;
	let mirrorPageObs = null;
	let piecesLoadPromise = null;
	let gameOverWasVisible = false;
	let isDragging = false;
	let dragOffX = 0,
		dragOffY = 0;
	let isMinimized = false;

	// ===== LAYOUT (k�ch thu?c & v? tr�) =====
	const MIRROR_MIN = 180;
	const MIRROR_MAX = 640;
	let boardSize = 280;
	let mmbLeft = null; // null = d�ng v? tr� m?c d?nh (ph?i, gi?a m�n h�nh)
	let mmbTop = null;
	let layoutSaveTimer = null;
	let lastAppliedSize = 0;

	function clampBoardSize(size) {
		return Math.max(MIRROR_MIN, Math.min(MIRROR_MAX, Math.round(size)));
	}

	function loadMirrorLayout() {
		try {
			if (!chrome.runtime?.id) return;
			chrome.storage.sync.get(["mirrorBoardLayout"], (res) => {
				const saved = res?.mirrorBoardLayout;
				if (!saved) return;
				if (Number.isFinite(saved.size))
					boardSize = clampBoardSize(saved.size);
				if (
					Number.isFinite(saved.left) &&
					Number.isFinite(saved.top)
				) {
					mmbLeft = saved.left;
					mmbTop = saved.top;
				}
				if (mirrorEl?.isConnected) {
					applyMirrorLayout();
					if (enabled) updateMirrorBoard();
				}
			});
		} catch (e) {}
	}

	function saveMirrorLayout() {
		// debounce d? kh�ng ghi li�n t?c trong l�c k�o
		clearTimeout(layoutSaveTimer);
		layoutSaveTimer = setTimeout(() => {
			try {
				if (!chrome.runtime?.id) return;
				const rect = mirrorEl?.getBoundingClientRect();
				chrome.storage.sync.set({
					mirrorBoardLayout: {
						size: boardSize,
						left: mmbLeft ?? rect?.left ?? 0,
						top: mmbTop ?? rect?.top ?? 0,
					},
				});
			} catch (e) {}
		}, 300);
	}

	function applyMirrorLayout() {
		if (!mirrorEl?.isConnected) return;
		const wrap = mirrorEl.querySelector("#mmb-canvas-wrap");
		const canvas = mirrorEl.querySelector("#mmb-canvas");
		if (wrap) {
			wrap.style.width = boardSize + "px";
			wrap.style.height = boardSize + "px";
		}
		if (canvas) {
			canvas.style.width = boardSize + "px";
			canvas.style.height = boardSize + "px";
		}
		const shell = mirrorEl.querySelector("#mmb-shell");
		const shellW = shell?.offsetWidth || boardSize + 20;
		const shellH = shell?.offsetHeight || boardSize + 100;
		if (mmbLeft === null && mmbTop === null) {
			// v? tr� m?c d?nh: g�c ph?i, can gi?a d?c
			mirrorEl.style.left = "auto";
			mirrorEl.style.right = "16px";
			mirrorEl.style.top =
				Math.max(16, (window.innerHeight - shellH) / 2) + "px";
			mirrorEl.style.transform = "none";
			return;
		}
		// v? tr� d� luu / do ngu?i d�ng k�o: clamp trong viewport
		const left = Math.max(
			4,
			Math.min(
				window.innerWidth - 60,
				mmbLeft ?? window.innerWidth - shellW - 16,
			),
		);
		const top = Math.max(
			4,
			Math.min(
				window.innerHeight - 40,
				mmbTop ?? (window.innerHeight - shellH) / 2,
			),
		);
		mirrorEl.style.left = left + "px";
		mirrorEl.style.top = top + "px";
		mirrorEl.style.right = "auto";
		mirrorEl.style.transform = "none";
	}

	// ===== EXPOSE WINDOW BRIDGE =====
	window._martinSetMirrorBoard = function (val) {
		const nextEnabled = !!val;
		if (enabled === nextEnabled) return;
		enabled = nextEnabled;
		if (nextEnabled) {
			ensureMirrorBoard();
			startFenObserver();
		} else {
			stopFenObserver();
			removeMirrorBoard();
		}
	};

	// ===== STYLE =====
	const style = document.createElement("style");
	style.textContent = `
    #martin-mirror-board {
        position: fixed;
        left: auto;
        top: auto;
        z-index: 99990;
        font-family: var(--cm-font);
        user-select: none;
        -webkit-user-select: none;
        touch-action: none;
        transition: opacity var(--cm-motion);
    }

    #martin-mirror-board.hidden { opacity: 0; pointer-events: none; }

    /* Mirror Board panel */
    #mmb-shell {
        position: relative;
        background: var(--cm-surface);
        border: 1px solid var(--cm-border);
        border-radius: var(--cm-radius-panel);
        box-shadow: none;
    }

    /* ===== HEADER (r�t g?n, tinh t?) ===== */
    #mmb-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 4px 8px;
        border-bottom: 1px solid var(--cm-border);
        cursor: grab;
    }
    #mmb-header:active { cursor: grabbing; }

    #mmb-title {
        font-family: var(--cm-font);
        font-weight: 500;
        font-size: 12px;
        color: var(--cm-text);
    }

    #mmb-header-actions {
        display: flex;
        gap: 4px;
    }

    #martin-mirror-board .mmb-btn {
        width: 26px; height: 26px; padding: 0;
        background: transparent;
        border: 0;
        border-radius: var(--cm-radius-control);
        color: var(--cm-secondary);
        font-size: 14px;
        cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        transition: background-color var(--cm-motion), color var(--cm-motion);
    }
    #martin-mirror-board .mmb-btn:hover {
        background: var(--cm-hover);
        color: var(--cm-text);
    }

    /* ===== BOARD AREA (k�ch thu?c do JS d?t, lu�n vu�ng) ===== */
    #mmb-body {
        padding: 8px;
    }
    #mmb-body.collapsed {
        height: 0;
        padding: 0;
        overflow: hidden;
    }

    #mmb-canvas-wrap {
        position: relative;
        border-radius: 4px;
        overflow: hidden;
    }

    #mmb-canvas {
        display: block;
        image-rendering: auto;
    }

    /* ===== RESIZE HANDLE (g�c du?i ph?i, d? nh?n bi?t) ===== */
    #mmb-resize-handle {
        position: absolute;
        right: 0;
        bottom: 0;
        width: 26px;
        height: 26px;
        cursor: nwse-resize;
        z-index: 10;
        touch-action: none;
        pointer-events: auto;
        background: transparent;
    }
    #mmb-resize-handle::before {
        content: "";
        position: absolute;
        right: 5px;
        bottom: 5px;
        width: 12px;
        height: 12px;
        border-right: 1px solid var(--cm-muted);
        border-bottom: 1px solid var(--cm-muted);
        border-radius: 0 0 3px 0;
        transition: border-color var(--cm-motion);
    }
    #mmb-resize-handle:hover::before,
    #mmb-resize-handle:active::before {
        border-color: var(--cm-text);
    }

    /* ===== TACTICAL LEGEND ===== */
    #mmb-legend {
        display: flex;
        gap: 8px;
        padding: 4px 0 0;
        flex-wrap: wrap;
    }
    .mmb-legend-item {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 10px;
        color: var(--cm-secondary);
    }
    .mmb-legend-dot {
        width: 7px; height: 7px;
        border-radius: 2px;
        flex-shrink: 0;
    }
    .mmb-legend-dot.attack  { background: rgba(220,38,38,0.8); }
    .mmb-legend-dot.defend  { background: rgba(37,99,235,0.8); }
    .mmb-legend-dot.danger  { background: rgba(124,58,237,0.8); }

    /* ===== STATUS BAR ===== */
    #mmb-status {
        padding: 0 24px 8px 8px;
        font-family: Consolas, monospace;
        font-size: 9px;
        color: var(--cm-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    /* ===== PULSE dot ===== */
    #mmb-pulse {
        width: 6px; height: 6px;
        border-radius: 50%;
        background: var(--cm-accent);
        flex-shrink: 0;
    }
    #mmb-pulse.stale {
        background: #444;
    }

    /* ===== FLIP INDICATOR ===== */
    #mmb-flip-badge {
        font-size: 9px;
        align-self: center;
        color: var(--cm-muted);
        padding: 0 4px;
    }
    `;
	document.head.appendChild(style);

	// ===== PIECE SYMBOLS (Unicode) =====
	const PIECE_CODES = {
		K: "wk",
		Q: "wq",
		R: "wr",
		B: "wb",
		N: "wn",
		P: "wp",
		k: "bk",
		q: "bq",
		r: "br",
		b: "bb",
		n: "bn",
		p: "bp",
	};
	const PIECE_IMGS = {};

	function preloadPieces() {
		return Promise.all(
			Object.entries(PIECE_CODES).map(
				([key, code]) =>
					new Promise((resolve) => {
						const img = new Image();
						img.crossOrigin = "anonymous";
						img.onload = () => {
							PIECE_IMGS[key] = img;
							resolve();
						};
						img.onerror = (e) => {
							console.warn(
								"[Mirror] Failed:",
								code,
								e,
							);
							resolve(); // v?n resolve d? kh�ng block
						};
						img.src = `https://www.chess.com/chess-themes/pieces/neo/150/${code}.png`;
					}),
			),
		).then(() => {
			console.log(
				"[Mirror] Pieces loaded:",
				Object.keys(PIECE_IMGS).length,
				"/ 12",
			);
		});
	}

	// ===== TACTICAL ANALYSIS =====
	function getTacticalData(fenRaw, boardElement) {
		const result = {
			attack: new Set(),
			defend: new Set(),
			danger: new Set(),
		};
		if (typeof Chess === "undefined" || !fenRaw) return result;

		try {
			const parts = fenRaw.split(" ");
			const myColor = getMyColor(boardElement);
			const oppColor = myColor === "w" ? "b" : "w";

			// My moves
			parts[1] = myColor;
			const myChess = new Chess(parts.slice(0, 6).join(" "));
			const myMoves = myChess.moves({ verbose: true });
			const baseChess = new Chess(fenRaw);

			myMoves.forEach((m) => {
				if (m.captured) {
					result.attack.add(m.to);
				} else {
					const p = baseChess.get(m.to);
					if (p && p.color === myColor)
						result.defend.add(m.to);
				}
			});

			// Opponent attacking my pieces
			parts[1] = oppColor;
			const oppChess = new Chess(parts.slice(0, 6).join(" "));
			const oppMoves = oppChess.moves({ verbose: true });
			oppMoves.forEach((m) => {
				if (m.captured) {
					const piece = baseChess.get(m.to);
					if (piece && piece.color === myColor)
						result.danger.add(m.to);
				}
			});
		} catch (e) {}
		return result;
	}

	function getMyColor(boardElement) {
		return boardElement?.classList.contains("flipped") ? "b" : "w";
	}

	function getOpponentColor(boardElement) {
		return getMyColor(boardElement) === "w" ? "b" : "w";
	}

	// ===== PARSE FEN TO BOARD ARRAY =====
	function parseFen(fen) {
		const piecePart = fen.split(" ")[0];
		const rows = piecePart.split("/");
		const board = [];
		for (const row of rows) {
			const cells = [];
			for (const ch of row) {
				if (isNaN(ch)) {
					cells.push(ch);
				} else {
					for (let i = 0; i < parseInt(ch); i++)
						cells.push(null);
				}
			}
			board.push(cells);
		}
		return board;
	}

	function getLastMove(boardElement) {
		// Th? d?c t? highlight classes c?a chess.com
		const highlights =
			boardElement?.querySelectorAll(".highlight") || [];
		if (highlights.length < 2) return null;

		const squares = [];
		highlights.forEach((h) => {
			const m = h.className.match(/square-(\d)(\d)/);
			if (m) {
				const file = String.fromCharCode(96 + parseInt(m[1]));
				const rank = m[2];
				squares.push(file + rank);
			}
		});

		if (squares.length >= 2) {
			return { from: squares[0], to: squares[1] };
		}
		return null;
	}
	// ===== DRAW BOARD ON CANVAS =====
	function drawBoard(canvas, fenRaw, boardElement) {
		const dpr = window.devicePixelRatio || 1;
		const SIZE = Math.round(boardSize);
		canvas.width = Math.round(SIZE * dpr);
		canvas.height = Math.round(SIZE * dpr);
		canvas.style.width = SIZE + "px";
		canvas.style.height = SIZE + "px";

		const ctx = canvas.getContext("2d");
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

		const cellSize = SIZE / 8;
		const board = parseFen(fenRaw);
		const opponentColor = getOpponentColor(boardElement);
		const blackPerspective = opponentColor === "b";

		// ===== TACTICAL HIGHLIGHTS =====
		let tactical = {
			attack: new Set(),
			defend: new Set(),
			danger: new Set(),
		};
		try {
			tactical = getTacticalData(fenRaw, boardElement);
		} catch (e) {}

		if (blackPerspective) {
			ctx.translate(SIZE, SIZE);
			ctx.rotate(Math.PI);
		}

		// Draw squares
		for (let ri = 0; ri < 8; ri++) {
			for (let fi = 0; fi < 8; fi++) {
				const isLight = (ri + fi) % 2 === 0;
				const sq = String.fromCharCode(97 + fi) + (8 - ri);

				// Lu�n d�ng m�u g?c, kh�ng t� theo tactical
				const baseColor = isLight ? "#d9d8cf" : "#7e8173";

				ctx.fillStyle = baseColor;
				ctx.fillRect(
					fi * cellSize,
					ri * cellSize,
					cellSize,
					cellSize,
				);

				// Ch? v? vi?n tactical
				if (tactical.attack.has(sq)) {
					ctx.strokeStyle = "rgba(220,38,38,0.9)";
					ctx.lineWidth = 3;
					ctx.strokeRect(
						fi * cellSize + 1.5,
						ri * cellSize + 1.5,
						cellSize - 3,
						cellSize - 3,
					);
				} else if (tactical.danger.has(sq)) {
					ctx.strokeStyle = "rgba(167,139,250,1)";
					ctx.lineWidth = 3;
					ctx.strokeRect(
						fi * cellSize + 1.5,
						ri * cellSize + 1.5,
						cellSize - 3,
						cellSize - 3,
					);
				} else if (tactical.defend.has(sq)) {
					ctx.strokeStyle = "rgba(96,165,250,0.8)";
					ctx.lineWidth = 3;
					ctx.strokeRect(
						fi * cellSize + 1.5,
						ri * cellSize + 1.5,
						cellSize - 3,
						cellSize - 3,
					);
				}
			}
		}

		const lastMoveHighlight = getLastMove(boardElement);
		if (lastMoveHighlight) {
			const { from, to } = lastMoveHighlight;
			[from, to].forEach((sq) => {
				if (!sq) return;
				const f = sq.charCodeAt(0) - 97;
				const r = 8 - parseInt(sq[1]);
				ctx.fillStyle = "rgba(255, 255, 0, 0.25)";
				ctx.fillRect(
					f * cellSize,
					r * cellSize,
					cellSize,
					cellSize,
				);
			});
		}

		// Draw pieces � counter-rotate each glyph so it reads upright
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.font = `${Math.round(cellSize * 0.82)}px "Segoe UI Symbol", serif`;

		for (let ri = 0; ri < 8; ri++) {
			for (let fi = 0; fi < 8; fi++) {
				const piece = board[ri][fi];
				if (!piece) continue;

				const img = PIECE_IMGS[piece];

				const cx = fi * cellSize + cellSize / 2;
				const cy = ri * cellSize + cellSize / 2;
				const pad = cellSize * 0.04;

				ctx.save();
				ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

				const realX = blackPerspective ? SIZE - cx : cx;
				const realY = blackPerspective ? SIZE - cy : cy;

				if (img) {
					ctx.drawImage(
						img,
						realX - cellSize / 2 + pad,
						realY - cellSize / 2 + pad,
						cellSize - pad * 2,
						cellSize - pad * 2,
					);
				} else {
					const type = "kqrbnp".indexOf(piece.toLowerCase());
					if (type !== -1) {
						const glyph = String.fromCodePoint(0x265a + type);
						const white = piece === piece.toUpperCase();
						ctx.fillStyle = white ? "#f7f5ef" : "#20201e";
						ctx.strokeStyle = white ? "#34332e" : "#c6c5bb";
						ctx.lineWidth = 1.5;
						ctx.strokeText(glyph, realX, realY);
						ctx.fillText(glyph, realX, realY);
					}
				}

				ctx.restore();
			}
		}

		ctx.font = `${Math.round(cellSize * 0.2)}px 'Share Tech Mono', monospace`;
		ctx.fillStyle = "rgba(24,24,22,0.7)";
		for (let i = 0; i < 8; i++) {
			if (blackPerspective) {
				const file = String.fromCharCode(97 + i);
				const rank = 8 - i;
				ctx.save();
				ctx.translate(i * cellSize + 2, SIZE - 3);
				ctx.rotate(Math.PI);
				ctx.textAlign = "left";
				ctx.fillText(file, 0, 0);
				ctx.restore();

				ctx.save();
				ctx.translate(SIZE - 2, i * cellSize + 10);
				ctx.rotate(Math.PI);
				ctx.textAlign = "right";
				ctx.fillText(rank, 0, 0);
				ctx.restore();
			} else {
				ctx.textAlign = "left";
				ctx.fillText(
					String.fromCharCode(97 + i),
					i * cellSize + 2,
					SIZE - 3,
				);
				ctx.textAlign = "right";
				ctx.fillText(8 - i, 10, i * cellSize + 10);
			}
		}
	}

	// ===== BUILD DOM =====
	function ensureMirrorBoard() {
		if (mirrorEl?.isConnected) return;

		mirrorEl = document.createElement("div");
		mirrorEl.id = "martin-mirror-board";

		mirrorEl.innerHTML = `
            <div id="mmb-shell">
                <div id="mmb-header">
                    <div style="display:flex;align-items:center;gap:8px">
                        <div id="mmb-pulse"></div>
                        <span id="mmb-title">Mirror Board</span>
                    </div>
                    <div id="mmb-header-actions">
                        <div id="mmb-flip-badge">?</div>
                        <button type="button" class="mmb-btn" id="mmb-toggle-btn" aria-controls="mmb-body" aria-expanded="true" title="Collapse or expand mirror board" aria-label="Collapse or expand mirror board">&minus;</button>
                        <button type="button" class="mmb-btn" id="mmb-close-btn" title="Close mirror board" aria-label="Close mirror board">&times;</button>
                    </div>
                </div>
                <div id="mmb-body">
                    <div id="mmb-canvas-wrap">
                        <canvas id="mmb-canvas"></canvas>
                    </div>
                    <div id="mmb-legend">
                        <div class="mmb-legend-item">
                            <div class="mmb-legend-dot attack"></div>
                            <span>ATTACK</span>
                        </div>
                        <div class="mmb-legend-item">
                            <div class="mmb-legend-dot defend"></div>
                            <span>DEFEND</span>
                        </div>
                        <div class="mmb-legend-item">
                            <div class="mmb-legend-dot danger"></div>
                            <span>DANGER</span>
                        </div>
                    </div>
                </div>
                <div id="mmb-status">Waiting for position</div>
                <div id="mmb-resize-handle" title="K�o d? ph�ng to/thu nh?"></div>
            </div>
        `;

		document.body.appendChild(mirrorEl);

		// �p d?ng k�ch thu?c & v? tr� (k? c? khi dang minimize / thu g?n)
		applyMirrorLayout();
		loadMirrorLayout();

		// ===== DRAG (thanh ti�u d?) =====
		const header = mirrorEl.querySelector("#mmb-header");
		header.addEventListener("pointerdown", (e) => {
			if (
				e.target.classList.contains("mmb-btn") ||
				e.target.id === "mmb-flip-badge"
			)
				return;
			isDragging = true;
			const rect = mirrorEl.getBoundingClientRect();
			dragOffX = e.clientX - rect.left;
			dragOffY = e.clientY - rect.top;
			header.setPointerCapture(e.pointerId);
			e.preventDefault();
		});
		header.addEventListener("pointermove", (e) => {
			if (!isDragging) return;
			const newLeft = Math.max(
				4,
				Math.min(window.innerWidth - 60, e.clientX - dragOffX),
			);
			const newTop = Math.max(
				4,
				Math.min(window.innerHeight - 40, e.clientY - dragOffY),
			);
			mmbLeft = newLeft;
			mmbTop = newTop;
			applyMirrorLayout();
		});
		header.addEventListener("pointerup", () => {
			if (!isDragging) return;
			isDragging = false;
			saveMirrorLayout();
		});
		header.addEventListener("pointercancel", () => {
			isDragging = false;
		});

		// ===== RESIZE (tay n?m g�c du?i ph?i) =====
		const resizeHandle = mirrorEl.querySelector("#mmb-resize-handle");
		let isResizing = false;
		let resizeStartX = 0;
		let resizeStartY = 0;
		let resizeStartSize = 0;
		let resizeStartLeft = 0;
		let resizeStartTop = 0;

		resizeHandle.addEventListener("pointerdown", (e) => {
			isResizing = true;
			const rect = mirrorEl.getBoundingClientRect();
			resizeStartX = e.clientX;
			resizeStartY = e.clientY;
			resizeStartSize = boardSize;
			resizeStartLeft = rect.left;
			resizeStartTop = rect.top;
			resizeHandle.setPointerCapture(e.pointerId);
			e.preventDefault();
			e.stopPropagation();
		});
		resizeHandle.addEventListener("pointermove", (e) => {
			if (!isResizing) return;
			const delta = Math.max(
				e.clientX - resizeStartX,
				e.clientY - resizeStartY,
			);
			// Tay n?m du?i-ph?i: gi? c? d?nh g�c tr�n-tr�i,
			// ch? d?i k�ch thu?c. Kh�ng d? vu?t ngo�i m�n h�nh.
			const fitW = window.innerWidth - (resizeStartLeft + 20);
			const fitH = window.innerHeight - (resizeStartTop + 110);
			const maxFit = Math.min(MIRROR_MAX, fitW, fitH);
			boardSize = Math.max(
				MIRROR_MIN,
				Math.min(
					Math.max(MIRROR_MIN, maxFit),
					resizeStartSize + delta,
				),
			);
			mmbLeft = resizeStartLeft;
			mmbTop = resizeStartTop;
			applyMirrorLayout();
			updateMirrorBoard(); // v? l?i canvas d�ng k�ch thu?c m?i (kh�ng b? k�o gi�n)
		});
		resizeHandle.addEventListener("pointerup", () => {
			if (!isResizing) return;
			isResizing = false;
			updateMirrorBoard();
			saveMirrorLayout();
		});
		resizeHandle.addEventListener("pointercancel", () => {
			isResizing = false;
		});
		// Ch?n c�c s? ki?n chu?t lan sang board g?c
		["pointerdown", "pointermove"].forEach((evt) => {
			mirrorEl.addEventListener(
				evt,
				(e) => {
					if (isResizing) {
						e.stopPropagation();
						e.preventDefault();
					}
				},
				true,
			);
		});

		// ===== CLOSE =====
		mirrorEl
			.querySelector("#mmb-close-btn")
			.addEventListener("click", () => {
				window._martinSetMirrorBoard(false);
				chrome.storage.sync.set({ mirrorBoard: false });
				currentSettings.mirrorBoard = false;
			});

		// ===== TOGGLE MINIMIZE =====
		mirrorEl
			.querySelector("#mmb-toggle-btn")
			.addEventListener("click", () => {
				isMinimized = !isMinimized;
				const body = mirrorEl.querySelector("#mmb-body");
				const btn = mirrorEl.querySelector("#mmb-toggle-btn");
				body.classList.toggle("collapsed", isMinimized);
				btn.textContent = isMinimized ? "+" : "\u2212";
				btn.setAttribute("aria-expanded", String(!isMinimized));
			});
	}

	function removeMirrorBoard() {
		mirrorEl?.remove();
		mirrorEl = null;
		lastRenderedFen = null;
		lastAppliedSize = 0;
	}

	function resetMirrorGame(identity) {
		mirrorGameIdentity = identity;
		previousPosition = null;
		lastRenderedFen = null;
		lastAppliedSize = 0;
	}

	function getBoardIdentity(board) {
		const getName = (selector) =>
			document.querySelector(selector)?.textContent?.trim() || "";
		const gameId =
			board
				.closest("[data-game-id]")
				?.getAttribute("data-game-id") ||
			board.getAttribute("data-game-id") ||
			"";
		const topPlayer = getName(
			".board-layout-top .user-tagline-username, .board-layout-top .cc-user-username-component, .player-top .user-tagline-username",
		);
		const bottomPlayer = getName(
			".board-layout-bottom .user-tagline-username, .board-layout-bottom .cc-user-username-component, .player-bottom .user-tagline-username",
		);

		return [
			location.pathname,
			gameId,
			topPlayer,
			bottomPlayer,
			board.classList.contains("flipped") ? "black" : "white",
		].join("|");
	}

	function getBoardPosition(board) {
		const pieces = board.querySelectorAll(".piece");
		if (pieces.length === 0) return null;

		const squares = Array.from({ length: 8 }, () =>
			Array(8).fill(null),
		);
		let positionedPieces = 0;

		pieces.forEach((piece) => {
			const typeClass = Array.from(piece.classList).find((name) =>
				/^[wb][pnbrqk]$/.test(name),
			);
			const squareClass = Array.from(piece.classList).find((name) =>
				/^square-[1-8][1-8]$/.test(name),
			);
			if (!typeClass || !squareClass) return;

			const [, file, rank] = squareClass.match(
				/^square-([1-8])([1-8])$/,
			);
			const row = 8 - Number(rank);
			const col = Number(file) - 1;
			squares[row][col] =
				typeClass[0] === "w"
					? typeClass[1].toUpperCase()
					: typeClass[1];
			positionedPieces++;
		});

		if (positionedPieces === 0) return null;

		const placement = squares
			.map((row) => {
				let empty = 0;
				let fenRow = "";
				row.forEach((piece) => {
					if (piece === null) {
						empty++;
					} else {
						if (empty > 0) {
							fenRow += empty;
							empty = 0;
						}
						fenRow += piece;
					}
				});
				if (empty > 0) fenRow += empty;
				return fenRow;
			})
			.join("/");

		return `${placement} w KQkq - 0 1`;
	}

	function bindCurrentBoard() {
		const board = document.querySelector("wc-chess-board");
		const identity = board ? getBoardIdentity(board) : null;
		const boardChanged = board !== observedBoard;
		const gameChanged = identity !== mirrorGameIdentity;

		if (boardChanged) {
			mirrorFenObs?.disconnect();
			mirrorFenObs = null;
			observedBoard = board;
			if (board) {
				mirrorFenObs = new MutationObserver(() => {
					if (enabled && board === observedBoard)
						updateMirrorBoard();
				});
				mirrorFenObs.observe(board, {
					subtree: true,
					childList: true,
					attributes: true,
					attributeFilter: ["class", "fen", "data-fen"],
				});
			}
		}

		if (boardChanged || gameChanged) resetMirrorGame(identity);

		return boardChanged || gameChanged;
	}

	function getGameOverVisible() {
		return !!document.querySelector(
			'[class*="game-over-modal"], [data-cy="game-over-modal"], .game-over-modal',
		);
	}

	// ===== UPDATE =====
	function updateMirrorBoard() {
		if (!enabled || !mirrorEl?.isConnected) return;

		bindCurrentBoard();
		const currentBoard = observedBoard;
		const fenRaw = currentBoard ? getBoardPosition(currentBoard) : null;

		const pulse = mirrorEl.querySelector("#mmb-pulse");
		const status = mirrorEl.querySelector("#mmb-status");
		const badge = mirrorEl.querySelector("#mmb-flip-badge");
		const canvas = mirrorEl.querySelector("#mmb-canvas");

		if (!fenRaw) {
			if (pulse) pulse.classList.add("stale");
			if (status) {
				status.textContent = "No game detected";
				status.removeAttribute("title");
			}
			return;
		}

		const placement = fenRaw.split(" ")[0];
		const isInitialPosition =
			placement === "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
		const gameOverVisible = getGameOverVisible();
		const returnedToStart =
			isInitialPosition &&
			previousPosition !== null &&
			previousPosition !== placement;
		const gameResumed =
			gameOverWasVisible && !gameOverVisible && isInitialPosition;
		if (returnedToStart || gameResumed) {
			resetMirrorGame(getBoardIdentity(currentBoard));
		}
		gameOverWasVisible = gameOverVisible;
		previousPosition = placement;

		if (fenRaw === lastRenderedFen && lastAppliedSize === boardSize)
			return;
		lastRenderedFen = fenRaw;
		lastAppliedSize = boardSize;

		if (pulse) pulse.classList.remove("stale");
		if (status) {
			status.textContent = fenRaw;
			status.title = fenRaw;
		}

		const opponentColor = getOpponentColor(currentBoard);
		if (badge) {
			badge.textContent = opponentColor.toUpperCase();
		}

		if (canvas) drawBoard(canvas, fenRaw, currentBoard);
	}

	// ===== FEN OBSERVER =====
	function startFenObserver() {
		if (!piecesLoadPromise) {
			piecesLoadPromise = preloadPieces().then(() => {
				if (enabled) {
					lastRenderedFen = null;
					updateMirrorBoard();
				}
			});
		}
		if (!mirrorPageObs && document.body) {
			mirrorPageObs = new MutationObserver(() => {
				const boardChanged = bindCurrentBoard();
				const gameOverChanged =
					getGameOverVisible() !== gameOverWasVisible;
				if (enabled && (boardChanged || gameOverChanged))
					updateMirrorBoard();
			});
			mirrorPageObs.observe(document.body, {
				childList: true,
				subtree: true,
				characterData: true,
				attributes: true,
				attributeFilter: ["data-game-id"],
			});
		}
		bindCurrentBoard();
		updateMirrorBoard();
	}

	function stopFenObserver() {
		mirrorPageObs?.disconnect();
		mirrorPageObs = null;
		mirrorFenObs?.disconnect();
		mirrorFenObs = null;
		observedBoard = null;
		mirrorGameIdentity = null;
		previousPosition = null;
		gameOverWasVisible = false;
		lastRenderedFen = null;
		lastAppliedSize = 0;
	}

	// Cung c?p nh?t khi resize (c? c?a s?)
	window.addEventListener("resize", () => {
		if (!enabled) return;
		applyMirrorLayout();
		updateMirrorBoard();
	});
	window.__CM?.onHrefChange(() => {
		if (enabled) updateMirrorBoard();
	});

	// ===== INIT =====
	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", () => {
			if (enabled) startFenObserver();
		});
	}
})();

//GAMER ARROWS
(function () {
	let arrowStyle = "default";
	let drawModifier = null;
	let isPieceDragging = false;
	let _arrowObserver = null;

	const MODIFIER_COLORS = {
		shift: "rgba(0, 207, 255, 0.8)",
		alt: "rgba(130, 13, 13, 0.8)",
		ctrl: null,
	};
	const EVEN_ARROW_GRADIENTS = {
		emerald: {
			colors: [
				"#d9ff00",
				"#5cff00",
				"#00e676",
				"#00b84a",
				"#063d20",
			],
			filter: "drop-shadow(0 0 4px #00ff66) drop-shadow(0 0 9px #00c853)",
		},
		crimson: {
			colors: [
				"#FF1744",
				"#F50035",
				"#D50032",
				"#A50026",
				"#650018",
			],
			filter: "drop-shadow(0 0 4px #FF1744) drop-shadow(0 0 8px #A50026)",
		},
	};

	function applyInfernoGradient(polygon) {
		const svg = document.querySelector("wc-chess-board svg.arrows");
		if (!svg) return;
		let defs = svg.querySelector("defs");
		if (!defs) {
			defs = document.createElementNS(
				"http://www.w3.org/2000/svg",
				"defs",
			);
			svg.prepend(defs);
		}
		const id = "martin-neon-" + Math.random().toString(36).slice(2, 7);
		const grad = document.createElementNS(
			"http://www.w3.org/2000/svg",
			"linearGradient",
		);
		grad.id = id;
		grad.setAttribute("gradientUnits", "userSpaceOnUse");
		grad.innerHTML = `
        <stop offset="0%"   stop-color="#ffcc00"/>
        <stop offset="18%"  stop-color="#ff8c00"/>
        <stop offset="38%"  stop-color="#ff3a6e"/>
        <stop offset="58%"  stop-color="#c800ff"/>
        <stop offset="78%"  stop-color="#6600cc"/>
        <stop offset="100%" stop-color="#1a0066"/>
    `;
		defs.appendChild(grad);
		_applyGradientByPoints(polygon, grad);
		polygon.style.fill = `url(#${id})`;
		polygon.style.opacity = "0.92";
		polygon.style.filter = `drop-shadow(0 0 4px #ff3a6e) drop-shadow(0 0 8px #c800ff)`;
	}

	function applyPhoenixGradient(polygon) {
		const svg = document.querySelector("wc-chess-board svg.arrows");
		if (!svg) return;
		let defs = svg.querySelector("defs");
		if (!defs) {
			defs = document.createElementNS(
				"http://www.w3.org/2000/svg",
				"defs",
			);
			svg.prepend(defs);
		}
		const id =
			"martin-phoenix-" + Math.random().toString(36).slice(2, 7);
		const grad = document.createElementNS(
			"http://www.w3.org/2000/svg",
			"linearGradient",
		);
		grad.id = id;
		grad.setAttribute("gradientUnits", "userSpaceOnUse");
		grad.innerHTML = `
        <stop offset="0%"   stop-color="#ff0055"/>
        <stop offset="35%"  stop-color="#ff4400"/>
        <stop offset="65%"  stop-color="#ffaa00"/>
        <stop offset="100%" stop-color="#ffee00"/>
    `;
		defs.appendChild(grad);
		_applyGradientByPoints(polygon, grad);
		polygon.style.fill = `url(#${id})`;
		polygon.style.opacity = "0.92";
		polygon.style.filter = `drop-shadow(0 0 4px #ff4400) drop-shadow(0 0 8px #ff0055)`;
	}

	function applyOceanGradient(polygon) {
		const svg = document.querySelector("wc-chess-board svg.arrows");
		if (!svg) return;
		let defs = svg.querySelector("defs");
		if (!defs) {
			defs = document.createElementNS(
				"http://www.w3.org/2000/svg",
				"defs",
			);
			svg.prepend(defs);
		}
		const id = "martin-ocean-" + Math.random().toString(36).slice(2, 7);
		const grad = document.createElementNS(
			"http://www.w3.org/2000/svg",
			"linearGradient",
		);
		grad.id = id;
		grad.setAttribute("gradientUnits", "userSpaceOnUse");
		grad.innerHTML = `
        <stop offset="0%"   stop-color="#00ffcc"/>
        <stop offset="30%"  stop-color="#00bfff"/>
        <stop offset="65%"  stop-color="#0055ff"/>
        <stop offset="100%" stop-color="#0a0040"/>
    `;
		defs.appendChild(grad);
		_applyGradientByPoints(polygon, grad);
		polygon.style.fill = `url(#${id})`;
		polygon.style.opacity = "0.92";
		polygon.style.filter = `drop-shadow(0 0 4px #00bfff) drop-shadow(0 0 8px #0055ff)`;
	}

	function applyEvenArrowGradient(polygon, style) {
		const svg = document.querySelector("wc-chess-board svg.arrows");
		if (!svg) return;
		const { colors, filter } = EVEN_ARROW_GRADIENTS[style];
		let defs = svg.querySelector("defs");
		if (!defs) {
			defs = document.createElementNS(
				"http://www.w3.org/2000/svg",
				"defs",
			);
			svg.prepend(defs);
		}
		const id =
			`martin-${style}-` + Math.random().toString(36).slice(2, 7);
		const grad = document.createElementNS(
			"http://www.w3.org/2000/svg",
			"linearGradient",
		);
		grad.id = id;
		grad.setAttribute("gradientUnits", "userSpaceOnUse");
		grad.innerHTML = colors
			.map((color, index) => {
				const offset = (index * 100) / (colors.length - 1);
				return `<stop offset="${offset}%" stop-color="${color}"/>`;
			})
			.join("");
		defs.appendChild(grad);
		_applyGradientByPoints(polygon, grad);
		polygon.style.fill = `url(#${id})`;
		polygon.style.opacity = "0.92";
		polygon.style.filter = filter;
	}

	function _applyGradientByPoints(polygon, grad) {
		try {
			const pts = polygon.points;
			if (pts && pts.length >= 2) {
				let maxDist = 0,
					tailX,
					tailY,
					tipX,
					tipY;
				for (let i = 0; i < pts.length; i++) {
					for (let j = i + 1; j < pts.length; j++) {
						const dx = pts[i].x - pts[j].x;
						const dy = pts[i].y - pts[j].y;
						const d = dx * dx + dy * dy;
						if (d > maxDist) {
							maxDist = d;
							tailX = pts[i].x;
							tailY = pts[i].y;
							tipX = pts[j].x;
							tipY = pts[j].y;
						}
					}
				}
				grad.setAttribute("x1", tailX);
				grad.setAttribute("y1", tailY);
				grad.setAttribute("x2", tipX);
				grad.setAttribute("y2", tipY);
			} else {
				const bbox = polygon.getBBox();
				grad.setAttribute("x1", bbox.x);
				grad.setAttribute("y1", bbox.y);
				grad.setAttribute("x2", bbox.x + bbox.width);
				grad.setAttribute("y2", bbox.y + bbox.height);
			}
		} catch (e) {
			const bbox = polygon.getBBox();
			grad.setAttribute("x1", bbox.x);
			grad.setAttribute("y1", bbox.y);
			grad.setAttribute("x2", bbox.x + bbox.width);
			grad.setAttribute("y2", bbox.y + bbox.height);
		}
	}

	function getSolidArrowColor(modifier) {
		if (modifier && MODIFIER_COLORS[modifier] !== undefined) {
			return MODIFIER_COLORS[modifier];
		}
		switch (arrowStyle) {
			case "cyber_hacker":
				return "rgba(77, 238, 98, 0.8)";
			case "fps_crosshair":
				return "rgba(197, 2, 2, 0.8)";
			case "aero_dark":
				return "rgba(11, 218, 208, 0.8)";
			default:
				return "rgba(255, 170, 0, 0.8)";
		}
	}

	function applyGoldGradient(polygon) {
		const svg = document.querySelector("wc-chess-board svg.arrows");
		if (!svg) return;

		let defs = svg.querySelector("defs");
		if (!defs) {
			defs = document.createElementNS(
				"http://www.w3.org/2000/svg",
				"defs",
			);
			svg.prepend(defs);
		}

		if (!defs.querySelector("#martin-gold-grad")) {
			const grad = document.createElementNS(
				"http://www.w3.org/2000/svg",
				"linearGradient",
			);
			grad.id = "martin-gold-grad";
			grad.setAttribute("x1", "0%");
			grad.setAttribute("y1", "0%");
			grad.setAttribute("x2", "100%");
			grad.setAttribute("y2", "100%");
			grad.innerHTML = `
                <stop offset="0%" stop-color="#ffcc00" stop-opacity="0.9"/>
                <stop offset="100%" stop-color="#ff9500" stop-opacity="0.9"/>
            `;
			defs.appendChild(grad);
		}

		polygon.style.fill = "url(#martin-gold-grad)";
		polygon.style.opacity = "0.85";
	}

	function applyColorToArrow(polygon, modifier) {
		if (arrowStyle === "default") return;

		if (
			arrowStyle === "modern_gold" &&
			(!modifier || modifier === "ctrl")
		) {
			if (polygon.style.fill.includes("#martin-crimson-")) {
				polygon.style.filter = "";
			}
			applyGoldGradient(polygon);
		} else if (arrowStyle === "arctic_white") {
			polygon.style.fill = "rgba(255, 255, 255, 0.88)";
			polygon.style.opacity = "1";
			polygon.style.filter = [
				"drop-shadow(0 0 3px rgba(255, 255, 255, 1))",
				"drop-shadow(0 0 8px rgba(255, 255, 255, 0.8))",
				"drop-shadow(0 0 16px rgba(200, 230, 255, 0.5))",
			].join(" ");
		} else if (
			arrowStyle === "inferno" &&
			(!modifier || modifier === "ctrl")
		) {
			applyInfernoGradient(polygon);
			return;
		} else if (
			arrowStyle === "phoenix" &&
			(!modifier || modifier === "ctrl")
		) {
			applyPhoenixGradient(polygon);
			return;
		} else if (
			arrowStyle === "ocean" &&
			(!modifier || modifier === "ctrl")
		) {
			applyOceanGradient(polygon);
			return;
		} else if (
			Object.hasOwn(EVEN_ARROW_GRADIENTS, arrowStyle) &&
			(!modifier || modifier === "ctrl")
		) {
			applyEvenArrowGradient(polygon, arrowStyle);
			return;
		} else {
			polygon.style.fill = getSolidArrowColor(modifier);
			polygon.style.opacity = "0.8";
			polygon.style.filter = "";
		}
	}

	function recolorAllArrows() {
		const svg = document.querySelector("wc-chess-board svg.arrows");
		if (!svg) return;
		svg.querySelectorAll("polygon.arrow").forEach((polygon) => {
			if (!polygon.dataset.martinArrow) return;
			const mod =
				polygon.dataset.modifier === "none"
					? null
					: polygon.dataset.modifier;
			applyColorToArrow(polygon, mod);
		});
	}

	function startArrowObserver() {
		const svg = document.querySelector("wc-chess-board svg.arrows");
		if (!svg) {
			setTimeout(startArrowObserver, 600);
			return;
		}

		if (_arrowObserver) _arrowObserver.disconnect();

		_arrowObserver = new MutationObserver((mutations) => {
			mutations.forEach((m) => {
				m.addedNodes.forEach((node) => {
					if (node.nodeType !== Node.ELEMENT_NODE) return;
					if (node.tagName.toLowerCase() !== "polygon")
						return;
					if (!node.classList.contains("arrow")) return;

					// Luu style g?c c?a chess.com ngay khi polygon v?a du?c t?o
					if (!node.dataset.originalFill) {
						node.dataset.originalFill =
							node.style.fill ||
							"rgba(255, 170, 0, 0.8)";
						node.dataset.originalOpacity =
							node.style.opacity || "0.8";
					}

					if (arrowStyle === "default") {
						node.style.fill = node.dataset.originalFill;
						node.style.opacity =
							node.dataset.originalOpacity;
						node.style.filter = "";
						return;
					}

					const mod = drawModifier || null;
					node.dataset.modifier = mod || "none";
					node.dataset.martinArrow = "true";
					applyColorToArrow(node, mod);
				});
			});
		});

		_arrowObserver.observe(svg, { childList: true, subtree: true });
		recolorAllArrows();
	}

	window._martinSetArrowStyle = function (val) {
		arrowStyle = val || "default";
		const svg = document.querySelector("wc-chess-board svg.arrows");
		if (arrowStyle === "default") {
			svg?.querySelectorAll("polygon.arrow").forEach((polygon) => {
				polygon.style.fill =
					polygon.dataset.originalFill ||
					"rgba(255, 170, 0, 0.8)";
				polygon.style.opacity =
					polygon.dataset.originalOpacity || "0.8";
				polygon.style.filter = "";
				delete polygon.dataset.martinArrow;
				delete polygon.dataset.modifier;
			});
			svg?.querySelector("defs")?.remove();
		} else {
			recolorAllArrows();
		}
	};

	// ===== BOARD HELPERS =====
	function getBoardRect() {
		const boardEl = document.querySelector("wc-chess-board");
		if (!boardEl) return null;
		const inner = boardEl.querySelector(".board");
		return (inner || boardEl).getBoundingClientRect();
	}

	function getFlipped() {
		return (
			document
				.querySelector("wc-chess-board")
				?.classList.contains("flipped") ?? false
		);
	}

	function sqFromPointer(e) {
		const rect = getBoardRect();
		if (!rect) return null;
		if (
			e.clientX < rect.left ||
			e.clientX > rect.right ||
			e.clientY < rect.top ||
			e.clientY > rect.bottom
		)
			return null;
		const cell = rect.width / 8;
		const fi = Math.floor((e.clientX - rect.left) / cell);
		const ri = Math.floor((e.clientY - rect.top) / cell);
		const flipped = getFlipped();
		const file = flipped ? 7 - fi : fi;
		const rank = flipped ? ri + 1 : 8 - ri;
		if (file < 0 || file > 7 || rank < 1 || rank > 8) return null;
		return String.fromCharCode(97 + file) + rank;
	}

	function sqToCenter(sq) {
		const rect = getBoardRect();
		if (!rect) return null;
		const f = sq.charCodeAt(0) - 97;
		const r = parseInt(sq[1]) - 1;
		const cell = rect.width / 8;
		const flipped = getFlipped();
		const col = flipped ? 7 - f : f;
		const row = flipped ? r : 7 - r;
		return {
			x: rect.left + col * cell + cell / 2,
			y: rect.top + row * cell + cell / 2,
			cell,
		};
	}

	// KNIGHT L
	function isKnightMove(from, to) {
		const dx = Math.abs(from.charCodeAt(0) - to.charCodeAt(0));
		const dy = Math.abs(parseInt(from[1]) - parseInt(to[1]));
		return (dx === 1 && dy === 2) || (dx === 2 && dy === 1);
	}

	function drawLSegment(
		ctx,
		x1,
		y1,
		x2,
		y2,
		shaftW,
		color,
		glowColor,
		glowBlur,
		hasArrowHead,
	) {
		const dx = x2 - x1,
			dy = y2 - y1;
		const len = Math.sqrt(dx * dx + dy * dy);
		if (len < 2) return;

		const angle = Math.atan2(dy, dx);
		const px = -Math.sin(angle);
		const py = Math.cos(angle);
		const headLen = hasArrowHead ? shaftW * 2.2 : 0;
		const headW = hasArrowHead ? shaftW * 1.8 : 0;
		const ex = x2 - Math.cos(angle) * (hasArrowHead ? shaftW * 0.5 : 0);
		const ey = y2 - Math.sin(angle) * (hasArrowHead ? shaftW * 0.5 : 0);
		const hx = ex - Math.cos(angle) * headLen;
		const hy = ey - Math.sin(angle) * headLen;

		ctx.save();
		ctx.fillStyle = color;
		ctx.beginPath();
		if (hasArrowHead) {
			ctx.moveTo(x1 + px * shaftW, y1 + py * shaftW);
			ctx.lineTo(x1 - px * shaftW, y1 - py * shaftW);
			ctx.lineTo(hx - px * shaftW, hy - py * shaftW);
			ctx.lineTo(hx - px * headW, hy - py * headW);
			ctx.lineTo(ex, ey);
			ctx.lineTo(hx + px * headW, hy + py * headW);
			ctx.lineTo(hx + px * shaftW, hy + py * shaftW);
		} else {
			ctx.moveTo(x1 + px * shaftW, y1 + py * shaftW);
			ctx.lineTo(x1 - px * shaftW, y1 - py * shaftW);
			ctx.lineTo(x2 - px * shaftW, y2 - py * shaftW);
			ctx.lineTo(x2 + px * shaftW, y2 + py * shaftW);
		}
		ctx.closePath();
		ctx.fill();
		ctx.restore();
	}

	// ===== MOUSE EVENTS =====
	function initMouseEvents() {
		const boardEl = document.querySelector("wc-chess-board");
		if (!boardEl) {
			setTimeout(initMouseEvents, 600);
			return;
		}

		boardEl.addEventListener("pointerdown", (e) => {
			if (e.button !== 0) return;
			const piece = e.target.closest(".piece");
			if (piece) isPieceDragging = true;
		});

		boardEl.addEventListener("pointerup", () => {
			isPieceDragging = false;
		});

		boardEl.addEventListener("pointercancel", () => {
			isPieceDragging = false;
		});

		boardEl.addEventListener("mousedown", (e) => {
			if (e.button !== 2) return;
			if (isPieceDragging) return;
			drawModifier = e.shiftKey
				? "shift"
				: e.altKey
					? "alt"
					: e.ctrlKey
						? "ctrl"
						: null;
		});

		boardEl.addEventListener("mouseup", (e) => {
			if (e.button !== 2) return;
			setTimeout(() => {
				drawModifier = null;
			}, 80);
		});
	}

	window._martinKnightUtils = {
		isKnightMove,
		drawLSegment,
	};

	function init() {
		startArrowObserver();
		initMouseEvents();
	}

	if (document.readyState === "loading")
		document.addEventListener("DOMContentLoaded", init);
	else init();
})();

function applyPieceScale(scale) {
	let el = document.getElementById("martin-piece-scale");
	if (!el) {
		el = document.createElement("style");
		el.id = "martin-piece-scale";
		document.head.appendChild(el);
	}
	if (scale <= 1.0) {
		el.textContent = "";
		return;
	}
	const pct = scale * 100;
	el.textContent = `
    wc-chess-board .piece {
        background-size: ${pct}% ${pct}% !important;
        background-position: center !important;
    }
    `;
}
// ===== LAST MOVE HIGHLIGHT � Amber Glow =====
(function () {
	let enabled = false;
	let overlayEl = null;
	let lastHighlightedSqs = [];

	// ===== WINDOW BRIDGE =====
	window._martinSetLastMoveHighlight = function (val) {
		enabled = !!val;
		document.body.classList.toggle("martin-lastmove-active", enabled);
		if (!enabled) clearLastMoveOverlay();
		else renderLastMoveHighlight();
	};

	// ===== STYLE =====
	const style = document.createElement("style");
	style.textContent = `
    #martin-lastmove-highlight {
        position: fixed;
        pointer-events: none;
        z-index: 9997;
        top: 0; left: 0;
        width: 0; height: 0;
    }

    .martin-lastmove-sq {
        position: fixed;
        pointer-events: none;
        box-sizing: border-box;
        border-radius: 0;
        background: transparent;
        outline: 2px solid var(--cm-warning);
        outline-offset: -2px;
    }
    `;
	document.head.appendChild(style);

	// ===== OVERLAY =====
	function ensureOverlay() {
		if (overlayEl?.isConnected) return overlayEl;
		overlayEl = document.createElement("div");
		overlayEl.id = "martin-lastmove-overlay";
		document.body.appendChild(overlayEl);
		return overlayEl;
	}

	function clearLastMoveOverlay() {
		if (overlayEl) overlayEl.innerHTML = "";
		lastHighlightedSqs = [];
	}

	// ===== BOARD HELPERS =====
	function getBoardRect() {
		const boardEl = document.querySelector("wc-chess-board");
		if (!boardEl) return null;
		const inner = boardEl.querySelector(".board");
		return (inner || boardEl).getBoundingClientRect();
	}

	function getFlipped() {
		return (
			document
				.querySelector("wc-chess-board")
				?.classList.contains("flipped") ?? false
		);
	}

	function sqToPixel(sq, rect, flipped) {
		const f = sq.charCodeAt(0) - 97;
		const r = parseInt(sq[1]) - 1;
		const cell = rect.width / 8;
		const col = flipped ? 7 - f : f;
		const row = flipped ? r : 7 - r;
		return {
			x: rect.left + col * cell,
			y: rect.top + row * cell,
			cell,
		};
	}

	// ===== g?C � V?A gI T? DOM CHESS.COM =====
	function getLastMovedSquares() {
		const squares = [];

		const board = document.querySelector("wc-chess-board");
		if (board) {
			const attr =
				board.getAttribute("data-last-move") ||
				board.getAttribute("last-move");
			if (attr && attr.length >= 4) {
				const from = attr.slice(0, 2);
				const to = attr.slice(2, 4);
				if (
					/^[a-h][1-8]$/.test(from) &&
					/^[a-h][1-8]$/.test(to)
				) {
					return [from, to];
				}
			}
		}

		const highlights = document.querySelectorAll(
			"wc-chess-board .highlight",
		);
		highlights.forEach((h) => {
			const m = h.className.match(/square-(\d)(\d)/);
			if (m) {
				const file = String.fromCharCode(96 + parseInt(m[1]));
				const rank = m[2];
				squares.push(file + rank);
			}
		});

		return squares.slice(0, 2);
	}

	// ===== RENDER =====
	function renderLastMoveHighlight() {
		if (!enabled) return;

		const rect = getBoardRect();
		if (!rect || rect.width === 0) return;

		const squares = getLastMovedSquares();
		if (!squares.length) return;

		const key = squares.join("-");
		const lastKey = lastHighlightedSqs.join("-");
		if (key === lastKey) return;
		lastHighlightedSqs = squares;

		const ov = ensureOverlay();
		ov.innerHTML = "";

		const flipped = getFlipped();

		squares.forEach((sq) => {
			const { x, y, cell } = sqToPixel(sq, rect, flipped);
			const el = document.createElement("div");
			el.className = "martin-lastmove-sq";
			el.style.left = `${x}px`;
			el.style.top = `${y}px`;
			el.style.width = `${cell}px`;
			el.style.height = `${cell}px`;
			ov.appendChild(el);
		});
	}

	// ===== OBSERVER =====
	function initLastMoveObserver() {
		const board = document.querySelector("wc-chess-board");
		if (!board) {
			setTimeout(initLastMoveObserver, 600);
			return;
		}

		const obs = new MutationObserver(() => {
			if (!enabled) return;
			setTimeout(renderLastMoveHighlight, 100);
		});

		obs.observe(board, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: [
				"class",
				"fen",
				"data-fen",
				"data-last-move",
				"last-move",
			],
		});

		// C?p nh?t l?i khi resize
		window.addEventListener("resize", () => {
			lastHighlightedSqs = []; // force re-render
			if (enabled) renderLastMoveHighlight();
		});

		console.log("[MartinLastMove] Last Move Highlight READY ?");
	}

	if (document.readyState === "loading")
		document.addEventListener("DOMContentLoaded", initLastMoveObserver);
	else initLastMoveObserver();
})();

// ===== LEGAL CAPTURE HIGHLIGHTS =====
(function () {
	let enabled = false;
	let overlayEl = null;
	let observer = null;
	let lastHighlighted = [];

	const STYLE = `
    .martin-legal-capture-sq {
        position: fixed;
        pointer-events: none;
        box-sizing: border-box;
        border-radius: 0;
        background: transparent;
        outline: 2px solid var(--cm-capture);
        outline-offset: -2px;
        z-index: 9998;
    }
    `;

	function injectStyle() {
		const existing = document.getElementById(
			"martin-legal-capture-style",
		);
		if (existing) return;
		const s = document.createElement("style");
		s.id = "martin-legal-capture-style";
		s.textContent = STYLE;
		document.head.appendChild(s);
	}

	function ensureOverlay() {
		if (overlayEl?.isConnected) return overlayEl;
		overlayEl = document.createElement("div");
		overlayEl.id = "martin-legal-capture-overlay";
		document.body.appendChild(overlayEl);
		return overlayEl;
	}

	function clearOverlay() {
		if (overlayEl) overlayEl.innerHTML = "";
	}

	function isCaptureSquare(sqEl, myColor) {
		if (!sqEl) return false;
		const enemyColor = myColor === "w" ? "b" : "w";
		const piece = sqEl.querySelector(
			`[class^="${enemyColor}-"], [class*=" ${enemyColor}-"]`,
		);
		return !!piece;
	}

	function renderLegalCaptureHighlights() {
		if (!enabled) return;

		const board = document.querySelector("wc-chess-board");
		if (!board) return;

		const myColor = getMyColor(board);
		const highlights = board.querySelectorAll(".highlight");

		const currentHighlights = [];
		highlights.forEach((h) => {
			const m = h.className.match(/square-(\d)(\d)/);
			if (m) {
				const file = String.fromCharCode(96 + parseInt(m[1]));
				const rank = m[2];
				currentHighlights.push(file + rank);
			}
		});

		const key = currentHighlights.join("-");
		const lastKey = lastHighlighted.join("-");
		if (key === lastKey) return;
		lastHighlighted = currentHighlights;

		clearOverlay();
		if (currentHighlights.length === 0) return;

		const rect = getBoardRect();
		if (!rect || rect.width === 0) return;

		const flipped = getFlipped();
		const ov = ensureOverlay();

		currentHighlights.forEach((sq) => {
			const fileNum = sq.charCodeAt(0) - 96;
			const rankNum = sq[1];
			const sqEl = board.querySelector(
				`.square-${fileNum}${rankNum}`,
			);
			if (!sqEl || !isCaptureSquare(sqEl, myColor)) return;

			const { x, y, cell } = sqToPixel(sq, rect, flipped);
			const el = document.createElement("div");
			el.className = "martin-legal-capture-sq";
			el.style.left = `${x}px`;
			el.style.top = `${y}px`;
			el.style.width = `${cell}px`;
			el.style.height = `${cell}px`;
			ov.appendChild(el);
		});
	}

	function initObserver() {
		const board = document.querySelector("wc-chess-board");
		if (!board) {
			setTimeout(initObserver, 600);
			return;
		}

		observer = new MutationObserver(() => {
			if (!enabled) return;
			renderLegalCaptureHighlights();
		});

		observer.observe(board, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: [
				"class",
				"data-fen",
				"data-last-move",
				"last-move",
			],
		});

		window.addEventListener("resize", () => {
			lastHighlighted = [];
			if (enabled) renderLegalCaptureHighlights();
		});

		console.log("[MartinLegalCapture] Legal Capture Highlights READY");
	}

	window._martinSetLegalCaptureHighlights = function (val) {
		enabled = !!val;
		if (!enabled) {
			clearOverlay();
			return;
		}
		injectStyle();
		renderLegalCaptureHighlights();
	};

	if (document.readyState === "loading")
		document.addEventListener("DOMContentLoaded", initObserver);
	else initObserver();
})();

// ===== KING IN CHECK HIGHLIGHT
(function () {
	let enabled = false;
	// ===== X�A HI?U ?NG CHECK M?C g?NH C?A CHESS.COM =====
	function removeDefaultCheckHighlight() {
		const board = document.querySelector("wc-chess-board");
		if (!board) return;

		// C�c class hay d�ng c?a chess.com cho check
		const selectors = [
			".check",
			".in-check",
			".highlight-check",
			'[class*="check"]',
		];

		selectors.forEach((sel) => {
			board.querySelectorAll(sel).forEach((el) => {
				el.classList.remove(
					"check",
					"in-check",
					"highlight-check",
				);
				// X�a style inline n?u c�
				if (el.style.backgroundColor || el.style.boxShadow) {
					el.style.backgroundColor = "";
					el.style.boxShadow = "";
				}
			});
		});
	}

	// G?i h�m n�y m?i khi render highlight c?a b?n
	function renderCheckHighlight() {
		if (!enabled) return;

		removeDefaultCheckHighlight(); // ? Th�m d�ng n�y

		const kingSq = findKingInCheckSquare();
		if (!kingSq) {
			clearAll();
			return;
		}
		if (kingSq === lastCheckedSq) return;

		clearAll();
		lastCheckedSq = kingSq;

		const sqEl = findSquareElement(kingSq);
		if (sqEl) {
			sqEl.classList.add("martin-check-injected");
			injectedEl = sqEl;
		} else {
			const board = document.querySelector("wc-chess-board");
			const pieceEl = board?.querySelector(
				`.piece.${sqToChessCom(kingSq)}`,
			);
			if (pieceEl) {
				pieceEl.classList.add("martin-check-injected");
				injectedEl = pieceEl;
			}
		}

		setTimeout(clearVisual, 800);
	}
	let lastCheckedSq = null;
	let injectedEl = null;

	// ===== WINDOW BRIDGE =====
	window._martinSetCheckHighlight = function (val) {
		enabled = !!val;
		document.body.classList.toggle("martin-check-active", enabled);
		if (!enabled) clearAll();
		else renderCheckHighlight();
	};

	// ===== CHUY?N algebraic ? chess.com square number =====
	function sqToChessCom(sq) {
		const fileNum = sq.charCodeAt(0) - 96;
		const rank = sq[1];
		return `square-${fileNum}${rank}`;
	}

	// ===== T�M ELEMENT � C? =====
	function findSquareElement(sq) {
		const cls = sqToChessCom(sq);
		const board = document.querySelector("wc-chess-board");
		if (board) {
			const all = board.querySelectorAll(`.${cls}`);
			for (const el of all) {
				if (!el.classList.contains("piece")) return el;
			}
			const el = board.querySelector(`.${cls}`);
			if (el) return el;
		}
		return document.querySelector(`.${cls}:not(.piece)`);
	}

	// ===== T�M � VUA gANG B? CHI?U =====
	function findKingInCheckSquare() {
		if (typeof Chess === "undefined") return null;
		const fenRaw =
			typeof window.martinGetFen === "function"
				? window.martinGetFen()
				: null;
		if (!fenRaw) return null;

		for (const side of ["w", "b"]) {
			const parts = fenRaw.split(" ");
			parts[1] = side;
			const fen =
				parts.slice(0, 6).join(" ") ||
				parts[0] + " " + side + " - - 0 1";
			let ch;
			try {
				ch = new Chess(fen);
			} catch (e) {
				continue;
			}
			const inCheckFn = ch.inCheck ?? ch.in_check;
			if (typeof inCheckFn !== "function" || !inCheckFn.call(ch))
				continue;
			const board = ch.board();
			for (let r = 0; r < 8; r++)
				for (let f = 0; f < 8; f++) {
					const piece = board[r][f];
					if (
						piece &&
						piece.type === "k" &&
						piece.color === side
					)
						return (
							String.fromCharCode(97 + f) + (8 - r)
						);
				}
		}
		return null;
	}
	//X�A CH? VISUAL, GI? lastCheckedSq
	function clearVisual() {
		if (injectedEl) {
			injectedEl.classList.remove("martin-check-injected");
			injectedEl = null;
		}
	}

	//X�A HO�N TO�N
	function clearAll() {
		clearVisual();
		lastCheckedSq = null;
	}

	//RENDER
	function renderCheckHighlight() {
		if (!enabled) return;
		const kingSq = findKingInCheckSquare();
		if (!kingSq) {
			clearAll();
			return;
		}
		if (kingSq === lastCheckedSq) return;

		clearAll();
		lastCheckedSq = kingSq;

		const sqEl = findSquareElement(kingSq);
		if (sqEl) {
			sqEl.classList.add("martin-check-injected");
			injectedEl = sqEl;
		} else {
			const board = document.querySelector("wc-chess-board");
			const pieceEl = board?.querySelector(
				`.piece.${sqToChessCom(kingSq)}`,
			);
			if (pieceEl) {
				pieceEl.classList.add("martin-check-injected");
				injectedEl = pieceEl;
			}
		}

		setTimeout(clearVisual, 800);
	}

	// ===== KI?M TRA EVENT c� tr�ng � vua kh�ng =====
	function isKingSquare(target) {
		if (!lastCheckedSq) return false;
		const expectedCls = sqToChessCom(lastCheckedSq);
		const el = target.closest(`[class*="${expectedCls}"]`);
		return !!el;
	}

	// ===== INIT INTERACTION HANDLER =====
	function initInteractionHandler() {
		const board = document.querySelector("wc-chess-board");
		if (!board) {
			setTimeout(initInteractionHandler, 600);
			return;
		}

		["mousedown", "touchstart", "dragstart"].forEach((evtName) => {
			board.addEventListener(
				evtName,
				function (e) {
					if (!enabled || !lastCheckedSq) return;
					if (isKingSquare(e.target)) clearAll();
				},
				{ capture: true, passive: true },
			);
		});
	}

	// ===== OBSERVER =====
	function initCheckObserver() {
		const board = document.querySelector("wc-chess-board");
		if (!board) {
			setTimeout(initCheckObserver, 600);
			return;
		}

		let lastFen = null;
		const obs = new MutationObserver(() => {
			if (!enabled) return;
			const fen =
				typeof window.martinGetFen === "function"
					? window.martinGetFen()
					: null;
			if (!fen || fen === lastFen) return;
			lastFen = fen;
			setTimeout(renderCheckHighlight, 80);
		});

		obs.observe(board, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: ["class", "fen", "data-fen"],
		});

		window.addEventListener("resize", () => {
			lastCheckedSq = null;
			if (enabled) renderCheckHighlight();
		});
	}

	function init() {
		initCheckObserver();
		initInteractionHandler();
	}

	if (document.readyState === "loading")
		document.addEventListener("DOMContentLoaded", init);
	else init();
})();

// ===== LIVE OPENING NAMETAG =====
(function () {
	const style = document.createElement("style");

	style.textContent = `
    .eco-opening-name {
        display: inline-flex !important;
        align-items: center !important;

        padding: 4px 10px !important;

        font-size: 14px !important;
        font-weight: 500 !important;
        letter-spacing: 0.015em !important;
        line-height: 1.2 !important;

        color: var(--cm-text) !important;
        background: var(--cm-surface) !important;
        border: 1px solid var(--cm-border) !important;
        border-radius: var(--cm-radius-control) !important;

        transition:
            background-color var(--cm-motion),
            border-color var(--cm-motion);
    }

    .eco-opening-name:hover {
        background: var(--cm-hover) !important;
        border-color: var(--cm-control-border) !important;
    }

    .eco-opening-name::before {
        content: none !important;
    }
  `;

	document.head.appendChild(style);
})();

// ===== CUSTOM MOVE HISTORY =====
(function () {
	const ROOT_SELECTORS = [
		"wc-simple-move-list",
		".move-list-component",
		"[data-cy='move-list']",
		".game-review-move-list",
		".move-list",
	];
	let enabled = false;
	let observer = null;
	let renderTimeout = null;
	let panel = null;
	let moveList = null;
	let nativeRoot = null;
	let previousNativeMarker = null;
	let renderedSignature = "";
	let renderedNodes = [];
	let renderedSelectedIndex = -1;

	function findMovesView() {
		const sidebar = document.querySelector("#board-layout-sidebar");
		const movesTab = sidebar?.querySelector(
			"[role='tab'][data-tab='GameViewTab.Moves']",
		);
		if (
			!movesTab ||
			(!movesTab.classList.contains("underlined-tabs-active") &&
				movesTab.getAttribute("aria-selected") !== "true")
		) {
			return null;
		}

		const container = sidebar.querySelector(
			"#live-game-tab-scroll-container",
		);
		if (!container) return null;

		const root = findRoot(container);
		if (!root) return null;

		return { root };
	}

	function findRoot(container) {
		for (const selector of ROOT_SELECTORS) {
			const root = container.querySelector(selector);
			if (root && !root.closest("#martin-move-history"))
				return root;
		}
		const firstPly = container.querySelector(".main-line-ply");
		return (
			firstPly?.closest(".main-line-row")?.parentElement ||
			firstPly?.parentElement ||
			null
		);
	}

	function findPlies(root) {
		let plies = root
			? [...root.querySelectorAll(".main-line-ply")]
			: [...document.querySelectorAll(".main-line-ply")];
		if (!plies.length && root) {
			plies = [
				...root.querySelectorAll(".move-san-component"),
			].filter(
				(node) =>
					!node.closest(
						".engine-lines-engine-lines-redesign, .engine-line-component",
					),
			);
		}
		return plies;
	}

	function getMoveText(node) {
		const content = node.querySelector(
			".node-highlight-content, .move-san-highlight",
		);
		if (!content)
			return node.textContent.trim().replace(/^\d+\.\s*/, "");
		const figurine =
			content.querySelector("[data-figurine]")?.dataset?.figurine ||
			"";
		const textNodes = [...content.childNodes]
			.filter((child) => child.nodeType === Node.TEXT_NODE)
			.map((child) => child.textContent)
			.join("")
			.trim();
		return `${figurine}${textNodes || content.textContent.trim()}`.trim();
	}

	function getQuality(node) {
		const source = [
			node.parentElement,
			node,
			...node.querySelectorAll(
				"[class], [data-quality], [data-classification]",
			),
		]
			.filter(Boolean)
			.map(
				(element) =>
					`${element.className} ${element.dataset.quality || ""} ${
						element.dataset.classification || ""
					}`,
			)
			.join(" ")
			.toLowerCase();
		if (/blunder|terrible|miss/.test(source)) return "red";
		if (/mistake|inaccuracy|inaccurate/.test(source)) return "orange";
		if (/book|interesting|forced|brilliant|great/.test(source))
			return "teal";
		return "green";
	}

	function getMoves(plies) {
		return plies.map((node, index) => ({
			node,
			text: getMoveText(node),
			quality: getQuality(node),
			selected: (() => {
				const selector =
					".selected, [aria-current='true'], [aria-selected='true'], [data-selected='true']";
				return (
					!!node.closest(selector) ||
					node.matches(selector) ||
					!!node.querySelector(selector)
				);
			})(),
			number: (() => {
				const row = node.closest(".main-line-row");
				const rowNumber =
					row?.getAttribute("data-whole-move-number") ||
					row
						?.querySelector(
							".main-line-number, [data-move-number]",
						)
						?.textContent?.match(/\d+/)?.[0];
				return Number(rowNumber) || Math.floor(index / 2) + 1;
			})(),
		}));
	}

	function getSelectedIndex(moves) {
		const selected = moves.findIndex((move) => move.selected);
		if (selected >= 0 || moves.length === 0) return selected;

		const first = findNativeNavigation("first move");
		const previous = findNativeNavigation("previous move");
		if (first?.disabled && previous?.disabled) return -1;

		return moves.length - 1;
	}

	function buildPanel() {
		document
			.querySelectorAll("#martin-move-history")
			.forEach((existing) => existing.remove());
		panel = document.createElement("section");
		panel.id = "martin-move-history";
		panel.className = "martin-move-history-panel";
		panel.setAttribute("aria-label", "Move History");

		const heading = document.createElement("h2");
		heading.className = "martin-move-history-title";
		heading.textContent = "Move History";

		moveList = document.createElement("div");
		moveList.className = "martin-move-history-list";
		moveList.setAttribute("role", "list");

		const footer = document.createElement("footer");
		footer.className = "martin-move-history-footer";
		const counter = document.createElement("p");
		counter.className = "martin-move-history-counter";
		counter.setAttribute("aria-live", "polite");
		footer.append(counter);
		panel.append(heading, moveList, footer);
		renderedSignature = "";
		renderedNodes = [];
		renderedSelectedIndex = -1;
	}

	function findNativeNavigation(label) {
		return [
			...document.querySelectorAll(
				"button[aria-label], button[title]",
			),
		].find((button) => {
			const aria = button.getAttribute("aria-label")?.toLowerCase();
			const title = button.title?.toLowerCase();
			return aria === label || title === label;
		});
	}

	function createMoveCell(move, index) {
		const cell = document.createElement("button");
		cell.type = "button";
		cell.className = "martin-move-history-cell";
		cell.dataset.moveIndex = String(index);
		cell.dataset.quality = move.quality;
		cell.textContent = move.text;
		cell.setAttribute("role", "listitem");
		cell.setAttribute("aria-label", `Move ${index + 1}: ${move.text}`);
		cell.addEventListener("click", () => {
			move.node.click();
			queueRender();
		});
		return cell;
	}

	let selectedIndex = -1;

	function renderMoves(moves) {
		selectedIndex = getSelectedIndex(moves);
		const signature = moves
			.map((move) => `${move.number}:${move.text}:${move.quality}`)
			.join("|");
		const nodesChanged =
			moves.length !== renderedNodes.length ||
			moves.some(
				(move, index) => move.node !== renderedNodes[index],
			);
		const listChanged = signature !== renderedSignature || nodesChanged;
		if (listChanged) {
			renderedSignature = signature;
			renderedNodes = moves.map((move) => move.node);
			moveList.replaceChildren();

			if (!moves.length) {
				const empty = document.createElement("div");
				empty.className = "martin-move-history-empty";
				empty.textContent = "No moves yet";
				moveList.appendChild(empty);
			} else {
				for (let start = 0; start < moves.length; start += 2) {
					const row = document.createElement("div");
					row.className = "martin-move-history-row";
					row.setAttribute("role", "group");
					const number = document.createElement("span");
					number.className = "martin-move-history-number";
					number.textContent = `${moves[start].number}.`;
					row.append(
						number,
						createMoveCell(moves[start], start),
					);
					if (moves[start + 1]) {
						row.appendChild(
							createMoveCell(
								moves[start + 1],
								start + 1,
							),
						);
					} else {
						const empty =
							document.createElement("span");
						empty.className =
							"martin-move-history-empty";
						empty.textContent = "";
						row.appendChild(empty);
					}
					moveList.appendChild(row);
				}
			}
		}

		if (listChanged || renderedSelectedIndex !== selectedIndex) {
			moveList
				.querySelector(".is-selected")
				?.classList.remove("is-selected");
			const selectedCell =
				selectedIndex >= 0
					? moveList.querySelector(
							`[data-move-index="${selectedIndex}"]`,
						)
					: null;
			selectedCell?.classList.add("is-selected");
			selectedCell?.scrollIntoView({ block: "nearest" });
			renderedSelectedIndex = selectedIndex;
		}

		const counter = panel.querySelector(".martin-move-history-counter");
		counter.textContent = `Move ${selectedIndex + 1} of ${moves.length}`;
	}

	function restoreNativeRoot() {
		if (!nativeRoot) return;
		if (previousNativeMarker === null) {
			nativeRoot.removeAttribute("data-martin-move-history-native");
		} else {
			nativeRoot.setAttribute(
				"data-martin-move-history-native",
				previousNativeMarker,
			);
		}
		nativeRoot = null;
		previousNativeMarker = null;
	}

	function sync() {
		if (!enabled || !document.body) return;
		const movesView = findMovesView();
		if (!movesView) {
			panel?.remove();
			document.body.classList.remove("martin-move-history-on");
			restoreNativeRoot();
			renderedSignature = "";
			renderedNodes = [];
			renderedSelectedIndex = -1;
			return;
		}
		const { root } = movesView;
		const plies = findPlies(root);

		if (!panel) buildPanel();
		if (
			panel.parentElement !== root.parentElement ||
			panel.previousElementSibling !== root
		) {
			root.parentElement.insertBefore(panel, root.nextSibling);
		}

		if (root !== nativeRoot) {
			restoreNativeRoot();
			nativeRoot = root;
			previousNativeMarker =
				root?.getAttribute("data-martin-move-history-native") ??
				null;
		}
		if (nativeRoot) {
			nativeRoot.setAttribute(
				"data-martin-move-history-native",
				"true",
			);
		}
		document.body.classList.add("martin-move-history-on");
		renderMoves(getMoves(plies));
	}

	function queueRender() {
		if (!enabled || renderTimeout) return;
		renderTimeout = setTimeout(() => {
			renderTimeout = null;
			sync();
		}, 80);
	}

	function setEnabled(value) {
		enabled = !!value;
		document
			.querySelectorAll(".martin-latest-move-row")
			.forEach((element) =>
				element.classList.remove("martin-latest-move-row"),
			);
		document.getElementById("martin-move-colors")?.remove();
		if (!enabled) {
			observer?.disconnect();
			observer = null;
			clearTimeout(renderTimeout);
			renderTimeout = null;
			document.body?.classList.remove("martin-move-history-on");
			panel?.remove();
			panel = null;
			moveList = null;
			renderedSignature = "";
			renderedNodes = [];
			renderedSelectedIndex = -1;
			restoreNativeRoot();
			return;
		}

		sync();
		if (!observer) {
			observer = new MutationObserver((mutations) => {
				if (
					mutations.some(
						(mutation) =>
							!panel?.contains(mutation.target) &&
							mutation.target !== panel,
					)
				) {
					queueRender();
				}
			});
			observer.observe(document.documentElement, {
				childList: true,
				subtree: true,
				characterData: true,
				attributes: true,
				attributeFilter: [
					"class",
					"aria-selected",
					"aria-current",
					"data-selected",
					"data-state",
				],
			});
		}
	}

	window._martinSetMoveHistory = setEnabled;
})();

// ===== FAKE TITLE SPOOFER =====
(function () {
	let currentTitle = "none";

	window._martinSetFakeTitle = function (val) {
		currentTitle = val || "none";
		injectTitleBadge();
	};

	function injectTitleBadge() {
		document.getElementById("martin-spoof-badge")?.remove();
		document
			.querySelectorAll(
				'.cc-user-title-component, [class*="user-title"]',
			)
			.forEach((el) => (el.style.display = ""));

		if (currentTitle === "none") return;

		const myNameTag =
			document
				.querySelector('[data-cy="clock-bottom"]')
				?.closest(
					'[class*="player"], [class*="board-layout-bottom"]',
				)
				?.querySelector(
					".user-tagline-username, .cc-user-username-component",
				) ||
			document.querySelector(
				".board-layout-bottom .user-tagline-username",
			) ||
			document.querySelector(
				".board-layout-bottom .cc-user-username-component",
			);

		if (!myNameTag) return;

		// ?n title th?t n?u c� (FM, GM, IM, ...)
		const realTitleEl = myNameTag
			.closest('[class*="user-tagline"], [class*="player"]')
			?.querySelector(
				'.cc-user-title-component, [class*="user-title"]',
			);
		if (realTitleEl) realTitleEl.style.display = "none";

		const badge = document.createElement("span");
		badge.id = "martin-spoof-badge";

		const isSpecial = currentTitle === "VN" || currentTitle === "VIP";

		badge.style.cssText = `
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        font-weight: bold !important;
        font-size: 10px !important;
        font-family: 'Segoe UI', system-ui, sans-serif !important;
        padding: 1px 5px !important;
        border-radius: 3px !important;
        margin-right: 6px !important;
        line-height: 1.2 !important;
        height: 15px !important;
        vertical-align: middle !important;
        cursor: default !important;
        user-select: none !important;
        color: #ffffff !important;
        flex-shrink: 0 !important;
        `;

		if (isSpecial) {
			badge.style.setProperty(
				"background",
				"#c1aa7b",
				"important",
			);
			badge.style.setProperty("color", "#000000", "important");
		} else {
			badge.style.setProperty(
				"background-color",
				"#A12328",
				"important",
			);
		}

		badge.innerText = currentTitle;
		myNameTag.parentNode.insertBefore(badge, myNameTag);
	}

	let debounceTimer = null;
	const titleObserver = new MutationObserver(() => {
		if (currentTitle === "none") return;
		clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => {
			if (!document.getElementById("martin-spoof-badge")) {
				injectTitleBadge();
			}
		}, 300);
	});

	titleObserver.observe(document.body, { childList: true, subtree: true });

	console.log("[MartinFakeTitle] Fake Title thanh cong");
})();

(function () {
	function clearAllOverlays() {
		document
			.getElementById("martin-lastmove-overlay")
			?.replaceChildren();

		document.getElementById("martin-check-overlay")?.replaceChildren();
	}

	const GAME_END_SELECTORS = [
		".game-over-modal-container",
		'[class*="game-over-modal"]',
		'[class*="GameOverModal"]',
		'[data-cy="game-over-modal"]',
	];

	function isGameOverVisible() {
		return !!(
			document.querySelector(".game-over-modal-container") ||
			document.querySelector(".game-result")
		);
	}

	let clearInterval_ = null;
	let wasGameOver = false;

	const gameEndObs = new MutationObserver(() => {
		const gameOver = isGameOverVisible();

		if (gameOver && !wasGameOver) {
			wasGameOver = true;
			// Clear ngay l?p t?c
			clearAllOverlays();
			// Ti?p t?c clear m?i 200ms trong 3 gi�y
			let count = 0;
			clearInterval_ = setInterval(() => {
				clearAllOverlays();
				count++;
				if (count >= 15) clearInterval(clearInterval_);
			}, 200);
		}

		if (!gameOver) {
			wasGameOver = false;
			if (clearInterval_) clearInterval(clearInterval_);
		}
	});

	gameEndObs.observe(document.body, { childList: true, subtree: true });
})();

// ===== SESSION PROFIT HUD v2 � Fixed & Reliable =====
(function () {
	let enabled = false;
	let hudEl = null;
	const TODAY = new Date().toISOString().slice(0, 10);
	let session = null;
	let gameOverCooldown = false;
	let gameOverWasVisible = false;
	let lastRecordedGameId = null;

	window._martinSetSessionHUD = function (val) {
		enabled = !!val;
		if (enabled) {
			initSession();
			ensureHUD();
		} else {
			hudEl?.remove();
			hudEl = null;
		}
	};

	// ===== SESSION STORAGE =====
	function loadSession(cb) {
		try {
			if (!chrome.runtime?.id) {
				session = {
					date: TODAY,
					games: {
						bullet: [],
						blitz: [],
						rapid: [],
						other: [],
					},
				};
				cb();
				return;
			}
			chrome.storage.local.get(["martinSession"], (res) => {
				try {
					const saved = res?.martinSession;
					if (saved && saved.date === TODAY) {
						// Ensure all keys exist
						saved.games = saved.games || {};
						saved.games.bullet =
							saved.games.bullet || [];
						saved.games.blitz = saved.games.blitz || [];
						saved.games.rapid = saved.games.rapid || [];
						saved.games.other = saved.games.other || [];
						session = saved;
					} else {
						session = {
							date: TODAY,
							games: {
								bullet: [],
								blitz: [],
								rapid: [],
								other: [],
							},
						};
					}
					cb();
				} catch (e) {
					session = {
						date: TODAY,
						games: {
							bullet: [],
							blitz: [],
							rapid: [],
							other: [],
						},
					};
					cb();
				}
			});
		} catch (e) {
			session = {
				date: TODAY,
				games: { bullet: [], blitz: [], rapid: [], other: [] },
			};
			cb();
		}
	}

	function saveSession() {
		try {
			if (!chrome.runtime?.id) return;
			chrome.storage.local.set({ martinSession: session });
		} catch (e) {}
	}

	function initSession() {
		loadSession(() => {
			if (!session.games)
				session.games = {
					bullet: [],
					blitz: [],
					rapid: [],
					other: [],
				};
			saveSession();
			renderHUD();
		});
	}

	// ===== DETECT GAME MODE t? URL =====

	function detectModeFromURL() {
		const url = window.location.href;
		return detectModeFromTimeControl() || "blitz";
	}

	function detectModeFromTimeControl() {
		const timeControlEl =
			document.querySelector(
				'[data-test-element="time-control"]',
			) ||
			document.querySelector(".time-control") ||
			document.querySelector('[class*="time-control"]');

		if (timeControlEl) {
			const txt = timeControlEl.innerText || "";
			return classifyTimeControl(txt);
		}

		// Fallback: d?c t? ti�u d? trang
		const title = document.title || "";
		if (/bullet/i.test(title)) return "bullet";
		if (/blitz/i.test(title)) return "blitz";
		if (/rapid/i.test(title)) return "rapid";

		// Fallback 2: d?c gi�y ban d?u t? d?ng h? ngay sau khi game over

		const clockBottom = document.querySelector(
			'[data-cy="clock-bottom"] .clock-time-monospace, ' +
				".clock-bottom .clock-time-monospace",
		);
		if (clockBottom) {
			const txt = clockBottom.innerText?.trim() || "";
			const parts = txt.split(":");
			if (parts.length >= 2) {
				const minutes = parseInt(parts[0]);
				if (!isNaN(minutes)) return classifyByMinutes(minutes);
			}
		}

		return null;
	}

	function classifyTimeControl(txt) {
		const m = txt.match(/^(\d+)\+(\d+)/) || txt.match(/^(\d+)$/);
		if (!m) return null;
		const base = parseInt(m[1]);
		const inc = parseInt(m[2] || "0");
		const total = base + (inc * 40) / 60;
		return classifyByMinutes(total);
	}

	function classifyByMinutes(total) {
		if (total < 3) return "bullet";
		if (total < 10) return "blitz";
		return "rapid";
	}

	// ===== DETECT DELTA ELO � Multi-strategy =====
	function extractDelta() {
		const panels = document.querySelectorAll(
			".player-game-over-component",
		);
		if (panels.length) {
			for (let i = panels.length - 1; i >= 0; i--) {
				const delta = extractDeltaFromPanel(panels[i]);
				if (delta !== null) return delta;
			}
		}
		const bottomArea =
			document.querySelector(".board-layout-bottom") ||
			document.querySelector('[data-cy="board-layout-bottom"]') ||
			document.querySelector("#board-layout-player-bottom");

		if (bottomArea) {
			const delta = extractDeltaFromArea(bottomArea);
			if (delta !== null) return delta;
		}
		const modal =
			document.querySelector(".game-over-modal-container") ||
			document.querySelector('[class*="game-over-modal"]');
		if (modal) {
			const delta = extractDeltaFromArea(modal);
			if (delta !== null) return delta;
		}

		return null;
	}

	function extractDeltaFromPanel(panel) {
		const selectors = [
			".rating-score-change",
			'[class*="rating-change"]',
			'[class*="ratingChange"]',
			'[class*="score-change"]',
			'[class*="elo-change"]',
			'[class*="rating-diff"]',
		];
		for (const sel of selectors) {
			const el = panel.querySelector(sel);
			if (el) {
				const delta = parseDeltaText(
					el.innerText || el.textContent,
				);
				if (delta !== null) return delta;
			}
		}
		// Text scan trong panel
		return extractDeltaFromArea(panel);
	}

	function extractDeltaFromArea(area) {
		// Qu�t t?t c? text node
		const walker = document.createTreeWalker(
			area,
			NodeFilter.SHOW_TEXT,
		);
		const candidates = [];
		let node;
		while ((node = walker.nextNode())) {
			const txt = node.textContent.trim();
			if (/^[+\-�]\d+$/.test(txt)) {
				candidates.push(txt);
			}
		}
		if (candidates.length) {
			// L?y gi� tr? tuy?t d?i l?n nh?t
			const parsed = candidates
				.map((t) => parseDeltaText(t))
				.filter((v) => v !== null);
			if (parsed.length) {
				// Sort v� l?y gi� tr? c� abs l?n nh?t
				return parsed.sort(
					(a, b) => Math.abs(b) - Math.abs(a),
				)[0];
			}
		}
		return null;
	}

	function parseDeltaText(txt) {
		if (!txt) return null;
		txt = txt.trim();

		if (txt === "�0" || txt === "+0" || txt === "-0" || txt === "0")
			return 0;

		const m = txt.match(/^([+\-])(\d+)$/);
		if (m) return parseInt(m[1] + m[2]);

		const n = parseInt(txt);
		if (!isNaN(n) && n >= 0 && n <= 50) return n;
	}

	// ===== GAME OVER HANDLER =====
	function onGameOver() {
		if (gameOverCooldown) return;

		// Unique game ID t? URL d? tr�nh record tr�ng
		const gameId = window.location.pathname;
		if (gameId === lastRecordedGameId) return;

		gameOverCooldown = true;
		setTimeout(() => {
			gameOverCooldown = false;
		}, 10000);

		// Th? nhi?u l?n v� chess.com render k?t qu? async
		let attempts = 0;
		const maxAttempts = 8;

		function tryRecord() {
			attempts++;
			const delta = extractDelta();

			if (delta !== null) {
				const mode = detectModeFromURL();
				const key = ["bullet", "blitz", "rapid"].includes(mode)
					? mode
					: "other";

				if (!session) return;
				if (!session.games[key]) session.games[key] = [];

				// Tr�nh duplicate: ki?m tra game v?a record (trong 5 gi�y)
				const lastGame = session.games[key].slice(-1)[0];
				if (lastGame && Date.now() - lastGame.ts < 5000) {
					console.log(
						"[MartinSession] Skipped duplicate record",
					);
					return;
				}

				session.games[key].push({
					delta,
					ts: Date.now(),
					gameId,
				});
				lastRecordedGameId = gameId;
				saveSession();
				renderHUD();

				// Flash effect tr�n HUD icon
				const icon = hudEl?.querySelector("#msh-icon");
				if (icon) {
					icon.style.transition = "none";
					icon.style.background =
						delta >= 0
							? "var(--cm-accent-soft)"
							: "var(--cm-danger-soft)";
					setTimeout(() => {
						if (icon) icon.style.background = "";
						if (icon) icon.style.transition = "";
					}, 800);
				}

				console.log(
					"[MartinSession] ? Recorded:",
					key,
					delta > 0 ? "+" + delta : delta,
				);
				return;
			}

			if (attempts < maxAttempts) {
				setTimeout(tryRecord, 800);
			} else {
				console.warn(
					"[MartinSession] Could not extract delta after",
					maxAttempts,
					"attempts",
				);
				// Record v?i delta=0 d? �t nh?t d?m s? v�n
				const mode = detectModeFromURL();
				const key = ["bullet", "blitz", "rapid"].includes(mode)
					? mode
					: "other";
				if (!session?.games?.[key]) return;
				session.games[key].push({
					delta: 0,
					ts: Date.now(),
					gameId,
					uncertain: true,
				});
				lastRecordedGameId = gameId;
				saveSession();
				renderHUD();
			}
		}

		setTimeout(tryRecord, 1500);
	}

	function watchGameEnd() {
		const obs = new MutationObserver(() => {
			if (!enabled) return;

			const isVisible = !!(
				document.querySelector(".game-over-modal-container") ||
				document.querySelector(".player-game-over-component") ||
				document.querySelector(".game-result-component") ||
				document.querySelector('[class*="GameOver"]') ||
				document.querySelector('[data-cy="game-over-modal"]')
			);

			if (isVisible && !gameOverWasVisible) {
				gameOverWasVisible = true;
				onGameOver();
			}
			if (!isVisible) {
				gameOverWasVisible = false;
			}
		});
		obs.observe(document.body, { childList: true, subtree: true });
	}

	// ===== CALC =====
	function calcMode(mode) {
		const games = session?.games?.[mode] || [];
		const certain = games.filter((g) => !g.uncertain);
		const total = certain.reduce((s, g) => s + g.delta, 0);
		const w = certain.filter((g) => g.delta > 0).length;
		const l = certain.filter((g) => g.delta < 0).length;
		const d = certain.filter((g) => g.delta === 0).length;
		return {
			total,
			w,
			l,
			d,
			count: games.length,
			certain: certain.length,
		};
	}

	function calcProfit() {
		return ["bullet", "blitz", "rapid", "other"].reduce(
			(s, m) => s + calcMode(m).total,
			0,
		);
	}

	function calcStreak() {
		const all = [
			...(session?.games?.bullet || []),
			...(session?.games?.blitz || []),
			...(session?.games?.rapid || []),
		]
			.filter((g) => !g.uncertain)
			.sort((a, b) => a.ts - b.ts);

		if (!all.length) return { type: "none", count: 0 };
		const last = all[all.length - 1];
		const type =
			last.delta > 0 ? "win" : last.delta < 0 ? "loss" : "none";
		if (type === "none") return { type: "none", count: 0 };

		let streak = 1;
		for (let i = all.length - 2; i >= 0; i--) {
			const same =
				type === "win" ? all[i].delta > 0 : all[i].delta < 0;
			if (same) streak++;
			else break;
		}
		return { type, count: streak };
	}

	function totalGames() {
		return ["bullet", "blitz", "rapid", "other"].reduce(
			(s, m) => s + (session?.games?.[m]?.length || 0),
			0,
		);
	}

	// ===== ENSURE HUD � lu�n hi?n, kh�ng c?n check URL =====
	function ensureHUD() {
		if (hudEl?.isConnected) return;

		hudEl = document.createElement("div");
		hudEl.id = "martin-session-hud";
		hudEl.innerHTML = `
        <button type="button" id="msh-icon" aria-label="Session statistics" aria-controls="msh-panel" aria-expanded="false"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19h14M7 15v-3m5 3V8m5 7V5"/></svg></button>
        <div id="msh-panel">
            <div id="msh-header">
                <div id="msh-title">Session statistics</div>
                <div id="msh-date">${TODAY}</div>
            </div>
            <div id="msh-profit-big">
                <div id="msh-profit-label">TODAY'S ELO GAIN</div>
                <div id="msh-profit-value" class="zero">?</div>
            </div>
            <table id="msh-table">
                <thead>
                    <tr>
                        <th>Mode</th>
                        <th>Elo ?</th>
                        <th>W / D / L</th>
                        <th>Games</th>
                    </tr>
                </thead>
                <tbody id="msh-tbody"></tbody>
            </table>
            <div id="msh-footer">
                <span id="msh-streak" class="none"></span>
                <span id="msh-total-games">0 games today</span>
                <button type="button" id="msh-reset-btn">Reset</button>
            </div>
        </div>`;
		document.body.appendChild(hudEl);

		// Toggle panel
		hudEl.querySelector("#msh-icon").addEventListener("click", () => {
			const open = hudEl.querySelector("#msh-panel").classList.toggle("visible");
			hudEl.querySelector("#msh-icon").setAttribute("aria-expanded", String(open));
		});

		// Close on outside click
		document.addEventListener("click", (e) => {
			if (hudEl && !hudEl.contains(e.target)) {
				hudEl.querySelector("#msh-panel").classList.remove("visible");
				hudEl.querySelector("#msh-icon").setAttribute("aria-expanded", "false");
			}
		});

		// Reset
		hudEl.querySelector("#msh-reset-btn").addEventListener(
			"click",
			(e) => {
				e.stopPropagation();
				if (!confirm("Reset session h�m nay?")) return;
				session.games = {
					bullet: [],
					blitz: [],
					rapid: [],
					other: [],
				};
				lastRecordedGameId = null;
				saveSession();
				renderHUD();
			},
		);

		renderHUD();
	}

	// ===== RENDER HUD =====
	const iconBase = chrome.runtime.getURL("assets/public/game-modes/");
	function renderHUD() {
		if (!hudEl?.isConnected || !session) return;

		const MODES = [
			{
				key: "bullet",
				label: `<img src="${iconBase}bullet.svg" style="width:18px;height:18px;vertical-align:middle;margin-right:6px;"> Bullet`,
			},
			{
				key: "blitz",
				label: `<img src="${iconBase}blitz.svg" style="width:18px;height:18px;vertical-align:middle;margin-right:6px;"> Blitz`,
			},
			{
				key: "rapid",
				label: `<img src="${iconBase}rapid.svg" style="width:18px;height:18px;vertical-align:middle;margin-right:6px;"> Rapid`,
			},
		];

		const profit = calcProfit();
		const profitEl = hudEl.querySelector("#msh-profit-value");
		if (profitEl) {
			profitEl.textContent = (profit > 0 ? "+" : "") + profit;
			profitEl.className =
				profit > 0
					? "positive"
					: profit < 0
						? "negative"
						: "zero";
		}

		const tbody = hudEl.querySelector("#msh-tbody");
		if (tbody) {
			tbody.innerHTML = MODES.map(({ key, label }) => {
				const d = calcMode(key);
				const cls =
					d.total > 0
						? "msh-delta-pos"
						: d.total < 0
							? "msh-delta-neg"
							: "msh-delta-zero";
				const deltaStr =
					d.certain > 0
						? (d.total > 0 ? "+" : "") + d.total
						: d.count > 0
							? "?"
							: "?";
				return `<tr>
                    <td>${label}</td>
                    <td class="${cls}">${deltaStr}</td>
                    <td style="font-size:12px">
                        <span style="color:var(--cm-accent)">${d.w}W</span>
                        <span style="color:var(--cm-secondary)">/</span>
                        <span style="color:var(--cm-warning)">${d.d}D</span>
                        <span style="color:var(--cm-secondary)">/</span>
                        <span style="color:var(--cm-danger)">${d.l}L</span>
                    </td>
                    <td style="color:var(--cm-secondary)">${d.count}</td>
                </tr>`;
			}).join("");
		}

		const total = totalGames();
		const totalEl = hudEl.querySelector("#msh-total-games");
		if (totalEl)
			totalEl.textContent = `${total} game${total !== 1 ? "s" : ""} today`;

		const streak = calcStreak();
		const streakEl = hudEl.querySelector("#msh-streak");
		if (streakEl) {
			if (streak.type === "none" || streak.count < 2) {
				streakEl.className = "none";
				streakEl.textContent = "";
			} else {
				streakEl.textContent = `${streak.count} ${streak.type} streak`;
				streakEl.className =
					streak.type === "win"
						? "win-streak"
						: "loss-streak";
			}
		}

		// Update icon v?i s? ELO
		const iconEl = hudEl.querySelector("#msh-icon");
		if (iconEl && total > 0) {
			iconEl.dataset.tone = profit > 0 ? "positive" : profit < 0 ? "negative" : "neutral";
			iconEl.textContent = (profit > 0 ? "+" : "") + profit;
		} else if (iconEl && total === 0) {
			delete iconEl.dataset.tone;
			iconEl.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19h14M7 15v-3m5 3V8m5 7V5"/></svg>`;
		}
	}

	// ===== INIT =====
	function init() {
		watchGameEnd();
		setTimeout(initSession, 500);

		// SPA navigation � re-inject HUD sau m?i l?n navigate
		let lastUrl = location.href;
		new MutationObserver(() => {
			if (location.href !== lastUrl) {
				lastUrl = location.href;
				gameOverWasVisible = false;
				setTimeout(() => {
					if (enabled) {
						initSession();
						ensureHUD();
					}
				}, 600);
			}
		}).observe(document.body, { childList: true, subtree: true });
	}

	if (document.readyState === "loading")
		document.addEventListener("DOMContentLoaded", init);
	else init();
})();

// ===== CHAT TRANSLATOR =====
(function () {
	let enabled = false;
	let myLang = "vi";
	let translateTimeout = null;
	let lastTranslated = "";
	let injected = false;
	const msgCache = new WeakMap();

	window._martinSetChatTranslate = function (val, lang) {
		enabled = !!val;
		myLang = lang || "vi";
		if (enabled) injectTranslator();
	};

	async function translate(text, tl) {
		if (!text.trim()) return "";
		try {
			const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`;
			const res = await fetch(url);
			const data = await res.json();
			return data[0].map((x) => x[0]).join("");
		} catch (e) {
			return "";
		}
	}

	function injectTranslator() {
		const chatArea = document.querySelector(
			'.chat-input-component, [class*="chat-input"]',
		);
		if (!chatArea || document.getElementById("martin-translator"))
			return;

		const input = chatArea.querySelector("input, textarea");
		if (!input) return;

		const wrapper = document.createElement("div");
		wrapper.id = "martin-translator";
		wrapper.style.cssText = `
            padding: 5px 8px;
            background: rgba(10,10,14,0.95);
            border-bottom: 1px solid rgba(255,255,255,0.07);
            display: flex;
            flex-direction: column;
            gap: 3px;
        `;
		// ===== LIVE PREVIEW =====
		input.addEventListener("input", () => {
			if (!enabled) return;
			const text = input.value.trim();
			if (!text) {
				lastTranslated = "";
				return;
			}

			clearTimeout(translateTimeout);
			translateTimeout = setTimeout(async () => {
				const result = await translate(text, "en");
				if (result) lastTranslated = result;
			}, 400);
		});

		// ===== G?I B?N D?CH =====
		input.addEventListener(
			"keydown",
			async (e) => {
				if (e.key !== "Enter" || !enabled) return;
				const text = input.value.trim();
				if (!text) return;

				e.preventDefault();
				e.stopImmediatePropagation();

				const toSend =
					lastTranslated || (await translate(text, "en"));
				if (!toSend) return;

				const nativeSetter =
					Object.getOwnPropertyDescriptor(
						window.HTMLInputElement.prototype,
						"value",
					)?.set ||
					Object.getOwnPropertyDescriptor(
						window.HTMLTextAreaElement.prototype,
						"value",
					)?.set;

				if (nativeSetter) {
					nativeSetter.call(input, toSend);
					input.dispatchEvent(
						new Event("input", { bubbles: true }),
					);
				} else {
					input.value = toSend;
				}
				lastTranslated = "";

				setTimeout(() => {
					input.dispatchEvent(
						new KeyboardEvent("keydown", {
							key: "Enter",
							code: "Enter",
							bubbles: true,
						}),
					);
				}, 50);
			},
			true,
		);

		// ===== D?CH TIN NH?N gU?C ? myLang =====
		function translateIncoming(msgEl) {
			if (!enabled || msgCache.has(msgEl)) return;
			if (
				msgEl.closest(
					'[class*="own"], [class*="self"], [class*="me"]',
				)
			)
				return;

			const original = msgEl.innerText.trim();
			if (!original) return;
			msgCache.set(msgEl, original);

			translate(original, myLang).then((result) => {
				if (!result || result === original) return;
				msgEl.textContent = result;
				msgEl.title = `[g?c] ${original}`;
				msgEl.style.color = "#ffd700";
				msgEl.style.fontStyle = "italic";
			});
		}

		function scanIncoming() {
			if (!enabled) return;
			document
				.querySelectorAll(
					".chat-message-component .chat-message-body, " +
						'[class*="chat-message"] [class*="message-body"], ' +
						'[class*="chat-message"] [class*="text"]',
				)
				.forEach(translateIncoming);
		}

		const chatList = document.querySelector(
			'.chat-room-chat, [class*="chat-room"], [class*="chat-messages"]',
		);
		if (chatList) {
			new MutationObserver(() => {
				if (enabled) scanIncoming();
			}).observe(chatList, { childList: true, subtree: true });
		}

		scanIncoming();
		console.log("[MartinTranslator] READY ?");
	}

	window._martinUpdateChatLang = function (lang) {
		myLang = lang || "vi";
	};

	new MutationObserver(() => {
		if (!injected || !document.getElementById("martin-translator")) {
			injected = false;
			if (enabled) injectTranslator();
		}
	}).observe(document.body, { childList: true, subtree: true });
})();

// ===== ENABLE PASTE IN CHAT =====
(function () {
	function attachPaste(input) {
		if (input._martinPasteAttached) return;
		input._martinPasteAttached = true;
		input.addEventListener(
			"paste",
			(e) => {
				e.stopImmediatePropagation();
				const text = e.clipboardData.getData("text/plain");
				document.execCommand("insertText", false, text);
				e.preventDefault();
			},
			true,
		);
	}

	function scanInputs() {
		document
			.querySelectorAll(
				".chat-input-component input, .chat-input-component textarea, " +
					'[class*="chat-input"] input, [class*="chat-input"] textarea',
			)
			.forEach(attachPaste);
	}

	scanInputs();

	new MutationObserver(scanInputs).observe(document.body, {
		childList: true,
		subtree: true,
	});
})();

(function () {
	let boardCoordEnabled = false;

	function getFlipped() {
		return (
			document
				.querySelector("wc-chess-board")
				?.classList.contains("flipped") ?? false
		);
	}

	function removeCoordUI() {
		document.getElementById("martin-coord-wrapper")?.remove();
		document.getElementById("martin-chat-player-top")?.remove();
		document.getElementById("martin-chat-player-bot")?.remove();
		// Hi?n l?i panel g?c
		document
			.querySelector("#board-layout-player-top")
			?.style.removeProperty("visibility");
		document
			.querySelector("#board-layout-player-bottom")
			?.style.removeProperty("visibility");

		if (window._martinChatSyncInterval) {
			clearInterval(window._martinChatSyncInterval);
			window._martinChatSyncInterval = null;
		}
	}

	function buildCoordUI() {
		removeCoordUI();

		const boardEl = document.querySelector(
			"wc-chess-board .board, wc-chess-board",
		);
		if (!boardEl) return;

		const rect = boardEl.getBoundingClientRect();
		if (!rect.width) return;

		const flipped = getFlipped();
		const files = flipped
			? ["h", "g", "f", "e", "d", "c", "b", "a"]
			: ["a", "b", "c", "d", "e", "f", "g", "h"];
		const ranks = flipped
			? ["1", "2", "3", "4", "5", "6", "7", "8"]
			: ["8", "7", "6", "5", "4", "3", "2", "1"];

		const cell = rect.width / 8;
		const PAD = Math.round(cell * 0.28);
		const FONT = Math.round(PAD * 0.6) + "px";

		const wrapper = document.createElement("div");
		wrapper.id = "martin-coord-wrapper";
		wrapper.style.cssText = `
        position: fixed;
        left:   ${rect.left - PAD}px;
        top:    ${rect.top - PAD}px;
        width:  ${rect.width + PAD * 2}px;
        height: ${rect.height + PAD * 2}px;
        pointer-events: none;
        z-index: 9998;
        font-family: sans-serif;
        font-weight: 700;
        font-size: ${FONT};
        color: #fff;
        text-shadow: 0 1px 3px rgba(0,0,0,0.8), 0 0 6px rgba(0,0,0,0.6);
    `;

		function makeLabel(text, x, y) {
			const s = document.createElement("span");
			s.textContent = text;
			s.style.cssText = `
            position: absolute;
            left: ${x}px;
            top:  ${y}px;
            width:  ${PAD}px;
            height: ${PAD}px;
            display: flex;
            align-items: center;
            justify-content: center;
        `;
			wrapper.appendChild(s);
		}

		for (let i = 0; i < 8; i++) {
			const x = PAD + i * cell + cell / 2 - PAD / 2;
			makeLabel(files[i], x, 0);
			makeLabel(files[i], x, PAD + rect.height);
		}

		for (let i = 0; i < 8; i++) {
			const y = PAD + i * cell + cell / 2 - PAD / 2;
			makeLabel(ranks[i], 0, y);
			makeLabel(ranks[i], PAD + rect.width, y);
		}

		document.body.appendChild(wrapper);

		// ===== INJECT 2 PANEL V�O CHAT =====
		injectPlayersToChat();
	}

	function injectPlayersToChat() {
		document.getElementById("martin-chat-player-top")?.remove();
		document.getElementById("martin-chat-player-bot")?.remove();

		const chat = document.querySelector(".chat-room-chat");
		const topPanel = document.querySelector("#board-layout-player-top");
		const botPanel = document.querySelector(
			"#board-layout-player-bottom",
		);
		if (!chat || !topPanel || !botPanel) return;

		const style = `
        padding: 6px 10px;
        background: rgba(255,255,255,0.05);
        border-bottom: 1px solid rgba(255,255,255,0.08);
        display: flex;
        align-items: center;
        gap: 8px;
    `;

		const topClone = topPanel.cloneNode(true);
		topClone.id = "martin-chat-player-top";
		topClone.removeAttribute("class");
		topClone.removeAttribute("data-cm-hidden-opponent");
		topClone.style.cssText = style;

		const botClone = botPanel.cloneNode(true);
		botClone.id = "martin-chat-player-bot";
		botClone.removeAttribute("class");
		botClone.removeAttribute("data-cm-hidden-opponent");
		botClone.style.cssText = style;
		const intelligenceUI = ".martin-opponent-intel-button, .martin-new-account-warning";
		for (const clone of [topClone, botClone]) {
			clone.querySelectorAll(intelligenceUI).forEach((element) => element.remove());
		}

		chat.prepend(botClone);
		chat.prepend(topClone);
		const hideOpponent = window.__CM.hideOpponent;
		hideOpponent.recordChatCopy(topPanel, topClone);
		hideOpponent.recordChatCopy(botPanel, botClone);
		hideOpponent.sync();

		// ?n panel g?c
		topPanel.style.visibility = "hidden";
		botPanel.style.visibility = "hidden";

		if (!window._martinChatSyncInterval) {
			const copiedMarkup = new WeakMap();
			window._martinChatSyncInterval = setInterval(() => {
				const t = document.querySelector(
					"#board-layout-player-top",
				);
				const b = document.querySelector(
					"#board-layout-player-bottom",
				);
				const ct = document.getElementById(
					"martin-chat-player-top",
				);
				const cb = document.getElementById(
					"martin-chat-player-bot",
				);
				let changed = false;
				for (const [source, copy] of [[t, ct], [b, cb]]) {
					if (!source || !copy) continue;
					const html = source.innerHTML;
					if (copiedMarkup.get(copy) !== html) {
						copiedMarkup.set(copy, html);
						const snapshot = source.cloneNode(true);
						snapshot.querySelectorAll(intelligenceUI).forEach((element) => element.remove());
						if (copy.innerHTML !== snapshot.innerHTML) copy.innerHTML = snapshot.innerHTML;
					}
					if (hideOpponent.recordChatCopy(source, copy)) changed = true;
				}
				if (changed) hideOpponent.sync();
			}, 500);
		}
	}
	function rebuild() {
		if (boardCoordEnabled) buildCoordUI();
	}

	window._martinSetBoardCoordinates = function (val) {
		boardCoordEnabled = !!val;
		boardCoordEnabled ? buildCoordUI() : removeCoordUI();
	};

	window.addEventListener("resize", rebuild);

	function initCoordObs() {
		const board = document.querySelector("wc-chess-board");
		if (!board) {
			setTimeout(initCoordObs, 600);
			return;
		}
		new MutationObserver(rebuild).observe(board, {
			attributes: true,
			attributeFilter: ["class"],
		});
	}

	if (document.readyState === "loading")
		document.addEventListener("DOMContentLoaded", initCoordObs);
	else initCoordObs();
})();
