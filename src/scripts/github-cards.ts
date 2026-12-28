interface GithubRepoResponse {
	description?: string | null;
	language?: string | null;
	forks?: number;
	stargazers_count?: number;
	owner?: { avatar_url?: string };
	license?: { spdx_id?: string | null } | null;
}

interface GithubUserResponse {
	avatar_url?: string;
	followers?: number;
	public_repos?: number;
	location?: string | null;
}

const compactNumberFormatter = new Intl.NumberFormat(undefined, {
	notation: "compact",
	maximumFractionDigits: 1,
});

function formatCount(value: number | undefined): string {
	return compactNumberFormatter.format(value ?? 0).replaceAll("\u202f", "");
}

function setSafeAvatar(card: HTMLElement, avatarUrl: string | undefined): void {
	if (!avatarUrl) return;
	try {
		const parsed = new URL(avatarUrl);
		if (parsed.protocol !== "https:") return;
		const avatarEl = card.querySelector<HTMLElement>(".gh-avatar");
		if (avatarEl) {
			avatarEl.style.backgroundImage = `url("${parsed.href}")`;
		}
	} catch {
		// Ignore invalid avatar URLs
	}
}

function buildApiUrl(kind: string, target: string): string | null {
	if (kind === "repo") {
		const parts = target.split("/");
		if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
		return `https://api.github.com/repos/${encodeURIComponent(parts[0])}/${encodeURIComponent(parts[1])}`;
	}
	if (kind === "user") {
		if (!target || target.includes("/")) return null;
		return `https://api.github.com/users/${encodeURIComponent(target)}`;
	}
	return null;
}

async function hydrateGithubCard(card: HTMLElement): Promise<void> {
	const target = card.dataset.githubTarget;
	const kind = card.dataset.githubKind;
	if (!target || !kind || card.dataset.githubLoaded === "true") return;

	const apiUrl = buildApiUrl(kind, target);
	if (!apiUrl) {
		card.classList.remove("gh-loading");
		card.classList.add("gh-error");
		return;
	}

	card.dataset.githubLoaded = "true";

	try {
		const response = await fetch(apiUrl, { referrerPolicy: "no-referrer" });
		if (!response.ok) {
			throw new Error(`GitHub API responded with status ${response.status}`);
		}

		if (kind === "repo") {
			const data = (await response.json()) as GithubRepoResponse;
			card.classList.remove("gh-loading");

			const descEl = card.querySelector<HTMLElement>(".gh-description");
			if (descEl) {
				if (data.description) {
					descEl.innerText = data.description.replace(/:[a-zA-Z0-9_]+:/g, "");
				} else {
					descEl.style.display = "none";
				}
			}

			const langEl = card.querySelector<HTMLElement>(".gh-language");
			if (langEl && data.language) {
				langEl.innerText = data.language;
			}

			const forksEl = card.querySelector<HTMLElement>(".gh-forks");
			if (forksEl) {
				forksEl.innerText = formatCount(data.forks);
			}

			const starsEl = card.querySelector<HTMLElement>(".gh-stars");
			if (starsEl) {
				starsEl.innerText = formatCount(data.stargazers_count);
			}

			setSafeAvatar(card, data.owner?.avatar_url);

			const licenseEl = card.querySelector<HTMLElement>(".gh-license");
			if (licenseEl) {
				if (data.license?.spdx_id) {
					licenseEl.innerText = data.license.spdx_id;
				} else {
					licenseEl.style.display = "none";
				}
			}
			return;
		}

		const data = (await response.json()) as GithubUserResponse;
		card.classList.remove("gh-loading");
		setSafeAvatar(card, data.avatar_url);

		const followersEl = card.querySelector<HTMLElement>(".gh-followers");
		if (followersEl) {
			followersEl.innerText = formatCount(data.followers);
		}

		const reposEl = card.querySelector<HTMLElement>(".gh-repositories");
		if (reposEl) {
			reposEl.innerText = formatCount(data.public_repos);
		}

		const regionEl = card.querySelector<HTMLElement>(".gh-region");
		if (regionEl && data.location) {
			regionEl.innerText = data.location;
		}
	} catch (err) {
		card.classList.remove("gh-loading");
		card.classList.add("gh-error");
		console.warn(`[GITHUB-CARD] Error loading card for ${target} | ${card.id}.`, err);
	}
}

export function initGithubCards(): void {
	const cards = document.querySelectorAll<HTMLElement>(
		".github-card[data-github-target][data-github-kind]",
	);
	for (const card of cards) {
		void hydrateGithubCard(card);
	}
}

initGithubCards();
