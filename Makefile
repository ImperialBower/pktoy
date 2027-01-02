# Every game. Each is a crate in games/<game> and its pages in www/<game>.
GAMES := cycle kuhn leduc mental
BUILDS := $(GAMES:%=build-%)

# A browser test that goes missing fails here. Change a number only when you mean to.
TEST_COUNTS := site:40 cycle:39 kuhn:190 leduc-page:49 leduc-embedded:49 leduc-math:66 leduc-methods:35 leduc-walks:22 leduc-contract:2 mental:71

.PHONY: default help clean fmt build $(BUILDS) test test-count lint security-scan docs ayce
default: ayce

help:  ## self-documenting: every target with a purpose comment is printed here
	@grep -hE '^[a-zA-Z0-9_./-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  make %-16s %s\n", $$1, $$2}'

clean: ## remove build artifacts
	cargo clean
	rm -rf www/*/pkg playwright-report test-results
fmt: ## format all sources
	cargo fmt
build: $(BUILDS) ## build each game's release WebAssembly into www/<game>/pkg
$(BUILDS): build-%:
	wasm-pack build games/$* --release --target web --out-dir ../../www/$*/pkg
test: build node_modules/.package-lock.json ## run the Rust tests, then the browser tests
	cargo test --workspace
	$(MAKE) test-count
	npx playwright test
	rm -rf playwright-report
test-count: node_modules/.package-lock.json ## check that every browser test is still there
	@for want in $(TEST_COUNTS); do \
		project=$${want%:*}; \
		found=$$(npx playwright test --list --project=$$project | sed -n 's/^Total: \([0-9]*\) .*/\1/p'); \
		if [ "$$found" != "$${want#*:}" ]; then echo "$$project: found '$$found' tests, want $${want#*:}"; exit 1; fi; \
		echo "OK: $$project has $$found tests"; \
	done
lint: ## format check, clippy at pedantic, supply-chain policy, no threads in the browser build
	@# First, because a build brings an old Cargo.lock up to date without a word.
	@# CI must stop instead, and it runs lint before anything else.
	cargo metadata $(if $(CI),--locked) --format-version 1 >/dev/null
	cargo fmt --check
	cargo clippy --workspace --all-targets -- -D warnings
	cargo deny check
	@for game in $(GAMES); do \
		tree="$$(cargo tree -p pktoy-$$game -e normal --target wasm32-unknown-unknown)" || exit 1; \
		if echo "$$tree" | grep -q rayon; then echo "rayon is in the browser build of $$game"; exit 1; fi; \
	done
security-scan: ## secrets scan (betterleaks) + dependency vulnerability scan
	./bin/security-scan
docs: ## build docs, fail on warnings
	RUSTDOCFLAGS="-D warnings" cargo doc --workspace --no-deps
ayce: clean fmt build test lint security-scan docs ## all-you-can-eat: full pre-push sweep

.PHONY: serve test-ui install-playwright

serve: build ## build, then serve the site at http://localhost:8080/<game>/
	cd www && python3 ../tests/serve.py 8080 ""

test-ui: build node_modules/.package-lock.json ## open the Playwright window
	npx playwright test --ui

install-playwright: ## install the browser test tools (`make test` does this when needed)
	npm ci --no-audit --no-fund
	npx playwright install chromium

# npm writes this file last, so it is older than package-lock.json exactly
# when the installed tools are out of date.
node_modules/.package-lock.json: package-lock.json
	$(MAKE) install-playwright

.PHONY: look-baseline look-check
look-baseline: node_modules/.package-lock.json ## take a picture of every page as built now (kept out of git)
	LOOK=1 npx playwright test --project=look --update-snapshots=all
look-check: node_modules/.package-lock.json ## check that every page still looks like the baseline
	LOOK=1 npx playwright test --project=look

.PHONY: betterleaks
betterleaks: ## secrets scan (betterleaks); dated report under docs/betterleaks/
	./bin/secrets-scan

.PHONY: open
open: ## open the repo's website (its origin remote on GitHub) in the default browser
	@url=$$(git remote get-url origin | sed -E 's#^git@([^:]+):#https://\1/#; s#\.git$$##'); \
	echo "opening $$url"; \
	if command -v open >/dev/null 2>&1; then open "$$url"; else xdg-open "$$url"; fi
