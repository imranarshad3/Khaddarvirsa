/** Shared by the browser pixel and (later) the Conversions API, so it must not be a client-only module. */
export const CURRENCY = 'PKR';

/** A product's id for Meta. The catalog feed must use the same ids or events match no product. */
export const contentId = (id: number) => String(id);
