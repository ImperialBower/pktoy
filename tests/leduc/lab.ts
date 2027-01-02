/**
 * The lab fixture: the one way a spec reaches the trainer.
 *
 * A spec names parts and says what the lab does. A driver knows where the lab
 * is and how it is built. `LAB.md` is the contract between the two.
 */

import { expect, test as base, type FrameLocator, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';
import { PARTS, type PartName } from './parts';

export { expect };

/** How a spec reaches one lab. */
export interface Driver {
  /** Goes to the lab. The fixture then waits until `deal` is enabled. */
  open(page: Page): Promise<void>;
  /** Where every part is looked for: the page, a frame, or an element. */
  root(page: Page): Page | FrameLocator | Locator;
  /** The selector for a part, relative to `root`. */
  selector(part: PartName): string;
  /** Fixes the lab's random numbers. The last one repeats. Called before `open`. */
  random(page: Page, values: number[]): Promise<void>;
  /** Pixels the lab is wider than the space it has. 0 or less is a fit. */
  overflow(page: Page): Promise<number>;
}

/** An init script also runs in every frame, so this reaches an embedded lab. */
async function replaceMathRandom(page: Page, values: number[]): Promise<void> {
  await page.addInitScript((vals: number[]) => {
    let index = 0;
    Math.random = () => vals[Math.min(index++, vals.length - 1)];
  }, values);
}

/** How much wider the document that holds `html` is than its own window. */
const documentOverflow = (html: Locator): Promise<number> =>
  html.evaluate(el => el.scrollWidth - el.ownerDocument.defaultView!.innerWidth);

/** The trainer on its own page. */
export const pageDriver: Driver = {
  open: async page => { await page.goto(process.env.LAB_URL ?? './'); },
  root: page => page,
  selector: part => PARTS[part],
  random: replaceMathRandom,
  overflow: page => documentOverflow(page.locator('html')),
};

/** The same trainer in a frame, inside a page that is not its own. */
export const embeddedDriver: Driver = {
  ...pageDriver,
  open: async page => { await page.goto('/tests/leduc/host/embedded.html'); },
  root: page => page.frameLocator('#lab'),
  overflow: page => documentOverflow(page.frameLocator('#lab').locator('html')),
};

const DRIVERS = { page: pageDriver, embedded: embeddedDriver };

/** `LAB_DRIVER` names a module whose default export is a `Driver`. It is for `page` only. */
function driverFor(name: keyof typeof DRIVERS): Driver {
  const custom = name === 'page' && process.env.LAB_DRIVER;
  return custom ? require(path.resolve(custom)).default : DRIVERS[name];
}

/** What `version` must say. Another lab has a version of its own, so only its shape is known. */
function versionFor(name: keyof typeof DRIVERS): string | RegExp {
  if (name === 'page' && (process.env.LAB_URL || process.env.LAB_DRIVER)) return /^ v\d+\.\d+\.\d+$/;
  const cargo = readFileSync(path.join(__dirname, '../../Cargo.toml'), 'utf8');
  const version = cargo.match(/^\[workspace\.package\]\nversion = "([^"]+)"/m)?.[1];
  if (!version) throw new Error('Cargo.toml has no workspace version');
  return ` v${version}`;
}

export class Lab {
  constructor(
    private readonly page: Page,
    private readonly driver: Driver,
    /** What the part `version` must say. */
    readonly version: string | RegExp,
  ) {}

  /** Opens the lab, or opens it again as a returning visitor. */
  async open(): Promise<void> {
    await this.driver.open(this.page);
    await expect(this.part('deal'), 'the lab opens: its part "deal" is enabled').toBeEnabled({ timeout: 10_000 });
  }

  part(name: PartName): Locator {
    return this.driver.root(this.page).locator(this.driver.selector(name));
  }

  /** One choice in a part that is a list of choices. */
  option(name: PartName, value: string): Locator {
    return this.part(name).locator(`option[value="${value}"]`);
  }

  /** For code that must run inside the lab. Everything else uses `part`. */
  selector(name: PartName): string {
    return this.driver.selector(name);
  }

  random(values: number[]): Promise<void> {
    return this.driver.random(this.page, values);
  }

  overflow(): Promise<number> {
    return this.driver.overflow(this.page);
  }

  /** Lets time pass, only to prove that nothing happens in it. */
  quiet(ms: number): Promise<void> {
    return this.page.waitForTimeout(ms);
  }

  /** Takes out the lab's pauses. Called before `open`. */
  async noPauses(): Promise<void> {
    await this.page.addInitScript(() => {
      const wait = window.setTimeout;
      window.setTimeout = ((step: () => void) => wait(step, 0)) as typeof window.setTimeout;
    });
  }

  /** Stops the training worker from loading. Called before `open`. */
  async breakWorker(): Promise<void> {
    await this.page.route('**/worker.js', route => route.abort());
  }

  /** The real training worker, but it reports an error after `iteration`. Called before `open`. */
  async failWorkerAfter(iteration: number): Promise<void> {
    await this.page.route('**/worker.js', async route => {
      const response = await route.fetch();
      const body = `const send = self.postMessage.bind(self);
        self.postMessage = message => send(message.iteration > ${iteration}
          ? { type: 'error', message: 'stopped by the test' } : message);
        ${await response.text()}`;
      await route.fulfill({ response, body });
    });
  }
}

export interface LabOptions {
  /** Which driver this Playwright project uses. */
  target: keyof typeof DRIVERS;
}

export const test = base.extend<LabOptions & { lab: Lab }>({
  target: ['page', { option: true }],
  lab: async ({ page, target }, use) => { await use(new Lab(page, driverFor(target), versionFor(target))); },
});
