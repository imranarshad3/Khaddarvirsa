import type { FaqItem } from './seo';

/**
 * Khaddar guides — the content hub (SEO/AEO, Dec 19 2026).
 *
 * Drafted Dec 7, quality-checked and published Dec 19. Rules: only verified
 * facts (100% cotton khaddar, 7-metre unstitched men's suits, Kamalia,
 * COD across Pakistan, 7-day return/exchange). No invented prices, awards,
 * founding years or fabric specs. Prices live on product pages, never here.
 */
export type GuideSection = { heading: string; paragraphs?: string[]; bullets?: string[] };
export type Guide = {
  slug: string;
  title: string;
  description: string;
  intro: string;
  sections: GuideSection[];
  faqs: FaqItem[];
};

export const GUIDES: Guide[] = [
  {
    slug: 'complete-guide-to-khaddar-fabric',
    title: 'Complete Guide to Khaddar Fabric',
    description:
      'What khaddar fabric is, how to recognise good Kamalia khaddar, why unstitched 7-metre suits are the norm in Pakistan, and how to wash and care for khaddar.',
    intro:
      'Khaddar (also spelled khadi) is a handwoven cotton fabric with a long history in South Asia. It is woven from cotton yarn on handlooms, which gives it a slightly textured, matte surface that looks different from smooth mill-made cotton. That weave is what makes khaddar feel warm and substantial without being heavy — one of the reasons it is a winter staple in Pakistan.',
    sections: [
      {
        heading: 'What makes khaddar different from ordinary cotton?',
        bullets: [
          'Texture: the handloom weave leaves a visible, slightly uneven grain. That texture is a feature, not a flaw — it is how you can tell real khaddar from printed imitations.',
          'Warmth: khaddar traps a little more air than fine lawn or cambric, so it feels noticeably warmer. That is why it is sold mainly as winter wear.',
          'Durability: the yarns are thicker and the weave is tighter than summer cotton. A well-made khaddar suit lasts for seasons, and the fabric softens with each wash instead of wearing thin.',
          'Breathability: it is still 100% cotton, so it breathes. It keeps you warm without the clammy feeling of synthetic winter fabrics.',
        ],
      },
      {
        heading: 'How to tell good khaddar when you are buying',
        bullets: [
          'Feel the weave. Run your fingers across the cloth — you should feel a clear grain, not a perfectly smooth surface.',
          'Check the weight. Good winter khaddar has body: it drapes rather than flopping flat, and it does not feel papery.',
          'Look at the edges. A genuine handloom edge is rarely perfectly uniform.',
          'Ask what it is made of. Khaddar Virsa suits are 100% cotton khaddar — if a seller cannot tell you the fibre content, be cautious.',
          'Check the length. An unstitched men\'s suit in Pakistan is traditionally 7 metres — enough for a full shalwar kameez with room for your tailor\'s cutting.',
        ],
      },
      {
        heading: 'Unstitched vs stitched',
        paragraphs: [
          'Khaddar is most commonly sold unstitched in Pakistan, and there is a good reason: a 7-metre length lets your own tailor cut the suit to your exact measurements, choose the collar and cuff style you like, and match the shalwar to the kameez. Stitched suits are convenient, but unstitched gives you the fit and the fabric choice.',
        ],
      },
      {
        heading: 'How to wash and care for khaddar',
        bullets: [
          'First wash: wash separately in cold water. Like most cotton, khaddar can release a little loose dye on the first wash, especially in darker colours.',
          'Water temperature: cold or lukewarm. Hot water shrinks cotton and fades colour faster.',
          'Detergent: a mild detergent is enough. Avoid bleach — it weakens cotton fibres and strips colour.',
          'Drying: dry in shade. Direct sun fades dark colours over time.',
          'Ironing: iron on a medium cotton setting, ideally while the fabric is slightly damp, or use steam. The texture relaxes and the suit looks crisp again.',
          'Storage: store folded in a dry place, away from damp, which prevents mildew.',
        ],
      },
      {
        heading: 'When to wear khaddar',
        paragraphs: [
          'Khaddar is a winter and cool-weather fabric. In Pakistan it is the natural choice from roughly October to March, for daily wear, office wear and family gatherings. Lighter khaddar (often called cotton khaddi) also works in the in-between months. In peak summer, most people switch to lawn — khaddar would simply be too warm.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Does khaddar shrink?',
        a: 'All pure cotton can shrink slightly on the first wash, especially in hot water. Washing in cold water and drying in shade keeps shrinkage minimal, and many tailors account for this when cutting.',
      },
      {
        q: 'Is khaddar only for men?',
        a: 'No. Khaddar is worn by men, women and children across Pakistan. Khaddar Virsa sells men\'s unstitched khaddar suits, but the fabric itself is for everyone.',
      },
      {
        q: 'Why is Kamalia known for khaddar?',
        a: 'Kamalia, in District Toba Tek Singh, Punjab, is a historic centre of handloom weaving in Pakistan. The town\'s weavers have produced khaddar for generations, and its textile market is where much of the country\'s khaddar trade happens.',
      },
    ],
  },
  {
    slug: 'how-to-style-khaddar-in-winter',
    title: 'How to Style Khaddar Suits in Winter',
    description:
      'How to style men\'s khaddar shalwar kameez in a Pakistani winter: colours, waistcoats, shawls, footwear, and what to wear to the office, weddings and Friday prayers.',
    intro:
      'Winter dressing in Pakistan has one recurring problem: mornings are cold, afternoons are mild, and evenings turn cold again. Khaddar handles that range better than most fabrics because it is warm without being heavy, and because a shalwar kameez in khaddar looks right almost everywhere — at home, at the office, at a family dinner, at Friday prayers.',
    sections: [
      {
        heading: 'Start with the colour',
        bullets: [
          'Everyday neutrals: off-white, cream, light grey and beige pair with anything and look clean even after a long day.',
          'Winter depth: charcoal, navy, dark brown and deep green read as winter colours and hide dust well in the dry winter months.',
          'A little colour: maroon, mustard and rust add warmth to a winter wardrobe without being loud. One coloured suit among neutrals is enough to start with.',
        ],
      },
      {
        heading: 'The classic: plain khaddar shalwar kameez',
        paragraphs: [
          'A plain suit in a good colour, cut well by your tailor, needs almost nothing else. Keep the collar neat, the cuffs simple, and let the fabric\'s texture do the work. This is the outfit for office days and everyday errands.',
        ],
      },
      {
        heading: 'Layering for colder mornings',
        bullets: [
          'Waistcoat: a plain or lightly textured waistcoat over a khaddar kameez is the most versatile winter layer in Pakistan. It adds real warmth and instantly makes the outfit look dressed up.',
          'Shawl: a woollen shawl over the shoulders is the traditional answer to a cold evening, and it works with every colour of khaddar.',
          'Sweater underneath: on the coldest days, a thin sweater under the kameez, with the collar showing, is practical and invisible.',
        ],
      },
      {
        heading: 'Footwear',
        bullets: [
          'Peshawari chappal: the default with shalwar kameez, and it works in winter too.',
          'Khussa: for weddings and formal evenings.',
          'Closed shoes: for office wear or very cold days, a simple leather shoe with a khaddar suit looks tidy and intentional.',
        ],
      },
      {
        heading: 'Weddings, office and daily wear',
        paragraphs: [
          'For weddings and formal events, choose a darker shade — charcoal, navy or deep maroon — and add a waistcoat in a complementary tone. Keep accessories minimal: a clean watch, neat shoes and a pressed shawl if the evening is cold. The fabric\'s own texture gives the outfit depth, so you do not need loud patterns.',
          'For office and daily wear, lighter shades such as cream, light grey and sky read as fresh and professional. A plain suit with no waistcoat is comfortable for a full working day, and the cotton breathes, so you do not overheat indoors.',
        ],
      },
      {
        heading: 'A simple winter wardrobe plan',
        paragraphs: [
          'If you are starting from scratch, three suits cover most of winter: one light neutral for daily wear, one dark shade for evenings and formal occasions, and one mid-tone colour you enjoy wearing. Add one waistcoat and one shawl, and you have a complete winter rotation. Fit first, press before wearing, and match rather than clash: if the waistcoat has a pattern, keep the suit plain.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Which khaddar colour is best for winter?',
        a: 'Charcoal, navy, dark brown, deep green and maroon read as winter colours and hide dust well. Cream, off-white and light grey are winter classics for daily and office wear.',
      },
      {
        q: 'How many khaddar suits do I need for winter?',
        a: 'Three suits cover most of a Pakistani winter: one light neutral for daily wear, one dark shade for evenings and formal occasions, and one mid-tone colour you enjoy. Add a waistcoat and a shawl for colder days.',
      },
    ],
  },
  {
    slug: 'how-to-choose-the-right-winter-outfit',
    title: 'How to Choose the Right Winter Outfit in Pakistan',
    description:
      'Choosing a winter outfit in Pakistan: khaddar vs wool blends vs karandi, unstitched 7-metre suits vs ready-made, how many suits you need, and fit checks.',
    intro:
      'Pakistan\'s winter is not one season — it changes by city and by month. Lahore and Islamabad get genuinely cold mornings, Karachi stays mild, and northern areas need serious layering. Before buying, think about your own routine: how early you leave home, whether you spend the day indoors or outdoors, and whether the same outfit must work from morning to evening.',
    sections: [
      {
        heading: 'Choose the fabric first, the colour second',
        bullets: [
          'Khaddar (100% cotton): the default winter fabric. Warm, breathable, durable, and appropriate for daily wear, office and gatherings.',
          'Wool blends: warmer than khaddar and better for the coldest weeks and northern areas, but heavier and harder to care for.',
          'Karandi: a heavier handwoven fabric, good for deep winter, with a more formal feel.',
          'Lawn and fine cotton: wrong for winter — save them for summer.',
        ],
        paragraphs: [
          'If you only buy one winter fabric, make it khaddar. It covers the widest range of temperatures and occasions.',
        ],
      },
      {
        heading: 'Unstitched or ready-made?',
        paragraphs: [
          'Unstitched (7 metres for a men\'s suit) means you choose the fabric and your tailor cuts it to your measurements — better fit, and your choice of collar, cuffs and pocket style. Ready-made is faster, but sizes are standard and your body is not. For a winter wardrobe you will wear for months, unstitched is usually worth the extra day it takes.',
        ],
      },
      {
        heading: 'How many suits do you need?',
        bullets: [
          'One light neutral (cream, off-white, light grey) for daily wear.',
          'One dark shade (charcoal, navy, dark brown) for evenings and formal occasions.',
          'One colour you like (maroon, green, mustard), so the wardrobe does not feel like a uniform.',
          'Optional: one more neutral if you wear shalwar kameez every day.',
        ],
        paragraphs: ['Add one waistcoat and one shawl and you are covered from October to March.'],
      },
      {
        heading: 'Check the fit before you commit',
        bullets: [
          'Shoulders: the seam should sit at the edge of your shoulder, not drooping down the arm.',
          'Sleeves: the cuff should reach your wrist bone when your arm hangs naturally.',
          'Length: the kameez should cover the knee area comfortably without pulling when you sit.',
          'Shalwar: comfortable at the waist with enough room to sit and walk — too tight is the most common mistake.',
        ],
        paragraphs: [
          'If you are buying unstitched, tell your tailor how you will wear it — with a waistcoat, or with a sweater underneath — so the cut allows for it.',
        ],
      },
      {
        heading: 'A simple decision checklist',
        bullets: [
          'Is it warm enough for my mornings?',
          'Will I be comfortable in it indoors in the afternoon?',
          'Does it fit my daily life — office, home, mosque, family events?',
          'Can I wash and care for it easily? Wash khaddar in cold water and dry in shade.',
          'Do I already own something almost identical? If yes, buy a different colour.',
        ],
      },
    ],
    faqs: [
      {
        q: 'What is the best winter fabric for men in Pakistan?',
        a: 'Khaddar — 100% cotton, handwoven — is the default winter fabric in Pakistan: warm, breathable and durable for daily wear, office and gatherings from roughly October to March. Wool blends suit the coldest northern areas; karandi is a heavier, more formal option.',
      },
      {
        q: 'Is unstitched khaddar better than ready-made?',
        a: 'For fit, yes: a 7-metre unstitched suit lets your tailor cut to your exact measurements and your choice of collar and cuffs. Ready-made is faster, but sizes are standard.',
      },
    ],
  },
  {
    slug: 'khaddar-vs-linen',
    title: 'Khaddar vs Linen: Key Differences',
    description:
      'Khaddar vs linen compared: fibre, warmth, season, creasing, durability, care and look — and which fabric to buy for a Pakistani winter or summer.',
    intro:
      'Khaddar is a handwoven cotton fabric made for cool weather. Linen is a woven fabric made from flax, made for hot weather. They are almost opposites — and that is the whole point of the comparison. If you are choosing between them, you are really choosing between winter and summer.',
    sections: [
      {
        heading: 'What each fabric is',
        bullets: [
          'Khaddar: cotton yarn woven on handlooms. Slightly textured, matte, with visible grain. Warm, durable, and softens with wear.',
          'Linen: yarn spun from the flax plant. Smooth, crisp, with a natural slub. Cool, airy, and famously crease-prone.',
        ],
      },
      {
        heading: 'Side by side',
        bullets: [
          'Fibre: khaddar is cotton; linen is flax.',
          'Feel: khaddar is warm, textured and substantial; linen is cool, crisp and airy.',
          'Best season in Pakistan: khaddar for winter (roughly October–March); linen for summer.',
          'Creasing: khaddar creases but softens with ironing; linen creases a lot — it is the fabric\'s signature.',
          'Durability: khaddar is very durable and softens with each wash; linen is a strong fibre but can feel stiff when new.',
          'Look: khaddar is matte and understated; linen is smooth with a slight sheen.',
        ],
      },
      {
        heading: 'Warmth and comfort',
        paragraphs: [
          'Khaddar\'s cotton weave traps a little air, which is what makes it warm. Linen does the opposite — its open weave lets air through, which is exactly what you want in 40-degree heat and exactly what you do not want in January. In a Pakistani winter, linen feels cold; in a Pakistani summer, khaddar feels heavy.',
        ],
      },
      {
        heading: 'Which one should you buy?',
        bullets: [
          'Buy khaddar if it is autumn or winter, you want a warm everyday suit, or you are building a winter wardrobe.',
          'Buy linen if it is summer and you want the coolest natural fabric available.',
          'Buy both if you live in Pakistan and want a year-round wardrobe: khaddar for October to March, linen for April to September.',
        ],
        paragraphs: [
          'People sometimes confuse khaddar with linen because both are natural, textured fabrics. The simplest test: hold the fabric up to the light. Linen lets more light through its open weave; khaddar is denser. And feel the warmth — khaddar feels warm against your cheek, linen feels cool.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Is khaddar warmer than linen?',
        a: 'Yes. Khaddar\'s cotton handloom weave traps a little air and is made for winter, while linen\'s open flax weave lets air through and is made for summer heat.',
      },
      {
        q: 'How can I tell khaddar from linen?',
        a: 'Hold the fabric up to the light: linen lets more light through its open weave, khaddar is denser. Khaddar feels warm and matte with a visible grain; linen feels cool, smooth and crisp.',
      },
    ],
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
