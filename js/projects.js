/* Site info and projects.
   Covers and slides are merged in from js/assets.generated.js: add files to
   assets/projects/<folder>/ (face.* = cover, slide.* = board), then run
   node tools/build-slides.mjs. Empty fields are hidden. */

window.SITE = {
  name: "Geo Subash",
  role: "Industrial Designer",
  school: "NID",
  location: "Kerala",
  email: "geo.2023ug023@nid.ac.in",
  links: {
    behance: "https://www.behance.net/geosubash",
    linkedin: "https://www.linkedin.com/in/geo-subash-816a911ba/",
    instagram: "https://www.instagram.com/geo.subash",
    github: "https://github.com/geosubash-glitch",
  },
  portrait: "assets/about/portrait.webp?v=3",
  resume: "resume/Geo_Subash_Resume.pdf",

  // shown on the About page
  certifications: [
    { title: "Introduction to generative AI and agents", issuer: "Microsoft Learn · 2026", url: "https://learn.microsoft.com/en-us/users/geosubash-4382/achievements/xexhxczy" },
    { title: "AI Fluency: Framework & Foundations", issuer: "Anthropic", url: "https://verify.skilljar.com/c/e5r4k2sif7tz" },
  ],

  intro: "",

  about: [
    "Hi, I'm Geo, an industrial designer interested in how things work, how they're made, and how they could work better. I enjoy taking ideas from observation to working prototypes, exploring everything from form and mechanics to the technology behind them.",
  ],

  skills: [
    "Fusion 360", "Rhino 3D", "Blender", "Arduino & embedded", "PCB design (KiCad)",
    "3D printing", "Prototyping", "Rapid sketching", "Adobe Creative Suite", "Figma", "CMF",
  ],
};

