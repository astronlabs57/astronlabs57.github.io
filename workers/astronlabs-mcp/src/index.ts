export interface Env {
  GEMINI_API_KEY?: string;
}

const SITE_BASE = "https://astronlabs.dev";

const APPS = [
  { name: "YummyKids", package: "com.astronlabs.yummykids", category: "Food & Family", highlights: ["1,070+ recipes", "On-Device AI (Gemini Nano + ML Kit)", "10 languages"] },
  { name: "Airfryer Buddy", package: "com.astronlabs.airfryerbuddy", category: "Cooking", highlights: ["730+ recipes", "430+ guides", "On-Device AI"] },
  { name: "Workout Timer", package: "com.astronlabs.workouttimer", category: "Fitness", highlights: ["490+ exercises", "Difficulty levels", "Voice coach & Health Connect"] },
  { name: "Charge Locator", package: "com.astronlabs.chargelocator", category: "E-Mobility", highlights: ["14 live countries", "17 offline packs (305k+ stations)", "Availability alerts"] },
  { name: "ShakeBar", package: "com.astronlabs.shakebar", category: "Drinks & Nutrition", highlights: ["330+ recipes", "Mix creator & allergens", "10 languages"] },
  { name: "Radio Hellas", package: "com.astronlabs.radiohellas", category: "Radio", catalog: "radiohellas" },
  { name: "Radio Italia", package: "com.astronlabs.radioitalia", category: "Radio", catalog: "radioitalia" },
  { name: "Radio Russia", package: "com.astronlabs.radiorussia", category: "Radio", catalog: "radiorussia" },
  { name: "Radio Ukraina", package: "com.astronlabs.radioukraina", category: "Radio", catalog: "radioukraina" },
  { name: "Radio Türkiye", package: "com.astronlabs.radioturkiye", category: "Radio", catalog: "radioturkiye" },
  { name: "Radio Espagnol", package: "com.astronlabs.radioespagnol", category: "Radio", catalog: "radioespagnol" },
  { name: "Radio Arabia", package: "com.astronlabs.radioarabia", category: "Radio", catalog: "radioarabia" },
  { name: "Radio Balkan", package: "com.astronlabs.radiobalkan", category: "Radio", catalog: "radiobalkan" },
  { name: "Radio Polska", package: "com.astronlabs.radiopolska", category: "Radio", catalog: "radiopolska" }
];

const FALLBACK_EXERCISES: Record<string, Record<string, string[]>> = {
  bodyweight: {
    hiit: ["Jumping Jacks", "Burpees", "Mountain Climbers", "High Knees", "Squat Jumps", "Plank Jacks"],
    strength: ["Push-Ups", "Bulgarian Split Squats", "Pike Push-Ups", "Glute Bridges", "Tricep Dips", "Hollow Body Hold"],
    cardio: ["High Knees", "Skater Hops", "Fast Feet", "Butt Kicks", "Bear Crawl", "Shadow Boxing"],
    mobility: ["World's Greatest Stretch", "Cat-Cow Flow", "Downward Dog", "90/90 Hip Switch", "Thoracic Rotation", "Child's Pose"]
  },
  dumbbells: {
    hiit: ["Dumbbell Thrusters", "Renegade Rows", "Dumbbell Snatch", "Goblet Squat Press", "Farmer's March", "Devil Press"],
    strength: ["Dumbbell Bench Press", "Dumbbell Row", "Goblet Squats", "Romanian Deadlift", "Shoulder Press", "Hammer Curls"],
    cardio: ["Dumbbell Shadow Boxing", "Alternating Snatch", "Squat & Press", "Reverse Lunge Curl", "Swings", "Farmer's Walk"],
    mobility: ["Goblet Squat Hold", "Overhead Reach", "Light RDL Stretch", "Thoracic Opener", "Calf Stretch", "Ankle Circles"]
  },
  kettlebell: {
    hiit: ["Kettlebell Swings", "Goblet Thrusters", "Kettlebell Snatch", "Clean & Press", "Sumo High Pull", "Russian Twists"],
    strength: ["Kettlebell Goblet Squat", "Single-Arm Row", "Turkish Get-Up", "Kettlebell RDL", "Floor Press", "Strict Press"],
    cardio: ["Two-Hand Swings", "Alternating Swings", "Clean & Jerk", "Farmer's Carry", "Halo March", "Sumo Squat Jumps"],
    mobility: ["Kettlebell Arm Bar", "Goblet Pry Squat", "Kettlebell Halo", "Windmill Stretch", "Hip Flexor Opener", "Thoracic Reach"]
  },
  band: {
    hiit: ["Banded Squat Jumps", "Band Pull-Aparts", "Banded Mountain Climbers", "Good Mornings", "Fast Band Punches", "Lateral Band Walks"],
    strength: ["Banded Push-Ups", "Seated Band Row", "Banded Glute Bridge", "Overhead Band Press", "Band Hammer Curls", "Face Pulls"],
    cardio: ["Rapid Band Punches", "Banded Jumping Jacks", "Monster Walk", "Fast Pull-Aparts", "Split Squat Pulses", "Core Rotations"],
    mobility: ["Band Shoulder Dislocates", "Hamstring Band Stretch", "Chest Opener", "Hip Distraction", "Ankle Mobility", "Lat Stretch"]
  }
};

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed =
    origin && (origin === SITE_BASE || origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:"))
      ? origin
      : SITE_BASE;
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id",
    "Vary": "Origin"
  };
}

