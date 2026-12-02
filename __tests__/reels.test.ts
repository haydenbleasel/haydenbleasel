import { describe, expect, mock, test } from "bun:test";

import { getReels, reelImagePath, reelLabel } from "../src/lib/reels";

const TOKEN = "test-token";
const ACCOUNT = "17841400000000001";

// One entry of the API's media list. Reels differ from feed posts by their
// product type and by the /reel/ in their permalink.
const media = (overrides: Record<string, unknown> = {}) => ({
  caption: "Building a design system\n\n#design",
  id: "17900000000000001",
  media_product_type: "REELS",
  permalink: "https://www.instagram.com/reel/abc123/",
  thumbnail_url: "https://scontent.cdninstagram.com/v/abc123.jpg?oe=6789",
  timestamp: "2026-03-03T18:10:00+0000",
  ...overrides,
});

// Answers each request with the next response, in order.
const api = (...responses: Response[]) => {
  const send = mock((_url: URL, _init?: RequestInit) =>
    Promise.resolve(responses.shift() as Response)
  );
  return { fetch: send as unknown as typeof fetch, send };
};

// The token's account is looked up before its media, so that answer comes
// first.
const instagram = (...pages: Response[]) =>
  api(Response.json({ data: [{ id: ACCOUNT }] }), ...pages);

type Send = ReturnType<typeof api>["send"];

const LOOKUP = 0;
const FIRST_PAGE = 1;

const requestedUrl = (send: Send, call: number) => send.mock.calls[call][0];

const sentToken = (send: Send, call: number) =>
  new Headers(send.mock.calls[call][1]?.headers).get("authorization");

// What a call that should fail rejects with.
const failure = async (call: Promise<unknown>) => {
  try {
    await call;
  } catch (error) {
    return error;
  }
  throw new Error("Expected the call to fail");
};

