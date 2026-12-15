// Local, in-memory demo mode — lets the UI be clicked through end-to-end
// with zero backend deployed. Mirrors the exact response shapes trip-planner-api
// returns, so pages need no special-casing (see api.js's `request()` early return).

export const DEMO_STORAGE_KEY = 'tp_demo'
export const DEMO_USER = { userId: 'demo-user', username: 'you@manifest.app', displayName: 'Bhavik' }

const DISPLAY_NAMES = { 'demo-user': 'Bhavik', sam: 'Sam', priya: 'Priya', jordan: 'Jordan' }
const HTTP_URL_RE = /^https?:\/\//i

// Mock GET .../weather responses, keyed by tripId — mirrors the real
// endpoint's shape ({weather: {temperature, condition, city, icon}}), a
// current-conditions snapshot, not a forecast.
const DEMO_WEATHER = {
  'demo-bali': { temperature: 87, condition: 'scattered thunderstorms', city: 'Ubud', icon: '11d' },
  'demo-cabin': { temperature: 61, condition: 'clear sky', city: 'Aspen', icon: '01d' },
}

// Mirrors the real endpoint's forecast array — a per-day hi/lo for whichever
// days fall within OpenWeatherMap's ~5-day window. Only seeded for the two
// demo trips' actual itinerary dates.
const DEMO_FORECAST = {
  'demo-bali': [
    { date: '2026-11-14', high: 89, low: 76, condition: 'scattered thunderstorms', icon: '11d' },
    { date: '2026-11-15', high: 85, low: 74, condition: 'light rain', icon: '10d' },
  ],
  'demo-cabin': [
    { date: '2026-08-21', high: 61, low: 38, condition: 'clear sky', icon: '01d' },
    { date: '2026-08-22', high: 58, low: 36, condition: 'few clouds', icon: '02d' },
  ],
}

// Mock POST .../advisor/generate responses — there's no Bedrock to call in
// demo mode, so these are hand-authored against demo-bali's actual seed data
// (real names/times) rather than generic placeholder text, to look like a
// genuine Haiku pass rather than a canned demo.
const DEMO_TIPS = {
  'demo-bali': [
    { category: 'arrival_gap', text: "Jordan lands Nov 13 at 6:05p, almost a full day before Priya arrives Nov 14 at 1:15p — worth planning something low-key for Jordan's first evening solo." },
    { category: 'departure_timing', text: 'Jordan departs Nov 20 at 8:30p, a day ahead of everyone else — make sure their last full day wraps early enough to pack and get to the airport.' },
    { category: 'coverage_gap', text: "Priya listed a kid-friendly beach afternoon as a must-do, but the current plan doesn't have a dedicated beach day yet." },
  ],
}

export function isDemoMode() {
  return typeof window !== 'undefined' && window.localStorage.getItem(DEMO_STORAGE_KEY) === '1'
}

function notFound(msg) {
  const e = new Error(msg || 'Trip not found')
  e.status = 404
  return e
}

function badRequest(msg) {
  const e = new Error(msg || 'Not available in demo mode')
  e.status = 400
  return e
}

function forbidden(msg) {
  const e = new Error(msg)
  e.status = 403
  return e
}

function nowIso() {
  return new Date().toISOString()
}

// Mirrors trip-planner-api's shared/expenseShares.js — every split member
// gets an explicit share count (default 1), anything for someone not in
// the split is dropped.
function normalizeShares(shares, split) {
  const normalized = {}
  for (const userId of split) {
    const raw = shares?.[userId]
    normalized[userId] = Number.isInteger(raw) && raw >= 1 ? raw : 1
  }
  return normalized
}

// Mirrors trip-planner-api's functions/trips/today.js — event times are
// "H:MMa/p" strings, so a plain string sort would put "10:00a" before "9:40a".
function timeToMinutes(time) {
  const match = /^(\d{1,2}):(\d{2})\s*([ap])/i.exec((time || '').trim())
  if (!match) return Number.MAX_SAFE_INTEGER
  let hour = parseInt(match[1], 10) % 12
  if (match[3].toLowerCase() === 'p') hour += 12
  return hour * 60 + parseInt(match[2], 10)
}

