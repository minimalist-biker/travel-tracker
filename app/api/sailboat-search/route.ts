import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface BoatListing {
  title: string;
  price: string;
  year: string;
  location: string;
  source: string;
  url: string;
  imageUrl?: string;
}

// ICW region Craigslist subdomains and their display names
const CRAIGSLIST_REGIONS: Record<string, string> = {
  baltimore: "Baltimore, MD",
  annapolis: "Annapolis, MD",
  norfolk: "Norfolk, VA",
  richmond: "Richmond, VA",
  washingtondc: "Washington, DC",
  delaware: "Delaware",
  easternshore: "Eastern Shore, MD",
  outerbanks: "Outer Banks, NC",
  wilmington: "Wilmington, NC",
  charleston: "Charleston, SC",
  savannah: "Savannah, GA",
  jacksonville: "Jacksonville, FL",
  daytona: "Daytona, FL",
  treasure: "Treasure Coast, FL",
  fortlauderdale: "Fort Lauderdale, FL",
  miami: "Miami, FL",
  tampa: "Tampa, FL",
  sarasota: "Sarasota, FL",
  newjersey: "New Jersey",
  philadelphia: "Philadelphia, PA",
  hartford: "Hartford, CT",
  newhaven: "New Haven, CT",
  newlondon: "New London, CT",
  rhodeisland: "Rhode Island",
  boston: "Boston, MA",
  capecod: "Cape Cod, MA",
  southcoast: "South Coast, MA",
};

async function fetchWithTimeout(
  url: string,
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });
    return resp;
  } finally {
    clearTimeout(timeout);
  }
}

// ── Boat Trader ──────────────────────────────────────────────────────
async function searchBoatTrader(): Promise<BoatListing[]> {
  const listings: BoatListing[] = [];
  try {
    // Boat Trader search URL for Catalina 30, 1983-1990
    const url =
      "https://www.boattrader.com/boats/make-catalina/model-30/year-1983,1990/";
    const resp = await fetchWithTimeout(url);
    const html = await resp.text();

    // Parse listing cards from the HTML
    const cardRegex =
      /<a[^>]*class="[^"]*boat-card[^"]*"[^>]*href="([^"]*)"[^>]*>[\s\S]*?<\/a>/gi;
    const titleRegex = /<h2[^>]*>([\s\S]*?)<\/h2>/i;
    const priceRegex =
      /(?:class="[^"]*price[^"]*"[^>]*>)\s*\$?([\d,]+)/i;
    const locationRegex =
      /(?:class="[^"]*location[^"]*"[^>]*>)\s*([^<]+)/i;
    const imgRegex = /<img[^>]*src="([^"]*)"[^>]*>/i;

    let match;
    while ((match = cardRegex.exec(html)) !== null) {
      const cardHtml = match[0];
      const href = match[1];

      const titleMatch = titleRegex.exec(cardHtml);
      const priceMatch = priceRegex.exec(cardHtml);
      const locMatch = locationRegex.exec(cardHtml);
      const imgMatch = imgRegex.exec(cardHtml);

      const title = titleMatch
        ? titleMatch[1].replace(/<[^>]*>/g, "").trim()
        : "Catalina 30";
      const yearMatch = title.match(/\b(198[3-9]|1990)\b/);

      listings.push({
        title,
        price: priceMatch ? `$${priceMatch[1]}` : "Contact for price",
        year: yearMatch ? yearMatch[1] : "",
        location: locMatch ? locMatch[1].trim() : "",
        source: "Boat Trader",
        url: href.startsWith("http")
          ? href
          : `https://www.boattrader.com${href}`,
        imageUrl: imgMatch ? imgMatch[1] : undefined,
      });
    }

    // Fallback: try JSON-LD structured data
    if (listings.length === 0) {
      const jsonLdRegex =
        /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
      let jsonMatch;
      while ((jsonMatch = jsonLdRegex.exec(html)) !== null) {
        try {
          const data = JSON.parse(jsonMatch[1]);
          const items = Array.isArray(data) ? data : data.itemListElement || [];
          for (const item of items) {
            const product = item.item || item;
            if (
              product["@type"] === "Product" ||
              product["@type"] === "Vehicle"
            ) {
              const name = product.name || "Catalina 30";
              const yearMatch2 = name.match(/\b(198[3-9]|1990)\b/);
              listings.push({
                title: name,
                price: product.offers?.price
                  ? `$${Number(product.offers.price).toLocaleString()}`
                  : "Contact for price",
                year: yearMatch2 ? yearMatch2[1] : "",
                location: product.offers?.availableAtOrFrom?.address?.addressLocality || "",
                source: "Boat Trader",
                url: product.url || url,
                imageUrl: product.image,
              });
            }
          }
        } catch {
          // skip invalid JSON-LD
        }
      }
    }
  } catch (e) {
    console.error("Boat Trader search failed:", e);
  }
  return listings;
}

