import { pool } from "../lib/db.js";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";

// PuredgeOS 2.0: Farm data schema validation
const FarmDataSchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1),
  postcode: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  verified_photo_url: z.string().optional(),
  produce_tags: z.array(z.string()).optional(),
  website: z.string().url().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  description: z.string().optional(),
  opening_hours: z.string().optional(),
  source_url: z.string().url(),
  crawl_timestamp: z.date(),
});

type FarmData = z.infer<typeof FarmDataSchema>;

// PuredgeOS 2.0: Crawl4AI configuration
const CRAWL_CONFIG = {
  // Farm shop directories and listings
  sources: [
    {
      name: "Farm Shop Directory UK",
      url: "https://www.farmshopdirectory.co.uk/",
      strategy: "directory"
    },
    {
      name: "Local Food Britain",
      url: "https://www.localfoodbritain.com/farm-shops/",
      strategy: "directory"
    },
    {
      name: "Farm Retail Association",
      url: "https://www.farmretail.co.uk/find-a-farm-shop/",
      strategy: "directory"
    }
  ],
  
  // Google Places API alternative (web scraping)
  googlePlaces: {
    searchTerms: [
      "farm shop near me",
      "local farm shop",
      "farm shop Birmingham",
      "farm shop UK",
      "organic farm shop"
    ]
  }
};

// PuredgeOS 2.0: Crawl4AI extraction strategies
const EXTRACTION_STRATEGIES = {
  // Strategy for farm shop directory pages
  directory: {
    type: 'json_css' as const,
    params: {
      schema: {
        name: "Farm Shop Directory",
        baseSelector: ".farm-shop-item, .listing-item, .business-card",
        fields: [
          { name: "name", selector: "h2, h3, .business-name", type: "text" as const },
          { name: "address", selector: ".address, .location", type: "text" as const },
          { name: "postcode", selector: ".postcode", type: "text" as const },
          { name: "phone", selector: ".phone, .tel", type: "text" as const },
          { name: "website", selector: "a[href*='http']", type: "attribute" as const, attribute: "href" },
          { name: "description", selector: ".description, .summary", type: "text" as const },
          { name: "produce_tags", selector: ".produce, .products", type: "text" as const, multiple: true }
        ]
      }
    }
  },
  
  // Strategy for individual farm shop pages
  detail: {
    type: 'json_css' as const,
    params: {
      schema: {
        name: "Farm Shop Detail",
        fields: [
          { name: "name", selector: "h1, .business-name", type: "text" as const },
          { name: "address", selector: ".address, .location, [itemprop='address']", type: "text" as const },
          { name: "postcode", selector: ".postcode, [itemprop='postalCode']", type: "text" as const },
          { name: "phone", selector: ".phone, .tel, [itemprop='telephone']", type: "text" as const },
          { name: "email", selector: ".email, [itemprop='email']", type: "text" as const },
          { name: "website", selector: "a[href*='http']", type: "attribute" as const, attribute: "href" },
          { name: "description", selector: ".description, .about, [itemprop='description']", type: "text" as const },
          { name: "opening_hours", selector: ".hours, .opening-times", type: "text" as const },
          { name: "produce_tags", selector: ".produce, .products, .offerings", type: "text" as const, multiple: true }
        ]
      }
    }
  }
};

// PuredgeOS 2.0: Geocoding service (using OpenStreetMap Nominatim)
async function geocodeAddress(address: string, postcode: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const query = encodeURIComponent(`${address}, ${postcode}, UK`);
    const response = await fetch(`https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1&countrycodes=gb`);
    const data = await response.json();
    
    if (data && data.length > 0) {
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon)
      };
    }
    return null;
  } catch (error) {
    console.warn(`Geocoding failed for ${address}, ${postcode}:`, error);
    return null;
  }
}

