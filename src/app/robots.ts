import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/settings';

// Private/transactional paths stay out of every index, search or AI.
const DISALLOW = ['/admin', '/checkout', '/cart-detail', '/order/', '/search', '/wishlist'];

/**
 * AI answer-engine crawlers are allowed explicitly (AEO/GEO, Dec 19 2026):
 * ChatGPT search (OAI-SearchBot), ChatGPT browsing (ChatGPT-User), GPTBot,
 * Google Gemini/AI Overviews (Google-Extended), Perplexity, Claude, Apple
 * Intelligence, Meta AI and Common Crawl. The wildcard rule already allowed
 * them; naming them documents the intent and survives any future wildcard
 * tightening. Nothing private is exposed — the same DISALLOW list applies
 * to every agent.
 */
const AI_AGENTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',
  'Google-Extended',
  'PerplexityBot', 'Perplexity-User',
  'ClaudeBot', 'Claude-User', 'anthropic-ai',
  'Applebot-Extended', 'Meta-ExternalAgent', 'CCBot',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: DISALLOW },
      ...AI_AGENTS.map((userAgent) => ({ userAgent, allow: '/', disallow: DISALLOW })),
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