// ── YachtWorld ───────────────────────────────────────────────────────
async function searchYachtWorld(): Promise<BoatListing[]> {
  const listings: BoatListing[] = [];
  try {
    const url =
      "https://www.yachtworld.com/boats-for-sale/make-catalina/model-30/year-1983--1990/";
    const resp = await fetchWithTimeout(url);
    const html = await resp.text();

    // Try JSON-LD first
    const jsonLdRegex =
      /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
    let jsonMatch;
    while ((jsonMatch = jsonLdRegex.exec(html)) !== null) {
      try {
        const data = JSON.parse(jsonMatch[1]);
        const items = Array.isArray(data)
          ? data
          : data.itemListElement || data.mainEntity || [];
        for (const item of items) {
          const product = item.item || item;
          if (product.name && /catalina/i.test(product.name)) {
            const yearMatch = product.name.match(/\b(198[3-9]|1990)\b/);
            listings.push({
              title: product.name,
              price: product.offers?.price
                ? `$${Number(product.offers.price).toLocaleString()}`
                : "Contact for price",
              year: yearMatch ? yearMatch[1] : "",
              location: product.offers?.availableAtOrFrom?.address?.addressLocality || "",
              source: "YachtWorld",
              url: product.url
                ? product.url.startsWith("http")
                  ? product.url
                  : `https://www.yachtworld.com${product.url}`
                : url,
              imageUrl: product.image,
            });
          }
        }
      } catch {
        // skip
      }
    }

    // Fallback: regex parse
    if (listings.length === 0) {
      const linkRegex =
        /href="(\/boats-for-sale\/[^"]*catalina[^"]*)"/gi;
      const seen = new Set<string>();
      let linkMatch;
      while ((linkMatch = linkRegex.exec(html)) !== null) {
        const href = linkMatch[1];
        if (seen.has(href)) continue;
        seen.add(href);
        const yearMatch = href.match(/\b(198[3-9]|1990)\b/);
        listings.push({
          title: `Catalina 30${yearMatch ? ` (${yearMatch[1]})` : ""}`,
          price: "See listing",
          year: yearMatch ? yearMatch[1] : "",
          location: "",
          source: "YachtWorld",
          url: `https://www.yachtworld.com${href}`,
        });
      }
    }
  } catch (e) {
    console.error("YachtWorld search failed:", e);
  }
  return listings;
}

