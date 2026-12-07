import { notFound } from "next/navigation";
import { CommandCenter } from "@/components/CommandCenter";

import { dataset, getMetrics } from "@/lib/commerce";

const snapshotMetrics = getMetrics();
const inventory = dataset.products.map((product) => [product.title, product.sku, product.onHand, product.dailyDemand, product.dailyDemand > 0 ? (product.onHand / product.dailyDemand).toFixed(1) : "—", product.inbound]);
const returns = dataset.products.map((product) => {
  const orders = dataset.orders.filter((order) => order.sku === product.sku && order.date.startsWith(dataset.asOf.slice(0, 7)) && order.date <= dataset.asOf);
  const sold = orders.reduce((sum, order) => sum + order.quantity, 0);
  const orderIds = new Set(orders.map((order) => order.id));
  const records = dataset.returns.filter((item) => orderIds.has(item.orderId) && item.date <= dataset.asOf);
  const units = records.reduce((sum, item) => sum + item.quantity, 0);
  const refund = records.reduce((sum, item) => sum + item.refundAmount, 0);
  return [product.title, product.sku, sold, units, sold ? `${(100 * units / sold).toFixed(1)}%` : "—", new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(refund)];
});

const sections = ["agents", "audit", "inventory", "returns", "recommendations", "approvals", "traces", "impact", "architecture"];

export function generateStaticParams() {
  return [{ section: [] }, ...sections.map((section) => ({ section: [section] }))];
}

export default async function DashboardPage({ params }: { params: Promise<{ section?: string[] }> }) {
  const { section = [] } = await params;
  if (section.length > 1 || (section[0] && !sections.includes(section[0]))) notFound();
  return <CommandCenter section={section[0] ?? "overview"} snapshotMetrics={snapshotMetrics} inventory={inventory} returns={returns} />;
}
