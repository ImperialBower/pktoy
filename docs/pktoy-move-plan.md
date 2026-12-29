# One pktoy Repository Implementation Plan

- **Written:** 28 December 2026
- **Read against:** pktoy-cycle `f9faf86` (0.1.0), pktoy-kuhn `ca18251` (0.4.1), pktoy-leduc `cf603e2` (0.3.0), pkcore `29798db0`, bower `b8f1c5d`, bowery `336d618`
- **State:** In progress since 28 December 2026. Moved here from pkdocs `specs/` the same day

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move pktoy-cycle, pktoy-leduc and pktoy-kuhn into one new repository, `pktoy`, with one site, and lose no test, no history and no live address.

**Architecture:** A Cargo workspace with one `cdylib` crate for each game under `games/`. Each crate builds its own wasm into `www/<game>/pkg`. One Makefile, one Playwright config with a project for each game, one Pages workflow. Each game arrives in three commits: its history, a commit of moves only, and a commit that wires it in.

**Tech Stack:** Rust 1.100.1, wasm-pack 0.15.2, pkcore 0.27.1, Playwright ^1.66.1 on Node 24, GitHub Actions and Pages, GNU Make.

**Spec:** [`concepts/pktoy-one-repo-concept.md`](https://github.com/ImperialBower/pkdocs/blob/main/concepts/pktoy-one-repo-concept.md). Read it first. § numbers below are its sections.

## Global Constraints

- **The owner runs git and GitHub.** A worker never runs a git command that changes state (`add`, `commit`, `mv`, `subtree`, `push`, `tag`) and never changes a GitHub setting. Each task ends with an **Owner runs** block. The worker stops there and waits. A worker moves files with plain `mv` and `rm`.
- The new checkout is `/Users/christoph/src/github.com/ImperialBower/pktoy`. `OLD` below is its parent folder.
- Crate names stay `pktoy-cycle`, `pktoy-kuhn`, `pktoy-leduc`. So `pktoy_<game>.js` and every `./pkg/` import stay as they are.
- Site paths are `/cycle/`, `/kuhn/`, `/leduc/`. `math.html` keeps its name.
- One version, in `[workspace.package]`. It is `0.5.0` when the cycle goes live, `0.6.0` when Leduc is in, `0.7.0` when Kuhn is in. A later change to a live page raises the patch number.
- One pkcore pin: `0.27.1`, `default-features = false`, `features = ["tabular"]`.
- Tasks 1, 3 and 4 change no page code except paths and links, and the lint fixes of Task 4. No lesson text changes in any task.
- No page changes its look (§ 10, call 9).
- A page asks for no wasm file but its own, and for nothing from a different origin.
- An old repository is frozen when its import starts (§ 10, call 8).
- Rust: every function is in an `impl` block. If a touched file has free functions, say so and offer to move them. Do not move them.
- Definition of done for each task in `pktoy`: `make ayce` passes.

## Review Focus

1. **An old lesson link with a hash** (`/pktoy-leduc/math.html#leaks`, `/pktoy-kuhn/math.html#mix=0.2`): the reader lands on the same lesson, hash kept. Test in Task 5, step 1.
2. **A page that loads a wasm file of a different game**, after a bad path edit: must fail. Test in Task 2, step 1 (`ownWasmOnly`).
3. **bower runs Leduc's lab specs against a lab at a different address** with `LAB_URL`: they still run. Test in Task 3, steps 9 and 10.
4. **Old release tags** (`v0.1.0` to `v0.4.1`) arrive with an import, and the release job then finds `v0.5.0` or an older tag in the way. Check in Task 1, step 3, and in Tasks 3 and 4 after the import.
5. **A reader who comes back to Leduc** with saved training and the `pkleduc-web:rules-seen` key: the rules panel stays closed and the training is offered. Test in Task 3, step 8.

---

## File structure of `pktoy`

```
Cargo.toml  Cargo.lock  clippy.toml  .rustfmt.toml  rust-toolchain.toml  deny.toml
Makefile  package.json  package-lock.json  playwright.config.ts  .tool-versions
README.md  BACKLOG.md  CLAUDE.md  .okf/  bin/  .github/workflows/{ci,pages,security}.yaml
games/<game>/Cargo.toml  games/<game>/src/
www/index.html                      the front page
www/<game>/                         that game's pages; pkg/ is built, not kept in git
www/shared/                         made in Task 7
tests/site/{pages.ts,site.spec.ts,redirects.spec.ts}
tests/<game>/                       that game's specs and helpers
tests/leduc/LAB.md  tests/leduc/host/embedded.html
redirects/<game>/{index.html,math.html}   the pages the old repositories serve
docs/EPIC-*.md  docs/<game>/        EPICs at the top; other docs under their game
docs/pktoy-move-plan.md             this file, after Task 1
```

Names that later tasks rely on:

- **Make:** `GAMES := cycle` (a game is added when it moves in); `build`, `build-<game>`, `test`, `test-count`, `lint`, `docs`, `serve`, `ayce`; `TEST_COUNTS := <project>:<count> …`.
- **Playwright projects:** `site`, `cycle`, `kuhn`, `leduc-page`, `leduc-embedded`, `leduc-math`, `leduc-contract`, and `look` (Task 7).
- **Test server:** `python3 tests/serve.py 8081` (Python's own server drops connections when many browsers start at once), started in the repository root, never reused. A project's `baseURL` is `http://localhost:8081/www/<game>/`; for `site` it is `http://localhost:8081/www/`.
- **In a spec:** a page address is relative and starts with `./` (`page.goto('./')`, `page.goto('./math.html#leaks')`). The version comes from `path.join(__dirname, '..', '..', 'Cargo.toml')`.
- **`tests/site/pages.ts`:** `PAGES: string[]`, `GAMES: { name: string; href: string }[]`, `MOVED: string[]`.

---

### Task 1: The repository, with the cycle in it

**Files:**
- Create: `Cargo.toml` (workspace), `clippy.toml`
- Move: everything under `import/cycle/` (map below)
- Modify: `games/cycle/Cargo.toml`, `Makefile`, `playwright.config.ts`, `package.json`, `.gitignore`, `tests/cycle/*.ts`, `www/cycle/*.html`, `README.md`, `CLAUDE.md`, `.okf/`

**Interfaces:**
- Produces: the Make targets, the test server, the `cycle` project and the spec rules named above.

- [ ] **Step 1: Check that the three old checkouts are clean and pushed**

Run in each of `OLD/pktoy-kuhn`, `OLD/pktoy-leduc`: `git status --short && git log origin/main..HEAD --oneline`
Expected: no output. Today pktoy-leduc prints `?? BACKLOG.md` and `?? docs/TECHNICAL_DEBT.md`. The owner commits and pushes those two files first. An import brings only what is pushed.

- [ ] **Step 2: Owner runs — make the repository and import the cycle**

```bash
cd /Users/christoph/src/github.com/ImperialBower
gh repo create ImperialBower/pktoy --public --clone --description "Toy games that teach the math behind poker solvers"
cd pktoy
git commit --allow-empty -m "Start pktoy"
git subtree add --prefix=import/cycle https://github.com/ImperialBower/pktoy-cycle.git main
```

pktoy-cycle is frozen from now on.

- [ ] **Step 3: Check the import**

Run: `git tag; git log --oneline | wc -l; ls import/cycle`
Expected: `git tag` prints nothing. The log has the cycle's commits. `import/cycle` is the old repository.

- [ ] **Step 4: Run the old gate in place, as the baseline**

Run: `cd import/cycle && make ayce && npx playwright test --list | tail -1`
Expected: PASS. Write down the `Total: N tests` number. It is the cycle's count.
Then remove what the run made: `rm -rf import/cycle/{target,node_modules,www/pkg,playwright-report,test-results}`

- [ ] **Step 5: Move the files. Change no file.**

| From `import/cycle/` | To |
|---|---|
| `src/` | `games/cycle/src/` |
| `Cargo.toml` | `games/cycle/Cargo.toml` |
| `www/*` | `www/cycle/` |
| `tests/*` | `tests/cycle/` |
| `docs/EPIC-160_The_Three_Card_Cycle.md` | `docs/` |
| `docs/page.md` | `docs/cycle/page.md` |
| `docs/betterleaks/` | `docs/betterleaks/` |
| every other file and folder, hidden ones too | the repository root |

`import/` must be gone at the end.

- [ ] **Step 6: Owner runs — the moves-only commit**

```bash
git add -A && git commit -m "Move the cycle into place (moves only)"
```

Then check: `git diff -M --name-status HEAD~1 HEAD | grep -v '^R100'`
Expected: no output.

- [ ] **Step 7: Write the workspace `Cargo.toml` and `clippy.toml`**

```toml
[workspace]
resolver = "3"
members = ["games/cycle"]

[workspace.package]
version = "0.5.0"
edition = "2024"
rust-version = "1.100.1"
license = "MIT OR Apache-2.0"
repository = "https://github.com/ImperialBower/pktoy"
publish = false

[workspace.dependencies]
pkcore = { version = "0.27.1", default-features = false, features = ["tabular"] }
serde = { version = "1.0.230", features = ["derive"] }
serde_json = "1.0.157"
wasm-bindgen = "0.2.131"

[workspace.lints.clippy]
all = { level = "warn", priority = -1 }
pedantic = { level = "warn", priority = -1 }
unwrap_used = "deny"
expect_used = "deny"
panic = "deny"

# Smaller to download, and still fast: a solver runs in each module, so
# opt-level stays at the release default.
[profile.release]
lto = true
codegen-units = 1
```

`clippy.toml` is pktoy-leduc's three lines: `allow-unwrap-in-tests`, `allow-expect-in-tests`, `allow-panic-in-tests`, each `= true`.

In `games/cycle/Cargo.toml`: `version`, `edition`, `rust-version`, `license`, `repository` and `publish` become `<key>.workspace = true`; each dependency becomes `<name> = { workspace = true }`; `[lints.clippy]` becomes `[lints] workspace = true`; `[profile.release]` is removed. `name`, `description` and `[lib]` stay.

- [ ] **Step 8: Change the Makefile for a workspace**

- `GAMES := cycle`.
- `build` depends on `$(GAMES:%=build-%)`. `build-%` runs `wasm-pack build games/$* --release --target web --out-dir ../../www/$*/pkg`.
- `clean` removes `www/*/pkg`.
- `test` keeps its prerequisites. It runs `cargo test --workspace`, then `$(MAKE) test-count`, then `npx playwright test`.
- `test-count` is pktoy-leduc's target (`OLD/pktoy-leduc/Makefile`), with `TEST_COUNTS := cycle:N`, N from step 4.
- `lint`: `cargo clippy --workspace --all-targets -- -D warnings`; the rayon check runs once for each game with `cargo tree -p pktoy-$$game -e normal --target wasm32-unknown-unknown`.
- `docs`: `cargo doc --workspace --no-deps`.
- `serve` stays: port 8080, in `www/`. So a local address is `http://localhost:8080/cycle/`, the same shape as the live one.

`.gitignore`: `/www/pkg/` becomes `/www/*/pkg/`. `package.json`: the name is `pktoy-tests`.

- [ ] **Step 9: Change `playwright.config.ts`**

`const SITE = 'http://localhost:8081';`. `testDir` is `./tests`. The `webServer` is the test server named above (`cwd: __dirname`, `url: `${SITE}/www/``, `reuseExistingServer: false`). One project:

```ts
{ name: 'cycle', testDir: './tests/cycle', use: { ...devices['Desktop Chrome'], baseURL: `${SITE}/www/cycle/` } },
```

- [ ] **Step 10: Change the cycle's specs and links, by the rules**

- In `tests/cycle/*.ts`: every `goto('/` becomes `goto('./`. Every `path.join(__dirname, '..', 'Cargo.toml')` becomes `path.join(__dirname, '..', '..', 'Cargo.toml')`.
- In `www/cycle/*.html`: `https://github.com/ImperialBower/pktoy-cycle` becomes `https://github.com/ImperialBower/pktoy`. A spec that names the old address changes with it. The links to the Kuhn and Leduc sites stay; those sites are still live.

- [ ] **Step 11: Run the gate**

Run: `make ayce`
Expected: PASS. `test-count` prints `OK: cycle has N tests`, the number from step 4. `www/cycle/pkg/pktoy_cycle_bg.wasm` exists. A new clippy error from the three `deny` lints is fixed in the code, never by a change to the workspace lints.

- [ ] **Step 12: Update the words**

`README.md`: the title is `pktoy`; it says what the repository is, lists the cycle, and gives `make serve` and `make ayce`. `CLAUDE.md` "Versions must agree": `Cargo.toml` means the workspace manifest. `.okf/`: the layout pages match the workspace; add a line to `.okf/log.md`. Move this plan from `OLD/pkdocs/specs/pktoy-move-plan.md` to `docs/pktoy-move-plan.md`, and remove its row from `OLD/pkdocs/INDEX.md` (a spec moves out the day its repository exists).

- [ ] **Step 13: Owner runs**

```bash
git add -A && git commit -m "Make pktoy a workspace with the cycle as its first game"
```

In pkdocs: `git add -A && git commit -m "The pktoy move plan now lives in pktoy"`. Do not push `pktoy` yet. Task 2 makes it deployable.

---

### Task 2: The front page, the site tests, CI and Pages

**Files:**
- Create: `tests/site/pages.ts`, `tests/site/site.spec.ts`, `www/index.html`
- Modify: `playwright.config.ts`, `Makefile` (`TEST_COUNTS`), `.github/workflows/{ci,pages,security}.yaml`

**Interfaces:**
- Produces: `PAGES`, `GAMES`, `MOVED` in `tests/site/pages.ts`; the `site` project; the release tag `v<version>`.

- [ ] **Step 1: Write the failing tests**

`tests/site/pages.ts`:

```ts
/** Every page of the site, from the site root. A game adds its pages when it moves in. */
export const PAGES = ['', 'cycle/', 'cycle/math.html'];

/** The front page's games, in lesson order. `href` is local once the game is in this repository. */
export const GAMES = [
  { name: 'The Three-Card Cycle', href: 'cycle/' },
  { name: 'Kuhn poker', href: 'https://imperialbower.github.io/pktoy-kuhn/' },
  { name: "Leduc hold'em", href: 'https://imperialbower.github.io/pktoy-leduc/' },
];

/** The games that live here. No page may link to an old address of one of them. */
export const MOVED = ['cycle'];
```

`tests/site/site.spec.ts`, four tests:

```ts
test('the front page lists the games in lesson order', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveTitle('pktoy');
  const links = page.locator('#games li a');
  await expect(links).toHaveText(GAMES.map(game => game.name));
  expect(await links.evaluateAll(all => all.map(a => a.getAttribute('href')))).toEqual(GAMES.map(game => game.href));
});

for (const at of PAGES) {
  test(`${at || 'the front page'} loads all it asks for, from here, and only its own wasm`, async ({ page, baseURL }) => {
    const asked: { url: string; status: number }[] = [];
    page.on('response', response => asked.push({ url: response.url(), status: response.status() }));
    await page.goto('./' + at);
    await page.waitForLoadState('networkidle');
    expect(asked.filter(one => one.status >= 400)).toEqual([]);
    expect([...new Set(asked.map(one => new URL(one.url).origin))]).toEqual([new URL(baseURL!).origin]);
    const game = at.split('/')[0];
    const own = game ? `/www/${game}/pkg/pktoy_${game}_bg.wasm` : null;   // ownWasmOnly
    const wasm = asked.filter(one => one.url.endsWith('.wasm')).map(one => new URL(one.url).pathname);
    expect(wasm.filter(path => path !== own)).toEqual([]);
  });

  test(`${at || 'the front page'} has no dead local link and no old address`, async ({ page, request, baseURL }) => {
    await page.goto('./' + at);
    const hrefs = await page.locator('a[href]').evaluateAll(all => all.map(a => (a as HTMLAnchorElement).href));
    const old = new RegExp(`(imperialbower\\.github\\.io|github\\.com/ImperialBower)/pktoy-(${MOVED.join('|')})\\b`);
    expect(hrefs.filter(href => old.test(href))).toEqual([]);
    for (const href of new Set(hrefs.filter(href => href.startsWith(new URL(baseURL!).origin)))) {
      expect((await request.get(href)).status(), href).toBe(200);
    }
  });
}
```

Add the project: `{ name: 'site', testDir: './tests/site', use: { ...devices['Desktop Chrome'], baseURL: `${SITE}/www/` } }`.

- [ ] **Step 2: Run them, and see them fail**

Run: `make build && npx playwright test --project=site`
Expected: the front-page tests FAIL (no `www/index.html`). The cycle's two pages PASS. If a cycle page fails here, the fault is from Task 1; fix it there.

- [ ] **Step 3: Write `www/index.html`**

`<title>pktoy</title>`. One `<ol id="games">` with one `<li>` for each entry of `GAMES`, in order: one `<a>` with that name and `href`, then one line on what the game teaches (the cycle: regret matching; Kuhn: bluffing, best response and CFR; Leduc: size, and how solvers differ). A footer with a link to `https://github.com/ImperialBower/pktoy`. It loads no script. Its stylesheet is `cycle/style.css` until Task 7.

- [ ] **Step 4: Run the tests, and see them pass**

Run: `npx playwright test --project=site`
Expected: PASS. Add `site:<count>` to `TEST_COUNTS` from `npx playwright test --list --project=site | tail -1`.

- [ ] **Step 5: Change the workflows**

- `ci.yaml` and `security.yaml` need no change in what they run.
- `pages.yaml`: add the `release` job of `OLD/pktoy-leduc/.github/workflows/deploy.yml` after `deploy`. It tags `v<version>` once for each version.
- In all three, pin every action to a full commit hash with the tag as a comment, as pktoy-leduc does. Look each hash up with `gh api repos/<owner>/<action>/commits/<tag> -q .sha`.

- [ ] **Step 6: Run the gate**

Run: `make ayce`
Expected: PASS.

- [ ] **Step 7: Owner runs — first push, and Pages**

```bash
git add -A && git commit -m "Add the front page, the site tests and the release job"
git push -u origin main
gh api -X POST repos/ImperialBower/pktoy/pages -f build_type=workflow
gh workflow run Pages -R ImperialBower/pktoy
```

The push starts the Pages workflow before Pages is on, so that first run can fail at its deploy job. The last command runs it again.

- [ ] **Step 8: Check the live site**

Run: `for p in "" cycle/ cycle/math.html; do curl -s -o /dev/null -w "%{http_code} $p\n" https://imperialbower.github.io/pktoy/$p; done; gh release list -R ImperialBower/pktoy`
Expected: three `200` lines, and release `v0.5.0`. The old cycle site still answers too.

---

### Task 3: Leduc moves in

**Files:**
- Move: everything under `import/leduc/` (map below)
- Modify: `Cargo.toml` (members, version `0.6.0`), `games/leduc/Cargo.toml`, `Makefile` (`GAMES`, `TEST_COUNTS`), `playwright.config.ts`, `tests/leduc/*`, `tests/site/pages.ts`, `www/leduc/*.html`, `www/cycle/math.html`, `www/index.html`, `README.md`

**Interfaces:**
- Consumes: everything Task 1 and 2 produce.
- Produces: projects `leduc-page`, `leduc-embedded`, `leduc-math`, `leduc-contract`; `tests/leduc/LAB.md`; `tests/leduc/lab.ts` (its `Driver` and `LabOptions`), which Kuhn's lab work can import later.

- [ ] **Step 1: Owner runs — import**

```bash
git subtree add --prefix=import/leduc https://github.com/ImperialBower/pktoy-leduc.git main
```

pktoy-leduc is frozen from now on. Check: `git tag` prints only `v0.5.0`.

- [ ] **Step 2: Baseline**

Run: `cd import/leduc && make install-playwright ayce`
Expected: PASS, with `OK:` lines for `page` 48, `embedded` 48, `math` 66, `contract` 2. Then remove what the run made, as in Task 1 step 4.

- [ ] **Step 3: Move the files. Change no file.**

| From `import/leduc/` | To |
|---|---|
| `src/`, `Cargo.toml` | `games/leduc/` |
| `www/*` | `www/leduc/` |
| `tests/*` | `tests/leduc/` |
| `LAB.md` | `tests/leduc/LAB.md` |
| `BACKLOG.md` | `BACKLOG.md` |
| `docs/EPIC-170_Four_Ways_To_Walk.md`, `docs/TECHNICAL_DEBT.md` | `docs/` |
| `docs/deconstruct/` | `docs/leduc/deconstruct/` |
| `README.md` | `docs/leduc/README.md` |

Delete the rest of `import/leduc/`: `Cargo.lock`, `Makefile`, `package*.json`, `playwright.config.ts`, `clippy.toml`, `rustfmt.toml`, `rust-toolchain.toml`, `LICENSE-*`, `.github/`, `.gitignore`. The history keeps them.

- [ ] **Step 4: Owner runs — the moves-only commit**

```bash
git add -A && git commit -m "Move Leduc into place (moves only)"
```

Check: `git diff -M --name-status HEAD~1 HEAD | grep -v -E '^(R100|D)'` prints nothing.

- [ ] **Step 5: Format, in a commit of its own**

Run: `rustfmt --edition 2024 games/leduc/src/lib.rs` (It formats every module of the crate. Leduc was at width 120; the workspace is at 100.)
**Owner runs:** `git add -A && git commit -m "Format Leduc at the workspace width (format only)"`

- [ ] **Step 6: Wire in the crate**

Root `Cargo.toml`: add `"games/leduc"` to `members`; add `console_error_panic_hook = "0.1"` to `[workspace.dependencies]` (Cargo warns while no game uses it); `version = "0.6.0"`. `games/leduc/Cargo.toml`: as the cycle's in Task 1 step 7, with one difference that must stay: `serde_json = { workspace = true, features = ["float_roundtrip"] }`, with its comment. Makefile: `GAMES := cycle leduc`.

- [ ] **Step 7: Wire in the specs**

In `playwright.config.ts`, with `const LEDUC = { testDir: './tests/leduc', testIgnore: ['**/math.spec.ts', '**/contract.spec.ts'] }` and `baseURL: `${SITE}/www/leduc/``:

```ts
{ name: 'leduc-page', ...LEDUC, use: { ...devices['Desktop Chrome'], baseURL, target: 'page' } },
{ name: 'leduc-embedded', ...LEDUC, use: { ...devices['Desktop Chrome'], baseURL, target: 'embedded' } },
{ name: 'leduc-math', testDir: './tests/leduc', testMatch: '**/math.spec.ts', use: { ...devices['Desktop Chrome'], baseURL } },
{ name: 'leduc-contract', testDir: './tests/leduc', testMatch: '**/contract.spec.ts' },
```

The config becomes `defineConfig<LabOptions>` with `LabOptions` from `./tests/leduc/lab`.

In `tests/leduc/`: `goto('/www/math.html…` becomes `goto('./math.html…`; `goto('/www/')` and the `LAB_URL` default become `'./'`; the embedded driver opens `/tests/leduc/host/embedded.html`; in `host/embedded.html` the frame's `src` is `/www/leduc/`; `contract.spec.ts` reads `read('LAB.md')`. In `LAB.md`: the project names (`leduc-page`, `leduc-embedded`), the `LAB_URL` default (`./`), and in "Running the specs against another lab" the address `https://imperialbower.github.io/pktoy/leduc/` and `--project=leduc-page`.

`TEST_COUNTS` adds `leduc-page:48 leduc-embedded:48 leduc-math:66 leduc-contract:2`.

- [ ] **Step 8: Links, the site tests, and the returning reader**

- `tests/site/pages.ts`: `PAGES` adds `'leduc/'`, `'leduc/math.html'`; `MOVED` adds `'leduc'`; the Leduc entry of `GAMES` gets `href: 'leduc/'`.
- Run `npx playwright test --project=site`. Expected: FAIL on old addresses and on the front page's link.
- Fix: in `www/leduc/*.html`, the GitHub links go to `https://github.com/ImperialBower/pktoy`, and the link to the cycle's lessons is `../cycle/math.html`. In `www/cycle/math.html`, the link to Leduc's lessons is `../leduc/math.html`. In `www/index.html`, Leduc's `href` is `leduc/`. Links to the Kuhn site stay. `README.md` lists Leduc.
- Returning reader: run `grep -rn "rules-seen" tests/leduc`. If no spec sets `pkleduc-web:rules-seen` before the page loads and then expects the `rules` part to be closed, add that test to `tests/leduc/controls.spec.ts`, and raise the two counts by one.

- [ ] **Step 9: Run the gate, and the lab by its address**

Run: `make ayce`
Expected: PASS, with the four Leduc counts unchanged (or 49, 49 after step 8).
Run: `LAB_URL=http://localhost:8081/www/leduc/ npx playwright test --project=leduc-page`
Expected: PASS.

- [ ] **Step 10: Owner runs**

```bash
git add -A && git commit -m "Wire Leduc into the workspace and the site" && git push
```

Check, when the workflow is green: `curl` gives `200` for `/pktoy/leduc/` and `/pktoy/leduc/math.html`; release `v0.6.0` exists.
Run: `LAB_URL=https://imperialbower.github.io/pktoy/leduc/ npx playwright test --project=leduc-page`
Expected: PASS, against the live page.

---

### Task 4: Kuhn moves in

**Files:** as Task 3, with `kuhn` for `leduc`. Version `0.7.0`.

**Interfaces:**
- Produces: project `kuhn`. After this task no page links to an old address.

- [ ] **Step 1: Owner runs — import**

```bash
git subtree add --prefix=import/kuhn https://github.com/ImperialBower/pktoy-kuhn.git main
```

pktoy-kuhn is frozen from now on. Check: `git tag` prints only `v0.5.0` and `v0.6.0`.

- [ ] **Step 2: Baseline**

Run: `cd import/kuhn && npm ci && make test && npx playwright test --list | tail -1`
Expected: PASS. Write down the count. Clean up as before.

- [ ] **Step 3: Move the files. Change no file.**

`src/`, `Cargo.toml` to `games/kuhn/`; `www/*` to `www/kuhn/`; `tests/*` to `tests/kuhn/`; `docs/EPIC-WEB-0*.md` to `docs/`; `docs/deconstruct/` and `docs/demo-evaluation.md` to `docs/kuhn/`; `README.md` to `docs/kuhn/README.md`. Delete the rest.

- [ ] **Step 4: Owner runs** — `git add -A && git commit -m "Move Kuhn into place (moves only)"`. Same check as Task 3 step 4.

- [ ] **Step 5: Format, in a commit of its own**

Run: `rustfmt --edition 2024 games/kuhn/src/lib.rs`. **Owner runs:** `git add -A && git commit -m "Format Kuhn (format only)"`

- [ ] **Step 6: Wire in the crate, the specs and the links**

- Root `Cargo.toml`: member `"games/kuhn"`, `version = "0.7.0"`. `games/kuhn/Cargo.toml` as the cycle's. `GAMES := cycle kuhn leduc`.
- Project: `{ name: 'kuhn', testDir: './tests/kuhn', use: { ...devices['Desktop Chrome'], baseURL: `${SITE}/www/kuhn/` } }`. `TEST_COUNTS` adds `kuhn:<count from step 2>`.
- `tests/kuhn/*.ts`: the two rules of Task 1 step 10. `version.spec.ts` expects the link `https://github.com/ImperialBower/pktoy`.
- `tests/site/pages.ts`: `PAGES` adds `'kuhn/'`, `'kuhn/math.html'`; `MOVED` adds `'kuhn'`; Kuhn's `href` is `'kuhn/'`.
- Links: every `imperialbower.github.io/pktoy-<game>/math.html` in `www/` becomes `../<game>/math.html`; every `github.com/ImperialBower/pktoy-<game>` becomes `github.com/ImperialBower/pktoy`; `www/index.html` gets `kuhn/`. `README.md` lists Kuhn.

- [ ] **Step 7: Make Kuhn pass the gate**

Run: `make lint && make docs`
Expected at first: FAIL. Kuhn never had clippy, `cargo deny` or doc warnings checked.
Fix the code. Where a pedantic lint is wrong for a line, put `#[allow(clippy::<name>)]` on that item with a comment that says why. Do not change the workspace lints or `deny.toml`'s policy; a new licence in `deny.toml`'s `allow` list is the one permitted change, and the commit message names it. Change no behaviour: `tests/kuhn` is the proof.

- [ ] **Step 8: Make Kuhn's specs pass on Playwright ^1.66.1**

Run: `make ayce`
Expected: PASS, with `OK: kuhn has <count>`. Kuhn was on Playwright ^1.48.0. A spec that fails for the new version is fixed in the spec; the page does not change.
Run: `grep -rn -E "pktoy-(cycle|kuhn|leduc)" www/ | grep -v "/pkg/" | grep -v "pktoy_"`
Expected: no output.

- [ ] **Step 9: Owner runs**

```bash
git add -A && git commit -m "Wire Kuhn into the workspace and the site" && git push
```

Check: `200` for `/pktoy/kuhn/` and `/pktoy/kuhn/math.html`; release `v0.7.0`.

---

### Task 5: Redirect the old addresses, then archive

**Files:**
- Create in `pktoy`: `redirects/{cycle,kuhn,leduc}/{index.html,math.html}`, `tests/site/redirects.spec.ts`
- Replace in each old repository: `www/`, `README.md`, `.github/workflows/`

- [ ] **Step 1: Write the failing test** (`tests/site/redirects.spec.ts`)

```ts
const NEW = 'https://imperialbower.github.io/pktoy/';
for (const game of ['cycle', 'kuhn', 'leduc']) {
  for (const [file, tail] of [['index.html', ''], ['math.html', 'math.html#leaks'], ['math.html', 'math.html#mix=0.2']]) {
    test(`${game}/${file} sends a reader to ${game}/${tail}`, async ({ page }) => {
      await page.route(NEW + '**', route => route.fulfill({ body: 'ok' }));
      const hash = tail.includes('#') ? tail.slice(tail.indexOf('#')) : '';
      await page.goto(`/redirects/${game}/${file}${hash}`);
      await page.waitForURL(`${NEW}${game}/${tail}`);
    });
  }
}
```

Run: `npx playwright test --project=site redirects`. Expected: FAIL, 404.

- [ ] **Step 2: Write the six pages**

Each is this, with `NEW` as the full new address of that page (`https://imperialbower.github.io/pktoy/kuhn/math.html`):

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>This page moved</title>
  <link rel="canonical" href="NEW">
  <script>location.replace('NEW' + location.search + location.hash);</script>
  <meta http-equiv="refresh" content="0; url=NEW">
</head>
<body><p>This page moved to <a href="NEW">NEW</a>.</p></body>
</html>
```

Run the test. Expected: PASS. Raise `site` in `TEST_COUNTS` by 9. Run `make ayce`. **Owner runs:** commit and push `pktoy`.

- [ ] **Step 3: Check that each old repository is still where its import left it**

For each game, run: `git ls-remote https://github.com/ImperialBower/pktoy-<game>.git refs/heads/main`, and in `pktoy`: `git log --grep="Add 'import/<game>/'" --format=%B -1`
Expected: the same commit id. If the old one is newer, bring those commits into `pktoy` by hand first.

- [ ] **Step 4: Empty each old repository down to its redirects**

In each old checkout (the owner clones pktoy-cycle and pulls the other two first): delete every tracked file except `LICENSE-*`. Add `www/index.html` and `www/math.html` from `pktoy/redirects/<game>/`. Add a `README.md` of three lines: the name, "This game moved to pktoy", and the two new links. Add one workflow, `.github/workflows/pages.yaml`: on push to `main`, `actions/checkout`, `actions/upload-pages-artifact` with `path: www/`, `actions/deploy-pages`, with the permissions and `concurrency` block of `pktoy`'s `pages.yaml` and the same pinned hashes.

- [ ] **Step 5: Owner runs, in each old repository**

```bash
git add -A && git commit -m "Moved to pktoy: leave redirect pages" && git push
```

If GitHub refuses the push for a required check that no longer runs, the owner removes that repository's required checks first.

- [ ] **Step 6: Check the live redirects**

Run: `for g in cycle kuhn leduc; do curl -s https://imperialbower.github.io/pktoy-$g/math.html | grep -c "pktoy/$g/math.html"; done`
Expected: `4` on each line. Then the owner opens `https://imperialbower.github.io/pktoy-leduc/math.html#leaks` in a browser and lands on the Leaks lesson at the new address.

- [ ] **Step 7: Owner archives one, and checks (§ 12, question 1)**

```bash
gh repo archive ImperialBower/pktoy-cycle --yes
```

Wait ten minutes. Run the cycle's line of step 6 again. If it still prints `4`, the owner archives the other two. If it does not, the owner runs `gh repo unarchive ImperialBower/pktoy-cycle --yes`, and the three old repositories stay open with no more work (§ 6).

---

### Task 6: Change the names outside

Each row is one commit in its repository, by the owner. The first row is first: a stale audit skill is silent.

| Repository | File | Change |
|---|---|---|
| pkcore | `.claude/skills/audit-release/SKILL.md:34-35`, `:68`, `:108`, `:227-228` | One row and one name, `pktoy`: a Rust workspace of wasm crates; the pin is in `[workspace.dependencies]`; the rayon check runs for each of the three crates. `:54` gains rows that say the three old names are superseded by `pktoy` |
| pkcore | `ROADMAP.md:29-30`, `.okf/ecosystem/downstream-repos.md:20-21` (and a line in `.okf/log.md`), `.huxley:13` | One `pktoy` entry in place of the two |
| pkcore | `docs/epics/GOALS.md:25`, `:38` | The play links are `https://imperialbower.github.io/pktoy/kuhn/` and `…/pktoy/leduc/`; "the toy repos" is `pktoy` |
| pkcore | `docs/BACKLOG.md:13`, `:51`, `:62`, `:123`; `docs/epics/EPIC-141_The_Sampling_Family.md:253`, `:439`, `:631`; `.github/workflows/basic.yaml:225` | `pktoy`. `:253` cites `pktoy/games/cycle/src/cycle.rs`; check the line number |
| bower | `docs/EPIC-31_Lab_Specs.md` | A dated note at the top: both games are in `pktoy`; the contract is `pktoy/tests/leduc/LAB.md`; the projects are `leduc-page` and `leduc-embedded`; the Kuhn half is done in `pktoy` |
| bower | `books/rust4failures/src/prelude/ch00c-why_rust.md:96` | The link is `https://imperialbower.github.io/pktoy/kuhn/` |
| bowery | `docs/EPIC-111_Views.md` | A dated note: the first users are the pages of `pktoy` |
| pkdocs | `.claude/skills/align/repos.json` | `{"name": "pktoy", "pointer": false}` in place of the two `pktoy-*` rows; `renamed` maps `pkkuhn-web`, `pkleduc-web`, `pktoy-cycle`, `pktoy-kuhn` and `pktoy-leduc` to `pktoy` |
| pkdocs | `scripts/protect-repos.py:44-45` | `"pktoy": ["Lint, test, docs"]` in place of the two rows. The owner then runs it with `--only pktoy --apply` |
| pkdocs | `reference/epic-numbering.md` | One row, `pktoy` with `EPIC-161`, in place of the `pktoy-cycle` and `pktoy-leduc` rows; the two block entries say `pktoy` and where the documents are |
| pkdocs | `INDEX.md`, `BACKLOG.md:37-38`, `:60-62`, `:70-72`, `:203-204`, `:226-228` | `pktoy`, its version and its commit |
| pkdocs | `concepts/theory-book-concept.md` § 0 (the pages table), § 4, § 7 | As § 8 of the concept says |
| pkdocs | `concepts/pktoy-one-repo-concept.md` | State: `Current. Built <date>`; § 12 question 1 gets its answer |

Records with a date keep the old names: pkcore `CHANGELOG.md`, the pageant report, EPIC-127a, EPIC-19a.

- [ ] **Step 1:** Make the pkcore changes. Run `grep -rn -E "pktoy-(kuhn|leduc|cycle)" --exclude-dir=.git --exclude-dir=target .` Expected: only the dated records above. Owner commits.
- [ ] **Step 2:** The same for bower, then bowery.
- [ ] **Step 3:** The same for pkdocs. Run `scripts/check-index.sh`. Expected: `Index OK`. Owner commits.
- [ ] **Step 4:** The owner types `/align` in pkdocs. Expected: no finding that names `pktoy`.

---

### Task 7: Share the style

**Files:**
- Create: `www/shared/lesson.css`, `www/shared/base.css`, `tests/site/look.spec.ts`
- Modify: `www/{kuhn,leduc}/math.css`, `www/cycle/style.css`, the pages' `<link>` lines, `www/index.html`, `playwright.config.ts`, `Makefile`, `.gitignore`

**Interfaces:**
- Produces: `make look-baseline`, `make look-check`; the `look` project.

- [ ] **Step 1: Write the look check**

`tests/site/look.spec.ts`: for each entry of `PAGES`, at widths 1280 and 320, `await page.goto('./' + at)`, wait for `networkidle`, then `await expect(page).toHaveScreenshot({ fullPage: true, maxDiffPixels: 0 })`. Project `look`: `testDir: './tests/site'`, `testMatch: '**/look.spec.ts'`, `snapshotDir: './.look'`; the `site` project ignores `look.spec.ts`. `.gitignore` adds `/.look/`. The pictures differ between machines, so they are not kept in git and CI does not run `look`. If a page is not the same on two loads, mask that part with `mask:` and say why in the spec.

Make: `look-baseline` runs `npx playwright test --project=look --update-snapshots`; `look-check` runs `npx playwright test --project=look`.

- [ ] **Step 2: Take the baseline, and prove the check can fail**

Run: `make build look-baseline && make look-check`. Expected: PASS.
Change one colour in `www/kuhn/math.css`; run `make look-check`. Expected: FAIL on the Kuhn lessons. Undo the change.

- [ ] **Step 3: Share the lesson style**

`www/shared/lesson.css` gets the rules that are the same, selector and body, in `www/kuhn/math.css` and `www/leduc/math.css`. Each `math.css` keeps the rest. Each `math.html` links `../shared/lesson.css` first, then its own `math.css`. Keep the order in which rules win.

Run: `make look-check && make ayce`. Expected: PASS. **Owner runs:** commit.

- [ ] **Step 4: Share the base style**

The same, for the rules that `www/cycle/style.css` and `www/shared/lesson.css` have in common: they go to `www/shared/base.css`. The front page links `shared/base.css` in place of `cycle/style.css`. If it needs a rule that stayed in `cycle/style.css`, that rule goes to `base.css` too. The old baseline must still pass.

Run: `make look-check && make ayce`. Expected: PASS. Raise the version's patch number. **Owner runs:** commit and push.

---

### Task 8: Share the page code

**Files:**
- Create: `www/shared/lesson.js`
- Modify: `www/{cycle,kuhn,leduc}/*.js`, and `www/cycle/shared.js`

- [ ] **Step 1: List what is the same**

Compare `www/cycle/shared.js`, `www/kuhn/math.js` and `www/leduc/math.js`. A function is shared only if two games have it with the same body, apart from names. Write the list in the commit message. The loader that imports `./pkg/pktoy_<game>.js` stays in each game: a shared file must not name a game's wasm.

- [ ] **Step 2: Move one function at a time**

For each function on the list: move it to `www/shared/lesson.js` as an export, import it in each game that had it, delete the copies. Run `make look-check && make ayce`. Expected: PASS, and the site test still shows that each page loads only its own wasm. **Owner runs:** one commit for each function, or for each small group.

- [ ] **Step 3: The footer and the version**

The version line and the two footer links are written once, in `www/shared/lesson.js`, as a function that takes the version string and the footer element. Each page calls it with its own `AppInfo.version()`. The three `AppInfo` blocks in Rust stay as they are: they are a few lines each, and a shared crate for them is not worth a new member. The `version` specs of all three games are the proof.

Run: `make look-check && make ayce`. Expected: PASS. Raise the patch number. **Owner runs:** commit and push. Check the three live footers show the new version.
