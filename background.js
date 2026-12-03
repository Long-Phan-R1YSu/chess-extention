"use strict";

const CACHE_PREFIX = "chessModderOpponentIntel:v1:";
const DEFAULT_CACHE_MS = 12 * 60 * 60 * 1000;
const MAX_CACHE_MS = 12 * 60 * 60 * 1000;
const PROFILE_CACHE_MS = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;
const FAILURE_COOLDOWN_MS = 5 * 60 * 1000;
const RATE_LIMIT_COOLDOWN_MS = 60 * 60 * 1000;
const NOT_FOUND_COOLDOWN_MS = 30 * 60 * 1000;
const inFlightRequests = new Map();
const failureCooldowns = new Map();
let requestQueue = Promise.resolve();

function isObject(value) {
	return (
		value !== null && typeof value === "object" && !Array.isArray(value)
	);
}

function isValidResponse(kind, value) {
	return (
		isObject(value) &&
		(kind === "stats" ||
			(typeof value.username === "string" &&
				value.username.length > 0))
	);
}

function getCacheKey(username, kind) {
	return `${CACHE_PREFIX}${username}:${kind}`;
}

async function readCache(key) {
	const stored = await chrome.storage.local.get(key);
	const kind = key.endsWith(":stats") ? "stats" : "profile";
	return isObject(stored[key]) && isValidResponse(kind, stored[key].data)
		? stored[key]
		: null;
}

function getMaxAge(cacheControl, kind) {
	const defaultMaxAge =
		kind === "profile" ? PROFILE_CACHE_MS : DEFAULT_CACHE_MS;
	const maxAgeLimit = kind === "profile" ? PROFILE_CACHE_MS : MAX_CACHE_MS;
	if (!cacheControl) return defaultMaxAge;
	if (/\bno-cache\b/i.test(cacheControl)) return 0;
	const match = cacheControl.match(/\bmax-age\s*=\s*"?(\d+)"?/i);
	if (!match) return defaultMaxAge;
	return Math.min(Number(match[1]) * 1000, maxAgeLimit);
}

function makeResult(status, data, metadata = {}) {
	return { status, data, ...metadata };
}

function apiError(status, message) {
	const error = new Error(message);
	error.status = status;
	return error;
}

async function fetchEndpoint(username, kind, path) {
	const key = getCacheKey(username, kind);
	const cached = await readCache(key);
	const now = Date.now();

	if (cached && cached.expiresAt > now) {
		return makeResult("loaded", cached.data, {
			fetchedAt: cached.fetchedAt,
			cached: true,
		});
	}

	const headers = { Accept: "application/json" };

	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
	try {
		const response = await fetch(
			`https://api.chess.com/pub/player/${encodeURIComponent(username)}${path}?_=${Date.now()}`,
			{ headers, signal: controller.signal, cache: "no-cache" },
		);

		if (response.status === 304) {
			if (!cached) {
				throw apiError(
					"invalid_response",
					"Chess.com returned 304 without a cached response.",
				);
			}
			const refreshedAt = Date.now();
			const cacheControl =
				response.headers.get("Cache-Control") || "";
			const maxAge = getMaxAge(cacheControl, kind);
			const refreshed = {
				...cached,
				etag: response.headers.get("ETag") || cached.etag,
				lastModified:
					response.headers.get("Last-Modified") ||
					cached.lastModified,
				fetchedAt: refreshedAt,
				expiresAt: refreshedAt + maxAge,
			};
			if (/\bno-store\b/i.test(cacheControl)) {
				await chrome.storage.local.remove(key);
			} else {
				await chrome.storage.local.set({ [key]: refreshed });
			}
			return makeResult("loaded", cached.data, {
				fetchedAt: refreshedAt,
				cached: true,
			});
		}

		if (response.status === 404 || response.status === 410) {
			return makeResult("not_found", null);
		}
		if (response.status === 429) {
			if (cached) {
				return makeResult("cached", cached.data, {
					fetchedAt: cached.fetchedAt,
					cached: true,
					message: "Chess.com rate limited this revalidation.",
				});
			}
			return makeResult("rate_limited", null);
		}
		if (!response.ok) {
			throw apiError(
				"http_error",
				`Chess.com API returned HTTP ${response.status}.`,
			);
		}

		let data;
		try {
			data = await response.json();
		} catch {
			throw apiError(
				"invalid_response",
				"Chess.com returned malformed JSON.",
			);
		}
		if (!isValidResponse(kind, data)) {
			throw apiError(
				"invalid_response",
				`Chess.com returned an invalid ${kind} response.`,
			);
		}
		if (
			kind === "profile" &&
			data.username.toLowerCase() !== username.toLowerCase()
		) {
			throw apiError(
				"invalid_response",
				"Chess.com returned a profile for a different username.",
			);
		}

		const fetchedAt = Date.now();
		const cacheControl = response.headers.get("Cache-Control") || "";
		if (/\bno-store\b/i.test(cacheControl)) {
			await chrome.storage.local.remove(key);
		} else {
			await chrome.storage.local.set({
				[key]: {
					data,
					etag: response.headers.get("ETag"),
					lastModified:
						response.headers.get("Last-Modified"),
					fetchedAt,
					expiresAt:
						fetchedAt + getMaxAge(cacheControl, kind),
				},
			});
		}
		return makeResult("loaded", data, { fetchedAt, cached: false });
	} catch (error) {
		if (cached) {
			return makeResult("cached", cached.data, {
				fetchedAt: cached.fetchedAt,
				cached: true,
				message:
					error.name === "AbortError"
						? "Request timed out."
						: error.message,
			});
		}
		return makeResult(error.status || "network_error", null, {
			message: error.message,
		});
	} finally {
		clearTimeout(timeout);
	}
}

