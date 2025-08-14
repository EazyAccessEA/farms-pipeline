import { createReadStream } from "fs";
import { parse } from "csv-parse";
import { randomUUID } from "crypto";
import { pool } from "../lib/db.js";
import { Listing } from "../lib/validate.js";
import { normalizePostcode } from "../lib/normalize.js";

async function run() {
  const rows: any[] = [];
  const parser = createReadStream("data/seed_verified.csv").pipe(parse({ columns: true, trim: true }));
  for await (const rec of parser) rows.push(rec);

  for (const r of rows) {
    const listing = {
      id: r.id || randomUUID(),
      name: r.name,
      address: r.address,
      postcode: normalizePostcode(r.postcode),
      lat: Number(r.lat),
      lng: Number(r.lng),
      record_status: "verified" as const,
      verified_photo_url: r.verified_photo_url || null,
      produce_tags: r.produce_tags ? r.produce_tags.split("|") : []
    };
    const parsed = Listing.safeParse(listing);
    if (!parsed.success) {
      console.error("Invalid record:", listing.name, parsed.error.flatten());
      continue;
    }
    await pool.query(
      `insert into farm_shops (id,name,address,postcode,lat,lng,record_status,verified_photo_url,produce_tags,created_at,updated_at)
       values ($1,$2,$3,$4,$5,$6,'verified',$7,$8, now(), now())
       on conflict (id) do nothing`,
      [listing.id, listing.name, listing.address, listing.postcode, listing.lat, listing.lng, listing.verified_photo_url, listing.produce_tags]
    );
  }
  await pool.end();
  console.log(`Inserted ${rows.length} verified listings (skipped invalid).`);
}
run().catch(e => { console.error(e); process.exit(1); });
