# CarKhareedo — AI-Powered Lead Generation for Car Dealerships

## 1. Enterprise Use Case

### 1.1 Problem Statement

Car dealerships lose a significant share of potential buyers because website visitors browse inventory and leave without engaging with a sales representative. Traditional lead capture forms have low conversion rates (~2-5%), and hiring round-the-clock call-center staff is expensive.

**CarKhareedo** solves this by deploying an **AI voice agent** (powered by Bolna AI) directly on the dealership's website. The agent conducts a natural voice conversation with every visitor — understanding their car preferences, budget, and schedule — and automatically books a showroom appointment. This converts passive browsers into qualified, actionable leads **24/7** without human intervention.

### 1.2 Workflow

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CarKhareedo Flow                            │
│                                                                     │
│  ┌──────────┐   ┌──────────────┐   ┌────────────┐   ┌───────────┐ │
│  │  Visitor  │──▶│  Web App     │──▶│  Bolna AI  │──▶│  MongoDB  │ │
│  │  (User)   │   │  (Next.js)   │   │  Voice     │   │  (Leads)  │ │
│  │           │   │              │   │  Agent     │   │           │ │
│  └──────────┘   └──────────────┘   └────────────┘   └───────────┘ │
│                                                                     │
│  Step 1: User enters email on landing page                         │
│  Step 2: Web app opens WebSocket to Bolna AI agent                 │
│  Step 3: AI agent conducts voice conversation (car preferences,    │
│           budget, appointment booking)                              │
│  Step 4: Bolna posts extracted lead data to POST /api/leads        │
│  Step 5: Lead is stored in MongoDB; visible on /leads dashboard    │
└─────────────────────────────────────────────────────────────────────┘
```

### 1.3 Outcome Metrics

| Metric | Description |
|---|---|
| **Lead Conversion Rate** | % of website visitors who complete a voice conversation and become a qualified lead |
| **Appointment Booking Rate** | % of leads where an appointment was successfully booked |
| **Avg. Conversation Duration** | Mean time spent per voice call — indicates engagement quality |
| **Cost Per Lead** | Total Bolna AI usage cost / number of leads generated |
| **Response Time** | Time from visitor landing to first AI agent utterance (target < 3 seconds) |

---

## 2. Full Application Flow

### User → Web App → Agent → Backend Logic → Output

#### Step 1: User Visits the Landing Page (`/`)
The visitor sees the CarKhareedo landing page and enters their **email address**. The email is validated client-side and stored in component state.

#### Step 2: Web App Initiates Voice Call
On clicking **"Start Call"**, the app:
1. Requests **microphone permission** from the browser.
2. Creates a **WebSocket connection** to Bolna AI (`wss://api.bolna.ai/web-call/v1/{agentId}`), passing the user's email as `context_data`.
3. Streams the user's microphone audio (16-bit PCM, 16 kHz) to the agent in real-time.
4. Receives and plays the agent's audio responses through the browser speakers.

**Key file:** `src/lib/bolna-webcall.ts` — handles WebSocket lifecycle, audio encoding/decoding, and queue-based playback.

#### Step 3: AI Agent Conducts the Conversation
The Bolna AI voice agent:
- Greets the customer and asks about car preferences (model, new/used, budget).
- Offers to book a showroom appointment.
- Extracts structured data: `customer_email`, `car_model`, `car_condition_preference`, `appointment_booked`, `booking_slot`.

#### Step 4: Backend Receives and Stores the Lead
After the call ends, Bolna's backend sends a **POST request** to `/api/leads` containing:
- Full conversation **transcript**
- AI-generated **summary**
- **Extracted data** (structured fields)
- Call metadata (duration, cost, status)

The API route (`src/app/api/leads/route.ts`) inserts this payload into the **`bolna-agent-leads`** MongoDB collection.

#### Step 5: Output — Leads Dashboard (`/leads`)
The dealership team views all leads on the `/leads` page, which displays:
- Customer email and call timestamp
- Conversation duration and status
- AI-extracted data (car model, appointment details)
- Full conversation transcript (expandable)
- AI-generated call summary

---

## 3. Project Structure

```
carkhareedo-agent/
├── src/
│   ├── app/
│   │   ├── page.tsx              # Landing page — email capture + voice call UI
│   │   ├── leads/
│   │   │   └── page.tsx          # Leads dashboard — displays all generated leads
│   │   ├── api/
│   │   │   └── leads/
│   │   │       └── route.ts      # REST API — GET (list) & POST (create) leads
│   │   ├── layout.tsx            # Root layout
│   │   └── globals.css           # Global styles
│   └── lib/
│       ├── bolna-webcall.ts      # Bolna AI WebSocket voice-call client
│       └── mongodb.ts            # MongoDB connection singleton
├── .env.example                  # Required environment variables
├── package.json
└── README.md
```

---

## 4. Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16 (App Router), React 19, TailwindCSS v4, Lucide React |
| **AI Agent** | Bolna AI Voice Agent (WebSocket real-time streaming) |
| **Backend API** | Next.js API Routes (App Router) |
| **Database** | MongoDB (native driver) |
| **Audio** | Web Audio API (PCM 16-bit, 16 kHz) |

---

## 5. Setup

### 5.1 Install dependencies

```bash
npm install
```

### 5.2 Configure environment variables

```bash
cp .env.example .env.local
```

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `NEXT_PUBLIC_BOLNA_AGENT_ID` | Your Bolna agent ID |
| `NEXT_PUBLIC_BOLNA_API_KEY` | Your Bolna API key / access token |
| `NEXT_PUBLIC_BOLNA_WEBSOCKET_HOST` | Bolna WebSocket host (default: `wss://api.bolna.ai`) |

### 5.3 Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## 6. API Reference

### `GET /api/leads`

Returns all leads sorted by creation date (newest first).

### `POST /api/leads`

Accepts a JSON body and inserts it into the `bolna-agent-leads` MongoDB collection.

```bash
curl -X POST http://localhost:3000/api/leads \
  -H "Content-Type: application/json" \
  -d '{"email": "user@example.com", "car_model": "Hyundai Creta", "appointment_booked": true}'
```

Response:
```json
{ "success": true, "insertedId": "..." }
```
