import HeatmapSkeleton from "@/components/dashboardComponents/overviewDash/heatmap/HeatmapSkeleton";

export default function Loading() {
  return (
    <div className="pb-4 pt-4 md:pb-8 md:pt-6 px-2 md:px-4">
      <HeatmapSkeleton />
    </div>
  );
}
