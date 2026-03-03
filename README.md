# CarKhareedo

AI-powered lead generation app for car dealerships, using **Bolna AI** voice agent.

## Features

- **Email capture** — collects visitor email before connecting to the voice agent
- **Bolna AI Voice Agent** — real-time voice conversation via WebSocket (email passed as context)
- **Lead Generation API** — `POST /api/leads` appends lead data to MongoDB collection `bolna-agent-leads`

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `NEXT_PUBLIC_BOLNA_AGENT_ID` | Your Bolna agent ID |
| `NEXT_PUBLIC_BOLNA_API_KEY` | Your Bolna API key / access token |
| `NEXT_PUBLIC_BOLNA_WEBSOCKET_HOST` | Bolna WebSocket host (default: `wss://api.bolna.ai`) |

### 3. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## API

### `POST /api/leads`

Accepts a JSON body and inserts it into the `bolna-agent-leads` MongoDB collection.

```bash
curl -X POST http://localhost:3000/api/leads \
  -H "Content-Type: application/json" \
  -d '{"email": "user@example.com", "name": "John", "interest": "SUV"}'
```

Response:
```json
{ "success": true, "insertedId": "..." }
```

## Tech Stack

- **Next.js 16** (App Router)
- **TailwindCSS v4**
- **MongoDB** (native driver)
- **Bolna AI** web-call library
- **Lucide React** icons