function jsonResponse(data: unknown, status = 200, origin: string | null = null): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin) }
  });
}

async function checkRateLimit(request: Request): Promise<boolean> {
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  const cache = caches.default;
  const key = new Request(`https://rate.astronlabs.internal/${encodeURIComponent(ip)}`);
  const hit = await cache.match(key);
  const count = hit ? Number(await hit.text()) : 0;
  if (count >= 12) return false;
  await cache.put(
    key,
    new Response(String(count + 1), {
      headers: { "Cache-Control": "max-age=600" }
    })
  );
  return true;
}

interface WorkoutInput {
  goal: string;
  durationMin: number;
  equipment: string;
  level: string;
}

function buildFallbackWorkout(input: WorkoutInput) {
  const eq = FALLBACK_EXERCISES[input.equipment] || FALLBACK_EXERCISES.bodyweight;
  const list = eq[input.goal] || eq.hiit;
  const workSec = input.level === "beginner" ? 30 : input.level === "advanced" ? 45 : 40;
  const restSec = input.level === "beginner" ? 25 : input.level === "advanced" ? 15 : 20;
  const perRoundSec = list.length * (workSec + restSec);
  const rounds = Math.max(1, Math.min(5, Math.round((input.durationMin * 60) / perRoundSec)));

  return {
    source: "deterministic-fallback",
    name: `${input.goal.toUpperCase()} · ${input.durationMin} min (${input.level})`,
    goal: input.goal,
    equipment: input.equipment,
    level: input.level,
    durationMin: input.durationMin,
    rounds,
    roundRestSec: 45,
    exercises: list.map((name, i) => ({
      order: i + 1,
      name,
      workSec,
      restSec
    }))
  };
}

async function generateWorkout(input: WorkoutInput, env: Env) {
  const cache = caches.default;
  const cacheKey = new Request(
    `https://cache.astronlabs.internal/workout/${input.goal}/${input.durationMin}/${input.equipment}/${input.level}`
  );
  const cached = await cache.match(cacheKey);
  if (cached) {
    const data = await cached.json<Record<string, unknown>>();
    return { ...data, cached: true };
  }

  let plan: Record<string, unknown> = buildFallbackWorkout(input);

  if (env.GEMINI_API_KEY) {
    const prompt = `Create a JSON workout plan for an interval timer app.
Goal: ${input.goal}, Duration: ${input.durationMin} minutes, Equipment: ${input.equipment}, Level: ${input.level}.
Return ONLY valid JSON with keys: name (string), rounds (number 1-5), roundRestSec (number), exercises (array of 5-6 objects with order, name, workSec, restSec).`;

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.5 }
          })
        }
      );
      if (res.ok) {
        const body = await res.json<{ candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }>();
        const raw = body.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          if (Array.isArray(parsed.exercises) && parsed.exercises.length > 0) {
            plan = {
              source: "gemini-2.5-flash-lite",
              goal: input.goal,
              equipment: input.equipment,
              level: input.level,
              durationMin: input.durationMin,
              ...parsed
            };
          }
        }
      }
    } catch {
      // Keep deterministic fallback
    }
  }

  await cache.put(
    cacheKey,
    new Response(JSON.stringify(plan), {
      headers: { "Content-Type": "application/json", "Cache-Control": "max-age=86400" }
    })
  );
  return plan;
}

const MCP_TOOLS = [
  {
    name: "list_apps",
    description: "List all 14 live Android apps built by Astron Labs with categories and highlights.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "search_radio_stations",
    description: "Search live radio stations in an Astron Labs country catalog (e.g. radiohellas, radioitalia, radiopolska, radiobalkan, radioarabia).",
    inputSchema: {
      type: "object",
      properties: {
        catalog: { type: "string", description: "Catalog slug, e.g. radiohellas, radioitalia, radiorussia, radioukraina, radioturkiye, radioespagnol, radioarabia, radiobalkan, radiopolska" },
        query: { type: "string", description: "Optional search term for station name or genre" },
        limit: { type: "number", description: "Max results (default 10, max 25)" }
      },
      required: ["catalog"]
    }
  },
  {
    name: "get_radio_health",
    description: "Get the latest Radio Health Agent audit summary (uptime %, online/dead counts) from astronlabs.dev.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "generate_workout_plan",
    description: "Generate a structured HIIT, strength, cardio, or mobility interval workout plan.",
    inputSchema: {
      type: "object",
      properties: {
        goal: { type: "string", enum: ["hiit", "strength", "cardio", "mobility"] },
        durationMin: { type: "number", description: "Target duration in minutes (10, 15, 20, 30)" },
        equipment: { type: "string", enum: ["bodyweight", "dumbbells", "kettlebell", "band"] },
        level: { type: "string", enum: ["beginner", "intermediate", "advanced"] }
      },
      required: ["goal", "durationMin", "equipment", "level"]
    }
  }
];

