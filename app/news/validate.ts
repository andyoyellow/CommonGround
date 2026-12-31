import type { NewsItem, NewsSnapshot } from "./index";

const hasText = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const isDate = (value: unknown) => hasText(value) && Number.isFinite(Date.parse(value));

export function isItem(value: unknown): value is NewsItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<NewsItem>;
  if (!hasText(item.url) || !URL.canParse(item.url) || !/^https?:\/\//i.test(item.url)) return false;
  return hasText(item.title) && hasText(item.outlet) && hasText(item.kind) && isDate(item.published)
    && (item.bearsOn === undefined || (Array.isArray(item.bearsOn) && item.bearsOn.every(hasText)));
}

// A broken refresh must not erase working links or prevent reading a guide.
export function validSnapshot(data: unknown, slugs: string[]): data is NewsSnapshot {
  if (!data || typeof data !== "object") return false;
  const { generatedAt, outlets, topics } = data as Partial<NewsSnapshot>;
  return isDate(generatedAt) && Array.isArray(outlets) && outlets.length > 0 && outlets.every(hasText)
    && !!topics && slugs.every(slug => {
      const topic = topics[slug];
      return Array.isArray(topic?.reporting) && Array.isArray(topic.official)
        && topic.reporting.every(isItem) && topic.official.every(isItem);
    });
}
