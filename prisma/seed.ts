/**
 * EVENTORA database seed.
 * Run with: bun run db:seed
 *
 * DEVELOPMENT ONLY: refuses to run against a production environment unless
 * ALLOW_DB_SEED=yes is set explicitly, because it wipes every table.
 * SEED_ADMIN_PASSWORD and SEED_DEMO_PASSWORD must be explicitly configured
 * with at least 12 characters. Development-only email defaults are provided.
 *
 * Seeds 8 categories, 12 realistic events (published / draft / past / sold-out),
 * an admin account, a demo user with booking history, newsletter subscribers
 * and a sample contact message.
 */
import { PrismaClient } from '@prisma/client'
import { hashPassword } from '../src/lib/password'

const isProduction = process.env.NODE_ENV === 'production'

if (isProduction && process.env.ALLOW_DB_SEED !== 'yes') {
  console.error('Refusing to run: db:seed wipes ALL data and is a development-only command.')
  console.error('Set ALLOW_DB_SEED=yes to override in production (you will lose every existing record).')
  process.exit(1)
}

function requireSeedPassword(name: string): string {
  const password = process.env[name]?.trim()
  if (!password) {
    throw new Error(`${name} must be explicitly set before seeding.`)
  }
  if (password.length < 12) {
    throw new Error(`${name} must be at least 12 characters long.`)
  }
  return password
}

let adminPassword: string
let demoPassword: string
try {
  adminPassword = requireSeedPassword('SEED_ADMIN_PASSWORD')
  demoPassword = requireSeedPassword('SEED_DEMO_PASSWORD')
} catch (error) {
  console.error(`Refusing to run seed: ${error instanceof Error ? error.message : String(error)}`)
  console.error('No database records were deleted.')
  process.exit(1)
}

// Email defaults are for development seed data only; passwords are never defaulted.
const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim() || 'admin@eventora.in'
const demoEmail = process.env.SEED_DEMO_EMAIL?.trim() || 'demo@eventora.in'
const db = new PrismaClient()

/** Date `days` from now at a specific local time. Negative days = past. */
function at(days: number, hour: number, minute = 0): Date {
  const date = new Date(Date.now() + days * 86_400_000)
  date.setHours(hour, minute, 0, 0)
  return date
}

