import type { APIRoute, GetStaticPaths } from "astro";
import { INSTAGRAM_TOKEN } from "astro:env/server";
import sharp from "sharp";

import { getReels } from "@/lib/reels";

export const prerender = true;

interface Props {
  thumbnail?: string;
}

const REQUEST_TIMEOUT = 30_000;

// Instagram's covers are full video frames, 1206px wide and around 400 KB.
// The grid shows them at most 205px wide, so the build saves them at twice
// that for dense screens, at about a tenth of the weight.
const COVER_WIDTH = 420;
const COVER_QUALITY = 75;

// Instagram's cover URLs are signed and expire, so the build saves each cover
// next to the page instead of the page linking to Instagram's CDN.
export const getStaticPaths: GetStaticPaths = async () => {
  const reels = await getReels(INSTAGRAM_TOKEN);

  return reels
    .filter((reel) => reel.thumbnail)
    .map((reel) => ({
      params: { id: reel.id },
      props: { thumbnail: reel.thumbnail },
    }));
};

export const GET: APIRoute<Props> = async ({ params, props }) => {
  // An unknown cover can fall through to the worker during development.
  if (!props.thumbnail) {
    return new Response("Not found", { status: 404 });
  }

  const response = await fetch(props.thumbnail, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });
  if (!response.ok) {
    throw new Error(
      `Instagram responded ${response.status} for the cover of reel ${params.id}`
    );
  }

  const cover = await sharp(await response.arrayBuffer())
    .resize({ width: COVER_WIDTH, withoutEnlargement: true })
    .jpeg({ mozjpeg: true, quality: COVER_QUALITY })
    .toBuffer();

  return new Response(new Uint8Array(cover), {
    headers: { "content-type": "image/jpeg" },
  });
};