// ── Sailboat Listings ────────────────────────────────────────────────
async function searchSailboatListings(): Promise<BoatListing[]> {
  const listings: BoatListing[] = [];
  try {
    const url =
      "https://www.sailboatlistings.com/cgi-bin/sailboardlist.cgi?mession=Search&builder=Catalina&model=30&minlength=29&maxlength=31&minyear=1983&maxyear=1990";
    const resp = await fetchWithTimeout(url);
    const html = await resp.text();

    // Parse each listing row
    const rowRegex =
      /<a[^>]*href="(\/sailboat\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
    let rowMatch;
    while ((rowMatch = rowRegex.exec(html)) !== null) {
      const href = rowMatch[1];
      const content = rowMatch[2].replace(/<[^>]*>/g, " ").trim();

      if (!/catalina/i.test(content) && !/30/i.test(content)) continue;

      const yearMatch = content.match(/\b(198[3-9]|1990)\b/);
      const priceMatch = content.match(/\$[\d,]+/);
      const locMatch = content.match(
        /(?:located\s+(?:in\s+)?|,\s*)([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*,?\s*[A-Z]{2})/i
      );

      listings.push({
        title: content.substring(0, 80).trim() || "Catalina 30",
        price: priceMatch ? priceMatch[0] : "Contact for price",
        year: yearMatch ? yearMatch[1] : "",
        location: locMatch ? locMatch[1].trim() : "",
        source: "Sailboat Listings",
        url: `https://www.sailboatlistings.com${href}`,
      });
    }
  } catch (e) {
    console.error("Sailboat Listings search failed:", e);
  }
  return listings;
}

// ── Craigslist ───────────────────────────────────────────────────────
async function searchCraigslist(): Promise<BoatListing[]> {
  const allListings: BoatListing[] = [];

  const searches = Object.entries(CRAIGSLIST_REGIONS).map(
    async ([region, displayName]) => {
      const regionListings: BoatListing[] = [];
      try {
        const url = `https://${region}.craigslist.org/search/boo?query=catalina+30&min_auto_year=1983&max_auto_year=1990`;
        const resp = await fetchWithTimeout(url, 6000);
        const html = await resp.text();

        // Parse Craigslist result rows
        const resultRegex =
          /<a[^>]*href="(https:\/\/[^"]*\/boa\/d\/[^"]*)"[^>]*class="[^"]*cl-app-anchor[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
        let resultMatch;
        while ((resultMatch = resultRegex.exec(html)) !== null) {
          const href = resultMatch[1];
          const inner = resultMatch[2].replace(/<[^>]*>/g, " ").trim();
          const priceMatch = inner.match(/\$[\d,]+/);
          const yearMatch = inner.match(/\b(198[3-9]|1990)\b/);

          regionListings.push({
            title: inner.substring(0, 100).trim() || "Catalina 30",
            price: priceMatch ? priceMatch[0] : "Contact for price",
            year: yearMatch ? yearMatch[1] : "",
            location: displayName,
            source: "Craigslist",
            url: href,
          });
        }

        // Fallback: older CL format
        if (regionListings.length === 0) {
          const oldRegex =
            /<a[^>]*href="(\/boa\/d\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
          let oldMatch;
          while ((oldMatch = oldRegex.exec(html)) !== null) {
            const href = oldMatch[1];
            const inner = oldMatch[2].replace(/<[^>]*>/g, " ").trim();
            if (!/catalina/i.test(inner)) continue;
            const priceMatch = inner.match(/\$[\d,]+/);
            const yearMatch = inner.match(/\b(198[3-9]|1990)\b/);

            regionListings.push({
              title: inner.substring(0, 100).trim() || "Catalina 30",
              price: priceMatch ? priceMatch[0] : "Contact for price",
              year: yearMatch ? yearMatch[1] : "",
              location: displayName,
              source: "Craigslist",
              url: `https://${region}.craigslist.org${href}`,
            });
          }
        }
      } catch {
        // Region timeout or blocked — skip silently
      }
      return regionListings;
    }
  );

  const results = await Promise.allSettled(searches);
  for (const result of results) {
    if (result.status === "fulfilled") {
      allListings.push(...result.value);
    }
  }

  return allListings;
}

// ── Main handler ─────────────────────────────────────────────────────
export async function GET() {
  // Run all searches in parallel
  const [boatTrader, yachtWorld, sailboatListings, craigslist] =
    await Promise.all([
      searchBoatTrader(),
      searchYachtWorld(),
      searchSailboatListings(),
      searchCraigslist(),
    ]);

  const allListings = [
    ...boatTrader,
    ...yachtWorld,
    ...sailboatListings,
    ...craigslist,
  ];

  // Basic dedup by URL
  const seen = new Set<string>();
  const deduped = allListings.filter((l) => {
    const key = l.url.replace(/\/$/, "").toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Sort by year descending, then by price
  deduped.sort((a, b) => {
    const yearDiff = (parseInt(b.year) || 0) - (parseInt(a.year) || 0);
    if (yearDiff !== 0) return yearDiff;
    const priceA = parseInt(a.price.replace(/[^0-9]/g, "")) || 999999;
    const priceB = parseInt(b.price.replace(/[^0-9]/g, "")) || 999999;
    return priceA - priceB;
  });

  return NextResponse.json({
    total: deduped.length,
    searchedAt: new Date().toISOString(),
    sources: {
      boatTrader: boatTrader.length,
      yachtWorld: yachtWorld.length,
      sailboatListings: sailboatListings.length,
      craigslist: craigslist.length,
    },
    listings: deduped,
  });
}
