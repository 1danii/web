import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const projects = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/projects" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      /** Short description shown after the title on the home page. */
      subtitle: z.string().optional(),
      /** Position in the home page's list, lowest first. */
      order: z.number(),
      /** Public path of the icon shown in a tile before the title. */
      logo: z.string().optional(),
      /** Tile background, any CSS colour. */
      logoBg: z.string().optional(),
      /** The logo is a whole app icon, so it fills the tile. */
      logoFill: z.boolean().default(false),
      year: z.string().optional(),
      role: z.string().optional(),
      stack: z.string(),
      links: z
        .array(
          z.object({
            href: z.url(),
            label: z.string(),
            icon: z.enum(["github", "globe"]),
          }),
        )
        .default([]),
      media: z.array(
        z.union([
          z.object({ image: image(), alt: z.string() }),
          /** Videos live in `public/`, so their size is given here. */
          z.object({
            video: z.string(),
            /** First frame, shown until the video plays. Needed to be a home page cover. */
            poster: image().optional(),
            width: z.number(),
            height: z.number(),
            alt: z.string(),
          }),
        ]),
      ),
    }),
});

export const collections = { projects };
