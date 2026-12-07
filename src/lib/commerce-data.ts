import { z } from "zod";

const date = z.iso.date();
const money = z.number().nonnegative();
const count = z.number().int().nonnegative();

export const productSchema = z.object({
  sku: z.string().min(1),
  title: z.string().min(1),
  price: money,
  unitCost: money,
  onHand: count,
  inbound: count,
  inboundDate: date.nullable(),
  dailyDemand: z.number().nonnegative(),
});

export const orderSchema = z.object({
  id: z.string().min(1),
  date,
  sku: z.string().min(1),
  quantity: count.positive(),
  grossRevenue: money,
  discount: money,
  fulfillmentCost: money,
});

export const returnSchema = z.object({
  id: z.string().min(1),
  orderId: z.string().min(1),
  date,
  sku: z.string().min(1),
  quantity: count.positive(),
  refundAmount: money,
  reason: z.string().min(1),
});

export const adSpendSchema = z.object({ date, sku: z.string(), spend: money });
export const operatingCostSchema = z.object({
  date,
  sku: z.string(),
  kind: z.enum(["Carrier surcharge", "Duplicate fulfillment charge", "Expedited freight", "Handling"]),
  amount: money,
});

export const policySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  body: z.string().min(1),
});

export const datasetSchema = z.object({
  asOf: date,
  products: z.array(productSchema),
  orders: z.array(orderSchema),
  returns: z.array(returnSchema),
  adSpend: z.array(adSpendSchema),
  operatingCosts: z.array(operatingCostSchema),
  policies: z.array(policySchema),
});

export type CommerceDataset = z.infer<typeof datasetSchema>;
export type Product = z.infer<typeof productSchema>;
export type Order = z.infer<typeof orderSchema>;
export type ReturnRecord = z.infer<typeof returnSchema>;

const dayMs = 86_400_000;
export const dollars = (value: number) => Math.round(value * 100) / 100;
export const addDays = (date: string, count: number) =>
  new Date(Date.parse(date) + count * dayMs).toISOString().slice(0, 10);
export const daysBetween = (start: string, end: string) =>
  (Date.parse(end) - Date.parse(start)) / dayMs;

function sampleRandom(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
}

