import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * next/link that loads the target page on hover or tap, not as soon as the link scrolls into
 * view. Every pre-loaded page counted as a Vercel CDN request: one visit to /news pre-loaded
 * dozens of notes. Pass `prefetch` to opt a single link back in.
 */
export default function Link({ prefetch = false, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...props} />;
}