function queueEndpointRequest(username, kind, path) {
	const request = requestQueue.then(() =>
		fetchEndpoint(username, kind, path),
	);
	requestQueue = request.catch(() => {});
	return request;
}

function getFailureCooldownMs(response) {
	const results = [response.profile, response.stats];
	if (results.some((result) => result?.status === "not_found"))
		return NOT_FOUND_COOLDOWN_MS;
	if (
		results.some(
			(result) =>
				result?.status === "rate_limited" ||
				/rate limited/i.test(result?.message || ""),
		)
	) {
		return RATE_LIMIT_COOLDOWN_MS;
	}
	if (
		results.some(
			(result) =>
				[
					"http_error",
					"invalid_response",
					"network_error",
				].includes(result?.status) || Boolean(result?.message),
		)
	) {
		return FAILURE_COOLDOWN_MS;
	}
	return 0;
}

async function loadOpponentData(username) {
	const profile = await queueEndpointRequest(username, "profile", "");
	let stats;
	if (profile.status === "not_found") {
		stats = makeResult("not_found", null);
	} else if (
		profile.status === "rate_limited" ||
		profile.message?.includes("rate limited")
	) {
		const cached = await readCache(getCacheKey(username, "stats"));
		stats = cached
			? makeResult("cached", cached.data, {
					fetchedAt: cached.fetchedAt,
					cached: true,
					message: "Statistics were not revalidated after a rate limit.",
				})
			: makeResult("rate_limited", null);
	} else {
		stats = await queueEndpointRequest(username, "stats", "/stats");
	}

	let status = "loaded";
	if (profile.status === "not_found") {
		status = "not_found";
	} else if (!profile.data && !stats.data) {
		status =
			profile.status === "rate_limited" ||
			stats.status === "rate_limited"
				? "rate_limited"
				: profile.status === "invalid_response" ||
					  stats.status === "invalid_response"
					? "invalid_response"
					: profile.status === "http_error" ||
						  stats.status === "http_error"
						? "http_error"
						: "network_error";
	} else if (!profile.data || !stats.data) {
		status = "partial";
	}

	return {
		username,
		profile,
		stats,
		status,
		cached: profile.cached || stats.cached,
	};
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
	if (request?.action !== "getOpponentIntelligence") return;

	if (!/^https:\/\/(?:www\.)?chess\.com(?:\/|$)/i.test(sender.url || "")) {
		sendResponse({ status: "error", message: "Unsupported page." });
		return;
	}

	const username =
		typeof request.username === "string" ? request.username.trim() : "";
	if (!/^[a-z0-9_-]{1,30}$/i.test(username)) {
		sendResponse({
			status: "error",
			message: "Invalid player username.",
		});
		return;
	}

	const normalizedUsername = username.toLowerCase();
	const cooldown = failureCooldowns.get(normalizedUsername);
	if (cooldown?.expiresAt > Date.now()) {
		sendResponse(cooldown.response);
		return;
	}
	if (cooldown) failureCooldowns.delete(normalizedUsername);

	let pending = inFlightRequests.get(normalizedUsername);
	if (!pending) {
		pending = loadOpponentData(normalizedUsername)
			.then((response) => {
				const cooldownMs = getFailureCooldownMs(response);
				if (cooldownMs) {
					failureCooldowns.set(normalizedUsername, {
						expiresAt: Date.now() + cooldownMs,
						response,
					});
				}
				return response;
			})
			.finally(() => {
				inFlightRequests.delete(normalizedUsername);
			});
		inFlightRequests.set(normalizedUsername, pending);
	}
	pending.then(sendResponse).catch((error) => {
		console.error("[ChessModder] Opponent API request failed:", error);
		sendResponse({ status: "network_error", message: error.message });
	});
	return true;
});