async function handleMcpCall(name: string, args: Record<string, unknown>, env: Env) {
  if (name === "list_apps") {
    return { content: [{ type: "text", text: JSON.stringify(APPS, null, 2) }] };
  }
  if (name === "get_radio_health") {
    const res = await fetch(`${SITE_BASE}/catalog/health.json`, { cf: { cacheTtl: 600 } });
    const data = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
  if (name === "search_radio_stations") {
    const catalog = String(args.catalog || "").toLowerCase().replace(/[^a-z]/g, "");
    const query = String(args.query || "").toLowerCase().trim();
    const limit = Math.min(25, Math.max(1, Number(args.limit || 10)));
    const res = await fetch(`${SITE_BASE}/catalog/${catalog}/stations.json`, { cf: { cacheTtl: 3600 } });
    if (!res.ok) {
      return { isError: true, content: [{ type: "text", text: `Catalog '${catalog}' not found.` }] };
    }
    const body = await res.json<{ stations?: Array<Record<string, unknown>> }>();
    const list = (body.stations || []).filter((s) => {
      if (!query) return true;
      return (
        String(s.name || "").toLowerCase().includes(query) ||
        String(s.genre || "").toLowerCase().includes(query) ||
        String(s.category || "").toLowerCase().includes(query)
      );
    });
    return {
      content: [{ type: "text", text: JSON.stringify({ catalog, totalMatched: list.length, stations: list.slice(0, limit) }, null, 2) }]
    };
  }
  if (name === "generate_workout_plan") {
    const plan = await generateWorkout(
      {
        goal: String(args.goal || "hiit"),
        durationMin: Number(args.durationMin || 15),
        equipment: String(args.equipment || "bodyweight"),
        level: String(args.level || "intermediate")
      },
      env
    );
    return { content: [{ type: "text", text: JSON.stringify(plan, null, 2) }] };
  }
  return { isError: true, content: [{ type: "text", text: `Unknown tool: ${name}` }] };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (url.pathname === "/" && request.method === "GET") {
      return jsonResponse(
        {
          name: "astronlabs-mcp",
          version: "1.0.0",
          mcpEndpoint: "/mcp",
          workoutEndpoint: "/v1/workout",
          tools: MCP_TOOLS.map((t) => t.name)
        },
        200,
        origin
      );
    }

    if (url.pathname === "/v1/workout" && request.method === "POST") {
      if (!(await checkRateLimit(request))) {
        return jsonResponse({ error: "Rate limit exceeded. Try again in a few minutes." }, 429, origin);
      }
      const body = await request.json<Partial<WorkoutInput>>();
      const plan = await generateWorkout(
        {
          goal: body.goal || "hiit",
          durationMin: Math.min(45, Math.max(5, Number(body.durationMin || 15))),
          equipment: body.equipment || "bodyweight",
          level: body.level || "intermediate"
        },
        env
      );
      return jsonResponse(plan, 200, origin);
    }

    if (url.pathname === "/mcp" && request.method === "POST") {
      const rpc = await request.json<{ jsonrpc?: string; id?: unknown; method?: string; params?: Record<string, unknown> }>();
      const id = rpc.id ?? null;

      if (rpc.method === "initialize") {
        return jsonResponse(
          {
            jsonrpc: "2.0",
            id,
            result: {
              protocolVersion: "2024-11-05",
              capabilities: { tools: {} },
              serverInfo: { name: "astronlabs-mcp", version: "1.0.0" }
            }
          },
          200,
          origin
        );
      }
      if (rpc.method === "notifications/initialized") {
        return new Response(null, { status: 202, headers: corsHeaders(origin) });
      }
      if (rpc.method === "tools/list") {
        return jsonResponse({ jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } }, 200, origin);
      }
      if (rpc.method === "tools/call") {
        const params = rpc.params || {};
        const result = await handleMcpCall(
          String(params.name || ""),
          (params.arguments as Record<string, unknown>) || {},
          env
        );
        return jsonResponse({ jsonrpc: "2.0", id, result }, 200, origin);
      }
      return jsonResponse({ jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } }, 404, origin);
    }

    return jsonResponse({ error: "Not found" }, 404, origin);
  }
};
