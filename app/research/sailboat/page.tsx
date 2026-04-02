"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

interface BoatListing {
  title: string;
  price: string;
  year: string;
  location: string;
  source: string;
  url: string;
  imageUrl?: string;
}

interface SearchResult {
  total: number;
  searchedAt: string;
  sources: Record<string, number>;
  listings: BoatListing[];
}

type SortField = "year" | "price" | "location" | "source";
type SortDir = "asc" | "desc";

function parsePrice(price: string): number {
  const num = parseInt(price.replace(/[^0-9]/g, ""));
  return isNaN(num) ? 999999 : num;
}

const SOURCE_COLORS: Record<string, string> = {
  "Boat Trader": "bg-blue-100 text-blue-800",
  YachtWorld: "bg-purple-100 text-purple-800",
  "Sailboat Listings": "bg-green-100 text-green-800",
  Craigslist: "bg-orange-100 text-orange-800",
};

export default function SailboatSearchPage() {
  const [data, setData] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SortField>("year");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [sourceFilter, setSourceFilter] = useState<string>("all");

  const runSearch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch("/api/sailboat-search");
      if (!resp.ok) throw new Error(`Search failed: ${resp.status}`);
      const result: SearchResult = await resp.json();
      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "price" ? "asc" : "desc");
    }
  };

  const sortedListings = data
    ? [...data.listings]
        .filter((l) => sourceFilter === "all" || l.source === sourceFilter)
        .sort((a, b) => {
          let cmp = 0;
          switch (sortField) {
            case "year":
              cmp = (parseInt(a.year) || 0) - (parseInt(b.year) || 0);
              break;
            case "price":
              cmp = parsePrice(a.price) - parsePrice(b.price);
              break;
            case "location":
              cmp = a.location.localeCompare(b.location);
              break;
            case "source":
              cmp = a.source.localeCompare(b.source);
              break;
          }
          return sortDir === "asc" ? cmp : -cmp;
        })
    : [];

  const sortIndicator = (field: SortField) => {
    if (sortField !== field) return "";
    return sortDir === "asc" ? " ↑" : " ↓";
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <Link
                href="/"
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                ← Back
              </Link>
              <h1 className="text-xl font-bold text-gray-900">
                Catalina 30 Search
              </h1>
              <p className="text-sm text-gray-500">1983–1990 · ICW Region</p>
            </div>
            <button
              onClick={runSearch}
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Searching..." : "Refresh"}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-4">
        {/* Loading state */}
        {loading && !data && (
          <div className="text-center py-20">
            <div className="inline-block w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-gray-600">
              Searching Boat Trader, YachtWorld, Sailboat Listings, and
              Craigslist across {27} ICW regions...
            </p>
            <p className="text-gray-400 text-sm mt-2">
              This may take 10–15 seconds
            </p>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <p className="text-red-800">{error}</p>
            <button
              onClick={runSearch}
              className="mt-2 text-red-600 underline text-sm"
            >
              Try again
            </button>
          </div>
        )}

        {/* Results */}
        {data && (
          <>
            {/* Summary bar */}
            <div className="bg-white rounded-lg border p-4 mb-4">
              <div className="flex flex-wrap gap-2 items-center justify-between">
                <div>
                  <span className="text-2xl font-bold text-gray-900">
                    {sortedListings.length}
                  </span>
                  <span className="text-gray-600 ml-1">
                    {sourceFilter === "all"
                      ? "listings found"
                      : `from ${sourceFilter}`}
                  </span>
                  {data.total !== sortedListings.length &&
                    sourceFilter !== "all" && (
                      <span className="text-gray-400 ml-1">
                        ({data.total} total)
                      </span>
                    )}
                </div>
                <div className="text-xs text-gray-400">
                  Searched{" "}
                  {new Date(data.searchedAt).toLocaleString()}
                </div>
              </div>

              {/* Source filter chips */}
              <div className="flex flex-wrap gap-2 mt-3">
                <button
                  onClick={() => setSourceFilter("all")}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    sourceFilter === "all"
                      ? "bg-gray-900 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  All ({data.total})
                </button>
                {Object.entries(data.sources).map(([source, count]) => (
                  <button
                    key={source}
                    onClick={() =>
                      setSourceFilter(
                        sourceFilter ===
                          source.replace(/([A-Z])/g, " $1").trim()
                          ? "all"
                          : source.replace(/([A-Z])/g, " $1").trim()
                      )
                    }
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      sourceFilter ===
                      source.replace(/([A-Z])/g, " $1").trim()
                        ? "bg-gray-900 text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {source.replace(/([A-Z])/g, " $1").trim()} ({count})
                  </button>
                ))}
              </div>
            </div>

            {/* Sort controls (mobile-friendly) */}
            <div className="flex gap-1 mb-3 overflow-x-auto text-xs">
              <span className="text-gray-400 py-1 px-1 whitespace-nowrap">
                Sort:
              </span>
              {(
                [
                  ["year", "Year"],
                  ["price", "Price"],
                  ["location", "Location"],
                  ["source", "Source"],
                ] as [SortField, string][]
              ).map(([field, label]) => (
                <button
                  key={field}
                  onClick={() => toggleSort(field)}
                  className={`px-2 py-1 rounded whitespace-nowrap ${
                    sortField === field
                      ? "bg-blue-100 text-blue-800 font-medium"
                      : "text-gray-500 hover:bg-gray-100"
                  }`}
                >
                  {label}
                  {sortIndicator(field)}
                </button>
              ))}
            </div>

            {/* Listing cards */}
            <div className="space-y-3">
              {sortedListings.length === 0 && (
                <div className="text-center py-12 text-gray-500">
                  No listings found matching your filters.
                </div>
              )}

              {sortedListings.map((listing, i) => (
                <a
                  key={`${listing.url}-${i}`}
                  href={listing.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block bg-white rounded-lg border p-4 hover:border-blue-300 hover:shadow-md transition-all active:bg-gray-50"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate">
                        {listing.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        {listing.year && (
                          <span className="text-sm font-medium text-gray-700">
                            {listing.year}
                          </span>
                        )}
                        {listing.location && (
                          <span className="text-sm text-gray-500">
                            · {listing.location}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="text-lg font-bold text-green-700">
                        {listing.price}
                      </div>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                          SOURCE_COLORS[listing.source] ||
                          "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {listing.source}
                      </span>
                    </div>
                  </div>
                </a>
              ))}
            </div>

            {/* Footer info */}
            <div className="mt-8 mb-6 text-center text-xs text-gray-400">
              <p>
                Searches: Boat Trader, YachtWorld, Sailboat Listings, and
                Craigslist ({Object.keys(CRAIGSLIST_REGIONS).length} ICW
                regions)
              </p>
              <p className="mt-1">Tap any listing to view on the source site</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Re-export the regions count for the loading message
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
