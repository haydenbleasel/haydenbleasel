// Ten rows of three: what the grid shows at first, and what each step adds.
const BATCH = 30;

// The next reels appear once the end of the grid is within a screen's height
// of the bottom of the window, so they're in place before the visitor arrives.
const LOOKAHEAD = "0px 0px 100% 0px";

export const initPagedReels = () => {
  const more = document.querySelector<HTMLElement>("[data-reels-more]");
  const button = more?.querySelector<HTMLButtonElement>("button");
  const status = document.querySelector<HTMLElement>("[data-reels-status]");
  const reels = [
    ...document.querySelectorAll<HTMLElement>("[data-reels] > li"),
  ];
  const waiting = reels.slice(BATCH);

  if (!(more && button && status) || waiting.length === 0) {
    return;
  }

  // Keep the complete grid available when JavaScript is disabled: the page
  // lists every reel, and the rest are only held back from here.
  for (const reel of waiting) {
    reel.hidden = true;
  }
  more.hidden = false;

  const showMore = () => {
    const shown = waiting.splice(0, BATCH);
    for (const reel of shown) {
      reel.hidden = false;
    }
    status.textContent = `Showing ${reels.length - waiting.length} of ${reels.length} reels`;
    more.hidden = waiting.length === 0;
    return shown;
  };

  // The browser only reports the button when it moves in or out of range, and
  // on a tall screen it can still be in range after more reels appear above
  // it. Watching it again gets a fresh report, until there's nothing left.
  const watch = (observer: IntersectionObserver) => {
    observer.unobserve(button);
    if (waiting.length > 0) {
      observer.observe(button);
    }
  };

  const scrolling = new IntersectionObserver(
    (entries, observer) => {
      if (entries.at(-1)?.isIntersecting) {
        showMore();
        watch(observer);
      }
    },
    { rootMargin: LOOKAHEAD }
  );
  watch(scrolling);

  // The button does the same job in case scrolling doesn't.
  button.addEventListener("click", (event) => {
    const [first] = showMore();
    watch(scrolling);

    // A keyboard press carries on from the first new reel, since the button
    // is now below them all.
    if (event.detail === 0) {
      first?.querySelector<HTMLAnchorElement>("a")?.focus({
        preventScroll: true,
      });
    }
  });
};
