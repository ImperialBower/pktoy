.PHONY: default help clean fmt build test lint security-scan docs ayce
default: ayce

help:  ## self-documenting: every target with a purpose comment is printed here
	@grep -hE '^[a-zA-Z0-9_./-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  make %-16s %s\n", $$1, $$2}'

clean: ## remove build artifacts
	cargo clean
	rm -rf www/pkg playwright-report test-results
fmt: ## format all sources
	cargo fmt
build: ## build the release WebAssembly into www/pkg
	wasm-pack build --release --target web --out-dir www/pkg
test: build node_modules/.package-lock.json ## run the Rust tests, then the browser tests
	cargo test
	npx playwright test
	rm -rf playwright-report
lint: ## format check, clippy at pedantic, supply-chain policy, no threads in the browser build
	cargo fmt --check
	cargo clippy --all-targets -- -D warnings
	cargo deny check
	@tree="$$(cargo tree -e normal --target wasm32-unknown-unknown)" || exit 1; \
	if echo "$$tree" | grep -q rayon; then echo "rayon is in the browser build"; exit 1; fi
security-scan: ## secrets scan (betterleaks) + dependency vulnerability scan
	./bin/security-scan
docs: ## build docs, fail on warnings
	RUSTDOCFLAGS="-D warnings" cargo doc --no-deps
ayce: clean fmt build test lint security-scan docs ## all-you-can-eat: full pre-push sweep

.PHONY: serve test-ui install-playwright

serve: build ## build, then serve the page at http://localhost:8080
	cd www && python3 -m http.server 8080

test-ui: build node_modules/.package-lock.json ## open the Playwright window
	npx playwright test --ui

install-playwright: ## install the browser test tools (`make test` does this when needed)
	npm ci --no-audit --no-fund
	npx playwright install chromium

# npm writes this file last, so it is older than package-lock.json exactly
# when the installed tools are out of date.
node_modules/.package-lock.json: package-lock.json
	$(MAKE) install-playwright

.PHONY: betterleaks
betterleaks: ## secrets scan (betterleaks); dated report under docs/betterleaks/
	./bin/secrets-scan

.PHONY: open
open: ## open the repo's website (its origin remote on GitHub) in the default browser
	@url=$$(git remote get-url origin | sed -E 's#^git@([^:]+):#https://\1/#; s#\.git$$##'); \
	echo "opening $$url"; \
	if command -v open >/dev/null 2>&1; then open "$$url"; else xdg-open "$$url"; fi
