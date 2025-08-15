# 🌾 PuredgeOS 2.0 Farm Data Pipeline - Crawl4AI Integration

This document explains how to use Crawl4AI to collect real farm data from various web sources and integrate it into our farm companion application.

## 🚀 Quick Start

### 1. Test the Integration
```bash
npm run crawl:test
```
This will test both the Crawl4AI installation and database connection.

### 2. Run Basic Crawling
```bash
npm run crawl
```
This runs the basic Crawl4AI integration with farm shop directories.

### 3. Run Advanced Crawling
```bash
npm run crawl:advanced
```
This runs the advanced version with multiple data sources and enhanced features.

## 📊 Data Sources

### Farm Shop Directories
- **Farm Shop Directory UK**: https://www.farmshopdirectory.co.uk/
- **Local Food Britain**: https://www.localfoodbritain.com/farm-shops/
- **Farm Retail Association**: https://www.farmretail.co.uk/find-a-farm-shop/

### Business Directories
- **Yell Farm Shops**: UK business directory
- **Social Media**: Facebook Pages for farm shops

### Google Places (Alternative)
- Web scraping of Google Maps search results
- Multiple search terms for comprehensive coverage

## 🔧 Configuration

### Basic Configuration (`src/ingest/crawl.ts`)
```typescript
const CRAWL_CONFIG = {
  sources: [
    {
      name: "Farm Shop Directory UK",
      url: "https://www.farmshopdirectory.co.uk/",
      strategy: "directory"
    }
  ]
};
```

### Advanced Configuration (`src/ingest/crawl-advanced.ts`)
```typescript
const ADVANCED_CRAWL_CONFIG = {
  sources: [
    // Multiple sources with different strategies
  ],
  rateLimiting: {
    requestsPerSecond: 1,
    delayBetweenSources: 5000,
    maxRetries: 3,
    timeout: 30000
  }
};
```

## 🎯 Extraction Strategies

### 1. CSS-Based Extraction
For static directory pages with predictable HTML structure:
```typescript
const css_extraction = {
  schema: {
    name: "Farm Directory",
    baseSelector: ".farm-shop-item, .listing-item",
    fields: [
      { name: "name", selector: "h2, h3", type: "text" },
      { name: "address", selector: ".address", type: "text" },
      { name: "postcode", selector: ".postcode", type: "text" }
    ]
  }
};
```

### 2. JavaScript-Based Extraction
For dynamic content (React, Vue, etc.):
```typescript
const javascript_extraction = {
  schema: {
    name: "Dynamic Content",
    fields: [
      // Fields that require JavaScript execution
    ]
  }
};
```

### 3. LLM-Based Extraction
For complex, unstructured pages:
```typescript
const llm_extraction = {
  schema: {
    name: "LLM Extraction",
    extraction_type: "llm_extraction",
    llm_config: {
      provider: "openai",
      model: "gpt-4",
      temperature: 0.1
    },
    extraction_prompt: "Extract farm shop information..."
  }
};
```

## 📈 Data Quality Scoring

The advanced crawler includes a data quality scoring system:

| Field Category | Points | Description |
|----------------|--------|-------------|
| Required Fields | 40 | Name, address, postcode, coordinates |
| Contact Info | 30 | Phone, email, website |
| Additional Info | 20 | Description, opening hours, produce tags |
| Enhanced Data | 10 | Ratings, review counts |

**Total Score: 100 points**

## 🗺️ Geocoding

### Primary Service: OpenStreetMap Nominatim
- Free, reliable geocoding
- UK-specific searches
- Rate-limited but sufficient for our needs

### Fallback Strategy
1. Full address geocoding
2. Postcode-only geocoding
3. Manual review for failed cases

## 🛡️ Data Validation

### Zod Schema Validation
```typescript
const FarmDataSchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1),
  postcode: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  // ... additional fields
});
```

### Data Normalization
- **Names**: Trimmed and cleaned
- **Addresses**: Standardized format
- **Postcodes**: Uppercase, UK format
- **Phone Numbers**: Digits and symbols only
- **Websites**: HTTPS prefix added
- **Emails**: Lowercase, validated format

## 📊 Database Schema

