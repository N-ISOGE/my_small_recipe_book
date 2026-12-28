import type { MdastPluginDefinition } from "satteri";
import { h } from "../utils/remark";

const DIRECTIVE_NAME = "github";
const GITHUB_PREFIX = "https://github.com/";
const GITHUB_USERNAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const GITHUB_REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;

type ParsedGithubTarget =
	| { kind: "user"; target: string; owner: string }
	| { kind: "repo"; target: string; owner: string; repo: string };

export function parseGithubTarget(rawTarget: string): ParsedGithubTarget | null {
	let normalized = rawTarget.startsWith(GITHUB_PREFIX)
		? rawTarget.slice(GITHUB_PREFIX.length)
		: rawTarget;
	normalized = normalized.endsWith("/") ? normalized.slice(0, -1) : normalized;

	const parts = normalized.split("/");
	if (parts.length === 1) {
		const [owner] = parts;
		if (!owner || !GITHUB_USERNAME_RE.test(owner)) return null;
		return { kind: "user", target: owner, owner };
	}

	if (parts.length === 2) {
		const [owner, repo] = parts;
		if (
			!owner ||
			!repo ||
			!GITHUB_USERNAME_RE.test(owner) ||
			!GITHUB_REPO_RE.test(repo) ||
			repo === "." ||
			repo === ".."
		) {
			return null;
		}
		return { kind: "repo", target: `${owner}/${repo}`, owner, repo };
	}

	return null;
}

export function satteriGithubCardPlugin(): MdastPluginDefinition {
	return {
		name: "cactus-github-card",
		leafDirective(node) {
			if (node.name !== DIRECTIVE_NAME) return;

			const rawTarget = node.attributes?.repo ?? node.attributes?.user ?? null;
			if (!rawTarget) return; // Left as a directive; admonitions plugin restores it to text.

			const parsed = parseGithubTarget(rawTarget);
			if (!parsed) return; // Left as a directive; admonitions plugin restores it to text.

			const simpleUUID = `GC-${crypto.randomUUID()}`;
			const realUrl = `${GITHUB_PREFIX}${parsed.target}`;

			// If it's a repo link
			if (parsed.kind === "repo") {
				const hTitle = h("div", { class: "gh-title title" }, [
					h("span", { class: "gh-avatar" }),
					h("a", { class: "gh-text not-prose cactus-link", href: realUrl }, [
						{ type: "text", value: `${parsed.owner}/${parsed.repo}` },
					]),
					h("span", { class: "gh-icon" }),
				]);

				const hChips = h("div", { class: "gh-chips" }, [
					h("span", { class: "gh-stars" }, [{ type: "text", value: "00K" }]),
					h("span", { class: "gh-forks" }, [{ type: "text", value: "00K" }]),
					h("span", { class: "gh-license" }, [{ type: "text", value: "MIT" }]),
					h("span", { class: "gh-language" }, [{ type: "text", value: "" }]),
				]);

				const hDescription = h("div", { class: "gh-description" }, [
					{ type: "text", value: "Lorem ipsum dolor sit amet, consectetur adipiscing elit." },
				]);

				return h(
					"div",
					{
						id: simpleUUID,
						class: "github-card gh-loading",
						"data-github-target": parsed.target,
						"data-github-kind": parsed.kind,
					},
					[hTitle, hDescription, hChips],
				);
			}

			// If it's a user link
			return h(
				"div",
				{
					id: simpleUUID,
					class: "github-card gh-simple gh-loading",
					"data-github-target": parsed.target,
					"data-github-kind": parsed.kind,
				},
				[
					h("div", { class: "gh-title title" }, [
						h("span", { class: "gh-avatar" }),
						h("a", { class: "gh-text not-prose cactus-link", href: realUrl }, [
							{ type: "text", value: parsed.owner },
						]),
						h("span", { class: "gh-icon" }),
					]),
					h("div", { class: "gh-chips" }, [
						h("span", { class: "gh-followers" }, [{ type: "text", value: "00K" }]),
						h("span", { class: "gh-repositories" }, [{ type: "text", value: "00K" }]),
						h("span", { class: "gh-region" }, [{ type: "text", value: "" }]),
					]),
				],
			);
		},
	};
}
