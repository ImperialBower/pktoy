.DEFAULT_GOAL := help
.PHONY: help build build-release serve lint test-rust check-deps install-playwright test-count test test-ui ayce clean

help: ## Show this list
	@grep -hE '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-20s %s\n", $$1, $$2}'

build: ## Build the WebAssembly into www/pkg (needs wasm-pack)
	wasm-pack build --target web --out-dir www/pkg

build-release: ## Build the small, fast WebAssembly that goes live
	wasm-pack build --release --target web --out-dir www/pkg

serve: build ## Build, then serve the page at http://localhost:8080
	@echo "Serving at http://localhost:8080"
	cd www && python3 -m http.server 8080

lint: ## Check format and clippy, warnings denied
	cargo fmt --check
	cargo clippy --all-targets -- -D warnings

test-rust: ## Run the Rust tests (no browser)
	cargo test

check-deps: ## Fail if rayon (threads) gets into the browser build
	@tree="$$(cargo tree -e normal --target wasm32-unknown-unknown)" || exit 1; \
	if echo "$$tree" | grep -q rayon; then echo "rayon is in the browser build"; exit 1; fi; \
	echo "OK: no rayon"

install-playwright: ## Install the browser test tools (once, after cloning)
	npm install
	npx playwright install chromium

# A test that goes missing fails here. Change a number only when you mean to.
TEST_COUNTS := page:48 embedded:48 math:66 contract:2

test-count: ## Check that every browser test is still there
	@for want in $(TEST_COUNTS); do \
		project=$${want%:*}; \
		found=$$(npx playwright test --list --project=$$project | sed -n 's/^Total: \([0-9]*\) .*/\1/p'); \
		if [ "$$found" != "$${want#*:}" ]; then echo "$$project: found '$$found' tests, want $${want#*:}"; exit 1; fi; \
		echo "OK: $$project has $$found tests"; \
	done

test: build ## Build, then run the browser tests
	npx playwright test

test-ui: build ## Open the Playwright window
	npx playwright test --ui

# All You Can Eat: every check that CI runs, quickest first. Run it before you push.
ayce: lint test-rust check-deps test-count test ## Run every check: lint, Rust tests, deps, browser tests

clean: ## Delete build output
	cargo clean
	rm -rf www/pkg
