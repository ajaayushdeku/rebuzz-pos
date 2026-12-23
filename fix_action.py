with open('components/aiInsights/AiInsightsScreen.tsx', 'r') as f:
    content = f.read()

old = '''          <NoSalesItemsSection
          items={noSales}
          state={noSalesItems}
          onDismiss={dismiss}
          onReviewAction={handleReviewNoSalesAction}
          resultType={noSalesItems.data?.resultType}
          explanation={
            typeof noSalesItems.data?.extra?.explanation === "string"
              ? noSalesItems.data.extra.explanation
              : typeof noSalesItems.data?.extra?.guidance === "string"
                ? noSalesItems.data.extra.guidance
                : null
          }
          recommendations={''

