import { NextRequest, NextResponse } from "next/server";

// POST /api/discovery/yelp - Searches Yelp Fusion API (requires YELP_API_KEY)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const term = String(body?.term || "software").trim();
    const location = String(body?.location || "New York, United States").trim();
    const limit = Math.min(50, Math.max(1, Number(body?.limit || 20)));

    const apiKey = process.env.YELP_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "YELP_API_KEY is not configured in Vercel" }, { status: 400 });
    }

    const url = `https://api.yelp.com/v3/businesses/search?term=${encodeURIComponent(term)}&location=${encodeURIComponent(location)}&limit=${limit}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` }
    });

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json({ error: data?.error?.description || "Yelp API error" }, { status: res.status });
    }

    const leads = (data?.businesses || []).map((b: any) => ({
      id: `yelp_${b.id}`,
      companyName: b.name,
      businessName: b.name,
      industry: b.categories?.[0]?.title || term,
      country: b.location?.country || "",
      city: b.location?.city || "",
      address: (b.location?.display_address || []).join(", "),
      description: (b.location?.display_address || []).join(", "),
      publicPhone: b.display_phone || b.phone || "",
      websiteUrl: "",
      googleMapsUrl: b.url,
      rating: b.rating,
      providerName: "Yelp Places",
      initialQualificationScore: b.rating ? Math.min(95, Math.round(b.rating * 18)) : 75
    }));

    return NextResponse.json({ leads, total: data?.total || leads.length });
  } catch (err: any) {
    return NextResponse.json({ error: "Yelp search failed", details: err?.message }, { status: 500 });
  }
}
