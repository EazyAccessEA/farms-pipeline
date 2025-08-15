import { pool } from "../lib/db.js";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";

// PuredgeOS 2.0: Advanced farm data schema
const AdvancedFarmDataSchema = z.object({
  id: z.string().uuid(),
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
  rating: z.number().min(0).max(5).optional(),
  review_count: z.number().min(0).optional(),
  social_media: z.object({
    facebook: z.string().optional(),
    instagram: z.string().optional(),
    twitter: z.string().optional()
  }).optional(),
  source_url: z.string().url(),
  crawl_timestamp: z.date(),
  data_quality_score: z.number().min(0).max(100),
});

type AdvancedFarmData = z.infer<typeof AdvancedFarmDataSchema>;

// PuredgeOS 2.0: Advanced Crawl4AI configuration
const ADVANCED_CRAWL_CONFIG = {
  // Multiple data sources for comprehensive coverage
  sources: [
    // Farm shop directories
    {
      name: "Farm Shop Directory UK",
      url: "https://www.farmshopdirectory.co.uk/",
      type: "directory",
      strategy: "css_extraction"
    },
    {
      name: "Local Food Britain",
      url: "https://www.localfoodbritain.com/farm-shops/",
      type: "directory", 
      strategy: "css_extraction"
    },
    {
      name: "Farm Retail Association",
      url: "https://www.farmretail.co.uk/find-a-farm-shop/",
      type: "directory",
      strategy: "css_extraction"
    },
    
    // Local business directories
    {
      name: "Yell Farm Shops",
      url: "https://www.yell.com/ucs/UcsSearchAction.do?keywords=farm+shop&location=UK",
      type: "business_directory",
      strategy: "css_extraction"
    },
    
    // Social media scraping (Facebook Pages)
    {
      name: "Facebook Farm Shops",
      url: "https://www.facebook.com/search/pages/?q=farm%20shop%20UK",
      type: "social_media",
      strategy: "javascript_extraction"
    }
  ],
  
  // Google Places scraping (alternative to API)
  googlePlaces: {
    searchTerms: [
      "farm shop",
      "local farm shop", 
      "organic farm shop",
      "farm shop near me",
      "farm shop Birmingham",
      "farm shop Manchester",
      "farm shop London",
      "farm shop Edinburgh",
      "farm shop Cardiff"
    ],
    baseUrl: "https://www.google.com/maps/search/"
  },
  
  // Rate limiting and politeness
  rateLimiting: {
    requestsPerSecond: 1,
    delayBetweenSources: 5000, // 5 seconds
    maxRetries: 3,
    timeout: 30000 // 30 seconds
  }
};

