import { afterEach, describe, expect, spyOn, test } from "bun:test";

import sharp from "sharp";

import { GET, getStaticPaths, prerender } from "../src/pages/reels/[id].jpg";
import { environment } from "./support/preload";

type Context = Parameters<typeof GET>[0];

const fetchSpy = spyOn(globalThis, "fetch");

afterEach(() => {
  fetchSpy.mockReset();
});

const COVER = "https://scontent.cdninstagram.com/v/abc123.jpg?oe=6789";

const paths = async () =>
  (await getStaticPaths({} as Parameters<typeof getStaticPaths>[0])) as {
    params: { id: string };
    props: { thumbnail: string };
  }[];

const get = (props: { thumbnail?: string }) =>
  GET({ params: { id: "2" }, props } as unknown as Context);

// A cover as Instagram would serve it, at the given size.
const jpeg = async (width: number, height: number) =>
  new Uint8Array(
    await sharp({
      create: { background: "#336699", channels: 3, height, width },
    })
      .jpeg()
      .toBuffer()
  );

const saved = async (response: Response) =>
  await sharp(await response.arrayBuffer()).metadata();

// What a request that should fail rejects with.
const failure = async (call: ReturnType<typeof get>) => {
  try {
    await call;
  } catch (error) {
    return error;
  }
  throw new Error("Expected the call to fail");
};

describe("reel covers", () => {
  test("are saved at build time", () => {
    expect(prerender).toBe(true);
  });

  test("builds a cover for every reel that has one", async () => {
    fetchSpy.mockResolvedValueOnce(
      Response.json({ data: [{ id: "17841400000000001" }] })
    );
    fetchSpy.mockResolvedValueOnce(
      Response.json({
        data: [
          {
            id: "2",
            permalink: "https://www.instagram.com/reel/abc123/",
            thumbnail_url: COVER,
            timestamp: "2026-03-03T18:10:00+0000",
          },
          {
            id: "1",
            permalink: "https://www.instagram.com/reel/def456/",
            timestamp: "2026-03-01T18:10:00+0000",
          },
        ],
      })
    );

    expect(await paths()).toEqual([
      { params: { id: "2" }, props: { thumbnail: COVER } },
    ]);
    const [, init] = fetchSpy.mock.calls[0] as [URL, RequestInit];
    expect(new Headers(init.headers).get("authorization")).toBe(
      `Bearer ${environment.INSTAGRAM_TOKEN}`
    );
  });

  test("saves a copy of the cover at the size the grid needs", async () => {
    fetchSpy.mockResolvedValue(new Response(await jpeg(1206, 2144)));

    const response = await get({ thumbnail: COVER });

    expect(fetchSpy.mock.calls[0][0]).toBe(COVER);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(await saved(response)).toMatchObject({
      format: "jpeg",
      height: 747,
      width: 420,
    });
  });

  test("doesn't enlarge a cover that's already small", async () => {
    fetchSpy.mockResolvedValue(new Response(await jpeg(180, 320)));

    const response = await get({ thumbnail: COVER });

    expect(await saved(response)).toMatchObject({ height: 320, width: 180 });
  });

  test("fails the build when Instagram won't serve a cover", async () => {
    fetchSpy.mockResolvedValue(new Response("Forbidden", { status: 403 }));

    expect(await failure(get({ thumbnail: COVER }))).toMatchObject({
      message: "Instagram responded 403 for the cover of reel 2",
    });
  });

  test("fails the build when the cover isn't an image", async () => {
    fetchSpy.mockResolvedValue(new Response("<html>Sign in</html>"));

    expect(await failure(get({ thumbnail: COVER }))).toBeInstanceOf(Error);
  });

  test("404s for a route without a cover", async () => {
    const response = await get({});

    expect(response.status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
