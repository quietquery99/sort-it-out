// Guide pages: informational reuse & repair pages for specific items.
//
// WHICH ITEMS GET A GUIDE PAGE
// ----------------------------
// If an item's id (from items.js) is a key in GUIDES below, clicking that item on the
// Disposal page opens its guide page instead of the pop-up.
// To give another item a page, copy one whole entry (from its id down to the matching
// closing  },  ) and change the text.
//
// THE PARTS OF A GUIDE
//   title:     the big heading at the top of the page.
//   intro:     a paragraph under the title.
//   fact:      optional. A short "did you know" fact, with its source.
//   sections:  informational blocks. Each one has:
//     heading: the section title.
//     points:  a list of paragraphs or sentences.
//     sites:   optional. Organizations, programs or events for this section. Each shows as a
//              square tile; clicking it opens a pop-up with the details. Fields (all optional except name):
//                name:    shown on the tile.
//                does:    what you can do there, as a list of keys from DOES below, e.g. ['repair', 'donate'].
//                address: street address (adds a Directions button).
//                hours:   opening hours, as you'd write them.
//                phone:   phone number (adds a Call button).
//                email:   email address (adds an Email button).
//                note:    a sentence or two about it. For several paragraphs, use a list:
//                         note: ['First paragraph.', 'Second paragraph.'],
//              A place with more than one location gets one entry per location, so each
//              gets its own Directions button.
//                href:    its website.
//
// "Where to take it" on the page is filled in automatically from the map's disposal sites,
// so you don't list drop-off locations here.

// What you can do at a site. The label is what shows on its tile and pop-up.
import { WHEELCHAIR_REPAIR } from './repair-shops.js'

export const DOES = {
  donate:  'Donate',
  repair:  'Repair',
  reuse:   'Reuse',
  recycle: 'Recycle',
  swap:    'Swap',
  event:   'Event',
  learn:   'Learn',
}

export const GUIDES = {
  clothes: {
    title: 'Clothes',
    intro: `We all have clothes that no longer fit us (physically or metaphorically). The global
    textile industry produces over 92 million tons of waste every year, most of which ends up in a landfill!
    However, there are many ways in which you can reduce textile waste.`,
    fact: { text: '200000 tons of clothing, shoes, accessories, and linens are thrown out in NYC annually.'
      , source: 'FabScrap' },
    sections: [
      { heading: 'Before you throw it...', points:
        [`There are plenty of ways to upcycle clothes and bring them back to life!
          You can also attend repair and mending events around the city. Check out some of the
          options below.`],
        sites: [
          { name: 'DSNY Textile Recycling',
            does: [],
            href: 'https://www.nyc.gov/site/dsny/what-we-do/programs/textile-collection.page',
            note: 'TO WRITE',
          },
          { name: 'donateNYC',
            does: [],
            href: 'https://www.nyc.gov/assets/donate/site/home',
            note: 'TO WRITE',
          },
          { name: 'Big Reuse (Gowanus)',
            does: [],
            address: '1 12th Street, Brooklyn, NY 11215',
            hours: 'Open daily 10AM-7PM',
            href: 'https://bigreuse.org',
            note: `Big Reuse supports and builds community-based initiatives that minimize waste and
            cultivate a greener and more resilient future amid accelerating climate change.`,
          },
          { name: 'Big Reuse (Bushwick)',
            does: [],
            address: '378 Troutman Street, Brooklyn, NY 11237',
            hours: 'Open daily 11AM-7PM',
            href: 'https://bigreuse.org',
            note: `Big Reuse supports and builds community-based initiatives that minimize waste and
            cultivate a greener and more resilient future amid accelerating climate change.`,
          },
          { name: 'Fabscrap',
            does: [],
            address: '140 58th Street, Brooklyn NY 11220',
            hours: 'By appointment, Tuesday - Saturday, 9AM-5PM',
            href: 'https://fabscrap.org/recycling-for-individuals',
            note: [
              `Fabscrap takes unused fabric, including large amounts: bolts, long yardage, production scraps,
              swatches, trims, leather hides and yarn cones. Fabric must be clean, unstained and odor-free.`,
              `Book a drop-off on their website. It costs $2 per pound, and staff may waive the fee for fabric they
              can reuse, such as pieces of 2 yards or more. Up to 50 lb per visit; email service@fabscrap.org for more.`,
              'Fabscrap does not take used clothing, shoes, bedding, curtains, towels or table linens.',
            ],
          },
        ],
      },
    ],
  },

  furniture: {
    title: 'Furniture',
    intro: 'TO WRITE',
    fact: { text: 'TO WRITE', source: 'TO WRITE' },
    sections: [
      { heading: 'TO WRITE', points: ['TO WRITE'],
        sites: [
          { name: 'donateNYC', does: [], href: 'https://www.nyc.gov/assets/donate/site/home', note: 'TO WRITE' },
          { name: 'Big Reuse (Gowanus)', does: [], address: 'TO WRITE', hours: 'TO WRITE', href: 'https://bigreuse.org', note: 'TO WRITE' },
          { name: 'DSNY: How to get rid of…', does: [], href: 'https://www.nyc.gov/site/dsny/collection/get-rid-of.page', note: 'TO WRITE' },
        ],
      },
    ],
  },

  wheelchair: {
    title: 'Wheelchairs',
    intro: `A broken wheelchair can often be fixed. Many medical equipment suppliers repair manual and
    power wheelchairs, and some accept Medicare, Medicaid or private insurance. A few offer free repairs.`,
    sections: [
      { heading: 'Get it repaired', points:
        ['These businesses repair wheelchairs for New York City residents. Call ahead to confirm hours, cost and insurance.'],
        sites: WHEELCHAIR_REPAIR,
      },
    ],
  },
}
