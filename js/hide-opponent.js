(() => {
	"use strict";

	const playerPanels = [
		["#board-layout-player-top", ".board-layout-top", "#player-top", ".player-top"],
		["#board-layout-player-bottom", ".board-layout-bottom", "#player-bottom", ".player-bottom"],
	];
	const chatPanels = "#martin-chat-player-top, #martin-chat-player-bot";
	const navigation = "#sb";
	const account = "#notifications-request";
	const roots = [...playerPanels.flat(), chatPanels, navigation, account].join(", ");
	const usernameSelector =
		'.cc-user-username-component, .user-tagline-username, [data-test-element="user-tagline-username"], [data-cy="user-tagline-username"]';
	const profileLinks = 'a[href*="/member/"]';
	const marker = "data-cm-hidden-opponent";
	const discoverySelector = `${roots}, ${usernameSelector}, ${profileLinks}`;
	const spoofedNames = new WeakMap();
	const copiedPlayers = new WeakMap();
	const markedPanels = new Set();
	let watchedRoots = null;
	let enabled = false;
	let observer = null;
	let selfUsername = null;
	let opponentUsername = null;
	let opponentPanel = null;

	function username(value) {
		const name = value?.trim().toLowerCase();
		return /^[a-z0-9_-]{1,30}$/.test(name || "") &&
			!["player", "opponent", "guest"].includes(name) ? name : null;
	}

	function profileUsername(link) {
		if (!URL.canParse(link.href)) return null;
		const url = new URL(link.href);
		if (url.protocol !== "https:" || !["www.chess.com", "chess.com"].includes(url.hostname))
			return null;
		return username(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?member\/([a-z0-9_-]+)\/?$/i
			.exec(url.pathname)?.[1]);
	}

	function signedInUsername(accountElement, nav) {
		const accountName = username(accountElement?.getAttribute("username"));
		if (accountName) return accountName;
		if (!nav || nav.classList.contains("guest"))
			return null;
		const profile = [...nav.querySelectorAll(profileLinks)];
		const explicit = profile.filter((link) =>
			link.matches('[data-nav-link="profile"], .nav-link-profile, [rel~="me"]'),
		);
		const names = new Set(
			(explicit.length ? explicit : profile.filter((link) =>
				link.closest("[data-nav-top], [data-nav-bottom]") &&
				!link.closest("[data-nav-panel], .nav-popover"),
			))
				.map(profileUsername)
				.filter(Boolean),
		);
		return names.size === 1 ? [...names][0] : null;
	}

	function playerUsername(panel) {
		const links = new Set(
			[...panel.querySelectorAll(profileLinks)]
				.filter((link) => panel.contains(link.closest(
					".cc-user-block-component, .player-row-avatar, .cc-avatar-component",
				)))
				.map(profileUsername)
				.filter(Boolean),
		);
		if (links.size) return links.size === 1 ? [...links][0] : null;

		const names = new Set();
		for (const element of panel.querySelectorAll(usernameSelector)) {
			const link = element.closest(profileLinks) || element.querySelector(profileLinks);
			const spoof = spoofedNames.get(element);
			const value = (link && panel.contains(link) && profileUsername(link)) ||
				username(element.getAttribute("data-username")) || username(
				spoof?.replacement === element.textContent ? spoof.original : element.textContent,
			);
			if (value) names.add(value);
		}
		return names.size === 1 ? [...names][0] : null;
	}

	function updateMarkers(next) {
		for (const panel of markedPanels) {
			if (next.has(panel)) continue;
			panel.removeAttribute(marker);
			markedPanels.delete(panel);
		}
		for (const panel of next) {
			if (!panel.hasAttribute(marker)) panel.setAttribute(marker, "");
			markedPanels.add(panel);
		}
	}

	function updatePlayers(self, opponent, panel) {
		if (selfUsername === self && opponentUsername === opponent && opponentPanel === panel) return;
		selfUsername = self;
		opponentUsername = opponent;
		opponentPanel = panel;
		document.dispatchEvent(new Event("cm-hide-opponent-players-change"));
	}

	function watch(nextRoots) {
		if (watchedRoots?.length === nextRoots.length &&
			watchedRoots.every((root, index) => root === nextRoots[index])) return;

		watchedRoots = nextRoots;
		observer.disconnect();
		// Discover roots that are replaced or assigned an ID after insertion.
		observer.observe(document.body, {
			subtree: true, childList: true, attributes: true, attributeFilter: ["id"],
		});
		for (const root of watchedRoots) {
			observer.observe(root, {
				subtree: true,
				childList: true,
				characterData: root.id !== "sb",
				attributes: true,
				attributeOldValue: true,
				attributeFilter: ["id", "href", "class", "username", "data-username",
					"data-cy", "data-test-element", "data-nav-link", "rel", marker],
			});
		}
	}

	function findPlayerPanels() {
		return playerPanels.map((selectors) => {
			for (const selector of selectors) {
				const matches = [...document.querySelectorAll(selector)].filter(
					(panel) => !panel.closest(chatPanels),
				);
				if (matches.length) return matches;
			}
			return [];
		});
	}

	function resolvePlayers(candidates, accountElement, nav) {
		const self = signedInUsername(accountElement, nav);
		if (!self || !candidates.every((panels) => panels.length === 1)) return null;
		const panels = candidates.flat();
		const names = panels.map(playerUsername);
		const selfIndex = names.indexOf(self);
		if (selfIndex === -1 || names.lastIndexOf(self) !== selfIndex) return null;
		const otherIndex = 1 - selfIndex;
		const opponent = names[otherIndex];
		return opponent ? { self, opponent, panel: panels[otherIndex] } : null;
	}

	function readPlayers() {
		return resolvePlayers(
			findPlayerPanels(), document.querySelector(account), document.querySelector(navigation),
		);
	}

	function sync() {
		if (!enabled) return;
		const nav = document.querySelector(navigation);
		const accountElement = document.querySelector(account);
		const candidates = findPlayerPanels();
		const copies = [...document.querySelectorAll(chatPanels)];
		watch([accountElement, nav, ...candidates.flat(), ...copies].filter(Boolean));

		const next = new Set();
		const players = resolvePlayers(candidates, accountElement, nav);
		if (players) {
			next.add(players.panel);
			for (const copy of copies) {
				const snapshot = copiedPlayers.get(copy);
				if (snapshot?.source === players.panel && snapshot.name === players.opponent)
					next.add(copy);
			}
		}
		updateMarkers(next);
		updatePlayers(players?.self ?? null, players?.opponent ?? null, players?.panel ?? null);
	}

	function isRelevant(record) {
		const target = record.target.nodeType === Node.ELEMENT_NODE
			? record.target : record.target.parentElement;
		if (target?.closest(`${navigation}, ${account}`)) return true;
		if (target?.closest(usernameSelector)) return true;
		if (record.type === "attributes") {
			if (record.attributeName === "id") {
				return target.matches(roots) || watchedRoots.includes(target);
			}
			if (record.attributeName === marker)
				return markedPanels.has(target) && !target.hasAttribute(marker);
			return record.attributeName === "href" ||
				record.attributeName === "data-username" ||
				record.attributeName === "data-cy" ||
				record.attributeName === "data-test-element" ||
				(record.attributeName === "class" &&
					(target?.id === "sb" ||
						/\b(?:cc-user-username-component|user-tagline-username)\b/.test(record.oldValue || "")));
		}
		if (record.type !== "childList") return false;

		return [...record.addedNodes, ...record.removedNodes].some((node) =>
			node.nodeType === Node.ELEMENT_NODE &&
			(node.matches(discoverySelector) || node.querySelector(discoverySelector)),
		);
	}

	window.__CM.hideOpponent = {
		rememberSpoofedName(element, replacement) {
			// The independent display-name feature runs before settings load.
			const previous = spoofedNames.get(element);
			const original = previous?.replacement === element.textContent
				? previous.original : element.textContent;
			spoofedNames.set(element, { original, replacement });
		},
		recordChatCopy(source, copy) {
			const name = playerUsername(source);
			const previous = copiedPlayers.get(copy);
			if (previous?.source === source && previous.name === name) return false;
			copiedPlayers.set(copy, { source, name });
			return true;
		},
		setEnabled(value) {
			if (enabled === value) return;
			enabled = value;
			document.body.classList.toggle("martin-hide-opponent", enabled);
			if (enabled) {
				observer = new MutationObserver((records) => {
					if (records.some(isRelevant)) sync();
				});
				sync();
			} else {
				observer.disconnect();
				observer = null;
				watchedRoots = null;
				updateMarkers(new Set());
				updatePlayers(null, null, null);
			}
		},
		getPlayerUsername(role) {
			if (!enabled) return readPlayers()?.[role] ?? null;
			return role === "self" ? selfUsername : opponentUsername;
		},
		getOpponentPanel() {
			return enabled ? opponentPanel : readPlayers()?.panel ?? null;
		},
		sync,
	};

	let receivedStorageChange = false;
	chrome.storage.onChanged.addListener((changes, area) => {
		if (area !== "sync" || !changes.hideOpponent) return;
		receivedStorageChange = true;
		window.__CM.hideOpponent.setEnabled(Boolean(changes.hideOpponent.newValue));
	});
	chrome.storage.sync.get("hideOpponent", (settings) => {
		if (!receivedStorageChange) {
			window.__CM.hideOpponent.setEnabled(Boolean(settings.hideOpponent));
		}
	});
	window.__CM.onHrefChange(sync);
})();
