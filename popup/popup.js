// ===== I18N STRINGS =====
const STRINGS = {
	vi: {

		tab_board: "Bàn cờ",
		tab_interface: "Giao diện",
		tab_effects: "Hiệu ứng",
		tab_tools: "Công cụ",
		tab_other: "Khác",
		section_gameplay: "GAMEPLAY",
		section_mechanics: "CƠ CHẾ BÀN CỜ",
		section_clock: "TÙY CHỈNH ĐỒNG HỒ",
		section_highlights: "HIỆU ỨNG NỔI BẬT",
		section_aesthetics: "THẨM MỸ & TRANG TRÍ",
		section_board_setup: "BÀN CỜ",
		section_pieces_setup: "QUÂN CỜ",
		section_identity: "ĐỊNH DANH",
		section_interface: "GIAO DIỆN CHUNG",
		section_cursor: "CON TRỎ TÙY CHỈNH",
		group_board_pieces: "BÀN CỜ & QUÂN CỜ",
		group_clock: "ĐỒNG HỒ",
		group_interface: "GIAO DIỆN",
		group_highlights: "NỔI BẬT & CẢNH BÁO",
		group_custom: "TÙY CHỈNH KHÁC",
		custom_cursor: "Bật con trỏ tùy chỉnh",
		custom_cursor_size: "Kích thước con trỏ",
		larger_clock: "Đồng hồ to hơn",
		custom_clock: "Đồng hồ tùy chỉnh trong trận",
		opponent_hud: "HUD thống kê đối thủ",
		mirror_board: "Bàn cờ gương",
		section_arrows: "MŨI TÊN GAMER",
		arrow_style: "Kiểu mũi tên",
		arrow_default: "Mặc định (Chess.com)",
		arrow_neo_neon: "Neo Neon (Tron)",
		arrow_cyber: "Cyber Hacker (Matrix)",
		arrow_fps: "FPS Crosshair (Valorant)",
		arrow_aero: "Aero Dark",
		arrow_gold: "Modern Gold",
		section_visual: "GIAO DIỆN",
		prestige_title: "Danh hiệu giả",
		title_none: "Không",
		hide_opponent: "Ẩn đối thủ (Tập trung)",
		last_move: "Làm nổi nước đi cuối",
		check_alert: "Cảnh báo vua bị chiếu",
		move_history: "Lịch sử nước đi tùy chỉnh",
		piece_size: "Kích thước quân cờ",
		size_default: "Mặc định",
		section_distraction: "CHẾ ĐỘ TẬP TRUNG",
		clean_ui: "Giao diện gọn gàng",
		hide_msg: "Tin nhắn",
		section_appearance: "GIAO DIỆN BÀN CỜ",
		board_theme: "Chủ đề bàn cờ",
		board_default: "Mặc định (Chess.com)",
		board_wood: "Gỗ cao cấp",
		piece_set: "Bộ quân cờ",
		piece_default: "Mặc định",
		piece_shadow: "Hiệu ứng đổ bóng",
		piece_neo: "Neo Custom",
		support_btn: "☕ Ủng hộ",
		support_title: "☕ Ủng hộ Developer",
		support_sub:
			"Cảm ơn bạn đã dùng MartinChessVN!\nMọi sự ủng hộ đều có ý nghĩa 🙏",
		support_close: "Đóng",
		chat_translate: "Dịch chat tự động",
		chat_lang: "Ngôn ngữ của bạn",
		board_coordinates: "Viền tọa độ bàn cờ",
		square_coordinates: "Tọa độ ô vuông",
		glow_effect: "Hiệu ứng sáng gương",
		legal_capture: "Hiện ô bắt quân có thể",
	},
	en: {

		tab_board: "Board",
		tab_interface: "Interface",
		tab_effects: "Effects",
		tab_tools: "Tools",
		tab_other: "Other",
		section_gameplay: "GAMEPLAY",
		section_mechanics: "BOARD MECHANICS",
		section_clock: "CLOCK TWEAKS",
		section_highlights: "HIGHLIGHTS",
		section_aesthetics: "AESTHETICS",
		section_board_setup: "BOARD SETUP",
		section_pieces_setup: "PIECES SETUP",
		section_identity: "CUSTOM IDENTITY",
		section_interface: "INTERFACE",
		section_cursor: "CUSTOM CURSOR",
		group_board_pieces: "BOARD & PIECES",
		group_clock: "CLOCK",
		group_interface: "INTERFACE",
		group_highlights: "HIGHLIGHTS & ALERTS",
		group_custom: "CUSTOM & OTHER",
		custom_cursor: "Enable custom cursor",
		custom_cursor_size: "Cursor size",
		larger_clock: "Larger Clock",
		custom_clock: "Custom in-game clock",
		opponent_hud: "Opponent Insights HUD",
		mirror_board: "Mirror Board",
		section_arrows: "GAMER ARROWS",
		arrow_style: "Arrow Style",
		arrow_default: "Chess.com Default",
		arrow_neo_neon: "Neo Neon (Tron)",
		arrow_cyber: "Cyber Hacker (Matrix)",
		arrow_fps: "FPS Crosshair (Valorant)",
		arrow_aero: "Aero Dark",
		arrow_gold: "Modern Gold",
		section_visual: "VISUAL STYLE",
		prestige_title: "Prestige Title",
		title_none: "None",
		hide_opponent: "Hide Opponent (Focus)",
		last_move: "Last Move Highlight",
		check_alert: "King in Check Alert",
		move_history: "Custom Move History",
		piece_size: "Piece Size",
		size_default: "Default",
		section_distraction: "DISTRACTION FREE",
		clean_ui: "Clean UI Mode",
		hide_msg: "Messages",
		section_appearance: "APPEARANCE",
		board_theme: "Board Theme",
		board_default: "Default (Chess.com)",
		board_wood: "Premium Wood",
		piece_set: "Piece Set",
		piece_default: "Default",
		piece_shadow: "Shadow Effect",
		piece_neo: "Neo Custom",
		support_btn: "☕ Support",
		support_title: "☕ Support Developer",
		support_sub:
			"Thanks for using MartinChessVN!\nEvery bit of support means a lot 🙏",
		support_close: "Close",
		chat_translate: "Auto Translate Chat",
		chat_lang: "Your Language",
		board_coordinates: "Board Coordinates Border",
		square_coordinates: "Square Coordinates",
		glow_effect: "Glow/Shine Effect",
		legal_capture: "Legal Capture Highlights",
	},
};