function makeInitialStore() {
  return {
    'demo-bali': {
      trip: {
        tripId: 'demo-bali',
        name: 'Bali w/ Crew',
        destination: 'Bali, Indonesia',
        startDate: '2026-11-14',
        endDate: '2026-11-21',
        status: 'planning',
        ownerId: DEMO_USER.userId,
        tripType: 'friends',
      },
      members: [
        {
          userId: DEMO_USER.userId,
          displayName: DISPLAY_NAMES[DEMO_USER.userId],
          role: 'owner',
          preferences: {
            food: ['Local street food', 'Vegetarian-friendly'],
            cuisines: ['Thai', 'Mediterranean'],
            activities: ['Hiking & nature', 'Beaches'],
            budgetPace: ['Mid-range', 'Relaxed pace'],
            groupDynamics: ['Ages 25–35', 'Mixed fitness levels'],
            dislikes: 'Long car rides, very spicy food',
            mustDo: 'Sunrise trek, at least one beach day',
          },
          companions: [],
        },
        {
          userId: 'sam',
          displayName: DISPLAY_NAMES.sam,
          role: 'member',
          preferences: {
            food: ['Fine dining', 'Cafes & coffee'],
            activities: ['Museums & culture', 'Nightlife'],
            budgetPace: ['Splurge'],
            groupDynamics: ['Early risers'],
            dislikes: '',
            mustDo: 'Try the best coffee in Ubud',
          },
          companions: [],
        },
        {
          userId: 'priya',
          displayName: DISPLAY_NAMES.priya,
          role: 'member',
          preferences: {
            food: ['Vegetarian-friendly', 'No seafood'],
            activities: ['Beaches', 'Hiking & nature'],
            budgetPace: ['Mid-range'],
            groupDynamics: ['Traveling with kids'],
            dislikes: 'Seafood',
            mustDo: 'A kid-friendly beach afternoon',
          },
          companions: [{ name: 'Maya', age: 7 }],
        },
        {
          userId: 'jordan',
          displayName: DISPLAY_NAMES.jordan,
          role: 'member',
          preferences: {
            food: ['Local street food'],
            activities: ['Hiking & nature', 'Shopping'],
            budgetPace: ['Budget'],
            groupDynamics: ['Traveling with kids', 'Mixed fitness levels'],
            dislikes: '',
            mustDo: '',
          },
          companions: [{ name: 'Leo', age: 10 }],
        },
      ],
      logistics: [
        {
          userId: DEMO_USER.userId,
          arrival: { flight: 'GA 410', datetime: '2026-11-13T11:20:00' },
          departure: { flight: 'GA 417', datetime: '2026-11-21T14:05:00' },
        },
        {
          userId: 'sam',
          arrival: { flight: 'GA 412', datetime: '2026-11-14T09:40:00' },
          departure: { flight: 'GA 415', datetime: '2026-11-21T11:20:00' },
          transportMode: 'driving',
          seatsAvailable: 2,
        },
        {
          userId: 'priya',
          arrival: { flight: 'QZ 502', datetime: '2026-11-14T13:15:00' },
          departure: { flight: 'QZ 505', datetime: '2026-11-21T15:00:00' },
        },
        {
          userId: 'jordan',
          arrival: { flight: 'SQ 938', datetime: '2026-11-13T18:05:00' },
          departure: { flight: 'SQ 939', datetime: '2026-11-20T20:30:00' },
          transportMode: 'need_ride',
        },
      ],
      bookings: [
        {
          bookingId: 'bk-hotel-1',
          type: 'hotel',
          name: 'Ubud Jungle Villas',
          location: 'Ubud, Bali',
          startDatetime: '2026-11-14T15:00:00',
          endDatetime: '2026-11-21T11:00:00',
          confirmation: 'BVL-58213',
          cost: 840,
          referenceLink: 'https://www.booking.com/hotel/id/ubud-jungle-villas.html',
          addedBy: DEMO_USER.userId,
        },
        {
          bookingId: 'bk-car-1',
          type: 'car',
          name: 'Bali Go Rentals',
          location: 'Ubud, Bali',
          startDatetime: '2026-11-15T09:00:00',
          endDatetime: '2026-11-20T18:00:00',
          confirmation: 'BGR-7741',
          cost: 210,
          addedBy: DEMO_USER.userId,
        },
      ],
      plans: [
        {
          version: 1,
          generatedAt: '2026-07-20T10:00:00Z',
          days: [
            {
              date: '2026-11-14',
              events: [
                { eventId: 'ev-bali-1', time: '9:40a', title: 'Sam arrives', icon: 'plane' },
                { eventId: 'ev-bali-2', time: '1:15p', title: 'Priya arrives', icon: 'plane' },
                { eventId: 'ev-bali-3', time: '3:00p', title: 'Check in — Ubud Jungle Villas', icon: 'hotel', lat: -8.5069, lng: 115.2625 },
                {
                  eventId: 'ev-bali-4',
                  time: '6:00p',
                  title: 'Dinner — Warung Sopa',
                  icon: 'food',
                  lat: -8.5195,
                  lng: 115.2617,
                  costPerPerson: 12,
                  timeToSpend: '1–1.5 hrs',
                  // Real numbers from a live OSRM lookup on these exact coordinates.
                  travelFromPrevious: { walkMinutes: 18, straightLineMeters: 1404, drive: { distanceMeters: 1823, durationMinutes: 3 } },
                  openingHours: '11:00-21:00 — OpenStreetMap listing for "Warung Sopa" nearby, verify it\'s the right venue',
                  alternatives: [
                    { title: 'Zest Ubud', cuisine: 'Vegan · Mediterranean', note: 'Hilltop views, fully plant-based, a bit pricier.', costPerPerson: 16, lat: -8.4956, lng: 115.2543 },
                    { title: 'Nasi Bali Men Weti', cuisine: 'Local · Street food', note: 'No-frills local favorite, cash only, midday queue.', costPerPerson: 6, lat: -8.5089, lng: 115.264 },
                  ],
                },
              ],
            },
            {
              date: '2026-11-15',
              events: [
                { eventId: 'ev-bali-5', time: '5:30a', title: 'Depart for Mt. Batur sunrise trek', icon: 'car' },
                {
                  eventId: 'ev-bali-6',
                  time: '9:00a',
                  title: 'Sunrise trek, Mt. Batur',
                  icon: 'activity',
                  note: 'Maya (7) and Leo (10) are on this leg — swapped the summit push for the Kintamani viewpoint (30 min, same sunrise view).',
                  lat: -8.2422,
                  lng: 115.3752,
                  costPerPerson: 35,
                  timeToSpend: '~1.5 hrs',
                  nearbyParking: 'Kintamani Viewpoint Parking',
                },
              ],
            },
          ],
        },
      ],
      suggestions: [
        {
          suggestionId: 'sug-1',
          authorId: 'priya',
          text: "Swap Day 2 lunch to somewhere vegetarian — the current pick has almost nothing for me.",
          targetPlanVersion: 1,
          status: 'open',
          createdAt: '2026-07-21T09:00:00Z',
        },
        {
          suggestionId: 'sug-2',
          authorId: 'jordan',
          text: 'Can we add a beach afternoon? Feels packed with hikes so far.',
          targetPlanVersion: 1,
          status: 'open',
          createdAt: '2026-07-21T10:30:00Z',
        },
      ],
      approvals: [
        { userId: DEMO_USER.userId, planVersion: 1, approvedAt: '2026-07-20T11:00:00Z' },
        { userId: 'sam', planVersion: 1, approvedAt: '2026-07-20T15:00:00Z' },
      ],
      // Seeded so the day-of view has a realistic "trip in progress" look —
      // Sam's arrival already checked off, the rest of today still pending.
      doneEventIds: ['ev-bali-1'],
      expenses: [
        {
          expenseId: 'exp-1',
          description: 'Dinner — Warung Sopa',
          amount: 48,
          paidBy: DEMO_USER.userId,
          splitBetween: [DEMO_USER.userId, 'sam', 'priya', 'jordan'],
          addedBy: DEMO_USER.userId,
          createdAt: '2026-07-25T20:00:00Z',
        },
        {
          expenseId: 'exp-2',
          description: 'Airport taxi',
          amount: 20,
          paidBy: 'sam',
          splitBetween: [DEMO_USER.userId, 'sam'],
          addedBy: 'sam',
          createdAt: '2026-07-25T10:00:00Z',
        },
      ],
      tips: [],
    },
    'demo-cabin': {
      trip: {
        tripId: 'demo-cabin',
        name: 'Cabin Weekend',
        destination: 'Aspen, Colorado',
        startDate: '2026-08-21',
        endDate: '2026-08-24',
        status: 'finalized',
        ownerId: DEMO_USER.userId,
      },
      members: [
        { userId: DEMO_USER.userId, displayName: DISPLAY_NAMES[DEMO_USER.userId], role: 'owner', preferences: { food: ['Cafes & coffee'], activities: ['Hiking & nature'], budgetPace: ['Mid-range'], groupDynamics: [], dislikes: '', mustDo: '' }, companions: [] },
        { userId: 'sam', displayName: DISPLAY_NAMES.sam, role: 'member', preferences: { food: [], activities: ['Nightlife'], budgetPace: [], groupDynamics: [], dislikes: '', mustDo: '' }, companions: [] },
        { userId: 'priya', displayName: DISPLAY_NAMES.priya, role: 'member', preferences: { food: [], activities: [], budgetPace: [], groupDynamics: [], dislikes: '', mustDo: '' }, companions: [] },
      ],
      logistics: [],
      bookings: [
        {
          bookingId: 'bk-cabin-1',
          type: 'other',
          name: 'Aspen Ridge Cabin',
          location: 'Aspen, CO',
          startDatetime: '2026-08-21T16:00:00',
          endDatetime: '2026-08-24T10:00:00',
          confirmation: 'ARC-2291',
          cost: 620,
          addedBy: DEMO_USER.userId,
        },
      ],
      plans: [
        {
          version: 1,
          generatedAt: '2026-07-10T09:00:00Z',
          days: [
            {
              date: '2026-08-21',
              events: [
                { eventId: 'ev-cabin-1', time: '4:00p', title: 'Check in — Aspen Ridge Cabin', icon: 'hotel' },
                { eventId: 'ev-cabin-2', time: '7:00p', title: 'Fireside dinner, in cabin', icon: 'food' },
              ],
            },
            {
              date: '2026-08-22',
              events: [{ eventId: 'ev-cabin-3', time: '8:30a', title: 'Hike — Maroon Bells', icon: 'activity' }],
            },
          ],
        },
      ],
      suggestions: [],
      approvals: [
        { userId: DEMO_USER.userId, planVersion: 1, approvedAt: '2026-07-09T09:00:00Z' },
        { userId: 'sam', planVersion: 1, approvedAt: '2026-07-09T12:00:00Z' },
        { userId: 'priya', planVersion: 1, approvedAt: '2026-07-09T18:00:00Z' },
      ],
      doneEventIds: [],
      expenses: [],
      tips: [],
    },
  }
}