// PuredgeOS 2.0: Advanced extraction strategies
const ADVANCED_EXTRACTION_STRATEGIES = {
  // CSS-based extraction for directory pages
  css_extraction: {
    schema: {
      name: "Advanced Farm Directory",
      baseSelector: ".farm-shop-item, .listing-item, .business-card, .result-item",
      fields: [
        { name: "name", selector: "h2, h3, .business-name, .title", type: "text" },
        { name: "address", selector: ".address, .location, .street-address", type: "text" },
        { name: "postcode", selector: ".postcode, .postal-code", type: "text" },
        { name: "phone", selector: ".phone, .tel, .telephone", type: "text" },
        { name: "website", selector: "a[href*='http']", type: "attribute", attribute: "href" },
        { name: "description", selector: ".description, .summary, .about", type: "text" },
        { name: "rating", selector: ".rating, .stars", type: "text" },
        { name: "review_count", selector: ".reviews, .review-count", type: "text" },
        { name: "produce_tags", selector: ".produce, .products, .offerings", type: "text", multiple: true }
      ]
    }
  },
  
  // JavaScript-based extraction for dynamic content
  javascript_extraction: {
    schema: {
      name: "Dynamic Content Extraction",
      fields: [
        { name: "name", selector: "h1, .business-name", type: "text" },
        { name: "address", selector: ".address, .location", type: "text" },
        { name: "postcode", selector: ".postcode", type: "text" },
        { name: "phone", selector: ".phone, .tel", type: "text" },
        { name: "website", selector: "a[href*='http']", type: "attribute", attribute: "href" },
        { name: "description", selector: ".description, .about", type: "text" },
        { name: "rating", selector: ".rating, .stars", type: "text" },
        { name: "review_count", selector: ".reviews", type: "text" },
        { name: "social_media", selector: ".social-links a", type: "attribute", attribute: "href", multiple: true }
      ]
    }
  },
  
  // LLM-based extraction for complex pages
  llm_extraction: {
    schema: {
      name: "LLM Farm Data Extraction",
      extraction_type: "llm_extraction",
      llm_config: {
        provider: "openai",
        model: "gpt-4",
        temperature: 0.1,
        max_tokens: 1000
      },
      extraction_prompt: `
        Extract farm shop information from the following webpage content.
        Return a JSON object with the following structure:
        {
          "name": "Farm name",
          "address": "Full address",
          "postcode": "Postal code",
          "phone": "Phone number",
          "website": "Website URL",
          "description": "Brief description",
          "produce_tags": ["tag1", "tag2"],
          "rating": 4.5,
          "review_count": 25,
          "opening_hours": "Opening hours text"
        }
        
        Only include fields that are clearly present in the content.
        If a field is not available, omit it from the JSON.
      `
    }
  }
};

// PuredgeOS 2.0: Enhanced geocoding with fallbacks
async function enhancedGeocodeAddress(address: string, postcode: string): Promise<{ lat: number; lng: number } | null> {
  const geocodingServices = [
    // Primary: OpenStreetMap Nominatim
    async () => {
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
    },
    
    // Fallback: Postcode-only geocoding
    async () => {
      const query = encodeURIComponent(`${postcode}, UK`);
      const response = await fetch(`https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1&countrycodes=gb`);
      const data = await response.json();
      
      if (data && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon)
        };
      }
      return null;
    }
  ];

  for (const service of geocodingServices) {
    try {
      const result = await service();
      if (result) return result;
    } catch (error) {
      console.warn(`Geocoding service failed:`, error);
    }
  }
  
  return null;
}

// PuredgeOS 2.0: Data quality scoring
function calculateDataQualityScore(data: Partial<AdvancedFarmData>): number {
  let score = 0;
  const maxScore = 100;
  
  // Required fields (40 points)
  if (data.name) score += 10;
  if (data.address) score += 10;
  if (data.postcode) score += 10;
  if (data.lat && data.lng) score += 10;
  
  // Contact information (30 points)
  if (data.phone) score += 10;
  if (data.email) score += 10;
  if (data.website) score += 10;
  
  // Additional information (20 points)
  if (data.description) score += 10;
  if (data.opening_hours) score += 5;
  if (data.produce_tags && data.produce_tags.length > 0) score += 5;
  
  // Enhanced data (10 points)
  if (data.rating) score += 5;
  if (data.review_count) score += 5;
  
  return Math.min(score, maxScore);
}