function createDataset(): CommerceDataset {
  const asOf = "2026-11-30";
  const products: Product[] = [
    { sku: "TRV-01", title: "The Transit Carry-On", price: 289, unitCost: 108, onHand: 148, inbound: 900, inboundDate: "2026-12-18", dailyDemand: 35 },
    { sku: "TRV-02", title: "The Weekender", price: 178, unitCost: 65, onHand: 836, inbound: 450, inboundDate: "2026-12-16", dailyDemand: 27 },
    { sku: "TRV-03", title: "The Commuter Backpack", price: 148, unitCost: 59, onHand: 1_420, inbound: 0, inboundDate: null, dailyDemand: 20 },
    { sku: "ORG-01", title: "Compression Packing Cubes", price: 58, unitCost: 18, onHand: 242, inbound: 1_400, inboundDate: "2026-12-14", dailyDemand: 48 },
    { sku: "ORG-02", title: "The Dopp Kit", price: 48, unitCost: 15, onHand: 475, inbound: 550, inboundDate: "2026-12-09", dailyDemand: 24 },
    { sku: "ORG-03", title: "Tech Organizer", price: 64, unitCost: 24, onHand: 1_840, inbound: 0, inboundDate: null, dailyDemand: 14 },
    { sku: "ACC-01", title: "Insulated Travel Bottle", price: 39, unitCost: 13, onHand: 891, inbound: 0, inboundDate: null, dailyDemand: 17 },
    { sku: "ACC-02", title: "Foldaway Tote", price: 34, unitCost: 24, onHand: 2_400, inbound: 0, inboundDate: null, dailyDemand: 33 },
    { sku: "ACC-03", title: "Luggage Tag Set", price: 24, unitCost: 6, onHand: 836, inbound: 0, inboundDate: null, dailyDemand: 12 },
    { sku: "ORG-04", title: "Garment Folder", price: 68, unitCost: 21, onHand: 98, inbound: 615, inboundDate: "2026-12-04", dailyDemand: 11 },
  ];

  const orders: Order[] = [];
  const returns: ReturnRecord[] = [];
  const adSpend: CommerceDataset["adSpend"] = [];
  const operatingCosts: CommerceDataset["operatingCosts"] = [];
  const random = sampleRandom(107);
  for (let index = 0; index < 183; index++) {
    const date = addDays("2026-06-01", index);
    const monthIndex = Number(date.slice(5, 7)) - 6;
    const weekday = new Date(date).getUTCDay();
    const demandFactor = (0.61 + monthIndex * 0.072) * (weekday === 0 || weekday === 6 ? 0.88 : 1.04);
    for (const product of products) {
      const discountedTote = product.sku === "ACC-02";
      const anomaly = product.sku === "TRV-02" && date >= "2026-11-01";
      const purchases = Math.round(product.dailyDemand * demandFactor * (0.78 + random() * 0.31));
      for (let purchase = 0; purchase < purchases; purchase++) {
        const quantity = random() < 0.13 ? 2 : 1;
        const grossRevenue = product.price * quantity;
        const discount = dollars(grossRevenue * (discountedTote ? 0.29 : random() < 0.32 ? 0.12 : 0));
        const order: Order = {
          id: `SO-${100_001 + orders.length}`,
          date,
          sku: product.sku,
          quantity,
          grossRevenue,
          discount,
          fulfillmentCost: dollars((product.price >= 100 ? 11.2 : 5.5) + (quantity - 1) * 2.7 + random() * 1.1),
        };
        orders.push(order);

        if (random() < (anomaly ? 0.29 : 0.064)) {
          const returnDate = addDays(date, 3 + Math.floor(random() * 12));
          if (returnDate <= asOf) {
            returns.push({
              id: `RT-${10_001 + returns.length}`,
              orderId: order.id,
              date: returnDate,
              sku: product.sku,
              quantity,
              refundAmount: dollars(grossRevenue - discount),
              reason: anomaly && random() < 0.78 ? "Strap stitching defect" :
                random() < 0.64 ? "Changed mind" : "Fit or dimensions",
            });
          }
        }
      }

      const adIntensity = ["TRV-01", "ORG-01"].includes(product.sku) ? 0.081 : 0.034;
      adSpend.push({ date, sku: product.sku, spend: dollars(purchases * product.price * adIntensity * (0.85 + random() * 0.3)) });

      if (product.sku === "TRV-03" && weekday === 2) {
        operatingCosts.push({ date, sku: product.sku, kind: "Duplicate fulfillment charge", amount: dollars(540 + random() * 145) });
      }
      if (product.sku === "ACC-01" && weekday === 4) {
        operatingCosts.push({ date, sku: product.sku, kind: "Carrier surcharge", amount: dollars(110 + random() * 50) });
      }
      if (product.sku === "TRV-01" && weekday === 1) {
        operatingCosts.push({ date, sku: product.sku, kind: "Expedited freight", amount: dollars(420 + random() * 105) });
      }
    }
  }

  return {
    asOf,
    products,
    orders,
    returns,
    adSpend,
    operatingCosts,
    policies: [
      { id: "POL-RET", title: "Returns and refunds", body: "Unused items may be returned within 30 days of delivery. Refunds require inspection and an authorized operations manager. This sandbox records review decisions only." },
      { id: "POL-STOCK", title: "Inventory replenishment", body: "Flag SKUs with fewer than seven days of coverage or more than 60 days on hand. Purchasing changes require manager approval." },
      { id: "POL-ADS", title: "Paid media changes", body: "Pause or redirect spend only after merchandising confirms the inbound date and a marketing manager approves the change." },
      { id: "POL-COST", title: "Supplier invoice reconciliation", body: "Log suspected duplicate invoice charges with order and fee evidence. Finance must approve vendor disputes." },
    ],
  };
}

let snapshot: CommerceDataset | undefined;
export function getDataset(): CommerceDataset {
  snapshot ??= createDataset();
  return snapshot;
}

export const dataset = getDataset();