// PuredgeOS 2.0: Data normalization and validation
function normalizeFarmData(rawData: any, sourceUrl: string): Partial<FarmData> {
  const normalized: Partial<FarmData> = {
    source_url: sourceUrl,
    crawl_timestamp: new Date(),
  };

  // Normalize name
  if (rawData.name) {
    normalized.name = rawData.name.trim();
  }

  // Normalize address
  if (rawData.address) {
    normalized.address = rawData.address.trim();
  }

  // Normalize postcode
  if (rawData.postcode) {
    normalized.postcode = rawData.postcode.trim().toUpperCase();
  }

  // Normalize phone
  if (rawData.phone) {
    normalized.phone = rawData.phone.replace(/[^\d+\-\s()]/g, '').trim();
  }

  // Normalize website
  if (rawData.website) {
    let website = rawData.website.trim();
    if (!website.startsWith('http')) {
      website = `https://${website}`;
    }
    normalized.website = website;
  }

  // Normalize email
  if (rawData.email) {
    normalized.email = rawData.email.trim().toLowerCase();
  }

  // Normalize description
  if (rawData.description) {
    normalized.description = rawData.description.trim();
  }

  // Normalize opening hours
  if (rawData.opening_hours) {
    normalized.opening_hours = rawData.opening_hours.trim();
  }

  // Normalize produce tags
  if (rawData.produce_tags) {
    const tags = Array.isArray(rawData.produce_tags) 
      ? rawData.produce_tags 
      : [rawData.produce_tags];
    
    normalized.produce_tags = tags
      .map((tag: string) => tag.trim().toLowerCase())
      .filter((tag: string) => tag.length > 0)
      .slice(0, 10); // Limit to 10 tags
  }

  return normalized;
}

// PuredgeOS 2.0: Database insertion with validation
async function insertFarmData(farmData: FarmData): Promise<void> {
  try {
    const query = `
      INSERT INTO farms (
        id, name, address, postcode, lat, lng, 
        verified_photo_url, produce_tags, website, phone, 
        email, description, opening_hours, source_url, 
        crawl_timestamp, status
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 
        $11, $12, $13, $14, $15, $16
      ) ON CONFLICT (postcode, name) DO UPDATE SET
        address = EXCLUDED.address,
        lat = EXCLUDED.lat,
        lng = EXCLUDED.lng,
        website = EXCLUDED.website,
        phone = EXCLUDED.phone,
        email = EXCLUDED.email,
        description = EXCLUDED.description,
        opening_hours = EXCLUDED.opening_hours,
        source_url = EXCLUDED.source_url,
        crawl_timestamp = EXCLUDED.crawl_timestamp,
        updated_at = NOW()
    `;

    await pool.query(query, [
      farmData.id,
      farmData.name,
      farmData.address,
      farmData.postcode,
      farmData.lat,
      farmData.lng,
      farmData.verified_photo_url || null,
      farmData.produce_tags ? JSON.stringify(farmData.produce_tags) : null,
      farmData.website || null,
      farmData.phone || null,
      farmData.email || null,
      farmData.description || null,
      farmData.opening_hours || null,
      farmData.source_url,
      farmData.crawl_timestamp,
      'draft' // New farms start as draft
    ]);

    console.log(`✅ Inserted farm: ${farmData.name} (${farmData.postcode})`);
  } catch (error) {
    console.error(`❌ Failed to insert farm ${farmData.name}:`, error);
    throw error;
  }
}

