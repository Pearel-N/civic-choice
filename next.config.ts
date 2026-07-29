import type { NextConfig } from 'next';

const config: NextConfig = {
  /**
   * Static export. The candidate list freezes at the scrutiny deadline and never
   * changes during the campaign, so every page can be built ahead of time and
   * served from a CDN. That matters because traffic here is a spike function:
   * near-zero for years, then enormous for three weeks.
   *
   * Side effect, deliberately accepted: this bans server-side rendering at
   * request time, so `/[state]/[constituency]` will have to declare its pages
   * via generateStaticParams in module 3. Better to hit that wall now than
   * after the app depends on a server.
   */
  output: 'export',

  typedRoutes: true,
};

export default config;
