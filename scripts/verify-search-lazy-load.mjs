import fs from "node:fs";
import path from "node:path";

const distDir = path.resolve("dist");
const astroDir = path.join(distDir, "_astro");

const failures = [];

function walkHtmlFiles(dir) {
	const results = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...walkHtmlFiles(fullPath));
		} else if (entry.isFile() && entry.name.endsWith(".html")) {
			results.push(fullPath);
		}
	}
	return results;
}

if (!fs.existsSync(astroDir)) {
	console.error("Build verification failed: dist/_astro directory does not exist.");
	process.exit(1);
}

const astroFiles = fs.readdirSync(astroDir);

// 1. Verify Base.*.css excludes @layer pagefind and meets size budget
const baseCssFiles = astroFiles.filter((file) => /^Base\.[^.]+\.css$/.test(file));
if (baseCssFiles.length === 0) {
	failures.push("Expected dist/_astro/Base.*.css to exist, but none was found.");
} else {
	for (const file of baseCssFiles) {
		const cssPath = path.join(astroDir, file);
		const cssContent = fs.readFileSync(cssPath, "utf8");
		const rawBytes = Buffer.byteLength(cssContent, "utf8");
		if (/@layer\s+pagefind\s*\{/.test(cssContent)) {
			failures.push(`dist/_astro/${file} contains a @layer pagefind rules block.`);
		}
		if (rawBytes > 75_000) {
			failures.push(
				`dist/_astro/${file} is ${rawBytes} bytes raw (expected <= 75,000 bytes without Pagefind UI CSS).`,
			);
		}
	}
}

// 2. Verify no HTML file eagerly references component-ui or Pagefind UI CSS
const htmlFiles = walkHtmlFiles(distDir);
if (htmlFiles.length === 0) {
	failures.push("Expected built HTML files in dist/, but none were found.");
}

for (const htmlFile of htmlFiles) {
	const html = fs.readFileSync(htmlFile, "utf8");
	const relPath = path.relative(distDir, htmlFile);
	if (/component-ui/i.test(html)) {
		failures.push(`${relPath} eagerly references component-ui.`);
	}
	if (/pagefind-component-ui\.css/i.test(html)) {
		failures.push(`${relPath} eagerly references pagefind-component-ui.css.`);
	}
	if (/search-modal\.[^"']+\.css/i.test(html)) {
		failures.push(`${relPath} eagerly links search-modal CSS.`);
	}
}

// 3. Verify Search client script does not schedule idle loading via requestIdleCallback
const searchJsFiles = astroFiles.filter((file) => /^Search\.astro.*\.js$/.test(file));
if (searchJsFiles.length === 0) {
	failures.push("Expected dist/_astro/Search.astro*.js to exist, but none was found.");
} else {
	for (const file of searchJsFiles) {
		const jsContent = fs.readFileSync(path.join(astroDir, file), "utf8");
		if (jsContent.includes("requestIdleCallback")) {
			failures.push(
				`dist/_astro/${file} contains requestIdleCallback (idle preloading should be removed).`,
			);
		}
	}
}

// 4. Verify Pagefind index was generated
const pagefindJsPath = path.join(distDir, "pagefind", "pagefind.js");
if (!fs.existsSync(pagefindJsPath)) {
	failures.push("Expected dist/pagefind/pagefind.js to exist after postbuild.");
}

if (failures.length > 0) {
	console.error("Search lazy-load verification failed:");
	for (const failure of failures) {
		console.error(`  - ${failure}`);
	}
	process.exit(1);
}

console.log(
	`Search lazy-load verification passed (${htmlFiles.length} HTML files, ${baseCssFiles.join(", ")}).`,
);
