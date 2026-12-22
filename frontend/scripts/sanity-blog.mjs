const projectId = process.env.SANITY_PROJECT_ID || "0icg5xhd";
const dataset = process.env.SANITY_DATASET || "production";

const query = `*[_type == "post" && defined(publishedAt) && publishedAt <= now()] | order(publishedAt desc) {
  "slug": slug.current, title, category, excerpt, seoTitle, seoDescription,
  publishedAt, _updatedAt, noindex, body, faqs,
  "cover": coverImage.asset->url,
  "coverAlt": coverImage.alt
}`;

function text(value) {
  return String(value ?? "").trim();
}

export async function fetchSanityPosts() {
  const endpoint = new URL(`https://${projectId}.api.sanity.io/v2025-02-19/data/query/${dataset}`);
  endpoint.searchParams.set("query", query);
  try {
    const response = await fetch(endpoint, { headers: { Accept: "application/json" } });
    if (!response.ok) throw Error(`Sanity returned ${response.status}`);
    const payload = await response.json();
    return (payload.result ?? [])
      .filter((item) => /^[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?$/.test(text(item.slug)))
      .map((item) => ({
        managed: true,
        icon: "Lightbulb",
        slug: text(item.slug),
        title: text(item.title),
        category: text(item.category) || "CBC & learning",
        excerpt: text(item.excerpt),
        metaTitle: text(item.seoTitle) || text(item.title),
        description: text(item.seoDescription) || text(item.excerpt),
        publishedAt: text(item.publishedAt).slice(0, 10),
        updatedAt: text(item._updatedAt).slice(0, 10),
        noindex: Boolean(item.noindex),
        cover: text(item.cover),
        coverAlt: text(item.coverAlt) || text(item.title),
        body: Array.isArray(item.body) ? item.body : [],
        faqs: Array.isArray(item.faqs) ? item.faqs : [],
      }))
      .filter((item) => item.title && item.excerpt && item.body.length);
  } catch (error) {
    console.warn(`Sanity blog unavailable; publishing built-in articles only. ${error.message}`);
    return [];
  }
}