let store = makeInitialStore()

// Compass drafts — scoped to the demo user, not any trip, so they live in
// their own top-level store rather than inside `store`.
let drafts = []

// No real Bedrock call in demo mode, so these stand in for it — a small
// scripted back-and-forth rather than a generic placeholder, same spirit
// as DEMO_TIPS/DEMO_WEATHER above. Cycles through in order, then repeats
// the last line for anything past a short demo conversation.
const COMPASS_DEMO_REPLIES = [
  'Nice. Roughly when were you thinking, and how many days can you actually get away for?',
  'Got it. Would you rather keep it easy — somewhere warm, pool and good food — or more active, with hiking or a city to explore?',
  "Here's an idea:\n\n**Scottsdale, AZ** — hiking by day, pool time and a nice dinner each night, short direct flight.\n\n**San Juan, PR** — beach-first, still an easy direct flight.\n\nDoes either sound like the shape of it, or more of a city trip?",
  "Good to know — I'd lock in one of those and we can work out actual dates next.",
]

function compassDemoReply(turnIndex) {
  return COMPASS_DEMO_REPLIES[Math.min(turnIndex, COMPASS_DEMO_REPLIES.length - 1)]
}

// Stands in for the one-off Bedrock summarization call a real "continue
// with context" does — demo mode has no model to call, so this is just a
// plausible fixed summary for any draft that has at least one message.
const COMPASS_DEMO_HANDOFF_SUMMARY =
  '- Looking at a short warm-weather trip, open on exact dates\n- Scottsdale and San Juan both came up as easy-flight options\n- Leaning active-but-relaxed — hiking or a city, plus pool/dinner time'

// Stands in for the one-off Bedrock extraction call "convert to trip"
// does — no exact dates ever come up in the scripted demo conversation,
// matching the real extraction's own rule not to invent them.
const COMPASS_DEMO_EXTRACTED = { name: 'Scottsdale trip', destination: 'Scottsdale, AZ', tripType: 'leisure' }

