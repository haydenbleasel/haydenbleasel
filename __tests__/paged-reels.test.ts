import { describe, expect, test } from "bun:test";

import { initPagedReels } from "../src/lib/paged-reels";
import { query, stubIntersectionObserver, useDom } from "./support/dom";

useDom();

// The parts of reels.astro the script reads.
const markup = (count: number) => `
  <ul data-reels>
    ${Array.from(
      { length: count },
      (_, index) =>
        `<li><a href="https://www.instagram.com/reel/${index}/">Reel ${index}</a></li>`
    ).join("")}
  </ul>
  <output data-reels-status></output>
  <div data-reels-more hidden>
    <button type="button">Load more</button>
  </div>
`;

const setup = (count: number) => {
  document.body.innerHTML = markup(count);
  const scroll = stubIntersectionObserver();
  initPagedReels();

  const reels = [
    ...document.querySelectorAll<HTMLElement>("[data-reels] > li"),
  ];
  return {
    button: query<HTMLButtonElement>("[data-reels-more] button"),
    more: query("[data-reels-more]"),
    reels,
    scroll,
    showing: () => reels.filter((reel) => !reel.hidden).length,
    status: query("[data-reels-status]"),
  };
};

const click = (button: HTMLElement, detail = 1) =>
  button.dispatchEvent(new MouseEvent("click", { detail }));

describe("paged reels", () => {
  test("leaves the page alone when there are no reels", () => {
    document.body.innerHTML = "";
    const scroll = stubIntersectionObserver();

    initPagedReels();

    expect(scroll.observers).toHaveLength(0);
  });

  test("leaves the grid alone when it already fits in one step", () => {
    const { more, scroll, showing } = setup(30);

    expect(showing()).toBe(30);
    expect(more.hidden).toBe(true);
    expect(scroll.observers).toHaveLength(0);
  });

  test("holds back all but the newest 30 and offers the rest", () => {
    const { button, more, reels, scroll, showing, status } = setup(75);

    expect(showing()).toBe(30);
    expect(reels[29].hidden).toBe(false);
    expect(reels[30].hidden).toBe(true);
    expect(more.hidden).toBe(false);
    expect(status.textContent).toBe("");
    expect(scroll.watching()).toEqual([button]);
  });

  test("shows 30 more when the end of the grid is a screen away", () => {
    const { scroll, showing, status } = setup(75);
    const [observer] = scroll.observers;

    expect(observer.options?.rootMargin).toBe("0px 0px 100% 0px");

    scroll.report(false);
    expect(showing()).toBe(30);

    scroll.report(true);
    expect(showing()).toBe(60);
    expect(status.textContent).toBe("Showing 60 of 75 reels");
  });

  test("checks again after showing more, in case the button is still in range", () => {
    const { button, scroll, showing } = setup(75);
    const [observer] = scroll.observers;
    expect(observer.observations).toBe(1);

    scroll.report(true);

    expect(observer.observations).toBe(2);
    expect(scroll.watching()).toEqual([button]);

    // Still in range, so the rest follow without another scroll.
    scroll.report(true);
    expect(showing()).toBe(75);
  });

  test("shows 30 more when the button is pressed", () => {
    const { button, reels, showing, status } = setup(75);

    click(button);

    expect(showing()).toBe(60);
    expect(status.textContent).toBe("Showing 60 of 75 reels");
    // A pointer press leaves focus where it was.
    expect(document.activeElement).not.toBe(query("a", reels[30]));
  });

  test("moves keyboard focus to the first new reel", () => {
    const { button, reels } = setup(75);

    click(button, 0);

    expect(document.activeElement).toBe(query("a", reels[30]));
  });

  test("hides the button and stops watching once every reel is showing", () => {
    const { button, more, scroll, showing, status } = setup(75);

    click(button);
    expect(more.hidden).toBe(false);
    click(button);

    expect(showing()).toBe(75);
    expect(status.textContent).toBe("Showing 75 of 75 reels");
    expect(more.hidden).toBe(true);
    expect(scroll.watching()).toEqual([]);

    // Nothing is left for a late scroll report or press to show.
    scroll.report(true);
    click(button, 0);
    expect(showing()).toBe(75);
  });
});