// ===== APPLY LANGUAGE =====
let currentLang = "vi";

function applyLang(lang, shouldSave = true) {
	currentLang = lang;
	const strings = STRINGS[lang];

	document.querySelectorAll("[data-i18n]").forEach((el) => {
		const key = el.dataset.i18n;
		if (strings[key] !== undefined) {
			el.textContent = strings[key];
		}
	});

	document
		.getElementById("lang-vi")
		.classList.toggle("active", lang === "vi");
	document
		.getElementById("lang-en")
		.classList.toggle("active", lang === "en");

	if (shouldSave) {
		chrome.storage.sync.set({ uiLang: lang });
	}
}

// ===== MAIN =====
document.addEventListener("DOMContentLoaded", () => {
	// ===== CONTROLS MAP =====
	// key = element id, value = chrome.storage key
	const controls = {
		clockToggle: "largerClock",
		customClock: "customClock",
		hideOpponentToggle: "hideOpponent",
		cleanUI: "cleanUI",
		hideGameMessages: "hideGameMessages",
		opponentStats: "opponentStats",
		mirrorBoard: "mirrorBoard",
		lastMoveHighlight: "lastMoveHighlight",
		checkHighlight: "checkHighlight",
		moveHistory: "moveColors",
		chatTranslate: "chatTranslate",
		boardCoordinates: "boardCoordinates",
		squareCoordinates: "squareCoordinates",
		glowEffect: "glowEffect",
		customCursorToggle: "customCursor",
		legalCapture: "legalCapture",
	};

	const elements = {};
	Object.keys(controls).forEach((id) => {
		elements[id] = document.getElementById(id);
	});

	// ===== SELECT ELEMENTS =====
	const boardTheme = document.getElementById("boardTheme");
	const pieceSet = document.getElementById("pieceSet");
	const arrowStyle = document.getElementById("arrowStyle");
	const pieceScale = document.getElementById("pieceScale");
	const fakeTitle = document.getElementById("fakeTitle");
	const chatLang = document.getElementById("chatLang");
	const fakeUsernameInput = document.getElementById("fakeUsernameInput");
	const saveUsernameBtn = document.getElementById("saveUsernameBtn");
	const customCursorSize = document.getElementById("customCursorSize");
	const customCursorSizeValue = document.getElementById(
		"customCursorSizeValue",
	);

	const storageKeys = [
		...Object.values(controls),
		"boardTheme",
		"pieceSet",
		"arrowStyle",
		"pieceScale",
		"fakeTitle",
		"uiLang",
		"chatLang",
		"boardCoordinates",
		"fakeUsername",
		"customCursorSize",
	];

	chrome.storage.sync.remove(
		[
			"timePressure",
			"dotColor",
			"tacticalMap",
			"safeDrop",
			"moveThreatArrows",
			"pieceAnimation",
			"animKnight",
			"animCapture",
			"animTrail",
			"animCheck",
			"animPromote",
			"ghostPremove",
			"digitalClock",
		],
		() => {
			if (chrome.runtime.lastError) {
				console.warn(
					"[ChessModder] Could not remove obsolete feature settings:",
					chrome.runtime.lastError.message,
				);
			}
		},
	);

	function setCursorSizeValue() {
		if (!customCursorSize || !customCursorSizeValue) return;
		customCursorSizeValue.value = `${customCursorSize.value} px`;
	}

	function sendCursorSizeUpdate(size) {
		chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
			if (!tabs[0]?.id) return;
			const url = tabs[0].url || "";
			if (!url.includes("chess.com")) return;
			chrome.tabs.sendMessage(
				tabs[0].id,
				{ action: "updateSettings", customCursorSize: size },
				() => {
					if (chrome.runtime.lastError) return;
				},
			);
		});
	}

	// ===== LOAD SETTINGS =====
	let hideOpponentChanged = false;
	chrome.storage.sync.get(storageKeys, (data) => {
		Object.keys(controls).forEach((id) => {
			if (id === "hideOpponentToggle" && hideOpponentChanged) return;
			if (elements[id]) {
				elements[id].checked = data[controls[id]] || false;
			}
		});

		const savedBoardTheme = data.boardTheme || "default";
		boardTheme.value = Array.from(boardTheme.options).some(
			(option) => option.value === savedBoardTheme,
		)
			? savedBoardTheme
			: "default";
		if (savedBoardTheme !== boardTheme.value) {
			chrome.storage.sync.set({ boardTheme: boardTheme.value });
		}
		pieceSet.value = data.pieceSet || "default";
		if (arrowStyle) arrowStyle.value = data.arrowStyle || "default";
		if (pieceScale) pieceScale.value = data.pieceScale || 1.0;
		if (fakeTitle) fakeTitle.value = data.fakeTitle || "none";
		if (chatLang) chatLang.value = data.chatLang || "vi";
		if (customCursorSize) {
			const savedSize = Number(data.customCursorSize);
			customCursorSize.value = Number.isFinite(savedSize)
				? String(Math.min(64, Math.max(16, savedSize)))
				: "32";
			setCursorSizeValue();
		}
		if (data.fakeUsername && fakeUsernameInput)
			fakeUsernameInput.value = data.fakeUsername;

		applyLang(data.uiLang || "vi", false);
	});

	// ===== UPDATE SETTINGS =====
	function updateSettings(event) {
		if (event.target === elements.hideOpponentToggle) {
			hideOpponentChanged = true;
			chrome.storage.sync.set({ hideOpponent: event.target.checked });
			return;
		}
		const settings = {};

		Object.keys(controls).forEach((id) => {
			if (elements[id] && id !== "hideOpponentToggle") {
				settings[controls[id]] = elements[id].checked;
			}
		});

		settings.boardTheme = boardTheme.value;
		settings.pieceSet = pieceSet.value;
		settings.arrowStyle = arrowStyle?.value || "default";
		settings.pieceScale = parseFloat(pieceScale?.value || 1.0);
		settings.fakeTitle = fakeTitle?.value || "none";
		settings.chatLang = chatLang?.value || "vi";
		settings.customCursorSize = Number(customCursorSize?.value || 32);

		chrome.storage.sync.set(settings);

		chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
			if (!tabs[0]?.id) return;
			const url = tabs[0].url || "";
			if (!url.includes("chess.com")) return;
			chrome.tabs.sendMessage(
				tabs[0].id,
				{ action: "updateSettings", ...settings },
				() => {
					if (chrome.runtime.lastError) return;
				},
			);
		});
	}

	// ===== LISTENERS =====
	const allInteractiveElements = [
		...Object.values(elements),
		boardTheme,
		pieceSet,
		arrowStyle,
		pieceScale,
		fakeTitle,
		chatLang,
		customCursorSize,
	];
	allInteractiveElements.forEach((el) => {
		if (el) el.addEventListener("change", updateSettings);
	});
	customCursorSize?.addEventListener("input", () => {
		setCursorSizeValue();
		sendCursorSizeUpdate(Number(customCursorSize.value));
	});

	// ===== LANG BUTTONS =====
	document
		.getElementById("lang-vi")
		.addEventListener("click", () => applyLang("vi"));
	document
		.getElementById("lang-en")
		.addEventListener("click", () => applyLang("en"));

	// ===== SYNC TỪ BÊN NGOÀI =====
	chrome.storage.onChanged.addListener((changes, areaName) => {
		if (areaName === "sync" && changes.hideOpponent) {
			hideOpponentChanged = true;
			elements.hideOpponentToggle.checked = Boolean(changes.hideOpponent.newValue);
		}
		Object.keys(controls).forEach((id) => {
			if (id === "hideOpponentToggle") return;
			const key = controls[id];
			if (changes[key] !== undefined && elements[id]) {
				elements[id].checked = changes[key].newValue || false;
			}
		});

		if (changes.arrowStyle !== undefined && arrowStyle)
			arrowStyle.value = changes.arrowStyle.newValue || "default";
		if (changes.pieceScale !== undefined && pieceScale)
			pieceScale.value = changes.pieceScale.newValue || 1.0;
		if (changes.fakeTitle !== undefined && fakeTitle)
			fakeTitle.value = changes.fakeTitle.newValue || "none";
		if (changes.uiLang !== undefined)
			applyLang(changes.uiLang.newValue || "vi");
		if (changes.chatLang !== undefined && chatLang)
			chatLang.value = changes.chatLang.newValue || "vi";
		if (changes.customCursorSize !== undefined && customCursorSize) {
			customCursorSize.value = String(
				Math.min(
					64,
					Math.max(16, Number(changes.customCursorSize.newValue) || 32),
				),
			);
			setCursorSizeValue();
		}

	});

	// ===== SUPPORT MODAL =====
	document.getElementById("supportBtn").addEventListener("click", () => {
		document.getElementById("supportModal").classList.add("active");
	});
	document.getElementById("supportClose").addEventListener("click", () => {
		document.getElementById("supportModal").classList.remove("active");
	});
	document
		.getElementById("supportOverlay")
		.addEventListener("click", () => {
			document
				.getElementById("supportModal")
				.classList.remove("active");
		});
	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape") {
			document
				.getElementById("supportModal")
				.classList.remove("active");
		}
	});
	if (saveUsernameBtn) {
		saveUsernameBtn.addEventListener("click", () => {
			const newName = fakeUsernameInput.value.trim();

			chrome.storage.sync.set({ fakeUsername: newName }, () => {
				const originalText = saveUsernameBtn.textContent;
				saveUsernameBtn.textContent = "✅ Saved!";
				saveUsernameBtn.style.backgroundColor =
					"var(--accent-pressed)";

				setTimeout(() => {
					saveUsernameBtn.textContent = originalText;
					saveUsernameBtn.style.backgroundColor = "";
				}, 1500);

				// gửi tin nhán trực tiếp
				chrome.tabs.query(
					{ active: true, currentWindow: true },
					(tabs) => {
						if (tabs[0]?.id) {
							chrome.tabs.sendMessage(tabs[0].id, {
								action: "updateSettings",
								fakeUsername: newName,
							});
						}
					},
				);
			});
		});
	}
	// ===== BIND ENTER KEY TO SAVE =====
	if (fakeUsernameInput) {
		fakeUsernameInput.addEventListener("keydown", (event) => {
			if (event.key === "Enter") {
				event.preventDefault();
				saveUsernameBtn.click();
			}
		});
	}
});
