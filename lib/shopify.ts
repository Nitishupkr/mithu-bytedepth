import "server-only";

export const shopifyConfigured = () => Boolean(process.env.SHOPIFY_STORE_DOMAIN && process.env.SHOPIFY_ADMIN_TOKEN);

type OrdersPage = {
  data?: { orders: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: { createdAt: string; currentTotalPriceSet: { shopMoney: { amount: string } } }[] } };
  errors?: { message: string }[];
};

/** Daily order count and revenue from Shopify (cancelled orders excluded). */
export async function shopifyDays(since: string, until: string): Promise<{ day: string; orders: number; revenue: number }[]> {
  const v = process.env.SHOPIFY_API_VERSION || "2026-10";
  const url = `https://${process.env.SHOPIFY_STORE_DOMAIN}/admin/api/${v}/graphql.json`;
  const query = `query($cursor: String, $q: String) { orders(first: 250, after: $cursor, query: $q, sortKey: CREATED_AT) {
    pageInfo { hasNextPage endCursor } nodes { createdAt currentTotalPriceSet { shopMoney { amount } } } } }`;
  const byDay = new Map<string, { day: string; orders: number; revenue: number }>();
  const tz = new Intl.DateTimeFormat("en-CA", { timeZone: process.env.BUSINESS_TIMEZONE || "Asia/Kolkata" });
  let cursor: string | null = null;
  for (let page = 0; page < 40; page++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": process.env.SHOPIFY_ADMIN_TOKEN! },
      body: JSON.stringify({ query, variables: { cursor, q: `created_at:>=${since} created_at:<=${until}T23:59:59 -status:cancelled` } }),
      next: { revalidate: 1800 },
    });
    const body = (await res.json()) as OrdersPage;
    if (!res.ok || body.errors?.length || !body.data) throw new Error(body.errors?.[0]?.message || `Shopify error ${res.status}`);
    for (const o of body.data.orders.nodes) {
      const day = tz.format(new Date(o.createdAt));
      const row = byDay.get(day) ?? { day, orders: 0, revenue: 0 };
      row.orders += 1;
      row.revenue += Number(o.currentTotalPriceSet.shopMoney.amount) || 0;
      byDay.set(day, row);
    }
    if (!body.data.orders.pageInfo.hasNextPage) break;
    cursor = body.data.orders.pageInfo.endCursor;
  }
  return [...byDay.values()];
}