// Seeded so the notification bell has something to show in demo mode — real
// notifications are fanned out server-side (on join, new suggestion, and
// plan regeneration), which demo mode has no independent-actor model to
// simulate, so these are static rather than dynamically generated.
let notifications = [
  {
    notificationId: 'notif-1',
    tripId: 'demo-bali',
    tripName: 'Bali w/ Crew',
    type: 'member_joined',
    actorDisplayName: 'Jordan',
    createdAt: '2026-07-25T14:00:00Z',
    read: false,
  },
  {
    notificationId: 'notif-2',
    tripId: 'demo-bali',
    tripName: 'Bali w/ Crew',
    type: 'suggestion_added',
    actorDisplayName: 'Priya',
    createdAt: '2026-07-21T09:00:00Z',
    read: false,
  },
  {
    notificationId: 'notif-3',
    tripId: 'demo-bali',
    tripName: 'Bali w/ Crew',
    type: 'plan_generated',
    actorDisplayName: 'Bhavik',
    createdAt: '2026-07-20T10:00:00Z',
    read: true,
  },
  {
    notificationId: 'notif-4',
    tripId: 'demo-bali',
    tripName: 'Bali w/ Crew',
    type: 'member_joined',
    actorDisplayName: 'Priya',
    createdAt: '2026-07-20T09:30:00Z',
    read: true,
  },
]

function findMember(t, userId) {
  return t.members.find((m) => m.userId === userId)
}

function getOr404(tripId) {
  const t = store[tripId]
  if (!t) throw notFound()
  return t
}

function tripSummary(t) {
  const { tripId, name, destination, startDate, endDate, status, completedAt } = t.trip
  return { tripId, name, destination, startDate, endDate, status, completedAt: completedAt || null }
}

function newEventId() {
  return `ev-${Math.random().toString(36).slice(2, 8)}`
}

function buildNextPlan(t) {
  const last = t.plans[t.plans.length - 1]
  if (!last) {
    return {
      days: [{ date: t.trip.startDate, events: [{ eventId: newEventId(), time: '9:00a', title: `Arrive in ${t.trip.destination}`, icon: 'plane' }] }],
    }
  }
  const departures = t.logistics
    .map((l) => l.departure)
    .filter(Boolean)
    .sort((a, b) => (a.datetime || '').localeCompare(b.datetime || ''))
  const lastDeparture = departures[departures.length - 1]
  const windDownDay = {
    date: t.trip.endDate,
    events: [
      { eventId: newEventId(), time: '9:00a', title: 'Free morning — pack up and last-minute shopping', icon: 'other' },
      lastDeparture
        ? { eventId: newEventId(), time: 'later', title: `Departures begin (last flight ${lastDeparture.flight || ''})`, icon: 'plane' }
        : { eventId: newEventId(), time: 'later', title: 'Head to the airport', icon: 'plane' },
    ],
  }
  return { days: [...last.days, windDownDay] }
}

