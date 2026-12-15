import { buildTourMd } from "@/lib/llmsTxt";
import { localePath } from "@/lib/i18n/config";

// Un tour en Markdown para asistentes de IA (4 dic 2026). Se sirve en
// /en/tours/<slug>.md (rewrite en next.config.mjs). Se arma en cada
// petición, como llms.txt, para que nunca quede con un catálogo viejo.
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const md = buildTourMd(params.slug, "en");
  if (!md) return new Response("Not found", { status: 404 });
  return new Response(md, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      // La página HTML es la canónica; esta es su versión en texto.
      Link: `<https://www.huasteca-potosina.com${localePath(`/tours/${params.slug}`, "en")}>; rel="canonical"`,
    },
  });
}