// PuredgeOS 2.0: Enhanced data normalization
function enhancedNormalizeFarmData(rawData: any, sourceUrl: string): Partial<AdvancedFarmData> {
  const normalized: Partial<AdvancedFarmData> = {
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

  // Normalize rating
  if (rawData.rating) {
    const rating = parseFloat(rawData.rating.toString().replace(/[^\d.]/g, ''));
    if (!isNaN(rating) && rating >= 0 && rating <= 5) {
      normalized.rating = rating;
    }
  }

  // Normalize review count
  if (rawData.review_count) {
    const count = parseInt(rawData.review_count.toString().replace(/[^\d]/g, ''));
    if (!isNaN(count) && count >= 0) {
      normalized.review_count = count;
    }
  }

  // Normalize produce tags
  if (rawData.produce_tags) {
    const tags = Array.isArray(rawData.produce_tags) 
      ? rawData.produce_tags 
      : [rawData.produce_tags];
    
    normalized.produce_tags = tags
      .map((tag: string) => tag.trim().toLowerCase())
      .filter((tag: string) => tag.length > 0)
      .slice(0, 10);
  }

  // Normalize social media links
  if (rawData.social_media) {
    const socialLinks = Array.isArray(rawData.social_media) 
      ? rawData.social_media 
      : [rawData.social_media];
    
    const socialMedia: any = {};
    socialLinks.forEach((link: string) => {
      if (link.includes('facebook.com')) socialMedia.facebook = link;
      if (link.includes('instagram.com')) socialMedia.instagram = link;
      if (link.includes('twitter.com') || link.includes('x.com')) socialMedia.twitter = link;
    });
    
    if (Object.keys(socialMedia).length > 0) {
      normalized.social_media = socialMedia;
    }
  }

  return normalized;
}

// PuredgeOS 2.0: Enhanced database insertion
async function enhancedInsertFarmData(farmData: AdvancedFarmData): Promise<void> {
  try {
    const query = `
      INSERT INTO farms (
        id, name, address, postcode, lat, lng, 
        verified_photo_url, produce_tags, website, phone, 
        email, description, opening_hours, source_url, 
        crawl_timestamp, status, rating, review_count,
        social_media, data_quality_score
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 
        $11, $12, $13, $14, $15, $16, $17, $18, $19, $20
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
        rating = EXCLUDED.rating,
        review_count = EXCLUDED.review_count,
        social_media = EXCLUDED.social_media,
        data_quality_score = EXCLUDED.data_quality_score,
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
      'draft',
      farmData.rating || null,
      farmData.review_count || null,
      farmData.social_media ? JSON.stringify(farmData.social_media) : null,
      farmData.data_quality_score
    ]);

    console.log(`✅ Inserted farm: ${farmData.name} (${farmData.postcode}) - Quality: ${farmData.data_quality_score}/100`);
  } catch (error) {
    console.error(`❌ Failed to insert farm ${farmData.name}:`, error);
    throw error;
  }
}

// PuredgeOS 2.0: Advanced crawling function
async function advancedCrawlFarmData(): Promise<void> {
  console.log("🚀 Starting Advanced Crawl4AI Farm Data Collection...");
  
  let totalFarms = 0;
  let successfulFarms = 0;
  let failedFarms = 0;
  let totalQualityScore = 0;

  try {
    // Import Crawl4AI dynamically
    const { AsyncWebCrawler, JsonCssExtractionStrategy, LLMExtractionStrategy } = await import('crawl4ai');
    const { BrowserConfig, CrawlerRunConfig } = await import('crawl4ai/async_configs');

    // Initialize browser config with advanced settings
    const browserConfig = BrowserConfig({
      browser_type: "chromium",
      headless: true,
      verbose: false,
      timeout: ADVANCED_CRAWL_CONFIG.rateLimiting.timeout
    });

    // Process each source
    for (const source of ADVANCED_CRAWL_CONFIG.sources) {
      console.log(`\n📡 Crawling source: ${source.name} (${source.url})`);
      
      try {
        let crawlerConfig;
        
        // Choose extraction strategy based on source type
        switch (source.strategy) {
          case 'css_extraction':
            crawlerConfig = CrawlerRunConfig({
              extraction_strategy: JsonCssExtractionStrategy(ADVANCED_EXTRACTION_STRATEGIES.css_extraction)
            });
            break;
          case 'javascript_extraction':
            crawlerConfig = CrawlerRunConfig({
              extraction_strategy: JsonCssExtractionStrategy(ADVANCED_EXTRACTION_STRATEGIES.javascript_extraction)
            });
            break;
          case 'llm_extraction':
            crawlerConfig = CrawlerRunConfig({
              extraction_strategy: LLMExtractionStrategy(ADVANCED_EXTRACTION_STRATEGIES.llm_extraction)
            });
            break;
          default:
            crawlerConfig = CrawlerRunConfig({
              extraction_strategy: JsonCssExtractionStrategy(ADVANCED_EXTRACTION_STRATEGIES.css_extraction)
            });
        }

        const crawler = new AsyncWebCrawler(config=browserConfig);
        
        // Crawl the source
        const result = await crawler.arun(url=source.url, config=crawlerConfig);
        
        if (result && result.extracted_content) {
          const farms = JSON.parse(result.extracted_content);
          console.log(`📊 Found ${farms.length} potential farms`);
          
          // Process each farm
          for (const rawFarm of farms) {
            totalFarms++;
            
            try {
              // Normalize the data
              const normalizedData = enhancedNormalizeFarmData(rawFarm, source.url);
              
              // Validate required fields
              if (!normalizedData.name || !normalizedData.address || !normalizedData.postcode) {
                console.warn(`⚠️ Skipping farm with missing required fields:`, normalizedData);
                failedFarms++;
                continue;
              }

              // Enhanced geocoding
              const coordinates = await enhancedGeocodeAddress(normalizedData.address!, normalizedData.postcode!);
              if (!coordinates) {
                console.warn(`⚠️ Could not geocode: ${normalizedData.address}, ${normalizedData.postcode}`);
                failedFarms++;
                continue;
              }

              // Create complete farm data
              const farmData: AdvancedFarmData = {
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
                rating: normalizedData.rating,
                review_count: normalizedData.review_count,
                social_media: normalizedData.social_media,
                source_url: normalizedData.source_url,
                crawl_timestamp: normalizedData.crawl_timestamp,
                data_quality_score: 0 // Will be calculated below
              };

              // Calculate data quality score
              farmData.data_quality_score = calculateDataQualityScore(farmData);

              // Validate with Zod schema
              const validatedData = AdvancedFarmDataSchema.parse(farmData);
              
              // Insert into database
              await enhancedInsertFarmData(validatedData);
              successfulFarms++;
              totalQualityScore += farmData.data_quality_score;
              
              // Rate limiting
              await new Promise(resolve => setTimeout(resolve, 1000 / ADVANCED_CRAWL_CONFIG.rateLimiting.requestsPerSecond));
              
            } catch (error) {
              console.error(`❌ Failed to process farm:`, error);
              failedFarms++;
            }
          }
        }
        
        await crawler.close();
        
        // Delay between sources
        await new Promise(resolve => setTimeout(resolve, ADVANCED_CRAWL_CONFIG.rateLimiting.delayBetweenSources));
        
      } catch (error) {
        console.error(`❌ Failed to crawl ${source.name}:`, error);
      }
    }

    // PuredgeOS 2.0: Advanced summary report
    const averageQualityScore = successfulFarms > 0 ? totalQualityScore / successfulFarms : 0;
    
    console.log("\n📈 Advanced Crawl4AI Farm Data Collection Summary:");
    console.log(`   Total farms processed: ${totalFarms}`);
    console.log(`   Successful insertions: ${successfulFarms}`);
    console.log(`   Failed processing: ${failedFarms}`);
    console.log(`   Success rate: ${((successfulFarms / totalFarms) * 100).toFixed(1)}%`);
    console.log(`   Average data quality score: ${averageQualityScore.toFixed(1)}/100`);

  } catch (error) {
    console.error("❌ Advanced Crawl4AI import or execution failed:", error);
    console.log("💡 Make sure Crawl4AI is properly installed: npm install crawl4ai");
  }
}

// PuredgeOS 2.0: Main execution
async function run() {
  console.log("🌾 PuredgeOS 2.0 Advanced Farm Data Pipeline - Crawl4AI Integration");
  console.log("=" .repeat(70));
  
  try {
    await advancedCrawlFarmData();
    console.log("\n✅ Advanced farm data crawling completed successfully!");
  } catch (error) {
    console.error("❌ Advanced farm data crawling failed:", error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

run().catch(e => { 
  console.error("❌ Advanced pipeline execution failed:", e); 
  process.exit(1); 
});
