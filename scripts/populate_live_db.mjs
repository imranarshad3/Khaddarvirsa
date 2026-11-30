import fs from 'node:fs';
import { createClient } from '@libsql/client';

const env = Object.fromEntries(
  fs.readFileSync('.env.local', 'utf8')
    .split('\n')
    .filter(l => l.includes('='))
    .map(l => {
      const [k, ...v] = l.split('=');
      return [k.trim(), v.join('=').trim().replace(/^["']|["']$/g, '')];
    })
);

if (!env.TURSO_DATABASE_URL) {
  console.error('TURSO_DATABASE_URL not set in .env.local');
  process.exit(1);
}

const c = createClient({
  url: env.TURSO_DATABASE_URL,
  authToken: env.TURSO_AUTH_TOKEN
});

const pagesData = [
  {
    slug: 'about-us',
    title: 'Our Story',
    meta_description: 'About Khaddar Virsa: Authentic Kamalia handwoven khaddar suit fabrics for men, crafted with traditional artisan looms and pure combed cotton.',
    body: `# Heritage in Every Weave

Khaddar Virsa was born out of a deep reverence for Pakistan's rich textile heritage, particularly the legendary handloom tradition of Kamalia. For generations, the master weavers of Kamalia have spun raw, pure cotton into durable, breathable, and deeply textured khaddar that stands the test of time.

# The Art of Handcrafted Khaddar

Unlike mass-produced synthetic blends, our unstitched men's suits are crafted using traditional pit-looms and handlooms. Every warp and weft is woven with patience, yielding a fabric that feels soft against the skin, breathes effortlessly in the transitional months, and provides cozy natural warmth during winter.

- 100% Pure Combed Cotton & Natural Yarns
- Generous Standard Cut: 7.0 meters length × 1.0 yard width
- Fade-Resistant & Pre-Shrunk Dyeing Methods
- Authentic Kamalia Heritage Certified

# Our Direct-to-Door Promise

We believe quality clothing should be honest, accessible, and dependable. By delivering directly from our artisans to your doorstep via Cash on Delivery nationwide, we eliminate middlemen and pass genuine value straight to our patrons.`
  },
  {
    slug: 'return-policy',
    title: 'Delivery & Returns Policy',
    meta_description: 'Khaddar Virsa 7-Day Return and Exchange Policy: Easy Cash on Delivery returns, courier replacement, and defect guarantee for men unstitched khaddar.',
    body: `# 7-Day Exchange & Return Policy

At Khaddar Virsa, we stand firmly behind the quality of every unstitched khaddar suit we dispatch. If your order does not meet your expectations, we offer a straightforward, hassle-free 7-day exchange and return policy.

# Conditions for Return & Exchange

You may request an exchange or return within 7 days of receiving your parcel if:
- The fabric has a manufacturing defect, weave fault, or color variation.
- The item delivered does not match what you ordered.
- You received the wrong colorway or SKU.

# Return Guidelines
- The fabric must remain unstitched, uncut, and in its original condition with all tags and packaging intact.
- Washed or tailored suits cannot be accepted for return or exchange.

# How to Initiate a Return
- Send a WhatsApp message to +92 342 4307737 with your order number (e.g., KK1A2B3C4D) and a brief photo of the parcel/fabric.
- Our customer care team will arrange an exchange dispatch or provide the courier return address.
- In case of an approved return, your refund will be transferred via EasyPaisa, JazzCash, or Direct Bank Transfer within 3 working days of receiving the returned item.

# Shipping & Delivery Time
- We deliver nationwide across Pakistan within 3 to 5 business days via courier partners (TCS, Leopards, Trax).
- Cash on Delivery (COD) is available on all orders nationwide.`
  },
  {
    slug: 'terms',
    title: 'Terms & Conditions',
    meta_description: 'Terms and Conditions for Khaddar Virsa: Ordering guidelines, Cash on Delivery verification, delivery timelines, and customer rights.',
    body: `# Terms of Service

Welcome to Khaddar Virsa (khaddarvirsa.store). By placing an order on our store, you agree to the following terms and guidelines.

# Order Placement & Verification

- Orders placed on our website are confirmed via telephone or WhatsApp before dispatch.
- Please provide an active, valid Pakistani mobile number (03XXXXXXXXX). If our team is unable to reach you after 3 attempts, the order may be cancelled.
- We reserve the right to cancel orders with fictitious contact details, unreachable addresses, or suspected fraudulent activity.

# Cash on Delivery (COD) Guidelines

- Cash on Delivery is offered across all major cities and towns in Pakistan.
- Customers are requested to keep the exact cash ready when the courier arrives.
- Under standard courier operational guidelines in Pakistan, parcels cannot be opened or unsealed prior to payment handover. Once received, you have full protection under our 7-day return and exchange policy.

# Pricing & Product Accuracy

- All prices are quoted in Pakistani Rupees (PKR) and include all applicable product taxes.
- We strive for accurate color representation; however, minor variations may occur depending on screen calibration and lighting conditions.`
  },
  {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    meta_description: 'Privacy Policy of Khaddar Virsa: How we collect, use, and protect your personal information and contact details during order fulfillment.',
    body: `# Your Privacy Matters

Khaddar Virsa respects your privacy and is dedicated to keeping your personal data secure. This policy outlines how your information is handled when you browse or order from khaddarvirsa.store.

# Information We Collect

When you check out as a guest or contact our customer care, we collect:
- Full Name
- Delivery Address and City
- Mobile Phone Number
- Email Address (optional, used for confirmation receipts and tracking updates)
- Order history and courier dispatch status

# How We Use Your Information

We use your information strictly for commercial fulfillment:
- Processing, verifying, and dispatching your Cash on Delivery parcel.
- Providing courier tracking updates and WhatsApp order support.
- Alerting you to new seasonal arrivals if you subscribe to our newsletter.

# Data Security & Protection
- We never sell, rent, or trade your personal information with any third-party marketing companies.
- Your contact details are shared only with our contracted logistics courier partners (TCS, Leopards, Trax) solely for the delivery of your package.`
  },
  {
    slug: 'faq',
    title: 'Frequently Asked Questions (FAQs)',
    meta_description: 'Frequently Asked Questions about Khaddar Virsa: Fabric suit length, washing instructions, delivery timeline, and Cash on Delivery.',
    body: `# Frequently Asked Questions

# What is the cutting and size of the unstitched suit?
Every Khaddar Virsa suit comes in a generous, standard Pakistani cut of 7.0 meters in length and 1.0 yard (36 inches) in width (arz). This is sufficient for tall and heavy sizes to be tailored comfortably into a complete Kurta and Shalwar/Trouser.

# Is the fabric pure cotton?
Yes. Our Cotton Khaddi and Winter Khaddar suits are woven from 100% natural cotton yarns on traditional handlooms and power-assisted pit looms, offering maximum comfort, breathability, and durability.

# How should I wash and care for handloom khaddar?
- We recommend shrinking (soaking in clean, lukewarm water for 15 minutes) before handing to your tailor.
- Hand wash or gentle machine wash in cold water with mild detergent.
- Do not use bleach or harsh stain removers.
- Dry in shade to preserve color vibrancy. Iron on moderate heat while slightly damp.

# How long does delivery take?
Orders are typically dispatched within 24 to 48 hours of phone confirmation. Delivery takes 3 to 5 working days across Pakistan.

# Can I check the suit before paying the courier?
Courier companies in Pakistan operate under a strict "handover upon payment" policy. However, you are 100% covered by our 7-Day Money-Back & Exchange Guarantee if you find any flaw after opening the parcel.`
  },
  {
    slug: 'locations',
    title: 'Our Outlets & Showrooms',
    meta_description: 'Khaddar Virsa locations, workshop, and retail outlet in Kamalia, Punjab, Pakistan.',
    body: `# Visit Khaddar Virsa

Experience the authenticity and texture of genuine Kamalia khaddar in person at our workshop and retail display center.

# Main Kamalia Center
- Address: Main Bazar, Near Textile Market, Kamalia, District Toba Tek Singh, Punjab, Pakistan
- Helpline & WhatsApp: +92 342 4307737
- Email: care@khaddarvirsa.store / khaddarvirsa1@gmail.com
- Hours: Monday – Saturday, 10:00 AM – 8:00 PM PKT

# Online Direct Orders
Our online portal khaddarvirsa.store ships nationwide across all 4 provinces, Azad Kashmir, and Gilgit-Baltistan with Cash on Delivery to your doorstep.`
  }
];

async function updateDb() {
  console.log('1. Updating pages table with comprehensive legal and policy copy...');
  for (const p of pagesData) {
    await c.execute({
      sql: "INSERT OR REPLACE INTO pages (slug, title, body, meta_description, updated_at) VALUES (?, ?, ?, ?, datetime('now'))",
      args: [p.slug, p.title, p.body, p.meta_description]
    });
    console.log(`  Updated page: /${p.slug} (${p.title})`);
  }

  console.log('2. Updating contact settings with physical address and branded email...');
  const newContact = {
    address: ['Main Bazar, Textile Market, Kamalia, District Toba Tek Singh, Punjab, Pakistan'],
    email: ['care@khaddarvirsa.store', 'khaddarvirsa1@gmail.com'],
    phone: ['+92 342 4307737']
  };

  await c.execute({
    sql: "UPDATE settings SET value = ? WHERE key = 'contact'",
    args: [JSON.stringify(newContact)]
  });
  console.log('  Updated contact settings:', newContact);

  console.log('3. Verifying updated pages...');
  const check = await c.execute('SELECT slug, title, length(body) as body_len FROM pages');
  console.log('  Pages in database now:');
  for (const r of check.rows) {
    console.log(`    /${r.slug}: ${r.title} (body length: ${r.body_len} chars)`);
  }

  console.log('Database successfully updated!');
}

updateDb().catch(err => {
  console.error('Update failed:', err);
  process.exit(1);
});
