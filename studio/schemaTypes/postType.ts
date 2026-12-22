import { defineField, defineType } from "sanity";

export const postType = defineType({
  name: "post",
  title: "Journal article",
  type: "document",
  fields: [
    defineField({ name: "title", title: "Article title", type: "string", validation: (rule) => rule.required().max(90) }),
    defineField({ name: "slug", title: "URL slug", type: "slug", options: { source: "title", maxLength: 80 }, validation: (rule) => rule.required() }),
    defineField({ name: "category", title: "Category", type: "string", initialValue: "CBC & learning" }),
    defineField({ name: "excerpt", title: "Card summary", type: "text", rows: 3, validation: (rule) => rule.required().min(80).max(220) }),
    defineField({ name: "coverImage", title: "Cover image", type: "image", options: { hotspot: true }, fields: [defineField({ name: "alt", title: "Image description (alt text)", type: "string", validation: (rule) => rule.required() })] }),
    defineField({ name: "body", title: "Article", type: "array", of: [{ type: "block", styles: [{ title: "Normal", value: "normal" }, { title: "Heading 2", value: "h2" }, { title: "Heading 3", value: "h3" }], lists: [{ title: "Bullet", value: "bullet" }, { title: "Number", value: "number" }] }] }),
    defineField({ name: "seoTitle", title: "Google title", description: "Aim for 50-60 characters. Leave blank to use the article title.", type: "string", validation: (rule) => rule.max(60) }),
    defineField({ name: "seoDescription", title: "Google description", description: "Aim for 140-155 characters. Leave blank to use the card summary.", type: "text", rows: 3, validation: (rule) => rule.max(160) }),
    defineField({ name: "publishedAt", title: "Publish date", type: "datetime", validation: (rule) => rule.required() }),
    defineField({ name: "faqs", title: "Optional FAQ section", type: "array", of: [{ type: "object", fields: [defineField({ name: "question", type: "string", validation: (rule) => rule.required() }), defineField({ name: "answer", type: "text", rows: 3, validation: (rule) => rule.required() })] }] }),
    defineField({ name: "noindex", title: "Hide from Google", description: "Only use for drafts or pages you do not want indexed.", type: "boolean", initialValue: false }),
  ],
  preview: { select: { title: "title", subtitle: "category", media: "coverImage" } },
});
