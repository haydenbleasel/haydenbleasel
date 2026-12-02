import { z } from "astro/zod";

import { formatPostDate } from "./posts";

export interface Reel {
  /** The caption, when the reel has one. */
  caption?: string;
  id: string;
  posted: Date;
  /**
   * Instagram's cover image. The URL is signed and stops working after a
   * while, so the build saves a copy (src/pages/reels/[id].jpg.ts) and the
   * page links to that instead.
   */
  thumbnail?: string;
  /** The reel on Instagram. */
  url: string;
}

// The Instagram API, read with the token Meta's app dashboard generates for my
// account under "API setup with Unified login". The token belongs to a system
// user in my business portfolio, not to the Instagram account, so the account
// is looked up before its media.
// https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login
const GRAPH_API = "https://graph.facebook.com/v27.0";

const MEDIA_FIELDS = [
  "caption",
  "id",
  "media_product_type",
  "permalink",
  "thumbnail_url",
  "timestamp",
].join(",");

// The most the API returns in one page.
const PAGE_SIZE = 100;

const REQUEST_TIMEOUT = 15_000;

// Alt text and link names are cut to about a sentence.
const LABEL_LENGTH = 120;

const TIMEZONE_WITHOUT_COLON = /(?<hours>[+-]\d{2})(?<minutes>\d{2})$/u;

// Instagram writes UTC offsets as +0000, which not every Date parser accepts.
const toDate = (timestamp: string) =>
  new Date(timestamp.replace(TIMEZONE_WITHOUT_COLON, "$<hours>:$<minutes>"));

const httpsUrl = z.string().startsWith("https://");

// An ID becomes part of a request path, and a reel's becomes its cover's
// filename.
const numericId = z.string().regex(/^\d+$/u);

const accounts = z.object({ data: z.array(z.object({ id: numericId })) });

const mediaPage = z.object({
  data: z.array(
    z.object({
      caption: z.string().optional(),
      id: numericId,
      media_product_type: z.string().optional(),
      // Left out when Instagram has flagged the media for copyright.
      permalink: httpsUrl.optional(),
      thumbnail_url: httpsUrl.optional(),
      timestamp: z.string().transform(toDate).pipe(z.date()),
    })
  ),
  paging: z
    .object({
      cursors: z.object({ after: z.string().optional() }).optional(),
      next: z.string().optional(),
    })
    .optional(),
});

type Media = z.infer<typeof mediaPage>["data"][number];

const errorMessage = z.object({ error: z.object({ message: z.string() }) });

const describeFailure = async (response: Response) => {
  const body = await response.text();
  try {
    return errorMessage.parse(JSON.parse(body)).error.message;
  } catch {
    return body;
  }
};

// The token goes in a header, so it's never part of a URL that gets logged.
const request = async (
  path: string,
  parameters: Record<string, string>,
  token: string,
  send: typeof fetch
): Promise<unknown> => {
  const url = new URL(`${GRAPH_API}${path}`);
  for (const [name, value] of Object.entries(parameters)) {
    url.searchParams.set(name, value);
  }

  const response = await send(url, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });
  if (!response.ok) {
    throw new Error(
      `Instagram responded ${response.status}: ${await describeFailure(response)}`
    );
  }

  return await response.json();
};

// The Instagram account the token was generated for.
const getAccount = async (token: string, send: typeof fetch) => {
  const { data } = accounts.parse(
    await request(
      "/me/assigned_instagram_accounts",
      { fields: "id" },
      token,
      send
    )
  );
  const [account] = data;
  if (!account) {
    throw new Error("The Instagram token has no Instagram account assigned");
  }
  return account.id;
};

// Every page of my media, newest first. Each page's cursor points at the next.
const getMedia = async (
  account: string,
  token: string,
  send: typeof fetch,
  after?: string
): Promise<Media[]> => {
  const { data, paging } = mediaPage.parse(
    await request(
      `/${account}/media`,
      {
        fields: MEDIA_FIELDS,
        limit: String(PAGE_SIZE),
        ...(after ? { after } : {}),
      },
      token,
      send
    )
  );
  const next = paging?.next ? paging.cursors?.after : undefined;
  return next
    ? [...data, ...(await getMedia(account, token, send, next))]
    : data;
};

// Feed posts link to /p/<code>, reels to /reel/<code>.
const isReel = (media: Media) =>
  media.media_product_type === "REELS" ||
  (media.permalink !== undefined &&
    new URL(media.permalink).pathname.startsWith("/reel/"));

// Reels I keep off the page, by ID.
const HIDDEN_REELS = new Set([
  // A one-off in 16:9, which a 9:16 frame would crop to its middle third:
  // https://www.instagram.com/reel/DAAmG-iSPER/
  "17978686703752347",
]);

/**
 * My reels, newest first. Without a token (CI, or a checkout that hasn't set
 * one) there are none. With one, a failed request throws, so a build stops
 * instead of publishing an empty page.
 */
export const getReels = async (
  token: string | undefined,
  send: typeof fetch = fetch
): Promise<Reel[]> => {
  if (!token) {
    return [];
  }

  const media = await getMedia(await getAccount(token, send), token, send);
  const reels: Reel[] = [];
  for (const item of media) {
    // A reel without a permalink has nothing to link to.
    if (item.permalink && isReel(item) && !HIDDEN_REELS.has(item.id)) {
      reels.push({
        caption: item.caption,
        id: item.id,
        posted: item.timestamp,
        thumbnail: item.thumbnail_url,
        url: item.permalink,
      });
    }
  }
  return reels;
};

/** Where the build saves a reel's cover. */
export const reelImagePath = (id: string) => `/reels/${id}.jpg`;

/** Names a reel for its link and image: its caption's first line, or its date. */
export const reelLabel = ({ caption, posted }: Reel) => {
  const line = caption
    ?.split("\n")
    .map((text) => text.trim())
    .find(Boolean);
  if (!line) {
    return `Reel from ${formatPostDate(posted)}`;
  }

  // Counted in code points, so an emoji is never cut in half.
  const characters = [...line];
  return characters.length > LABEL_LENGTH
    ? `${characters.slice(0, LABEL_LENGTH).join("").trimEnd()}…`
    : line;
};