describe("getReels", () => {
  test("has no reels, and asks Instagram nothing, without a token", async () => {
    const { fetch, send } = api();

    expect(await getReels(undefined, fetch)).toEqual([]);
    expect(await getReels("", fetch)).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });

  test("looks up the Instagram account the token is for", async () => {
    const { fetch, send } = instagram(Response.json({ data: [] }));

    await getReels(TOKEN, fetch);

    const url = requestedUrl(send, LOOKUP);
    expect(`${url.origin}${url.pathname}`).toBe(
      "https://graph.facebook.com/v27.0/me/assigned_instagram_accounts"
    );
    expect(url.searchParams.get("fields")).toBe("id");
  });

  test("fails when the token has no Instagram account", async () => {
    const { fetch, send } = api(Response.json({ data: [] }));

    expect(await failure(getReels(TOKEN, fetch))).toMatchObject({
      message: "The Instagram token has no Instagram account assigned",
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  test("asks for that account's media", async () => {
    const { fetch, send } = instagram(Response.json({ data: [] }));

    await getReels(TOKEN, fetch);

    const url = requestedUrl(send, FIRST_PAGE);
    expect(`${url.origin}${url.pathname}`).toBe(
      `https://graph.facebook.com/v27.0/${ACCOUNT}/media`
    );
    expect(url.searchParams.get("limit")).toBe("100");
    expect(url.searchParams.get("fields")?.split(",")).toEqual([
      "caption",
      "id",
      "media_product_type",
      "permalink",
      "thumbnail_url",
      "timestamp",
    ]);
    expect(url.searchParams.has("after")).toBe(false);
  });

  test("sends the token in a header, never in a URL", async () => {
    const { fetch, send } = instagram(Response.json({ data: [] }));

    await getReels(TOKEN, fetch);

    for (const call of [LOOKUP, FIRST_PAGE]) {
      expect(sentToken(send, call)).toBe(`Bearer ${TOKEN}`);
      expect(requestedUrl(send, call).href).not.toContain(TOKEN);
    }
  });

  test("turns a reel into what the page shows", async () => {
    const { fetch } = instagram(Response.json({ data: [media()] }));

    expect(await getReels(TOKEN, fetch)).toEqual([
      {
        caption: "Building a design system\n\n#design",
        id: "17900000000000001",
        posted: new Date("2026-03-03T18:10:00Z"),
        thumbnail: "https://scontent.cdninstagram.com/v/abc123.jpg?oe=6789",
        url: "https://www.instagram.com/reel/abc123/",
      },
    ]);
  });

  test("keeps reels and leaves out feed posts, in Instagram's order", async () => {
    const { fetch } = instagram(
      Response.json({
        data: [
          media({ id: "3" }),
          media({
            id: "2",
            media_product_type: "FEED",
            permalink: "https://www.instagram.com/p/photo/",
          }),
          // Without a product type, the permalink says whether it's a reel.
          media({ id: "1", media_product_type: undefined }),
          media({
            id: "0",
            media_product_type: undefined,
            permalink: "https://www.instagram.com/p/carousel/",
          }),
        ],
      })
    );

    const reels = await getReels(TOKEN, fetch);

    expect(reels.map((reel) => reel.id)).toEqual(["3", "1"]);
  });

  test("leaves out the reel I keep off the page", async () => {
    // The one-off 16:9 reel.
    const { fetch } = instagram(
      Response.json({
        data: [media({ id: "2" }), media({ id: "17978686703752347" })],
      })
    );

    const reels = await getReels(TOKEN, fetch);

    expect(reels.map((reel) => reel.id)).toEqual(["2"]);
  });

  test("leaves out a reel Instagram gives no permalink for", async () => {
    const { fetch } = instagram(
      Response.json({ data: [media({ permalink: undefined })] })
    );

    expect(await getReels(TOKEN, fetch)).toEqual([]);
  });

  test("keeps a reel that has no caption or cover", async () => {
    const { fetch } = instagram(
      Response.json({
        data: [media({ caption: undefined, thumbnail_url: undefined })],
      })
    );

    const [reel] = await getReels(TOKEN, fetch);

    expect(reel.caption).toBeUndefined();
    expect(reel.thumbnail).toBeUndefined();
  });

  test("follows the cursor through every page", async () => {
    const nextPage = `https://graph.facebook.com/v27.0/${ACCOUNT}/media`;
    const { fetch, send } = instagram(
      Response.json({
        data: [media({ id: "3" })],
        paging: {
          cursors: { after: "cursor-1" },
          next: `${nextPage}?after=cursor-1`,
        },
      }),
      Response.json({
        data: [media({ id: "2" })],
        paging: {
          cursors: { after: "cursor-2" },
          next: `${nextPage}?after=cursor-2`,
        },
      }),
      // The last page still has a cursor, but no next page.
      Response.json({
        data: [media({ id: "1" })],
        paging: { cursors: { after: "cursor-3" } },
      })
    );

    const reels = await getReels(TOKEN, fetch);

    expect(reels.map((reel) => reel.id)).toEqual(["3", "2", "1"]);
    expect(send).toHaveBeenCalledTimes(4);
    expect(requestedUrl(send, FIRST_PAGE + 1).searchParams.get("after")).toBe(
      "cursor-1"
    );
    expect(requestedUrl(send, FIRST_PAGE + 2).searchParams.get("after")).toBe(
      "cursor-2"
    );
  });

  test("fails with Instagram's reason when the API refuses", async () => {
    const { fetch } = api(
      Response.json(
        {
          error: {
            code: 190,
            message: "Error validating access token: Session has expired",
            type: "OAuthException",
          },
        },
        { status: 400 }
      )
    );

    expect(await failure(getReels(TOKEN, fetch))).toMatchObject({
      message:
        "Instagram responded 400: Error validating access token: Session has expired",
    });
  });

  test("fails with the response body when it isn't Instagram's error format", async () => {
    const { fetch } = instagram(new Response("Bad gateway", { status: 502 }));

    expect(await failure(getReels(TOKEN, fetch))).toMatchObject({
      message: "Instagram responded 502: Bad gateway",
    });
  });

  test("never puts the token in an error", async () => {
    const { fetch } = api(new Response("Bad gateway", { status: 502 }));

    const error = await failure(getReels(TOKEN, fetch));

    expect(String(error)).not.toContain(TOKEN);
  });

  test("rejects an account that isn't in the expected shape", async () => {
    const cases = [{ data: [{ id: "../escape" }] }, { accounts: [] }];

    await Promise.all(
      cases.map(async (body) => {
        const { fetch, send } = api(Response.json(body));
        expect(await failure(getReels(TOKEN, fetch))).toBeInstanceOf(Error);
        expect(send).toHaveBeenCalledTimes(1);
      })
    );
  });

  test("rejects media that isn't in the expected shape", async () => {
    const cases = [
      { data: [media({ id: "../escape" })] },
      { data: [media({ permalink: "data:text/html,reel" })] },
      { data: [media({ thumbnail_url: "http://insecure.example/a.jpg" })] },
      { data: [media({ timestamp: "yesterday" })] },
      { items: [] },
    ];

    await Promise.all(
      cases.map(async (body) => {
        const { fetch } = instagram(Response.json(body));
        expect(await failure(getReels(TOKEN, fetch))).toBeInstanceOf(Error);
      })
    );
  });
});

describe("reelImagePath", () => {
  test("is where the build saves the cover", () => {
    expect(reelImagePath("17900000000000001")).toBe(
      "/reels/17900000000000001.jpg"
    );
  });
});

describe("reelLabel", () => {
  const reel = {
    id: "1",
    posted: new Date("2026-03-03T18:10:00Z"),
    url: "https://www.instagram.com/reel/abc123/",
  };

  test("uses the caption's first line", () => {
    expect(
      reelLabel({ ...reel, caption: "\n  Building a design system \n#design" })
    ).toBe("Building a design system");
  });

  test("falls back to the date for a reel without a caption", () => {
    expect(reelLabel(reel)).toBe("Reel from March 3, 2026");
    expect(reelLabel({ ...reel, caption: " \n " })).toBe(
      "Reel from March 3, 2026"
    );
  });

  test("shortens a long caption without splitting an emoji", () => {
    const label = reelLabel({ ...reel, caption: "🎬".repeat(200) });

    expect(label).toBe(`${"🎬".repeat(120)}…`);
    expect(reelLabel({ ...reel, caption: "a".repeat(120) })).toBe(
      "a".repeat(120)
    );
  });
});