// PuredgeOS 2.0: Main crawling function using Crawl4AI SDK
async function crawlFarmData(): Promise<void> {
  console.log("🚀 Starting Crawl4AI SDK farm data collection...");
  
  let totalFarms = 0;
  let successfulFarms = 0;
  let failedFarms = 0;

  try {
    // Import Crawl4AI SDK
    const { Crawl4AI } = await import('crawl4ai');

    // Initialize Crawl4AI SDK
    const crawler = new Crawl4AI({
      baseUrl: "https://api.crawl4ai.com",
      apiToken: process.env.CRAWL4AI_API_TOKEN,
      timeout: 30000,
      debug: false
    });

    // Check if API token is available
    if (!process.env.CRAWL4AI_API_TOKEN) {
      console.warn("⚠️ CRAWL4AI_API_TOKEN not found in environment variables");
      console.log("💡 To use Crawl4AI, add CRAWL4AI_API_TOKEN to your .env file");
      console.log("💡 Visit https://crawl4ai.com to get an API token");
      return;
    }

    // Process each source
    for (const source of CRAWL_CONFIG.sources) {
      console.log(`\n📡 Crawling source: ${source.name} (${source.url})`);
      
      try {
        const extractionStrategy = EXTRACTION_STRATEGIES[source.strategy as keyof typeof EXTRACTION_STRATEGIES];

        // Configure crawler request
        const crawlRequest = {
          urls: source.url,
          browser_config: {
            browser_type: "chromium",
            headless: true,
            verbose: false
          },
          crawler_config: {
            extraction_strategy: extractionStrategy
          }
        };

        // Execute crawl
        const result = await crawler.crawl(crawlRequest);
        
        if (result && result.extracted_content) {
          const farms = JSON.parse(result.extracted_content);
          console.log(`📊 Found ${farms.length} potential farms`);
          
          // Process each farm
          for (const rawFarm of farms) {
            totalFarms++;
            
            try {
              // Normalize the data
              const normalizedData = normalizeFarmData(rawFarm, source.url);
              
              // Validate required fields
              if (!normalizedData.name || !normalizedData.address || !normalizedData.postcode) {
                console.warn(`⚠️ Skipping farm with missing required fields:`, normalizedData);
                failedFarms++;
                continue;
              }

              // Geocode the address
              const coordinates = await geocodeAddress(normalizedData.address!, normalizedData.postcode!);
              if (!coordinates) {
                console.warn(`⚠️ Could not geocode: ${normalizedData.address}, ${normalizedData.postcode}`);
                failedFarms++;
                continue;
              }

              // Create complete farm data
              const farmData: FarmData = {
                id: uuidv4(),
                name: normalizedData.name!,
                address: normalizedData.address!,
                postcode: normalizedData.postcode!,
                lat: coordinates.lat,
                lng: coordinates.lng,
                verified_photo_url: normalizedData.verified_photo_url,
                produce_tags: normalizedData.produce_tags,
                website: normalizedData.website,
                phone: normalizedData.phone,
                email: normalizedData.email,
                description: normalizedData.description,
                opening_hours: normalizedData.opening_hours,
                source_url: normalizedData.source_url,
                crawl_timestamp: normalizedData.crawl_timestamp
              };

              // Validate with Zod schema
              const validatedData = FarmDataSchema.parse(farmData);
              
              // Insert into database
              await insertFarmData(validatedData);
              successfulFarms++;
              
              // Rate limiting to be respectful
              await new Promise(resolve => setTimeout(resolve, 1000));
              
            } catch (error) {
              console.error(`❌ Failed to process farm:`, error);
              failedFarms++;
            }
          }
        } else {
          console.warn(`⚠️ No extracted content from ${source.name}`);
        }
        
      } catch (error) {
        console.error(`❌ Failed to crawl ${source.name}:`, error);
      }
    }

    // PuredgeOS 2.0: Summary report
    console.log("\n📈 Crawl4AI SDK Farm Data Collection Summary:");
    console.log(`   Total farms processed: ${totalFarms}`);
    console.log(`   Successful insertions: ${successfulFarms}`);
    console.log(`   Failed processing: ${failedFarms}`);
    console.log(`   Success rate: ${((successfulFarms / totalFarms) * 100).toFixed(1)}%`);

  } catch (error) {
    console.error("❌ Crawl4AI SDK execution failed:", error);
    console.log("💡 Make sure CRAWL4AI_API_TOKEN is set in your .env file");
  }
}

// PuredgeOS 2.0: Main execution
async function run() {
  console.log("🌾 PuredgeOS 2.0 Farm Data Pipeline - Crawl4AI SDK Integration");
  console.log("=" .repeat(60));
  
  try {
    await crawlFarmData();
    console.log("\n✅ Farm data crawling completed successfully!");
  } catch (error) {
    console.error("❌ Farm data crawling failed:", error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

run().catch(e => { 
  console.error("❌ Pipeline execution failed:", e); 
  process.exit(1); 
});
