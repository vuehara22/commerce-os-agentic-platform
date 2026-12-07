import { describe, expect, it, vi } from "vitest";
import { ShopifyAdminAdapter } from "../src/lib/shopify";

const settings = { shopDomain: "demo-store.myshopify.com", accessToken: "sandbox-test-token" };
const pageInfo = { hasNextPage: false, endCursor: null };

describe("Shopify Admin GraphQL adapter", () => {
  it("uses a pinned GraphQL endpoint and a read-only inventory query", async () => {
    const inventoryItems = {
      nodes: [{
        id: "gid://shopify/InventoryItem/1",
        sku: "CO-001",
        tracked: true,
        inventoryLevels: { nodes: [], pageInfo: { hasNextPage: true } },
      }],
      pageInfo,
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ data: { inventoryItems } }));
    const adapter = new ShopifyAdminAdapter(settings, fetcher);
    await expect(adapter.listInventory({ first: 25, after: "cursor" })).resolves.toEqual(inventoryItems);
    expect(fetcher).toHaveBeenCalledWith(
      "https://demo-store.myshopify.com/admin/api/2026-10/graphql.json",
      expect.objectContaining({
        method: "POST",
        redirect: "error",
        cache: "no-store",
        headers: expect.objectContaining({ "X-Shopify-Access-Token": settings.accessToken }),
      }),
    );
    const request = fetcher.mock.calls[0][1];
    expect(JSON.parse(String(request?.body))).toMatchObject({
      query: expect.stringMatching(/^query CommerceInventory/),
      variables: { first: 25, after: "cursor" },
    });
  });

  it("validates and preserves the Shopify decimal money fields", async () => {
    const orders = {
      nodes: [{
        id: "gid://shopify/Order/1",
        name: "#1001",
        createdAt: "2026-08-01T12:00:00-04:00",
        currentTotalPriceSet: { shopMoney: { amount: "94.95", currencyCode: "USD" } },
      }],
      pageInfo,
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ data: { orders } }));
    await expect(new ShopifyAdminAdapter(settings, fetcher).listOrders()).resolves.toEqual(orders);
  });

  it("rejects untrusted domains and invalid pagination before fetching", async () => {
    const fetcher = vi.fn<typeof fetch>();
    expect(() => new ShopifyAdminAdapter({ ...settings, shopDomain: "evil.com/demo.myshopify.com" }, fetcher))
      .toThrow("connection settings are invalid");
    await expect(new ShopifyAdminAdapter(settings, fetcher).listOrders({ first: 1000 })).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("surfaces sanitized upstream and validation errors", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new Error(settings.accessToken))
      .mockResolvedValueOnce(Response.json({ errors: [{ message: settings.accessToken }] }))
      .mockResolvedValueOnce(Response.json({ data: { orders: [] } }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }));
    const adapter = new ShopifyAdminAdapter(settings, fetcher);
    await expect(adapter.listOrders()).rejects.toThrow(/^The Shopify Admin API could not be reached\.$/);
    await expect(adapter.listOrders()).rejects.toThrow(/^The Shopify Admin GraphQL query failed\.$/);
    await expect(adapter.listOrders()).rejects.toThrow(/^The Shopify Admin API returned an unexpected response\.$/);
    await expect(adapter.listOrders()).rejects.toThrow(/^The Shopify Admin API returned HTTP 403\.$/);
  });
});