window.PROJECTS = [
  {
    slug: "patient-transfers",
    title: "Assisted transfer device",
    subtitle: "Device for transferring patients at home",
    year: "2026",
    course: "Technically Complex Product Design",
    category: "Product Design",
    tags: ["Product design", "Assistive technology", "Healthcare"],
    guide: "Amaltas",
    summary: [
      "A compact, helper-centred device for transferring patients with moderate lower-body ability between everyday surfaces. It is designed for an adult aged 60 and above who is helped by one family caregiver at home: at the bed edge, chair and commode, in small rooms and narrow bathrooms.",
    ],
    links: {},
  },
  {
    slug: "anchor",
    title: "Anchor",
    subtitle: "Reminder device for older adults",
    year: "2026",
    course: "Interactive Product Design",
    category: "Interaction Design",
    tags: ["Product design", "Interaction design", "Assistive technology"],
    guide: "Lakshya Shrivastava",
    tools: ["Figma", "ESP32", "Foam modelling", "AI renders"],
    summary: [
      "A reminder device that helps older adults keep track of one-off tasks outside their daily routine, like a bank visit or a short course of medicine. They say the task out loud to a small clip-on device, and a tray by the door slowly lights up as the time gets closer.",
    ],
    links: { "Spiral light simulation": "https://geosubash-glitch.github.io/smartlight/" },
  },
  {
    slug: "rebrush",
    title: "ReBrush",
    subtitle: "Motorcycle chain cleaner",
    year: "2025",
    course: "Simple Product Design",
    category: "Product Design",
    tags: ["Product design", "Automotive", "Mobility"],
    duration: "6 weeks",
    guide: "Archana",
    tools: [],
    summary: [
      "A holder for two used toothbrushes that lets motorcycle riders clean both sides of the chain at once, with the hand kept away from the sprocket. Many riders clean the chain with an old toothbrush while the engine runs in gear. It went through five rounds of hand-built prototypes, each tried on a bike.",
    ],
    links: {},
  },
  {
    slug: "sheet-lamp",
    other: true,      // listed under Archive, not on the home strip
    title: "Sheet Lamp",
    subtitle: "Table lamp with a paper shade you can swap",
    year: "2026",
    category: "Product Design",
    tags: ["Product design", "Lighting"],
    summary: [
      "A table lamp with a heavy concrete base and a clear frame that holds a loose sheet of paper as its shade. The sheet can be swapped for another paper, or for a drawing, whenever the owner wants a different lamp.",
    ],
    links: {},
  },
  {
    slug: "lapcare",
    other: true,      // listed under Archive, not on the home strip
    title: "Lapcare WL-102",
    subtitle: "Keyboard teardown and redesign",
    year: "",
    course: "Detailing and Assembly",
    category: "Product Design",
    tags: ["Product design", "Design for assembly"],
    tools: [],
    summary: [
      "A teardown and redesign of the Lapcare WL-102 wireless keyboard. I took it apart, priced every part, and redesigned it with USB-C charging and keys for volume and mic. The screw count went from 16 to 6.",
    ],
    links: {},
  },
  {
    slug: "daybook",
    other: true,      // listed under Archive, not on the home strip
    title: "Daybook",
    subtitle: "A study of how an app system works",
    year: "2026",
    category: "App design",
    tags: ["User experience", "Interface design", "Systems design"],
    summary: [
      "A self-initiated study of how an app system works, using a personal journal as the subject. The journal is a private writing app for Android and the web, with sign-in, offline writing, encryption, backup and printing. I built the app and documented how its parts (accounts, storage, security, backup and updates) work together.",
    ],
    links: { "Source code": "https://github.com/geosubash-glitch/daybook", "Live app": "https://geosubash-glitch.github.io/daybook/" },
    notes: { 0: { label: "Video pitch", text: "A 22-second pitch for Daybook. Sound on." } },
  },
  {
    slug: "latent",
    other: true,      // listed under Archive, not on the home strip
    title: "Latent",
    subtitle: "Film emulation for CCD photos",
    year: "",
    category: "Software",
    tags: ["Interface design", "Photography"],
    tools: ["Python", "Code logic with Gemini"],
    summary: [
      "A photo editor that lets people who shoot on old CCD digital cameras keep the colour quirks of these sensors instead of correcting them, and compare a photo across 15 film looks at once.",
    ],
    links: { "Source code": "https://github.com/geosubash-glitch/latentworkspaces-v1.0.15-CCDera" },
    // short notes shown before parts of the board (numbers are the uploaded slide-NN files)
    notes: {
      7: { label: "Stage 01, Discovery bay", text: "Local file mounting, directory scanning and clean metadata ingestion. The clip shows a folder of CCD photos being browsed." },
      9: { label: "Stage 02, Evaluation matrix", text: "A parallel grid of 15 film stock looks, each previewed on the photo the moment the pointer moves over it." },
      11: { label: "Stage 03, Workbench", text: "A calibration bay with custom tone curves, luma waveforms and geometric transforms. The clips show the geometry controls, then the colour wheels." },
    },
  },
  {
    slug: "audio-deck",
    title: "FR4 Deck",
    subtitle: "ESP32 music player",
    year: "2026",
    category: "Electronics",
    tags: ["Product design", "Electronics"],
    tools: ["ESP32", "C++ / Arduino", "PCM5102A DAC", "SSD1306 OLED", "Code logic with Claude & Gemini"],
    summary: [
      "A music player and Bluetooth receiver with sixteen keys and no touchscreen, for listening to WAV files on in-ear monitors.",
    ],
    // image numbers index the gallery (0 = 01.png)
    story: [
      {
        "label": "01, Why",
        "text": "A single-purpose player for WAV files and Bluetooth, tuned to sound clean on my in-ear monitors."
      },
      {
        "images": [
          0,
          1
        ],
        "caption": "The bare build on FR4 perfboard"
      },
      {
        "label": "02, System",
        "text": "Music comes from a phone over Bluetooth or from WAV files on a microSD card, one source at a time. The ESP32 passes it to the DAC, which drives the earphones.",
        "image": 3,
        "caption": "Signal path"
      },
      {
        "label": "03, Wiring",
        "text": "Sharing one ESP32 between the display, SD card, DAC and keypad caused SPI conflicts and memory crashes until the OLED and SD reader moved to other pins.",
        "image": 4,
        "caption": "Pins as set in the firmware"
      },
      {
        "label": "04, Display",
        "text": "A 0.96\" OLED with three screens. The menu can switch it off for listening in the dark.",
        "image": 5,
        "caption": "Player, visualiser and menu"
      },
      {
        "label": "05, Keys",
        "text": "A 4×4 keypad works as a D-pad, and a buzzer clicks on every press. Six keys are still free.",
        "image": 6,
        "caption": "Key map"
      },
      {
        "label": "06, Navigation",
        "text": "The D-pad keys only act on the player and the menu. 1, *, A, B and D work from any screen. Sleep screen turns the display off and nothing turns it back on short of a restart, which still needs fixing.",
        "image": 7,
        "caption": "How the screens connect"
      },
      {
        "label": "07, Synth mode",
        "text": "Not built yet. The plan: the twelve keys from 1 to # become one octave, with the sharps shaded like black keys, and the letter column changes octave, cycles the waveform and exits.",
        "image": 8,
        "caption": "Proposed key map and screen"
      },
      {
        "label": "08, Version 2",
        "text": "A second version puts everything on one custom board instead of two perfboards and loose modules. The charger runs the deck while it charges, the DAC gets its own quiet supply with a headphone amp after it, and there is no boost converter left to hum in the audio. Firmware goes in over USB. The schematic is finished; the board layout stopped short of the factory files and was never ordered.",
        "image": 9,
        "caption": "v2 board, rendered from the KiCad file"
      },
      {
        "label": "",
        "text": "",
        "clip": 1,
        "caption": "Turntable render"
      },
      {
        "images": [
          10,
          11
        ],
        "caption": "Keys and the 1.3-inch OLED"
      },
      {
        "images": [
          12,
          13
        ],
        "caption": "Back side and antenna"
      },
      {
        "label": "09, v2 screens",
        "text": "The v2 firmware draws seventeen screens at the panel's 128 by 64 pixels, using its own drawing code. It compiles but has not run on hardware yet.",
        "image": 14,
        "caption": "Sixteen of the seventeen"
      },
      {
        "image": 2,
        "caption": "Product label",
        "label": "10, Next",
        "text": "A Li-Po battery without charger noise in the audio, a synth mode, and a printed case."
      }
    ],
    links: { "Source code": "https://github.com/geosubash-glitch/ESP32-AUDIO-DECK" },
  },
  {
    slug: "minecraft",
    other: true,      // listed under Archive, not on the home strip
    title: "Minecraft Map",
    subtitle: "A map of how Minecraft progression works",
    year: "2026",
    course: "System Visualisation",
    category: "Interaction Design",
    tags: ["Interaction design", "Data visualisation", "Systems design", "Games"],
    summary: [
      "An interactive map of Minecraft progression, for players who want to see how the game fits together. It lays out 106 key items, from the first oak log to the End, and shows what each one needs and what it unlocks. Trace path lists every step to an item, so the diamond pickaxe comes out as 14 steps back to a wood log.",
    ],
    links: { "Live map": "https://geosubash-glitch.github.io/minecraftmap/" },
  },
  {
    slug: "creta-cmf",
    title: "Creta CMF",
    subtitle: "Colour and finish study for the Hyundai Creta",
    year: "2025",
    course: "Colour, Material and Finish",
    category: "CMF",
    tags: ["CMF design", "Automotive"],
    guide: "Nimesh Bhushan",
    tools: ["Photoshop", "Illustrator", "AI renders"],
    summary: [
      "A colour, material and finish proposal for the Hyundai Creta, based on trends in fashion, lifestyle and tech products, mainly premium headphones and earbuds. It pairs soft body colours with copper or brushed aluminium accents, in six colourways inside and out.",
    ],
    links: {},
  },
  {
    slug: "plate-frame",
    other: true,      // listed under Archive, not on the home strip
    title: "Plate Frame",
    subtitle: "Motorcycle luggage system for expeditions",
    year: "2026",
    category: "Product Design",
    tags: ["Product design", "Automotive", "Mobility"],
    summary: [
      "A luggage system for the Royal Enfield Himalayan 450 that lets a rider carry, organise and reach a five to seven day expedition kit without bags. Items lock straight onto plates fitted to one frame on the bike, and at camp the frame becomes part of the camp.",
    ],
    // image numbers index the gallery (0 = render-01.png)
    story: [{ images: [0, 1], caption: "Front and rear plates on the bike" }],
    links: {},
  },
  {
    slug: "skyra",
    other: true,      // listed under Archive, not on the home strip
    title: "Skyra",
    subtitle: "Brand identity for a rainwater harvesting company",
    year: "2026",
    category: "Branding",
    tags: ["Brand identity", "Graphic design"],
    tools: ["Illustrator", "Figma", "Photoshop"],
    summary: [
      "A brand identity for Skyra, a rainwater harvesting company in Kochi, covering the visiting card, company profile, office sign and social posts.",
    ],
    links: {},
  },
];

// Work in progress. `board` is a FigJam link shared as "anyone with the link can view".
window.ONGOING = [];

// merge generated covers and slides
for (const p of [...window.PROJECTS, ...window.ONGOING]) {
  const a = (window.ASSETS || {})[p.slug] || {};
  p.cover = p.cover || a.cover || "";
  p.slides = a.slides || [];
  p.gallery = a.gallery || [];            // uploaded extra images, {src, w, h}
  p.images = p.images || [];
}