// Router mirroring the real API's routes — matched by (method, path segments).
// Split the query string off before segmenting — nothing used one until the
// "today" endpoint's ?date= param, and left in place it would corrupt the
// last path segment (e.g. "today?date=...") for every route below.
export async function demoRequest(method, path, body) {
  const [cleanPath, queryString] = path.split('?')
  const query = new URLSearchParams(queryString || '')
  const segments = cleanPath.split('/').filter(Boolean)

  if (segments[0] === 'notifications') {
    if (segments.length === 1 && method === 'GET') {
      const sorted = [...notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50)
      return { notifications: sorted, unreadCount: notifications.filter((n) => !n.read).length }
    }
    if (segments.length === 2 && segments[1] === 'mark-read' && method === 'POST') {
      notifications = notifications.map((n) => ({ ...n, read: true }))
      return { ok: true }
    }
    throw badRequest(`No demo handler for ${method} ${path}`)
  }

  if (segments[0] === 'drafts') {
    if (segments.length === 1 && method === 'GET') {
      const sorted = [...drafts].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      return {
        drafts: sorted.map(({ draftId, status, messages, createdAt, updatedAt }) => ({
          draftId,
          status,
          messageCount: messages.length,
          firstMessage: messages.find((m) => m.role === 'user')?.content || null,
          lastMessage: messages[messages.length - 1]?.content || null,
          createdAt,
          updatedAt,
        })),
      }
    }
    if (segments.length === 1 && method === 'POST') {
      const now = nowIso()
      const source = body?.sourceDraftId ? drafts.find((d) => d.draftId === body.sourceDraftId) : null
      const draft = {
        draftId: `draft-${Math.random().toString(36).slice(2, 8)}`,
        ownerId: DEMO_USER.userId,
        messages: [],
        status: 'active',
        carriedSummary: source?.messages.length ? COMPASS_DEMO_HANDOFF_SUMMARY : null,
        sourceDraftId: source ? source.draftId : null,
        createdAt: now,
        updatedAt: now,
      }
      drafts = [...drafts, draft]
      return { draft }
    }
    if (segments.length === 2 && method === 'GET') {
      const draft = drafts.find((d) => d.draftId === segments[1])
      if (!draft) throw notFound('Draft not found')
      return { draft }
    }
    if (segments.length === 3 && segments[2] === 'messages' && method === 'POST') {
      const idx = drafts.findIndex((d) => d.draftId === segments[1])
      if (idx < 0) throw notFound('Draft not found')
      const draft = drafts[idx]
      const content = (body?.content || '').trim()
      if (!content) throw badRequest('content is required')
      const turnIndex = draft.messages.filter((m) => m.role === 'assistant').length
      const now = nowIso()
      // A small, deliberate delay — a reply that lands instantly reads as
      // fake in a way a real network round-trip to Bedrock wouldn't.
      await new Promise((resolve) => setTimeout(resolve, 500))
      const updated = {
        ...draft,
        messages: [...draft.messages, { role: 'user', content, ts: now }, { role: 'assistant', content: compassDemoReply(turnIndex), ts: now }],
        updatedAt: now,
      }
      drafts[idx] = updated
      return { draft: updated }
    }
    if (segments.length === 3 && segments[2] === 'extract' && method === 'POST') {
      const draft = drafts.find((d) => d.draftId === segments[1])
      if (!draft) throw notFound('Draft not found')
      if (!draft.messages.length) throw badRequest('Nothing to pull from yet — this conversation has no messages')
      return { extracted: COMPASS_DEMO_EXTRACTED }
    }
    if (segments.length === 3 && segments[2] === 'convert' && method === 'POST') {
      const idx = drafts.findIndex((d) => d.draftId === segments[1])
      if (idx < 0) throw notFound('Draft not found')
      if (!body?.tripId) throw badRequest('tripId is required')
      const updated = { ...drafts[idx], status: 'converted', convertedTripId: body.tripId, updatedAt: nowIso() }
      drafts[idx] = updated
      return { draft: updated }
    }
    throw badRequest(`No demo handler for ${method} ${path}`)
  }

  if (segments[0] !== 'trips') throw notFound()

  // /trips
  if (segments.length === 1) {
    if (method === 'GET') return { trips: Object.values(store).map(tripSummary) }
    if (method === 'POST') {
      const tripId = `demo-${Math.random().toString(36).slice(2, 8)}`
      const trip = {
        tripId,
        name: body?.name || 'Untitled trip',
        destination: body?.destination || '',
        startDate: body?.startDate || '',
        endDate: body?.endDate || '',
        status: 'planning',
        ownerId: DEMO_USER.userId,
        tripType: body?.tripType || null,
      }
      store[tripId] = {
        trip,
        members: [
          { userId: DEMO_USER.userId, displayName: DEMO_USER.displayName, role: 'owner', preferences: null, companions: [] },
        ],
        logistics: [],
        bookings: [],
        plans: [],
        suggestions: [],
        approvals: [],
        doneEventIds: [],
        expenses: [],
        tips: [],
      }
      return { trip }
    }
  }

  // /trips/:tripId
  if (segments.length === 2) {
    const t = getOr404(segments[1])
    if (method === 'GET') {
      return {
        trip: t.trip,
        members: t.members,
        logistics: t.logistics,
        bookings: t.bookings,
        plans: t.plans,
        suggestions: t.suggestions || [],
        approvals: t.approvals || [],
        eventCompletions: (t.doneEventIds || []).map((eventId) => ({ eventId })),
        eventSkips: t.eventSkips || [],
        eventSwaps: t.eventSwaps || [],
        picks: t.picks || [],
        expenses: t.expenses || [],
        settlements: t.settlements || [],
        tips: t.tips || [],
        feedback: t.feedback || [],
      }
    }
    if (method === 'DELETE') {
      if (t.trip.ownerId !== DEMO_USER.userId) throw forbidden('Only the trip owner can delete this trip.')
      delete store[segments[1]]
      return { deleted: true, tripId: segments[1] }
    }
    if (method === 'PUT') {
      if (t.trip.ownerId !== DEMO_USER.userId) throw forbidden('Only the trip owner can edit trip details')
      t.trip = {
        ...t.trip,
        name: body.name,
        destination: body.destination,
        startDate: body.startDate,
        endDate: body.endDate,
        tripType: body.tripType || null,
      }
      return { trip: t.trip }
    }
  }

  // /trips/:tripId/join, /trips/:tripId/bookings, /trips/:tripId/suggestions, /trips/:tripId/finalize, /trips/:tripId/weather, /trips/:tripId/preview
  if (segments.length === 3) {
    const t = getOr404(segments[1])
    if (segments[2] === 'preview' && method === 'GET') {
      return { name: t.trip.name, destination: t.trip.destination, memberCount: t.members.length }
    }
    if (segments[2] === 'today' && method === 'GET') {
      const latest = t.plans.length ? t.plans.reduce((a, b) => (b.version > a.version ? b : a)) : null
      const days = latest?.days || []
      const requested = query.get('date') || nowIso().slice(0, 10)
      // Exact match first (mirrors the real backend). Seeded demo trips
      // aren't scheduled around the actual current date, so prev/next-day
      // navigation past the plan's own range would otherwise show nothing —
      // fall back to whichever seeded day is closest to what was asked for,
      // so there's always something to look at and Prev/Next still moves
      // between the two real seeded days.
      const day =
        days.find((d) => d.date === requested) ||
        days.reduce(
          (closest, d) =>
            !closest || Math.abs(new Date(d.date) - new Date(requested)) < Math.abs(new Date(closest.date) - new Date(requested)) ? d : closest,
          null
        )
      const skippedByEventId = new Map((t.eventSkips || []).map((s) => [s.eventId, s]))
      const swappedByEventId = new Map((t.eventSwaps || []).map((s) => [s.eventId, s]))
      const events = (day?.events || [])
        .slice()
        .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time))
        .map((ev) => {
          const done = (t.doneEventIds || []).includes(ev.eventId)
          const skip = skippedByEventId.get(ev.eventId)
          const swap = swappedByEventId.get(ev.eventId)
          const status = done ? 'done' : skip ? 'skipped' : swap ? 'swapped' : null
          return { ...ev, done, status, statusNote: skip?.note || swap?.note || null }
        })
      return {
        date: day?.date || null,
        tripStatus: t.trip.status,
        tripCompletedAt: t.trip.completedAt || null,
        planVersion: latest?.version || null,
        events,
        bookings: t.bookings,
      }
    }
    if (segments[2] === 'complete' && method === 'POST') {
      t.trip = { ...t.trip, completedAt: nowIso(), completedBy: DEMO_USER.userId }
      return { trip: t.trip }
    }
    if (segments[2] === 'complete' && method === 'DELETE') {
      const { completedAt: _completedAt, completedBy: _completedBy, ...rest } = t.trip
      t.trip = rest
      return { trip: t.trip }
    }
    if (segments[2] === 'expenses' && method === 'POST') {
      const memberIds = t.members.map((m) => m.userId)
      const split = Array.isArray(body?.splitBetween) && body.splitBetween.length ? body.splitBetween : memberIds
      const expense = {
        expenseId: `exp-${Math.random().toString(36).slice(2, 8)}`,
        description: body?.description || '',
        amount: Number(body?.amount) || 0,
        paidBy: body?.paidBy || DEMO_USER.userId,
        splitBetween: split,
        shares: normalizeShares(body?.shares, split),
        addedBy: DEMO_USER.userId,
        createdAt: nowIso(),
      }
      t.expenses = [...(t.expenses || []), expense]
      return { expense }
    }
    if (segments[2] === 'settlements' && method === 'POST') {
      const memberIds = t.members.map((m) => m.userId)
      const { fromUserId, toUserId, amount, method: payMethod } = body || {}
      if (!fromUserId || !memberIds.includes(fromUserId)) throw badRequest('fromUserId must be a member of this trip')
      if (!toUserId || !memberIds.includes(toUserId)) throw badRequest('toUserId must be a member of this trip')
      if (fromUserId === toUserId) throw badRequest('fromUserId and toUserId must be different members')
      if (typeof amount !== 'number' || amount <= 0) throw badRequest('amount must be a positive number')
      if (!['cash', 'online'].includes(payMethod)) throw badRequest('method must be one of cash, online')
      const settlement = {
        settlementId: `stl-${Math.random().toString(36).slice(2, 8)}`,
        fromUserId,
        toUserId,
        amount,
        method: payMethod,
        markedBy: DEMO_USER.userId,
        markedAt: nowIso(),
      }
      t.settlements = [...(t.settlements || []), settlement]
      return { settlement }
    }
    if (segments[2] === 'weather' && method === 'GET') {
      const cityGuess = (t.trip.destination || '').split(',')[0].trim() || t.trip.destination
      return {
        weather: DEMO_WEATHER[t.trip.tripId] || { temperature: 84, condition: 'scattered clouds', city: cityGuess, icon: '03d' },
        forecast: DEMO_FORECAST[t.trip.tripId] || [],
      }
    }
    if (segments[2] === 'join' && method === 'POST') {
      if (!findMember(t, DEMO_USER.userId)) {
        t.members.push({ userId: DEMO_USER.userId, displayName: DEMO_USER.displayName, role: 'member', preferences: null, companions: [] })
      }
      return { ok: true }
    }
    if (segments[2] === 'suggestions' && method === 'POST') {
      const suggestion = {
        suggestionId: `sug-${Math.random().toString(36).slice(2, 8)}`,
        authorId: DEMO_USER.userId,
        text: body?.text || '',
        targetPlanVersion: body?.targetPlanVersion,
        status: 'open',
        createdAt: nowIso(),
      }
      t.suggestions = [...(t.suggestions || []), suggestion]
      return { suggestion }
    }
    if (segments[2] === 'finalize' && method === 'POST') {
      const isOwner = t.trip.ownerId === DEMO_USER.userId
      const latest = t.plans.length ? t.plans.reduce((a, b) => (b.version > a.version ? b : a)) : null
      if (!latest) throw badRequest('Generate an itinerary before finalizing.')
      const approvedIds = new Set((t.approvals || []).filter((a) => a.planVersion === latest.version).map((a) => a.userId))
      const missing = t.members.filter((m) => !approvedIds.has(m.userId))
      if (!isOwner && missing.length > 0) {
        throw badRequest(`${missing.length} of ${t.members.length} members haven't approved yet.`)
      }
      t.trip.status = 'finalized'
      return { trip: t.trip }
    }
    if (segments[2] === 'bookings' && method === 'POST') {
      const link = body?.referenceLink
      if (link && !HTTP_URL_RE.test(link)) {
        throw badRequest('referenceLink must start with http:// or https://')
      }
      const booking = {
        bookingId: `bk-${Math.random().toString(36).slice(2, 8)}`,
        addedBy: DEMO_USER.userId,
        type: body?.type || 'other',
        name: body?.name || '',
        location: body?.location,
        startDatetime: body?.startDatetime,
        endDatetime: body?.endDatetime,
        confirmation: body?.confirmation,
        cost: body?.cost,
        referenceLink: link || null,
      }
      // Immutable update, not t.bookings.push(booking) — GET /trips/:tripId
      // hands out `t.bookings` by reference, and React state from an earlier
      // GET holds onto that same array. Mutating it in place silently landed
      // the new booking in already-rendered state before the optimistic
      // append in Bookings.jsx's handleAdded ran, so it got added twice —
      // the actual bug behind "booking shows as empty space until refresh."
      t.bookings = [...t.bookings, booking]
      return { booking }
    }
  }

  // /trips/:tripId/members/me, /trips/:tripId/logistics/me,
  // /trips/:tripId/bookings/:bookingId, /trips/:tripId/plan/generate
  if (segments.length === 4) {
    const t = getOr404(segments[1])

    if (segments[2] === 'bookings' && segments[3] === 'extract' && method === 'POST') {
      if (!body?.content) throw badRequest('content (base64 image) is required')
      // No Bedrock to call in demo mode — a fixed, clearly-fake extraction
      // result so the review-before-saving flow is actually visible here,
      // same spirit as DEMO_WEATHER/DEMO_FORECAST above.
      return {
        extracted: {
          type: 'hotel',
          name: 'Sample Hotel (from your image)',
          location: '',
          startDate: t.trip.startDate,
          startTime: '15:00',
          endDate: t.trip.endDate,
          endTime: '11:00',
          confirmation: '',
          cost: null,
          breakfastIncluded: false,
        },
      }
    }

    if (segments[2] === 'members' && segments[3] === 'me' && method === 'PATCH') {
      let m = findMember(t, DEMO_USER.userId)
      if (!m) {
        m = { userId: DEMO_USER.userId, displayName: DEMO_USER.displayName, role: 'member', preferences: null, companions: [] }
        t.members.push(m)
      }
      m.preferences = { ...(m.preferences || {}), ...(body?.preferences || {}) }
      m.companions = body?.companions ?? m.companions
      m.displayName = body?.displayName ?? m.displayName ?? DEMO_USER.displayName
      return { member: m }
    }

    if (segments[2] === 'members' && segments[3] === 'me' && method === 'DELETE') {
      if (t.trip.ownerId === DEMO_USER.userId) throw forbidden('Trip owners can’t leave — delete the trip instead.')
      t.members = t.members.filter((m) => m.userId !== DEMO_USER.userId)
      t.logistics = t.logistics.filter((l) => l.userId !== DEMO_USER.userId)
      return { ok: true }
    }

    if (segments[2] === 'suggestions' && method === 'DELETE') {
      t.suggestions = (t.suggestions || []).filter((s) => s.suggestionId !== segments[3])
      return { ok: true }
    }

    if (segments[2] === 'approvals' && segments[3] === 'me' && method === 'PUT') {
      const planVersion = body?.planVersion
      const existing = (t.approvals || []).find((a) => a.userId === DEMO_USER.userId && a.planVersion === planVersion)
      if (existing) return { approval: existing }
      const approval = { userId: DEMO_USER.userId, planVersion, approvedAt: nowIso() }
      t.approvals = [...(t.approvals || []), approval]
      return { approval }
    }

    if (segments[2] === 'logistics' && segments[3] === 'me' && method === 'PUT') {
      const entry = { userId: DEMO_USER.userId, arrival: body?.arrival || null, departure: body?.departure || null }
      const idx = t.logistics.findIndex((l) => l.userId === DEMO_USER.userId)
      if (idx >= 0) t.logistics[idx] = entry
      else t.logistics.push(entry)
      return { logistics: entry }
    }

    if (segments[2] === 'bookings' && method === 'DELETE') {
      t.bookings = t.bookings.filter((b) => b.bookingId !== segments[3])
      return { ok: true }
    }

    if (segments[2] === 'bookings' && method === 'PUT') {
      const bookingId = segments[3]
      const idx = t.bookings.findIndex((b) => b.bookingId === bookingId)
      if (idx < 0) throw badRequest('Booking not found')
      const updated = {
        ...t.bookings[idx],
        type: body.type,
        name: body.name,
        location: body.location || null,
        startDatetime: body.startDatetime,
        endDatetime: body.endDatetime,
        confirmation: body.confirmation || null,
        cost: body.cost ?? null,
        referenceLink: body.referenceLink || null,
      }
      t.bookings[idx] = updated
      return { booking: updated }
    }

    if (segments[2] === 'expenses' && method === 'PUT') {
      const expenseId = segments[3]
      const idx = (t.expenses || []).findIndex((e) => e.expenseId === expenseId)
      if (idx < 0) throw badRequest('Expense not found')
      const memberIds = t.members.map((m) => m.userId)
      const existing = t.expenses[idx]
      const payer = body?.paidBy || existing.paidBy
      if (!memberIds.includes(payer)) throw badRequest('paidBy must be a member of this trip')
      const split = Array.isArray(body?.splitBetween) && body.splitBetween.length ? body.splitBetween : existing.splitBetween
      const invalidSplit = split.find((id) => !memberIds.includes(id))
      if (invalidSplit) throw badRequest(`splitBetween includes a non-member: ${invalidSplit}`)
      const updated = {
        ...existing,
        description: body?.description || existing.description,
        amount: Number(body?.amount) || existing.amount,
        paidBy: payer,
        splitBetween: split,
        shares: normalizeShares(body?.shares, split),
      }
      t.expenses[idx] = updated
      return { expense: updated }
    }

    if (segments[2] === 'expenses' && method === 'DELETE') {
      const expenseId = segments[3]
      const expense = (t.expenses || []).find((e) => e.expenseId === expenseId)
      t.expenses = (t.expenses || []).filter((e) => e.expenseId !== expenseId)
      // Mirrors the real backend — deleting an expense that came from
      // converting a booking clears that booking's marker too, so "Add to
      // expenses" reappears instead of staying stuck forever.
      if (expense?.sourceBookingId) {
        t.bookings = (t.bookings || []).map((b) =>
          b.bookingId === expense.sourceBookingId && b.convertedExpenseId === expenseId
            ? { ...b, convertedExpenseId: null }
            : b
        )
      }
      return { deleted: true, expenseId }
    }

    if (segments[2] === 'settlements' && method === 'DELETE') {
      const settlementId = segments[3]
      t.settlements = (t.settlements || []).filter((s) => s.settlementId !== settlementId)
      return { deleted: true, settlementId }
    }

    if (segments[2] === 'plan' && segments[3] === 'generate' && method === 'POST') {
      await new Promise((resolve) => setTimeout(resolve, 1500))
      const nextVersion = t.plans.length ? Math.max(...t.plans.map((p) => p.version)) + 1 : 1
      const plan = { version: nextVersion, generatedAt: nowIso(), ...buildNextPlan(t) }
      t.plans.push(plan)
      return { plan }
    }

    if (segments[2] === 'advisor' && segments[3] === 'generate' && method === 'POST') {
      await new Promise((resolve) => setTimeout(resolve, 700))
      const proposed = DEMO_TIPS[t.trip.tripId] || []
      t.tips = proposed.map((tip, i) => ({ tipId: `tip-${i}-${Math.random().toString(36).slice(2, 6)}`, ...tip }))
      return { tips: t.tips }
    }

    if (segments[2] === 'advisor' && method === 'DELETE') {
      t.tips = (t.tips || []).filter((tip) => tip.tipId !== segments[3])
      return { deleted: true, tipId: segments[3] }
    }

    if (segments[2] === 'feedback' && segments[3] === 'me' && method === 'PUT') {
      const VALID_MOODS = ['loved_it', 'good', 'mixed', 'rough']
      if (!VALID_MOODS.includes(body?.mood)) throw badRequest(`mood must be one of: ${VALID_MOODS.join(', ')}`)
      const entry = {
        userId: DEMO_USER.userId,
        mood: body.mood,
        comment: typeof body?.comment === 'string' ? body.comment.trim().slice(0, 1000) || null : null,
        submittedAt: nowIso(),
      }
      t.feedback = [...(t.feedback || []).filter((f) => f.userId !== DEMO_USER.userId), entry]
      return { feedback: entry }
    }
  }

  // /trips/:tripId/events/:eventId/done — mutually exclusive with skip/swap
  // below, mirroring the real backend's transactWrite (see markDone.js): an
  // event is at most one of done/skipped/swapped, so setting one clears the
  // other two.
  if (segments.length === 5 && segments[2] === 'events' && segments[4] === 'done') {
    const t = getOr404(segments[1])
    const eventId = segments[3]
    t.doneEventIds = t.doneEventIds || []
    if (method === 'PUT') {
      if (!t.doneEventIds.includes(eventId)) t.doneEventIds = [...t.doneEventIds, eventId]
      t.eventSkips = (t.eventSkips || []).filter((s) => s.eventId !== eventId)
      t.eventSwaps = (t.eventSwaps || []).filter((s) => s.eventId !== eventId)
      return { done: true, eventId }
    }
    if (method === 'DELETE') {
      t.doneEventIds = t.doneEventIds.filter((id) => id !== eventId)
      return { done: false, eventId }
    }
  }

  // /trips/:tripId/events/:eventId/skip and /swap
  if (segments.length === 5 && segments[2] === 'events' && (segments[4] === 'skip' || segments[4] === 'swap')) {
    const t = getOr404(segments[1])
    const eventId = segments[3]
    const kind = segments[4]
    t.eventSkips = t.eventSkips || []
    t.eventSwaps = t.eventSwaps || []
    t.doneEventIds = t.doneEventIds || []

    if (method === 'PUT') {
      const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 500) || null : null
      const entry = { eventId, note }
      if (kind === 'skip') {
        t.eventSkips = [...t.eventSkips.filter((s) => s.eventId !== eventId), entry]
        t.eventSwaps = t.eventSwaps.filter((s) => s.eventId !== eventId)
      } else {
        t.eventSwaps = [...t.eventSwaps.filter((s) => s.eventId !== eventId), entry]
        t.eventSkips = t.eventSkips.filter((s) => s.eventId !== eventId)
      }
      t.doneEventIds = t.doneEventIds.filter((id) => id !== eventId)
      return { status: kind === 'skip' ? 'skipped' : 'swapped', eventId, note }
    }
    if (method === 'DELETE') {
      if (kind === 'skip') t.eventSkips = t.eventSkips.filter((s) => s.eventId !== eventId)
      else t.eventSwaps = t.eventSwaps.filter((s) => s.eventId !== eventId)
      return { status: null, eventId }
    }
  }

  // /trips/:tripId/events/:eventId/pick
  if (segments.length === 5 && segments[2] === 'events' && segments[4] === 'pick') {
    const t = getOr404(segments[1])
    const eventId = segments[3]
    const latest = t.plans.reduce((a, b) => (b.version > a.version ? b : a))
    t.picks = (t.picks || []).filter((p) => p.eventId !== eventId)
    if (method === 'PUT') {
      const pick = { eventId, chosenIndex: body.chosenIndex, planVersion: latest.version }
      t.picks = [...t.picks, pick]
      return { pick }
    }
    if (method === 'DELETE') {
      return { reverted: true, eventId }
    }
  }

  // /trips/:tripId/bookings/:bookingId/convert-to-expense
  if (segments.length === 5 && segments[2] === 'bookings' && segments[4] === 'convert-to-expense' && method === 'POST') {
    const t = getOr404(segments[1])
    const bookingId = segments[3]
    const booking = (t.bookings || []).find((b) => b.bookingId === bookingId)
    if (!booking) throw notFound()
    if (booking.convertedExpenseId) throw badRequest('This booking has already been added to expenses')
    if (booking.cost == null) throw badRequest('This booking has no cost to convert')

    const memberIds = t.members.map((m) => m.userId)
    const split = Array.isArray(body?.splitBetween) && body.splitBetween.length ? body.splitBetween : memberIds
    const expenseId = `exp-${Math.random().toString(36).slice(2, 8)}`
    const expense = {
      expenseId,
      description: booking.name,
      amount: booking.cost,
      paidBy: body?.paidBy || DEMO_USER.userId,
      splitBetween: split,
      shares: normalizeShares(body?.shares, split),
      addedBy: DEMO_USER.userId,
      sourceBookingId: bookingId,
      createdAt: nowIso(),
    }
    t.expenses = [...(t.expenses || []), expense]
    t.bookings = t.bookings.map((b) => (b.bookingId === bookingId ? { ...b, convertedExpenseId: expenseId } : b))
    return { expense, booking: t.bookings.find((b) => b.bookingId === bookingId) }
  }

  throw badRequest(`No demo handler for ${method} ${path}`)
}

// Exposed for a possible future "reset demo data" action — not wired to any UI yet.
export function resetDemoStore() {
  store = makeInitialStore()
}
