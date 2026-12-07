import { z } from "zod";

const inventoryQuery = `query CommerceInventory($first: Int!, $after: String) {
  inventoryItems(first: $first, after: $after) {
    nodes {
      id
      sku
      tracked
      inventoryLevels(first: 20) {
        nodes {
          location { id name }
          quantities(names: ["available"]) { name quantity }
        }
        pageInfo { hasNextPage }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}`;

const ordersQuery = `query CommerceOrders($first: Int!, $after: String) {
  orders(first: $first, after: $after, sortKey: CREATED_AT, reverse: true) {
    nodes {
      id
      name
      createdAt
      currentTotalPriceSet {
        shopMoney { amount currencyCode }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}`;

const settingsSchema = z.object({
  shopDomain: z.string().regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.myshopify\.com$/i),
  accessToken: z.string().trim().min(1).regex(/^[\x21-\x7e]+$/),
  apiVersion: z.string().regex(/^\d{4}-(01|04|07|10)$/).default("2026-10"),
});

const paginationSchema = z.object({
  first: z.number().int().min(1).max(250).default(50),
  after: z.string().min(1).max(2048).optional(),
}).strict();

const pageInfo = z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullable() });
const id = z.string().startsWith("gid://shopify/");

const inventorySchema = z.object({
  inventoryItems: z.object({
    nodes: z.array(z.object({
      id,
      sku: z.string().nullable(),
      tracked: z.boolean(),
      inventoryLevels: z.object({
        nodes: z.array(z.object({
          location: z.object({ id, name: z.string() }),
          quantities: z.array(z.object({ name: z.string(), quantity: z.number().int() })),
        })),
        pageInfo: z.object({ hasNextPage: z.boolean() }),
      }),
    })),
    pageInfo,
  }),
});

const ordersSchema = z.object({
  orders: z.object({
    nodes: z.array(z.object({
      id,
      name: z.string(),
      createdAt: z.string().datetime({ offset: true }),
      currentTotalPriceSet: z.object({
        shopMoney: z.object({
          amount: z.string().regex(/^-?\d+(?:\.\d+)?$/),
          currencyCode: z.string().regex(/^[A-Z]{3}$/),
        }),
      }),
    })),
    pageInfo,
  }),
});

const envelopeSchema = z.object({
  data: z.unknown().optional(),
  errors: z.array(z.object({ message: z.string() })).optional(),
});

type ShopifySettings = z.input<typeof settingsSchema>;
type ShopifyPage = z.input<typeof paginationSchema>;

export class ShopifyAdminAdapter {
  private readonly settings: z.output<typeof settingsSchema>;
  private readonly fetcher: typeof fetch;

  constructor(settings: ShopifySettings, fetcher: typeof fetch = fetch) {
    if (typeof window !== "undefined") {
      throw new Error("The Shopify Admin adapter requires a server environment.");
    }
    const validated = settingsSchema.safeParse(settings);
    if (!validated.success) {
      throw new Error("Shopify Admin connection settings are invalid.");
    }

    this.settings = validated.data;
    this.fetcher = fetcher;
  }

  static fromEnvironment(env: NodeJS.ProcessEnv = process.env): ShopifyAdminAdapter | null {
    const shopDomain = env.SHOPIFY_SHOP_DOMAIN;
    const accessToken = env.SHOPIFY_ADMIN_ACCESS_TOKEN;
    if (!shopDomain && !accessToken) return null;
    return new ShopifyAdminAdapter({
      shopDomain: shopDomain ?? "",
      accessToken: accessToken ?? "",
      apiVersion: env.SHOPIFY_API_VERSION || undefined,
    });
  }

  async listInventory(page: ShopifyPage = {}) {
    const data = await this.read(inventoryQuery, page, inventorySchema);
    return data.inventoryItems;
  }

  async listOrders(page: ShopifyPage = {}) {
    const data = await this.read(ordersQuery, page, ordersSchema);
    return data.orders;
  }

  private async read<T>(query: string, page: ShopifyPage, schema: z.ZodType<T>): Promise<T> {
    const { shopDomain, accessToken, apiVersion } = this.settings;
    const variables = paginationSchema.parse(page);

    let response: Response;
    try {
      response = await this.fetcher(`https://${shopDomain}/admin/api/${apiVersion}/graphql.json`, {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": accessToken,
        },
        body: JSON.stringify({ query, variables }),
      });
    } catch {
      throw new Error("The Shopify Admin API could not be reached.");
    }
    if (!response.ok) {
      throw new Error(`The Shopify Admin API returned HTTP ${response.status}.`);
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new Error("The Shopify Admin API returned invalid JSON.");
    }
    const envelope = envelopeSchema.safeParse(body);
    if (!envelope.success || envelope.data.errors?.length) {
      throw new Error("The Shopify Admin GraphQL query failed.");
    }
    const result = schema.safeParse(envelope.data.data);
    if (!result.success) {
      throw new Error("The Shopify Admin API returned an unexpected response.");
    }

    return result.data;
  }
}
