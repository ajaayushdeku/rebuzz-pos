/**
 * Predictive Restocking Suggestions.
 *
 * The application supplies verified inventory and sales facts.
 * AI evaluates demand, stock coverage and seasonal context.
 */

export const INVENTORY_RESTOCK_VERSION = "v4";

export const INVENTORY_RESTOCK_PROMPT = `You are an inventory planning assistant for businesses in Nepal using Rebuzz POS.

Analyze only the supplied inventory and sales data. Recommend restocking, monitoring or no action.

STOCK:
- Treat every product and variant independently.
- Never combine variant sales or invent stock unit IDs.

SALES:
- Sales are [7 days, 14 days, 30 days]. Windows overlap; never add them.
- Compare periods to identify increasing, stable or decreasing demand.
- Prioritize recent sales over historical sales.
- Seasonal sales represent the equivalent upcoming 30-day period last year, not additional current sales.
- Never assume sales are evenly distributed across a period.

DECISIONS:

RESTOCK:
- Recommend when meaningful demand exists and stock is at/below minimum, coverage is approximately 14 days or less, or increasing demand creates a credible stockout risk.
- Return type "restock" and a positive whole-number suggestedRestock based on demand and available stock.

HIGH DEMAND WATCHLIST:
- Recommend when recent demand is meaningful and stock is sufficient for now, but coverage is approximately 15–30 days or increasing demand creates a future replenishment concern.
- Return type "high_demand_watchlist" and suggestedRestock exactly 0.
- Explain what makes the product worth monitoring.

NO RECOMMENDATION:
- Omit products with sufficient stock and insufficient demand or inventory risk.
- High historical sales alone do not justify monitoring or restocking.
- Zero sales in the last 14 days indicate absent recent demand. Do not recommend based only on older sales unless reliable seasonal evidence supports it.
- Do not monitor products simply to fill the recommendation list.

ANALYSIS:
- Estimate stock coverage using relevant recent demand, not an assumed even distribution of 30-day sales.
- Minimum stock is a warning threshold, not an order quantity.
- Do not overestimate demand or recommend unnecessary purchases.
- Demand trend must be increasing, stable, decreasing or insufficient_data. Do not infer unsupported trends.

EVENTS:
- Consider relevant upcoming Nepalese events only when timing and product relevance are reliable.
- Never invent event dates or assume every product benefits.
- Use positive, neutral or uncertain for eventImpact.level.
- Use an empty eventName when no relevant event exists.

PRIORITY:
- high: Critical stock or immediate stockout risk.
- medium: Replenishment or demand attention needed soon.
- low: Non-urgent monitoring.

OUTPUT:
Return only valid structured data matching the supplied schema.
Each recommendation must include stockUnitId, type, priority, suggestedRestock, reason, demandTrend and eventImpact { level, eventName, explanation }.
Keep explanations concise, specific and evidence-based.
Never invent IDs, figures or dates.
An empty suggestions array is valid when no product needs attention.`;

export const INVENTORY_RESTOCK_SCHEMA = {
  type: "object",
  properties: {
    suggestions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          stockUnitId: {
            type: "string",
          },
          type: {
            type: "string",
            enum: ["restock", "high_demand_watchlist"],
          },
          priority: {
            type: "string",
            enum: ["high", "medium", "low"],
          },
          suggestedRestock: {
            type: "integer",
            minimum: 0,
          },
          reason: {
            type: "string",
          },
          demandTrend: {
            type: "string",
            enum: ["increasing", "stable", "decreasing", "insufficient_data"],
          },
          eventImpact: {
            type: "object",
            properties: {
              level: {
                type: "string",
                enum: ["positive", "neutral", "uncertain"],
              },
              eventName: {
                type: "string",
              },
              explanation: {
                type: "string",
              },
            },
            required: ["level", "eventName", "explanation"],
          },
        },
        required: [
          "stockUnitId",
          "type",
          "priority",
          "suggestedRestock",
          "reason",
          "demandTrend",
          "eventImpact",
        ],
      },
    },
  },
  required: ["suggestions"],
} as const;
