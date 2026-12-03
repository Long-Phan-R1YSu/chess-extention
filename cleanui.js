// ===== MARTIN PLAYER PANEL — Fullboard Mode =====
(function () {
	let clockOverlayEl = null;
	let clockRows = { top: null, bottom: null };
	let clockObserver = null;
	let routeBuildTimeout = null;
	let opponentObserver = null;
	let opponentSyncTimeout = null;
	let customClockEnabled = false;
	let lastOpponentUsername = null;
	let lastOpponentResponse = null;
	let lastOpponentResponseVersion = 0;
	let opponentRequestVersion = 0;
	let intelligenceRenderedUsername = null;
	let intelligenceButtonEl = null;
	let intelligenceDetailsEl = null;
	let intelligenceStatusEl = null;
	let intelligenceBodyEl = null;
	let newAccountWarningEl = null;
const NEW_ACCOUNT_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const GAME_MODES = {
	chess_bullet: { label: "Bullet", icon: "bullet.svg", color: "#E58A55" },
	chess_blitz: { label: "Blitz", icon: "blitz.svg", color: "#69A9E8" },
	chess_rapid: { label: "Rapid", icon: "rapid.svg", color: "#83C78A" },
};

function isExtensionContextValid() {
	try {
		return !!chrome?.runtime?.id;
	} catch (e) {
		return false;
	}
}
const CLOCK_TEXT_SELECTORS = {
		top: [
			".clock-component.clock-top .clock-time-monospace",
			"#board-layout-player-top [data-cy='clock-top'] .clock-time-monospace",
			"#board-layout-player-top .player-row-top .move-time-content",
			"#player-top .player-row-top .move-time-content",
		],
		bottom: [
			".clock-component.clock-bottom .clock-time-monospace",
			"#board-layout-player-bottom [data-cy='clock-bottom'] .clock-time-monospace",
			"#board-layout-player-bottom .player-row-component .move-time-content",
			"#player-bottom .player-row-component .move-time-content",
		],
	};

	function getClockTextElement(side) {
		for (const selector of CLOCK_TEXT_SELECTORS[side]) {
			const element = document.querySelector(selector);
			if (element) return element;
		}
		return null;
	}

	function updateText(selector, value) {
		const element = clockOverlayEl?.querySelector(selector);
		if (element && element.textContent !== value) {
			element.textContent = value;
		}
	}

	function updateActiveState(selector, isActive) {
		const row = clockOverlayEl?.querySelector(selector);
		if (!row) return;
		const state =
			isActive === null
				? "inactive"
				: isActive
					? "active"
					: "inactive";
		if (row.dataset.state !== state) row.dataset.state = state;
	}

	function isClockTurnActive(clockTextElement) {
		if (!clockTextElement) return false;
		if (
			clockTextElement.closest(
				".clock-player-turn, [data-state='active'], .move-time-active, .player-row-active",
			)
		) {
			return true;
		}

		const clockDisplay = clockTextElement.closest(".move-time-time");
		if (clockDisplay?.classList.contains("move-time-dark"))
			return false;
		if (clockDisplay) {
			return !clockDisplay.matches(
				".clock-paused, .move-time-paused, [data-state='paused']",
			);
		}

		return false;
	}

	function isLiveClockGame() {
		const path = window.location.pathname.toLowerCase();
		if (/\/(analysis|review)(\/|$)/.test(path)) return false;
		return !document.querySelector(
			".game-over-modal-container, .player-game-over-component, [data-cy='game-over-modal'], .game-review-move-list, .game-review-component, [class*='game-paused'], [class*='clock-paused'], [data-game-state='paused'], [aria-label*='game paused' i]",
		);
	}

	function syncClockOverlay() {
		if (!clockOverlayEl?.isConnected) return;

		const topClock = getClockTextElement("top");
		const bottomClock = getClockTextElement("bottom");

		const readText = (element) =>
			element?.textContent?.trim()?.replace(/\.\d+$/, "") || "—";

		updateText("#martin-clock-top-text", readText(topClock));
		updateText("#martin-clock-bottom-text", readText(bottomClock));
		const gameIsLive = isLiveClockGame();
		const topActive = gameIsLive && isClockTurnActive(topClock);
		const bottomActive = gameIsLive && isClockTurnActive(bottomClock);
		const hasSingleActiveClock = topActive !== bottomActive;
		updateActiveState(
			"#martin-row-top",
			hasSingleActiveClock && topActive,
		);
		updateActiveState(
			"#martin-row-bottom",
			hasSingleActiveClock && bottomActive,
		);
	}

	function normalizeUsername(element) {
		const rawName = element?.textContent?.trim();
		if (!rawName || rawName.length > 80) return null;
		const name = rawName
			.replace(/\s*\([^)]*\)\s*$/, "")
			.replace(/^(GM|IM|WGM|WIM|FM|WFM|CM|NM)\s+/i, "")
			.trim();
		if (
			!name ||
			name.length > 30 ||
			!/^[a-z0-9_-]+$/i.test(name)
		) {
			return null;
		}
		return name;
	}

	function getOpponentUsername() {
		const verified = window.__CM.hideOpponent.getPlayerUsername("opponent");
		if (verified) return verified;
		const top = normalizeUsername(getOpponentNameElement());
		const bottom = normalizeUsername(
			document.querySelector(
				".board-layout-bottom .user-tagline-username, .board-layout-bottom .cc-user-username-component, #board-layout-player-bottom .user-tagline-username, .player-bottom .user-tagline-username",
			),
		);
		if (!top || (bottom && top.toLowerCase() === bottom.toLowerCase()))
			return null;
		return top;
	}

	function getOpponentNameElement() {
		const panel = window.__CM.hideOpponent.getOpponentPanel();
		if (panel) {
			return panel.querySelector(
				'.cc-user-username-component, .user-tagline-username, [data-test-element="user-tagline-username"], [data-cy="user-tagline-username"]',
			);
		}
		return document.querySelector(
			".board-layout-top .user-tagline-username, .board-layout-top .cc-user-username-component, #board-layout-player-top .user-tagline-username, .player-top .user-tagline-username",
		);
	}

	function findClockInsertionPoint() {
		const topClock = getClockTextElement("top");
		const bottomClock = getClockTextElement("bottom");
		const sidebar =
			document.querySelector(
				"#board-layout-sidebar .sidebar-content",
			) ||
			document.querySelector(
				"#board-layout-sidebar .sidebar-controller-container",
			) ||
			document.querySelector("#board-layout-sidebar");
		if (!topClock || !bottomClock || !sidebar) return null;

		return {
			topClock,
			bottomClock,
			sidebar,
		};
	}

	function syncCustomClock() {
		if (window.location?.hostname !== "www.chess.com") return;
		const insertionPoint = findClockInsertionPoint();
		if (!insertionPoint) {
			removeClockOverlay();
			return;
		}

		document.body.classList.toggle(
			"martin-custom-clock-on",
			customClockEnabled,
		);
		if (customClockEnabled) {
			if (!clockOverlayEl) buildClockOverlay();
			if (
				clockOverlayEl.parentElement !==
					insertionPoint.sidebar ||
				insertionPoint.sidebar.firstElementChild !==
					clockOverlayEl
			) {
				insertionPoint.sidebar.insertBefore(
					clockOverlayEl,
					insertionPoint.sidebar.firstElementChild,
				);
			}
			if (!clockObserver) observeClockChanges();
		} else {
			removeClockOverlay();
		}
	}

	function setCustomClock(enabled) {
		customClockEnabled = !!enabled;
		syncCustomClock();
	}


	function installIntelligenceStyles() {
		if (document.getElementById("cm-intel-polish")) return;
		const style = document.createElement("style");
		style.id = "cm-intel-polish";
		style.textContent = "\n/* ChessModder Opponent Intelligence — compact premium UI */\n.martin-opponent-intelligence {\n  --intel-panel-width: 390px;\n  box-sizing: border-box !important;\n  max-width: calc(100vw - 16px) !important;\n  max-height: min(680px, calc(100vh - 24px)) !important;\n  overflow: hidden !important;\n  display: flex !important;\n  flex-direction: column !important;\n  padding: 0 !important;\n  background: #17191e !important;\n  color: #e8eaf0 !important;\n  border: 1px solid #34363f !important;\n  border-radius: 14px !important;\n  box-shadow: 0 18px 55px #0009, 0 3px 12px #0006 !important;\n  font: 12px/1.4 system-ui, -apple-system, 'Segoe UI', sans-serif !important;\n  z-index: 2147483640 !important;\n}\n.martin-opponent-intelligence[hidden] { display: none !important; }\n.martin-opponent-intelligence *, .martin-opponent-intelligence *::before { box-sizing: border-box !important; }\n.martin-opponent-intelligence > header {\n  display: flex !important; align-items: center !important; gap: 8px !important;\n  padding: 13px 15px !important; min-height: 52px !important;\n  background: #1e2027 !important; border-bottom: 1px solid #333640 !important;\n  flex-shrink: 0 !important;\n}\n.martin-opponent-intelligence > header > span:first-child {\n  font-size: 14px !important; font-weight: 750 !important; letter-spacing: -.2px !important;\n  color: #f5f5f7 !important; flex: 1 !important;\n}\n.martin-opponent-intelligence .martin-intel-status { font-size: 10px !important; color: #a7abb5 !important; }\n.martin-opponent-intelligence .martin-intel-close {\n  width: 27px !important; height: 27px !important; padding: 0 !important;\n  border: 1px solid #40434c !important; border-radius: 7px !important;\n  background: #292b33 !important; color: #c9ccd5 !important;\n  font-size: 19px !important; line-height: 1 !important; cursor: pointer !important;\n}\n.martin-opponent-intelligence .martin-intel-close:hover { background: #74303b !important; color: white !important; }\n.martin-opponent-intelligence .martin-intel-content {\n  min-height: 0 !important; overflow-y: auto !important; overflow-x: hidden !important;\n  padding: 12px !important; display: flex !important; flex-direction: column !important;\n  gap: 10px !important; scrollbar-width: thin !important; scrollbar-color: #494c56 transparent !important;\n}\n.martin-opponent-intelligence .martin-intel-section {\n  margin: 0 !important; padding: 11px 12px !important; border-radius: 10px !important;\n  border: 1px solid #32353e !important; background: #202229 !important;\n  display: flex !important; flex-direction: column !important; gap: 0 !important;\n}\n.martin-opponent-intelligence .martin-intel-section h4 {\n  margin: 0 0 7px !important; padding: 0 0 8px !important;\n  border-bottom: 1px solid #353841 !important;\n  font-size: 10px !important; font-weight: 750 !important;\n  color: #b6a0a6 !important; letter-spacing: 1.1px !important;\n}\n.martin-opponent-intelligence .martin-intel-line {\n  display: flex !important; justify-content: space-between !important; align-items: center !important;\n  gap: 10px !important; padding: 5px 0 !important; min-height: 28px !important;\n  background: transparent !important; border: 0 !important;\n}\n.martin-opponent-intelligence .martin-intel-line > span:first-child {\n  display: inline-flex !important; align-items: center !important; gap: 7px !important;\n  min-width: 0 !important; color: #c4c7d0 !important; font-size: 11.5px !important;\n}\n.martin-opponent-intelligence .martin-intel-line > span:last-child {\n  text-align: right !important; font-size: 11.5px !important; color: #f0f0f3 !important;\n  font-variant-numeric: tabular-nums !important; overflow-wrap: anywhere !important;\n}\n.martin-opponent-intelligence .martin-intel-mode-icon {\n  width: 17px !important; height: 17px !important; object-fit: contain !important;\n  flex-shrink: 0 !important;\n}\n.martin-opponent-intelligence .martin-intel-rating-values { display: flex !important; align-items: baseline !important; gap: 5px !important; }\n.martin-opponent-intelligence .martin-intel-rating-current { font-weight: 800 !important; color: #f4f4f7 !important; font-size: 14px !important; }\n.martin-opponent-intelligence .martin-intel-highlight { color: #c8a5ad !important; }\n.martin-opponent-intelligence .martin-intel-value-unavailable { color: #777c89 !important; }\n.martin-opponent-intelligence .martin-intel-section a {\n  display: inline-flex !important; align-self: flex-start !important; margin: 5px 0 2px !important;\n  color: #e6a5b1 !important; font-size: 11px !important; text-decoration: none !important;\n}\n.martin-opponent-intelligence .martin-intel-section a:hover { text-decoration: underline !important; }\n.martin-opponent-intelligence .martin-intel-message { margin: 0 !important; color: #c3c6ce !important; font-size: 12px !important; }\n.martin-opponent-intelligence .martin-intel-record { display: flex !important; gap: 7px !important; justify-content: flex-end !important; flex-wrap: wrap !important; }\n.martin-opponent-intelligence .martin-intel-record > span { font-size: 10px !important; color: #b9bec8 !important; }\n.martin-opponent-intelligence .martin-intel-record b { font-size: 11px !important; color: #f1f2f5 !important; }\n.martin-opponent-intelligence .martin-intel-record .wins b { color: #83c78a !important; }\n.martin-opponent-intelligence .martin-intel-record .losses b { color: #e58a88 !important; }\n.martin-opponent-intelligence .martin-intel-record .draws b { color: #e5b86a !important; }\n@media (max-width: 430px) {\n  .martin-opponent-intelligence { --intel-panel-width: 350px; }\n  .martin-opponent-intelligence .martin-intel-content { padding: 9px !important; }\n}\n";
		(document.head || document.documentElement).appendChild(style);
	}

	function ensureIntelligenceUI() {
		installIntelligenceStyles();
		if (window.location?.hostname !== "www.chess.com") return false;
		if (intelligenceButtonEl) {
			if (!intelligenceDetailsEl.isConnected) document.body.append(intelligenceDetailsEl);
			return true;
		}

		intelligenceRenderedUsername = null;
		intelligenceButtonEl = document.createElement("button");
		console.log("[CM OpponentIntel] Button created");
		intelligenceButtonEl.type = "button";
		intelligenceButtonEl.className = "martin-opponent-intel-button";
		intelligenceButtonEl.textContent = "X";
		intelligenceButtonEl.title = "Open opponent statistics";
		intelligenceButtonEl.setAttribute(
			"aria-label",
			"Open or close opponent statistics",
		);
		intelligenceButtonEl.setAttribute(
			"aria-controls",
			"martin-opponent-intel-popup",
		);
		intelligenceButtonEl.setAttribute("aria-expanded", "false");
	console.log("[CM OpponentIntel] Click handler attached");
	intelligenceButtonEl.addEventListener("click", () => {
		const open = intelligenceDetailsEl.hidden;
		console.log("[CM OpponentIntel] X button clicked");
		console.log("[CM OpponentIntel] Toggle state: " + (open ? "open" : "close"));
		intelligenceDetailsEl.hidden = !open;
		intelligenceButtonEl.setAttribute(
			"aria-expanded",
			String(open),
		);
		if (open) positionIntelligencePopup();
		console.log("[CM OpponentIntel] Panel visible: " + !intelligenceDetailsEl.hidden);
	});

		intelligenceDetailsEl = document.createElement("section");
		intelligenceDetailsEl.className = "martin-opponent-intelligence";
		intelligenceDetailsEl.setAttribute("role", "dialog");
		intelligenceDetailsEl.setAttribute(
			"aria-label",
			"Opponent Intelligence",
		);
		intelligenceDetailsEl.id = "martin-opponent-intel-popup";
		intelligenceDetailsEl.hidden = true;
		const header = document.createElement("header");
		const title = document.createElement("span");
		title.textContent = "Opponent Intelligence";
		const closeButton = document.createElement("button");
		closeButton.type = "button";
		closeButton.className = "martin-intel-close";
		closeButton.textContent = "×";
		closeButton.title = "Close opponent statistics";
		closeButton.setAttribute("aria-label", "Close opponent statistics");
		closeButton.addEventListener("click", closeIntelligencePopup);
		intelligenceStatusEl = document.createElement("span");
		intelligenceStatusEl.className = "martin-intel-status";
		intelligenceStatusEl.textContent = "Waiting";
		header.append(title, intelligenceStatusEl, closeButton);
		intelligenceBodyEl = document.createElement("div");
		intelligenceBodyEl.className = "martin-intel-content";
		intelligenceDetailsEl.append(header, intelligenceBodyEl);
		document.body.append(intelligenceDetailsEl);

		newAccountWarningEl = document.createElement("span");
		newAccountWarningEl.className = "martin-new-account-warning";
		newAccountWarningEl.hidden = true;
		const warningLabel = document.createElement("span");
		warningLabel.className = "martin-new-account-warning-label";
		warningLabel.textContent = "NEW ACCOUNT";
		const warningAge = document.createElement("span");
		warningAge.className = "martin-new-account-warning-age";
		newAccountWarningEl.append(warningLabel, warningAge);
		return true;
	}

	function closeIntelligencePopup() {
		if (!intelligenceDetailsEl) return;
		intelligenceDetailsEl.hidden = true;
		intelligenceButtonEl?.setAttribute("aria-expanded", "false");
	}

	function positionIntelligenceButton(nameElement) {
		if (!intelligenceButtonEl) return;
		const identity = nameElement?.closest(".cc-user-block-component") || nameElement;
		const row = identity?.closest(".player-tagline, .player-row-tagline");
		const container = row && row !== identity && !row.closest(".cc-user-block-component")
			? row : identity?.parentElement;
		if (!container?.isConnected || !container.getClientRects().length ||
			getComputedStyle(container).visibility !== "visible") {
			if (intelligenceButtonEl.parentElement !== document.body)
				document.body.append(intelligenceButtonEl);
			if (newAccountWarningEl.isConnected) newAccountWarningEl.remove();
			return;
		}

		let insertionPoint = identity;
		while (insertionPoint.parentElement !== container)
			insertionPoint = insertionPoint.parentElement;
		if (
			intelligenceButtonEl.parentElement !== container ||
			intelligenceButtonEl.previousElementSibling !== insertionPoint
		) {
			container.insertBefore(
				intelligenceButtonEl,
				insertionPoint.nextSibling,
			);
		}
		if (
			newAccountWarningEl.parentElement !== container ||
			newAccountWarningEl.previousElementSibling !==
				intelligenceButtonEl
		) {
			container.insertBefore(
				newAccountWarningEl,
				intelligenceButtonEl.nextSibling,
			);
		}
	}

	function getOpponentButtonAnchor() {
		return getOpponentNameElement();
	}

	function positionIntelligencePopup() {
		if (!intelligenceDetailsEl || intelligenceDetailsEl.hidden) return;
		const rect = intelligenceButtonEl.getBoundingClientRect();
		const preferredWidth =
			Number.parseFloat(
				window
					.getComputedStyle(intelligenceDetailsEl)
					.getPropertyValue("--intel-panel-width"),
			) || 430;
		const width = Math.min(preferredWidth, window.innerWidth - 16);
		const left = Math.max(
			8,
			Math.min(rect.left, window.innerWidth - width - 8),
		);
		intelligenceDetailsEl.style.left = `${Math.round(left)}px`;
		intelligenceDetailsEl.style.width = `${width}px`;
		intelligenceDetailsEl.style.top = "8px";
		const popupHeight = intelligenceDetailsEl.offsetHeight;
		const below = rect.bottom + 6;
		const top =
			below + popupHeight <= window.innerHeight - 8
				? below
				: Math.max(8, rect.top - popupHeight - 6);
		intelligenceDetailsEl.style.top = `${Math.round(top)}px`;
	}

	function setIntelligenceState(status, message) {
		if (!ensureIntelligenceUI()) return;
		intelligenceStatusEl.textContent = status;
		intelligenceBodyEl.replaceChildren();
		const text = document.createElement("p");
		text.className = "martin-intel-message";
		text.textContent = message;
		intelligenceBodyEl.appendChild(text);
	}

	function displayValue(value) {
		return Number.isFinite(value) && value >= 0 ? String(value) : "—";
	}

	function createModeIcon(modeKey) {
		const mode = GAME_MODES[modeKey];
		if (!mode) return null;
		if (!isExtensionContextValid()) return null;
		const img = document.createElement("img");
		img.src = chrome.runtime.getURL(
			`assets/public/game-modes/${mode.icon}`,
		);
		img.className = "martin-intel-mode-icon";
		img.alt = mode.label;
		img.width = 20;
		img.height = 20;
		return img;
	}

	function addIntelLine(parent, label, value, options = {}) {
		if (value === null || value === undefined || value === "") return;
		const row = document.createElement("div");
		row.className = "martin-intel-line";
		const name = document.createElement("span");
		name.textContent = label;
		if (options.modeKey) {
			const icon = createModeIcon(options.modeKey);
			if (icon) {
				name.prepend(icon);
				name.style.color = options.modeColor || "";
				name.style.fontWeight = "600";
			}
		}
		if (options.labelColor) {
			name.style.color = options.labelColor;
		}
		const text = document.createElement("span");
		text.textContent = value;
		if (options.highlightValue)
			text.classList.add("martin-intel-highlight");
		row.append(name, text);
		parent.appendChild(row);
	}

	function addRatingLine(parent, label, current, peak, options = {}) {
		const row = document.createElement("div");
		row.className = "martin-intel-line";
		const name = document.createElement("span");
		name.textContent = label;
		if (options.modeKey) {
			const icon = createModeIcon(options.modeKey);
			if (icon) {
				name.prepend(icon);
				name.style.color = options.modeColor || "";
				name.style.fontWeight = "600";
			}
		}
		const values = document.createElement("span");
		values.className = "martin-intel-rating-values";
		const curMissing = !Number.isFinite(current) || current < 0;
		const peakMissing = !Number.isFinite(peak) || peak < 0;
		if (curMissing && peakMissing) {
			values.textContent = "—";
		} else {
			const currentEl = document.createElement("span");
			currentEl.className = "martin-intel-rating-current";
			currentEl.textContent = displayValue(current);
			const divider = document.createElement("span");
			divider.textContent = "/";
			divider.style.color = "#777c89";
			const peakEl = document.createElement("span");
			peakEl.className = "martin-intel-highlight";
			peakEl.textContent = displayValue(peak);
			peakEl.title = "Peak rating";
			currentEl.title = "Current rating";
			values.append(currentEl, divider, peakEl);
		}
		row.append(name, values);
		parent.appendChild(row);
	}

	function formatTimestamp(timestamp, includeTime = false) {
		if (!Number.isFinite(timestamp) || timestamp <= 0) return null;
		const date = new Date(timestamp * 1000);
		if (!Number.isFinite(date.getTime())) return null;
		return new Intl.DateTimeFormat(undefined, {
			dateStyle: "medium",
			...(includeTime ? { timeStyle: "short" } : {}),
		}).format(date);
	}

	function getVerifiedNewAccountAgeDays(
		username,
		profile,
		now = Date.now(),
	) {
		if (
			typeof username !== "string" ||
			typeof profile?.username !== "string" ||
			profile.username.trim().toLowerCase() !==
				username.trim().toLowerCase() ||
			!Number.isSafeInteger(profile.joined) ||
			profile.joined <= 0 ||
			!Number.isFinite(now)
		) {
			return null;
		}

		const joinedAt = profile.joined * 1000;
		const ageMs = now - joinedAt;
		if (
			!Number.isFinite(new Date(joinedAt).getTime()) ||
			ageMs < 0 ||
			ageMs > NEW_ACCOUNT_MAX_AGE_MS
		) {
			return null;
		}
		return Math.floor(ageMs / DAY_MS);
	}

	function updateNewAccountWarning(username, response, profile) {
		if (!newAccountWarningEl) return;
		const profileResult = response?.profile;
		const profileValidated =
			profileResult?.status === "loaded" ||
			profileResult?.status === "cached";
		const hasQueryTime =
			Number.isFinite(profileResult?.fetchedAt) &&
			profileResult.fetchedAt > 0;
		const currentOpponent =
			typeof username === "string" &&
			username.toLowerCase() ===
				lastOpponentUsername?.toLowerCase();
		const ageDays =
			profileValidated && hasQueryTime && currentOpponent
				? getVerifiedNewAccountAgeDays(username, profile)
				: null;
		if (ageDays === null) {
			newAccountWarningEl.hidden = true;
			return;
		}

		newAccountWarningEl.querySelector(
			".martin-new-account-warning-age",
		).textContent = `ACCOUNT AGE: ${ageDays} DAYS`;
		newAccountWarningEl.hidden = false;
	}

	function appendSection(parent, title) {
		const section = document.createElement("section");
		section.className = "martin-intel-section";
		const heading = document.createElement("h4");
		heading.textContent = title;
		section.appendChild(heading);
		parent.appendChild(section);
		return section;
	}

	function renderOpponentData(username, response) {
		if (!ensureIntelligenceUI()) return;
		intelligenceRenderedUsername = username;
		intelligenceBodyEl.replaceChildren();
		intelligenceStatusEl.textContent = "";

		const profile = response.profile?.data;
		const stats = response.stats?.data;
		updateNewAccountWarning(username, response, profile);
		if (
			response.status === "not_found" ||
			response.profile?.status === "not_found"
		) {
			intelligenceStatusEl.textContent = "Not found";
			setIntelligenceState(
				"Not found",
				"This public profile is unavailable.",
			);
			positionIntelligencePopup();
			return;
		}
		if (!profile && !stats) {
			const limited = response.status === "rate_limited";
			const invalid = response.status === "invalid_response";
			setIntelligenceState(
				limited
					? "Rate limited"
					: invalid
						? "Invalid response"
						: response.status === "http_error"
							? "API error"
							: "Network error",
				limited
					? "Chess.com is rate limiting requests. Try again in a later game."
					: invalid
						? "Chess.com returned data that could not be validated."
						: response.status === "http_error"
							? "Chess.com could not provide the requested public data."
							: "A network failure prevented loading public statistics.",
			);
			positionIntelligencePopup();
			return;
		}

		if (!profile || !stats || response.status === "partial") {
			const notice = document.createElement("p");
			notice.className = "martin-intel-message";
			const rateLimited =
				response.profile?.status === "rate_limited" ||
				response.stats?.status === "rate_limited";
			notice.textContent = rateLimited
				? "Chess.com rate limited one or more requests; only available data is shown."
				: "Some public data is unavailable.";
			intelligenceBodyEl.appendChild(notice);
		}
		if (response.cached) {
			intelligenceStatusEl.textContent =
				"Cached · rate limited";
		}

		const ratingSection = appendSection(
			intelligenceBodyEl,
			"RATING",
		);
		const categories = [
			["Bullet", "chess_bullet"],
			["Blitz", "chess_blitz"],
			["Rapid", "chess_rapid"],
		];
		for (const [label, key] of categories) {
			const category = stats?.[key];
			const current = category?.last?.rating;
			const peak = category?.best?.rating;
			const mode = GAME_MODES[key];
			addRatingLine(ratingSection, label, current, peak, {
				modeKey: key,
				modeColor: mode.color,
			});
		}

		const detailSection = appendSection(
			intelligenceBodyEl,
			"RECORDS",
		);
		for (const [label, key] of categories) {
			const record = stats?.[key]?.record;
			const wins =
				Number.isInteger(record?.win) && record.win >= 0
					? record.win
					: null;
			const losses =
				Number.isInteger(record?.loss) && record.loss >= 0
					? record.loss
					: null;
			const draws =
				Number.isInteger(record?.draw) && record.draw >= 0
					? record.draw
					: null;
			const total =
				wins !== null && losses !== null && draws !== null
					? wins + losses + draws
					: null;
			const allMissing =
				wins === null && losses === null && draws === null;
			const mode = GAME_MODES[key];
			const row = document.createElement("div");
			row.className = "martin-intel-line";
			const name = document.createElement("span");
			const icon = createModeIcon(key);
			if (icon) name.append(icon);
			name.append(label);
			name.style.color = mode.color;
			name.style.fontWeight = "600";
			const values = document.createElement("span");
			values.className = "martin-intel-record";
			if (allMissing) {
				values.textContent = "—";
			} else {
				for (const [cls, caption, count] of [
					["wins", "W", wins], ["losses", "L", losses],
					["draws", "D", draws], ["total", "Σ", total],
				]) {
					const badge = document.createElement("span");
					badge.className = cls;
					badge.append(`${caption} `);
					const number = document.createElement("b");
					number.textContent = displayValue(count);
					badge.append(number);
					values.append(badge);
				}
			}
			row.append(name, values);
			detailSection.append(row);
		}

		const accountSection = appendSection(
			intelligenceBodyEl,
			"PUBLIC PROFILE",
		);
		const displayUsername =
			typeof profile?.username === "string"
				? profile.username
				: username;
		addIntelLine(accountSection, "Username", displayUsername);
		const profileUrl =
			typeof profile?.url === "string" ? profile.url : null;
		if (profileUrl) {
			try {
				const url = new URL(profileUrl);
				if (
					url.protocol === "https:" &&
					(url.hostname === "www.chess.com" ||
						url.hostname === "chess.com") &&
					url.pathname.startsWith("/member/")
				) {
					const link = document.createElement("a");
					link.href = url.href;
					link.target = "_blank";
					link.rel = "noopener noreferrer";
					link.textContent = "Profile";
					accountSection.appendChild(link);
				}
			} catch {
				// Invalid profile URLs are omitted rather than guessed.
			}
		}
		const joined = formatTimestamp(profile?.joined);
		addIntelLine(accountSection, "Created", joined, {
			labelColor: "#78AEE0",
		});
		if (Number.isFinite(profile?.joined) && profile.joined > 0) {
			const ageDays = Math.floor(
				(Date.now() - profile.joined * 1000) / 86400000,
			);
			if (ageDays >= 0)
				addIntelLine(
					accountSection,
					"Account age",
					`${ageDays} days`,
					{ labelColor: "#E5B86A" },
				);
		}
		addIntelLine(
			accountSection,
			"Last online",
			formatTimestamp(profile?.last_online, true),
		);
		addIntelLine(
			accountSection,
			"Chess title",
			typeof profile?.title === "string" ? profile.title : null,
		);
		addIntelLine(
			accountSection,
			"Location",
			typeof profile?.location === "string"
				? profile.location
				: null,
		);
		const countryMatch =
			typeof profile?.country === "string"
				? profile.country.match(
						/\/country\/([a-z]{2})(?:\/|$)/i,
					)
				: null;
		addIntelLine(
			accountSection,
			"Country",
			countryMatch?.[1]?.toUpperCase(),
		);
		if (Number.isFinite(profile?.fide) && profile.fide > 0) {
			addIntelLine(
				accountSection,
				"FIDE rating",
				String(profile.fide),
			);
		}

		positionIntelligencePopup();
	}

	function syncOpponentIntelligence() {
		if (!ensureIntelligenceUI()) return;
		const nameElement = getOpponentButtonAnchor();
		const username = getOpponentUsername();
		if (!username) {
			if (newAccountWarningEl) newAccountWarningEl.hidden = true;
			if (lastOpponentUsername !== null) {
				lastOpponentUsername = null;
				lastOpponentResponse = null;
				opponentRequestVersion++;
			}
	}
		positionIntelligenceButton(nameElement);
		positionIntelligencePopup();
		if (
			username &&
			username.toLowerCase() === lastOpponentUsername?.toLowerCase()
		) {
			if (intelligenceRenderedUsername !== username) {
				if (lastOpponentResponse) {
					renderOpponentData(username, {
						...lastOpponentResponse,
						cached: true,
					});
				} else {
					setIntelligenceState(
						"Loading",
						`Loading public data for ${username}…`,
					);
					intelligenceRenderedUsername = username;
				}
			}
			return;
		}
		if (!username) return;
		lastOpponentUsername = username;
		lastOpponentResponse = null;
		if (newAccountWarningEl) newAccountWarningEl.hidden = true;
		const requestVersion = ++opponentRequestVersion;
		setIntelligenceState(
			"Loading",
			`Loading public data for ${username}…`,
		);
		intelligenceRenderedUsername = username;

		if (!isExtensionContextValid()) {
			lastOpponentResponse = {
				status: "network_error",
				profile: null,
				stats: null,
			};
			renderOpponentData(username, lastOpponentResponse);
			return;
		}

		chrome.runtime.sendMessage(
			{ action: "getOpponentIntelligence", username },
			(response) => {
				if (!isExtensionContextValid()) return;
				const activeUsername = getOpponentUsername();
				if (
					requestVersion !== opponentRequestVersion ||
					activeUsername?.toLowerCase() !==
						username.toLowerCase()
				) {
					return;
				}
				if (chrome.runtime.lastError) {
					lastOpponentResponse = {
						status: "network_error",
						profile: null,
						stats: null,
					};
					renderOpponentData(
						username,
						lastOpponentResponse,
					);
					return;
				}
				if (!response || response.status === "error") {
					lastOpponentResponse = {
						status: "network_error",
						profile: null,
						stats: null,
					};
					renderOpponentData(
						username,
						lastOpponentResponse,
					);
					return;
				}
				lastOpponentResponse = response;
				renderOpponentData(username, response);
			},
		);
	}

	function queueOpponentSync() {
		const panel = intelligenceButtonEl?.closest(
			"#board-layout-player-top, #board-layout-player-bottom",
		);
		if (intelligenceButtonEl &&
			(!intelligenceButtonEl.isConnected || panel?.style.visibility === "hidden")) {
			positionIntelligenceButton(null);
			positionIntelligencePopup();
		}
		if (opponentSyncTimeout) return;
		opponentSyncTimeout = setTimeout(() => {
			opponentSyncTimeout = null;
			syncOpponentIntelligence();
			syncCustomClock();
		}, 100);
	}

	function updateOpponentButtonPosition() {
		positionIntelligenceButton(getOpponentNameElement());
		positionIntelligencePopup();
	}

	function startOpponentObserver() {
		if (
			window.location?.hostname !== "www.chess.com" ||
			!document.body ||
			opponentObserver
		) {
			return;
		}
		opponentObserver = new MutationObserver(queueOpponentSync);
		opponentObserver.observe(document.body, {
			subtree: true,
			childList: true,
			characterData: true,
		});
		syncOpponentIntelligence();
		syncCustomClock();
		document.addEventListener("cm-hide-opponent-players-change", queueOpponentSync);
		document.addEventListener(
			"click",
			(event) => {
				if (
					!intelligenceDetailsEl?.contains(event.target) &&
					!intelligenceButtonEl?.contains(event.target)
				) {
					closeIntelligencePopup();
				}
			},
			true,
		);
		document.addEventListener("keydown", (event) => {
			if (event.key === "Escape") closeIntelligencePopup();
		});
		window.addEventListener("resize", updateOpponentButtonPosition);
		window.addEventListener(
			"scroll",
			updateOpponentButtonPosition,
			true,
		);
	}

	function observeClockChanges() {
		clockObserver?.disconnect();
		clockObserver = new MutationObserver(syncClockOverlay);
		clockObserver.observe(document.body, {
			subtree: true,
			childList: true,
			characterData: true,
			attributes: true,
			attributeFilter: ["class"],
		});
		syncClockOverlay();
	}

	function buildClockOverlay() {
		clockOverlayEl = document.createElement("div");
		clockOverlayEl.id = "martin-clock-overlay";
		clockOverlayEl.className = "martin-player-clock-panel";
		clockOverlayEl.innerHTML = `<div class="martin-clock-pair"></div>`;

		clockRows = {
			top: createClockRow("top", "Opponent clock"),
			bottom: createClockRow("bottom", "Your clock"),
		};
		const pair = clockOverlayEl.querySelector(".martin-clock-pair");
		pair.append(clockRows.top, clockRows.bottom);
	}

	function createClockRow(side, label) {
		const row = document.createElement("div");
		row.id = `martin-row-${side}`;
		row.className = "martin-clock-row";
		row.dataset.state = "inactive";
		row.setAttribute("aria-label", label);
		row.setAttribute("role", "timer");
		const text = document.createElement("span");
		text.id = `martin-clock-${side}-text`;
		row.appendChild(text);
		return row;
	}

	function removeClockOverlay() {
		clockObserver?.disconnect();
		clockObserver = null;
		document.body.classList.remove("martin-custom-clock-on");
		clockOverlayEl?.remove();
		clockOverlayEl = null;
		clockRows.top?.remove();
		clockRows.bottom?.remove();
		clockRows = { top: null, bottom: null };
	}

	window._martinSetCustomClock = setCustomClock;
	window.addEventListener("resize", () => {
		if (!customClockEnabled) return;
		syncCustomClock();
	});
	if (isExtensionContextValid()) {
		chrome.storage.sync.get("customClock", (data) => {
			if (!isExtensionContextValid()) return;
			setCustomClock(!!data.customClock);
		});
	}
	if (isExtensionContextValid()) {
		chrome.storage.onChanged.addListener((changes, areaName) => {
			if (!isExtensionContextValid()) return;
			if (areaName === "sync" && changes.customClock) {
				setCustomClock(!!changes.customClock.newValue);
			}
		});
	}

	window.__CM?.onHrefChange(() => {
		if (!isExtensionContextValid()) return;
		queueOpponentSync();
		syncCustomClock();
		if (routeBuildTimeout) clearTimeout(routeBuildTimeout);
	});

	startOpponentObserver();
})();
