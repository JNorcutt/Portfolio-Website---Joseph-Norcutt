/* ==========================================================================
   YOUR SITE CONTENT: this is the only file you need to edit.

   - Change any text below (keep the quotes and commas).
   - To REORDER work: cut an item block and paste it somewhere else in "items".
   - To HIDE a piece without deleting it: add   hidden: true,
   - To REMOVE a piece: delete its whole { ... }, block.
   - Anything marked PLACEHOLDER is fake text to replace.

   MEDIA: see MEDIA-GUIDE.md. Short version: drop files into media/<slug>/
   using the exact names thumb.jpg, preview.mp4, video.mp4, photo-1.jpg ...
   and they appear automatically. No code changes needed.
   ========================================================================== */

window.SITE = {

  /* ---------- Basics ---------- */
  name: "Joseph Norcutt",
  initials: "JN",                            // the little badge in the top menu
  role: "Videographer & Editor",

  // The small title above the tagline on the home page and in the welcome animation. To use a logo instead, drop
  // logo.svg (or .png / .webp / .jpg) into media/brand/ and it replaces this text automatically.
  brandTitle: "JCutt Media",
  brandLogo: "",

  // Shown under the tagline on the home page and in the footer, in this order.
  locations: ["Grand Rapids, MI", "Tampa, Florida"],

  email: "Norcjos@gmail.com",                // shown in the footer

  // The Contact page. One row each, in this order. Every row gets a Copy button.
  //   value: what people see        copy: what gets copied (defaults to value)
  //   href:  what the action button opens (leave "" for no button)
  //   action: the button's label    touchOnly: true = button only shows on phones/tablets (Call)
  contact: [
    { label: "Email",     value: "Norcjos@gmail.com", href: "mailto:Norcjos@gmail.com", action: "Email" },
    { label: "Phone",     value: "(616) 438-3400",    href: "tel:+16164383400",          action: "Call", touchOnly: true },
    { label: "Instagram", value: "@jcutt_media",      href: "https://www.instagram.com/jcutt_media/", action: "Open" },
    { label: "LinkedIn",  value: "Joseph Norcutt",    href: "https://www.linkedin.com/in/joseph-norcutt-66247229b/", action: "Open" }
  ],

  /* ---------- Home page ---------- */
  tagline: "Creative content & media for athletes, creators & brands.",

  // The big player on the home page shows your Spotlight videos, in Spotlight order.

  /* ---------- Portfolio page ---------- */
  workTitle: "Portfolio",
  workSub: "Start with the spotlight, or pick a category.",

  // The first tab. Pieces marked  spotlight: true  show here, the first one large.
  spotlightName: "Spotlight",

  // The Photo tab is a collage of your best photos. Drop them into media/photos/ named
  // photo-1.jpg, photo-2.jpg ... up to photo-<count>.jpg. Photo 1 shows first (top-left).
  // Change count if you add or remove photos. Any number without a file keeps showing a placeholder.
  //
  // To REARRANGE: open the site, add  #arrange  to the address (or ask Claude to open it), drag the photos
  // into the order you want, press "Copy order", and paste the result over the empty  order: []  below.
  // Photos not listed in "order" are added after the listed ones, so nothing disappears.
  photos: { count: 14, folder: "photos", category: "Photos",
    order: []
  },

  // The other tabs. Every video item's "category" must match one of these names exactly.
  categories: [
    { name: "Sports",         blurb: "Game days, recaps and player features." },
    { name: "Business",       blurb: "Promos for landscaping and auto detailing." },
    { name: "Other Projects", blurb: "Videos that aren't sports or business." },
    { name: "Photos",         blurb: "Stills from the sidelines." }
  ],

  /* ---------- About page ---------- */
  aboutTitle: "Hi, I'm Joseph.",
  aboutLead: "A videographer and editor based in Tampa, Florida, and Grand Rapids, Michigan.",
  aboutBody: [
    "I create video content for University of Tampa athletics, including a swimming feature posted by the NCAA. My freelance work includes game highlights, tournament coverage and promotional videos for small businesses. I've also shot two lacrosse tournaments, one with CJ Media and one with 4Leaf Lacrosse. I also offer photography and graphic design.",
    "I'm currently studying marketing at the University of Tampa, with a minor in film.",
    "A lot of my work is on here or on my Instagram."
  ],
  portrait: "media/about/portrait.jpg",       // drop portrait.jpg into media/about/

  /* ---------- Contact page headline (the contact details are in "contact" at the top) ---------- */
  bookTitle: "Need filming?\nNeed editing?\nNeed both?\nWant to collaborate?",   // \n starts a new line
  bookText: "Direct message me on Instagram, email me or give me a call. Tell me what you're working on and when you need it.",

  /* ======================================================================
     WORK ITEMS. The order here is the order on the site.
     Fields:
       slug       folder name inside media/ (lowercase-with-hyphens, unique)
       title      name shown on the site
       client     who it was for
       category   must match a category name above
       type       "video" or "photos"
       aspect     "16:9", "9:16" or "4:5"
       year       e.g. 2026
       role       "Shot", "Edited" or "Shot + edited"
       spotlight  true = shown in the Spotlight tab (the first one shown is the large one)
       result     optional one line, e.g. "Used for the season opener"
       summary    optional short description
       embed      optional YouTube or Vimeo link (long videos). Paste the normal link.
       photos     for photo sets: how many photos (photo-1.jpg ... photo-N.jpg)
       hidden     true = keep it here but don't show it
       thumb / preview / video: only if you want a custom file path
     ====================================================================== */
  items: [
    {
      slug: "egr-class-of-2026-senior-video", title: "East Grand Rapids Class of 2026 Senior Video",
      category: "Other Projects", type: "video", aspect: "16:9", year: 2026,
      embed: "https://www.youtube.com/watch?v=i4_48vx1Pvc",
      thumb: "https://i.ytimg.com/vi/i4_48vx1Pvc/maxresdefault.jpg"
    },
    {
      slug: "game-day-highlight", hidden: true, title: "Game-Day Highlight", client: "Client Name",
      category: "Sports", type: "video", aspect: "16:9", year: 2026, role: "Shot + edited",
      spotlight: true, result: "PLACEHOLDER: one line about the result",
      summary: "PLACEHOLDER: Two sentences about the project, what was shot and what the client needed.",
      embed: ""
    },
    {
      slug: "tournament-recap", hidden: true, title: "Tournament Weekend Recap", client: "Client Name",
      category: "Sports", type: "video", aspect: "16:9", year: 2026, role: "Shot + edited",
      spotlight: true, result: "",
      summary: "PLACEHOLDER: Two sentences about the project.",
      embed: ""
    },
    {
      slug: "hype-reel-vertical", hidden: true, title: "Season Hype Reel", client: "Client Name",
      category: "Sports", type: "video", aspect: "9:16", year: 2026, role: "Edited",
      spotlight: true, result: "",
      summary: "PLACEHOLDER: A vertical reel made for Instagram and TikTok.",
      embed: ""
    },
    {
      slug: "brand-spot", hidden: true, title: "Brand Spot", client: "Business Name",
      category: "Business", type: "video", aspect: "16:9", year: 2026, role: "Shot + edited",
      spotlight: true, result: "",
      summary: "PLACEHOLDER: A short spot for a local business.",
      embed: ""
    },
    {
      slug: "player-profile", hidden: true, title: "Player Profile", client: "Client Name",
      category: "Sports", type: "video", aspect: "16:9", year: 2025, role: "Shot + edited",
      result: "",
      summary: "PLACEHOLDER: A short profile feature.",
      embed: ""
    },
    {
      slug: "event-recap", hidden: true, title: "Event Recap", client: "Business Name",
      category: "Business", type: "video", aspect: "16:9", year: 2025, role: "Shot + edited",
      result: "",
      summary: "PLACEHOLDER: Event coverage and a recap edit.",
      embed: ""
    }
  ]
};