### Farms Table Structure
```sql
CREATE TABLE farms (
  id UUID PRIMARY KEY,
  name VARCHAR NOT NULL,
  address VARCHAR NOT NULL,
  postcode VARCHAR NOT NULL,
  lat DECIMAL(10, 8) NOT NULL,
  lng DECIMAL(11, 8) NOT NULL,
  verified_photo_url VARCHAR,
  produce_tags JSONB,
  website VARCHAR,
  phone VARCHAR,
  email VARCHAR,
  description TEXT,
  opening_hours VARCHAR,
  source_url VARCHAR NOT NULL,
  crawl_timestamp TIMESTAMP NOT NULL,
  status VARCHAR DEFAULT 'draft',
  rating DECIMAL(3, 2),
  review_count INTEGER,
  social_media JSONB,
  data_quality_score INTEGER,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

## 🔄 Data Flow

1. **Source Discovery**: Identify farm shop websites and directories
2. **Content Extraction**: Use Crawl4AI to extract structured data
3. **Data Normalization**: Clean and standardize extracted data
4. **Geocoding**: Convert addresses to coordinates
5. **Validation**: Ensure data meets schema requirements
6. **Quality Scoring**: Assess completeness and accuracy
7. **Database Insertion**: Store with conflict resolution
8. **Status Management**: New farms start as 'draft'

## 🚦 Rate Limiting & Politeness

### Respectful Crawling
- **1 request per second** per source
- **5-second delays** between different sources
- **30-second timeouts** for slow pages
- **3 retry attempts** for failed requests

### Error Handling
- Graceful degradation for failed sources
- Detailed logging for debugging
- Summary reports with success rates

## 📋 Usage Examples

### Basic Crawling
```bash
# Test the integration
npm run crawl:test

# Run basic crawling
npm run crawl

# Check the results
psql -d your_database -c "SELECT name, postcode, data_quality_score FROM farms ORDER BY created_at DESC LIMIT 10;"
```

### Advanced Crawling
```bash
# Run advanced crawling with multiple sources
npm run crawl:advanced

# Monitor progress in real-time
tail -f logs/crawl.log
```

### Custom Configuration
```typescript
// Modify src/ingest/crawl.ts to add new sources
const CRAWL_CONFIG = {
  sources: [
    // Add your custom sources here
    {
      name: "My Custom Directory",
      url: "https://example.com/farm-shops",
      strategy: "directory"
    }
  ]
};
```

## 🔍 Monitoring & Debugging

### Console Output
The crawler provides detailed console output:
```
🚀 Starting Crawl4AI farm data collection...
📡 Crawling source: Farm Shop Directory UK
📊 Found 25 potential farms
✅ Inserted farm: Old Hall Farm (B10 0AA) - Quality: 85/100
📈 Summary: 25 processed, 23 successful, 2 failed
```

### Database Queries
```sql
-- Check recent crawls
SELECT name, postcode, data_quality_score, crawl_timestamp 
FROM farms 
ORDER BY crawl_timestamp DESC 
LIMIT 10;

-- Find high-quality data
SELECT name, postcode, data_quality_score 
FROM farms 
WHERE data_quality_score >= 80 
ORDER BY data_quality_score DESC;

-- Check source distribution
SELECT source_url, COUNT(*) as farm_count 
FROM farms 
GROUP BY source_url 
ORDER BY farm_count DESC;
```

## 🛠️ Troubleshooting

### Common Issues

1. **Crawl4AI Import Error**
   ```bash
   npm install crawl4ai
   npm run crawl:test
   ```

2. **Database Connection Error**
   ```bash
   # Check .env file
   cat .env
   
   # Test database connection
   npm run crawl:test
   ```

3. **Geocoding Failures**
   - Check internet connection
   - Verify address format
   - Review OpenStreetMap rate limits

4. **Low Success Rate**
   - Check source website structure
   - Update CSS selectors
   - Review error logs

### Debug Mode
```typescript
// Enable verbose logging
const browserConfig = BrowserConfig({
  browser_type: "chromium",
  headless: false, // Show browser window
  verbose: true    // Detailed logging
});
```

## 🔮 Future Enhancements

### Planned Features
- **Machine Learning**: Improve extraction accuracy
- **Image Processing**: Extract farm photos
- **Social Media Integration**: Real-time updates
- **API Integration**: Google Places API
- **Automated Scheduling**: Daily/weekly crawls

### Performance Optimization
- **Parallel Processing**: Multiple sources simultaneously
- **Caching**: Reduce redundant requests
- **Incremental Updates**: Only crawl changed content
- **Distributed Crawling**: Multiple servers

## 📚 Resources

- [Crawl4AI Documentation](https://docs.crawl4ai.com/)
- [OpenStreetMap Nominatim API](https://nominatim.org/release-docs/latest/api/Overview/)
- [Zod Schema Validation](https://zod.dev/)
- [PostgreSQL JSONB](https://www.postgresql.org/docs/current/datatype-json.html)

---

**PuredgeOS 2.0 Compliance**: This integration follows PuredgeOS 2.0 clarity standards with comprehensive error handling, data validation, and quality scoring to ensure reliable farm data collection.