async function main() {
  console.log('Seeding EVENTORA database...')

  // Wipe (dev seed - idempotent)
  await db.booking.deleteMany()
  await db.passwordResetToken.deleteMany()
  await db.session.deleteMany()
  await db.newsletterSubscriber.deleteMany()
  await db.contactMessage.deleteMany()
  await db.event.deleteMany()
  await db.category.deleteMany()
  await db.user.deleteMany()

  // ---------------------------------------------------------------- users
  const admin = await db.user.create({
    data: {
      name: 'Aarav Mehta',
      email: adminEmail,
      passwordHash: hashPassword(adminPassword),
      role: 'ADMIN',
    },
  })
  const demo = await db.user.create({
    data: {
      name: 'Priya Sharma',
      email: demoEmail,
      passwordHash: hashPassword(demoPassword),
      role: 'USER',
    },
  })

  // ------------------------------------------------------------ categories
  const categoryData = [
    { name: 'Music', slug: 'music', icon: 'Music', color: '#FF6B6B', description: 'Concerts, festivals and live sessions across every genre.' },
    { name: 'Technology', slug: 'technology', icon: 'Cpu', color: '#8055E8', description: 'Summits, hackathons and builder communities.' },
    { name: 'Business', slug: 'business', icon: 'Briefcase', color: '#5425C7', description: 'Mixers, pitch nights and leadership summits.' },
    { name: 'Sports', slug: 'sports', icon: 'Trophy', color: '#FF9F43', description: 'Marathons, leagues and fitness challenges.' },
    { name: 'Education', slug: 'education', icon: 'GraduationCap', color: '#2A9D8F', description: 'Masterclasses, courses and student meetups.' },
    { name: 'Art & Culture', slug: 'art-culture', icon: 'Palette', color: '#E76F51', description: 'Literature, theatre, gallery nights and heritage walks.' },
    { name: 'Food & Lifestyle', slug: 'food-lifestyle', icon: 'UtensilsCrossed', color: '#F4A261', description: 'Food carnivals, tastings and wellness days.' },
    { name: 'Workshops', slug: 'workshops', icon: 'Lightbulb', color: '#D6336C', description: 'Hands-on skill labs and weekend bootcamps.' },
  ]
  const categories: Record<string, string> = {}
  for (const cat of categoryData) {
    const created = await db.category.create({ data: cat })
    categories[cat.slug] = created.id
  }

  // ---------------------------------------------------------------- events
  const eventData = [
    {
      title: 'Sunburn Arena: Electric Nights',
      slug: 'sunburn-arena-electric-nights',
      categorySlug: 'music',
      description:
        'The biggest open-air electronic music night of the season lands in Bengaluru. Three stages, twelve artists and a light show built for 1,200 hands in the air.\n\nHeadliners take the main arena at 9 PM, backed by a hand-picked lineup of house and techno acts on the Mirror Stage and the Sunset Deck. Expect deep sound, food trucks from around the city, and a strictly 18+ experience.\n\nGates open at 5 PM. The show runs until midnight. Carry a physical ID — digital copies are not accepted at the gate.',
      organizer: 'Eventora Live',
      venue: 'NICE Grounds, Whitefield',
      city: 'Bengaluru',
      date: at(12, 17),
      endTime: at(12, 23, 30),
      price: 2499,
      capacity: 1200,
      seatsBooked: 846,
      status: 'PUBLISHED',
      featured: true,
      tags: 'EDM,Open Air,18+,Weekend',
      coverImage: '/images/events/sunburn-arena-electric-nights.jpg',
    },
    {
      title: 'TechSpark Summit 2025',
      slug: 'techspark-summit-2025',
      categorySlug: 'technology',
      description:
        'A one-day summit for engineers, founders and product builders navigating the AI decade. Fourteen speakers from India\u2019s top product companies share what actually ships.\n\nTracks cover applied AI, platform engineering, developer tooling and design systems. The Builders\u2019 Lounge runs all day with live demos, hiring desks and a lightning pitch arena.\n\nEvery pass includes lunch, workshop kits and access to the recorded sessions for 90 days after the summit.',
      organizer: 'TechSpark Community',
      venue: 'KTPO Convention Centre, Whitefield',
      city: 'Bengaluru',
      date: at(26, 9, 30),
      endTime: at(26, 18),
      price: 1299,
      capacity: 800,
      seatsBooked: 641,
      status: 'PUBLISHED',
      featured: true,
      tags: 'AI,Startups,Engineering,Networking',
      coverImage: '/images/events/techspark-summit-2025.jpg',
    },
    {
      title: 'Street Food Carnival Delhi',
      slug: 'street-food-carnival-delhi',
      categorySlug: 'food-lifestyle',
      description:
        'Sixty food stalls, one massive ground and every Delhi classic you can think of — from moringa momos to old-city style biryani, kulfi falooda and fusion chaat.\n\nLive cooking theatres run every hour, with chefs from legendary eateries demonstrating their signature dishes. A folk music stage, a flea market and a dedicated kids\u2019 zone make it a full family day out.\n\nEntry is free. Food coupons start at Rs 50 and can be bought at any stall counter.',
      organizer: 'Dilli Eats Collective',
      venue: 'JLN Stadium Grounds',
      city: 'New Delhi',
      date: at(20, 11),
      endTime: at(20, 22),
      price: 0,
      capacity: 2500,
      seatsBooked: 1180,
      status: 'PUBLISHED',
      featured: true,
      tags: 'Free Entry,Family Friendly,Food,Market',
      coverImage: '/images/events/street-food-carnival-delhi.jpg',
    },
    {
      title: 'Founders & Funders Mixer',
      slug: 'founders-funders-mixer',
      categorySlug: 'business',
      description:
        'An intimate evening connecting early-stage founders with angels and micro-VCs in Mumbai. No panels, no pitch decks — just honest conversation over good coffee.\n\nThe format is speed networking: twelve curated rotations, a warm intro wall and a quiet terrace for follow-ups. Past mixers have produced term sheets, co-founder matches and a few very good friendships.\n\nSeats are capped at 250 to keep conversations meaningful. Applications are reviewed, but founders on the waitlist are usually cleared within a week.',
      organizer: 'Founders Network India',
      venue: 'The Tea Room, Lower Parel',
      city: 'Mumbai',
      date: at(9, 18, 30),
      endTime: at(9, 21, 30),
      price: 799,
      capacity: 250,
      seatsBooked: 168,
      status: 'PUBLISHED',
      featured: false,
      tags: 'Networking,Startups,VC,Evening',
      coverImage: '/images/events/founders-funders-mixer.jpg',
    },
    {
      title: 'Sunset Marathon Pune',
      slug: 'sunset-marathon-pune',
      categorySlug: 'sports',
      description:
        'Pune\u2019s most scenic run returns with three categories — 5K Fun Run, 10K City Loop and the half marathon along the riverfront.\n\nEvery finisher gets a medal, dry-fit tee and a hot breakfast at the riverside recovery zone. Timing chips, medical stations every 2 km and pacer buses make it a genuinely well-produced race.\n\nFlag-off is at 5:30 AM sharp from the Riverfront Promenade. Bib collection opens two days prior at the runner expo.',
      organizer: 'Pune Runners Collective',
      venue: 'Riverfront Promenade',
      city: 'Pune',
      date: at(40, 5, 30),
      endTime: at(40, 10),
      price: 499,
      capacity: 3000,
      seatsBooked: 1871,
      status: 'PUBLISHED',
      featured: false,
      tags: 'Running,5K,10K,Half Marathon',
      coverImage: '/images/events/sunset-marathon-pune.jpg',
    },
    {
      title: 'AI for Everyone: Masterclass',
      slug: 'ai-for-everyone-masterclass',
      categorySlug: 'education',
      description:
        'A beginner-friendly, four-hour masterclass that demystifies artificial intelligence for students, managers and curious professionals.\n\nYou will build a working chatbot, train a small image classifier and leave with a practical roadmap for using AI tools at work — no coding background required. Laptops with a browser are all you need.\n\nLed by mentors from the Institute of Applied AI, the session includes a certificate of completion, a resource pack and three weeks of community support afterwards.',
      organizer: 'Institute of Applied AI',
      venue: 'ITC Grand Chola, Business Centre',
      city: 'Chennai',
      date: at(16, 10),
      endTime: at(16, 14, 30),
      price: 199,
      capacity: 300,
      seatsBooked: 214,
      status: 'PUBLISHED',
      featured: false,
      tags: 'AI,Beginner Friendly,Certificate,Hands-on',
      coverImage: '/images/events/ai-for-everyone-masterclass.jpg',
    },
    {
      title: 'Jaipur LitFest Preview Evening',
      slug: 'jaipur-litfest-preview-evening',
      categorySlug: 'art-culture',
      description:
        'An exclusive preview evening ahead of the main festival — six authors read from their new work, followed by moderated conversations and a courtyard booksigning.\n\nThis year\u2019s preview spotlights debut novelists, translation projects and a special session on the craft of narrative non-fiction. Rajasthani folk musicians close the night under the lanterns.\n\nThe pass includes evening chai, a signed festival anthology and priority booking for the main festival weekend.',
      organizer: 'Jaipur LitFest Society',
      venue: 'Hotel Clarks Amer, Lawn Stage',
      city: 'Jaipur',
      date: at(33, 17, 30),
      endTime: at(33, 21),
      price: 299,
      capacity: 500,
      seatsBooked: 356,
      status: 'PUBLISHED',
      featured: false,
      tags: 'Literature,Authors,Booksigning,Culture',
      coverImage: '/images/events/jaipur-litfest-preview-evening.jpg',
    },
    {
      title: 'Startup Pitch Bootcamp',
      slug: 'startup-pitch-bootcamp',
      categorySlug: 'workshops',
      description:
        'A full-day bootcamp that takes you from fuzzy idea to investor-ready pitch. You will draft, rehearse and deliver a 3-minute pitch to a panel of real investors.\n\nSessions cover story structure, unit economics storytelling, slide craft and confident delivery. Mentors from successful Hyderabad startups work beside you through each revision.\n\nThe day ends with a live pitch round — the top three teams get intro meetings with the visiting angel network. Bring your laptop and your bravest idea.',
      organizer: 'Startup Grind Hyderabad',
      venue: 'T-Hub Phase 2, Madhapur',
      city: 'Hyderabad',
      date: at(6, 9),
      endTime: at(6, 18),
      price: 999,
      capacity: 120,
      seatsBooked: 96,
      status: 'PUBLISHED',
      featured: false,
      tags: 'Pitching,Startups,Mentors,Certificate',
      coverImage: '/images/events/startup-pitch-bootcamp.jpg',
    },
    {
      title: 'Indie Sunset Sessions Goa',
      slug: 'indie-sunset-sessions-goa',
      categorySlug: 'music',
      description:
        'A cliffside indie music evening in Vagator featuring five of India\u2019s most-loved independent acts — from dream pop and folk fusion to synthwave.\n\nGrab a beanbag on the lawn, watch the sun drop into the Arabian Sea and let the headline set carry you past midnight. Curated food shacks, a vinyl pop-up and zero-phone policy on the lawn keep the vibe intact.\n\nShuttle service runs from Anjuna and Siolim every 30 minutes from 3 PM.',
      organizer: 'Nine Bar Presents',
      venue: 'Vagator Cliffside Arena',
      city: 'Goa',
      date: at(55, 16),
      endTime: at(55, 23),
      price: 1499,
      capacity: 600,
      seatsBooked: 210,
      status: 'DRAFT',
      featured: false,
      tags: 'Indie,Sunset,Goa,Live',
      coverImage: '/images/events/indie-sunset-sessions-goa.jpg',
    },
    {
      title: 'Hack the Future: 48h Hackathon',
      slug: 'hack-the-future-hackathon',
      categorySlug: 'technology',
      description:
        'A 48-hour campus hackathon for teams of two to four building on themes of climate tech, fintech inclusion and AI accessibility.\n\nRs 3,00,000 in prizes, mentor hours from senior engineers, unlimited filter coffee and a nap pod zone. Hardware kits are provided for IoT tracks.\n\nTeams must register together — every member books a seat. Judging criteria, schedules and rules are shared with confirmed participants a week before the event.',
      organizer: 'MIT Pune Coding Club',
      venue: 'MIT WPU Campus, Kothrud',
      city: 'Pune',
      date: at(70, 8, 30),
      endTime: at(72, 20),
      price: 599,
      capacity: 400,
      seatsBooked: 187,
      status: 'DRAFT',
      featured: false,
      tags: 'Hackathon,Students,Prizes,48 Hours',
      coverImage: '/images/events/hack-the-future-hackathon.jpg',
    },
    {
      title: 'Comedy Open Mic Night',
      slug: 'comedy-open-mic-mumbai',
      categorySlug: 'art-culture',
      description:
        'A packed Thursday night of stand-up at the city\u2019s most beloved comedy room — eight open-mic comics, one headliner set and an audience that tells you the truth.\n\nThe lineup is announced on the day, which is half the fun. Previous nights have featured comics you now see on streaming specials.\n\nThis show has ended — it stays here in the archive because every seat was taken. Look for the next edition on Eventora.',
      organizer: 'Chai Pakoda Comedy',
      venue: 'Prithvi Theatre Annex',
      city: 'Mumbai',
      date: at(-21, 19),
      endTime: at(-21, 21, 30),
      price: 349,
      capacity: 180,
      seatsBooked: 180,
      status: 'PUBLISHED',
      featured: false,
      tags: 'Comedy,Evening,18+',
      coverImage: '/images/events/comedy-open-mic-mumbai.jpg',
    },
    {
      title: 'Bengaluru Brew Fest',
      slug: 'bengaluru-brew-fest',
      categorySlug: 'food-lifestyle',
      description:
        'A weekend celebration of craft brewing — 40 breweries, cider houses and roasteries pouring across the Embassy grounds.\n\nYour pass includes a tasting glass, eight tasting tokens and entry to brewing masterclasses. Live jazz both evenings, a cheese market and a serious pretzel stand complete the picture.\n\nThis edition starts this weekend — tokens are also sold at the gate, subject to availability. 21+ only; carry ID.',
      organizer: 'Craft Brew Guild',
      venue: 'Embassy Riding School Grounds',
      city: 'Bengaluru',
      date: at(3, 12),
      endTime: at(4, 22),
      price: 599,
      capacity: 1500,
      seatsBooked: 920,
      status: 'PUBLISHED',
      featured: false,
      tags: 'Craft Beer,Weekend,21+,Live Jazz',
      coverImage: '/images/events/bengaluru-brew-fest.jpg',
    },
  ]

  const events: Record<string, string> = {}
  for (const event of eventData) {
    const { categorySlug, ...rest } = event
    const created = await db.event.create({
      data: { ...rest, categoryId: categories[categorySlug] },
    })
    events[created.slug] = created.id
  }

  // -------------------------------------------------- demo user's bookings
  const comedy = await db.event.findUniqueOrThrow({ where: { slug: 'comedy-open-mic-mumbai' } })
  await db.booking.create({
    data: {
      reference: 'EV-SUN842',
      userId: demo.id,
      eventId: events['sunburn-arena-electric-nights'],
      quantity: 2,
      totalPrice: 4998,
      status: 'CONFIRMED',
      createdAt: new Date(Date.now() - 5 * 86_400_000),
    },
  })
  await db.booking.create({
    data: {
      reference: 'EV-TSP519',
      userId: demo.id,
      eventId: events['techspark-summit-2025'],
      quantity: 1,
      totalPrice: 1299,
      status: 'CONFIRMED',
      createdAt: new Date(Date.now() - 2 * 86_400_000),
    },
  })
  await db.booking.create({
    data: {
      reference: 'EV-MAR306',
      userId: demo.id,
      eventId: events['sunset-marathon-pune'],
      quantity: 3,
      totalPrice: 1497,
      status: 'CANCELLED',
      cancelledAt: new Date(Date.now() - 8 * 86_400_000),
      createdAt: new Date(Date.now() - 12 * 86_400_000),
    },
  })
  await db.booking.create({
    data: {
      reference: 'EV-OMC774',
      userId: demo.id,
      eventId: comedy.id,
      quantity: 2,
      totalPrice: 698,
      status: 'CONFIRMED',
      createdAt: new Date(Date.now() - 30 * 86_400_000),
    },
  })

  // -------------------------------------------------- newsletter + contact
  await db.newsletterSubscriber.createMany({
    data: [
      { email: demoEmail },
      { email: 'rohan.iyer@example.com' },
      { email: 'sara.thomas@example.com' },
    ],
  })
  await db.contactMessage.create({
    data: {
      name: 'Rahul Verma',
      email: 'rahul.v@example.com',
      subject: 'Sponsorship for TechSpark Summit 2025',
      message:
        'Hi team, we would love to explore a community sponsorship for the upcoming summit in Bengaluru. Could you share the sponsorship deck and expected footfall numbers? Thanks!',
    },
  })

  console.log('Seed complete.')
  console.log(`  Categories: ${categoryData.length}`)
  console.log(`  Events:     ${eventData.length}`)
  console.log(`  Users:      2 (admin + demo)`)
  console.log(`  Bookings:   4 (demo user history)`)
  if (isProduction) {
    // Never echo credentials into production logs.
    console.log('  Admin login: (see SEED_ADMIN_* environment variables)')
  } else {
    console.log(`  Admin login: ${adminEmail} / ${adminPassword}`)
    console.log(`  Demo login:  ${demoEmail} / ${demoPassword}`)
  }
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
