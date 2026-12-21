import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const BASE = process.env.NEXT_PUBLIC_API_URL;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ itemId: string }> },
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { itemId } = await params;
    const { searchParams } = req.nextUrl;

    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const variantId = searchParams.get("variantId");

    if (!itemId || !startDate || !endDate) {
      return NextResponse.json(
        { message: "itemId, startDate and endDate are required" },
        { status: 400 },
      );
    }

    const queryParams = new URLSearchParams({
      startDate,
      endDate,
    });

    if (variantId) {
      queryParams.set("variantId", variantId);
    }

    const res = await fetch(
      `${BASE}/business/report/item/${encodeURIComponent(itemId)}/salesHistory?${queryParams.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      },
    );

    const data = await res.json();

    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error("Item sales history error:", error);

    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
    );
  }
}
