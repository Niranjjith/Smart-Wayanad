# Smart Wayanad — Cortex AI Edition

## Windows / VS Code quick start
1. Install Node.js 18+ (20+ recommended), MongoDB, Flutter and Ollama (https://ollama.com/download).
2. Open PowerShell and run `ollama pull llama3.2:3b`. Ollama normally runs in the background; if not, run `ollama serve` in a separate terminal. Optional: `ollama pull nomic-embed-text` and enable OLLAMA_EMBED_MODEL in .env. Llama 3.2 is a lightweight prototype model; Malayalam quality must be evaluated. You can change OLLAMA_MODEL to another installed instruction model.
3. Start MongoDB. In the backend folder run `Copy-Item .env.example .env`, edit the file and replace both placeholder secrets. Run `npm ci` then `npm start`.
4. In a second terminal, `cd admin-dashboard`, `npm ci`, `npm run dev`. Open http://localhost:5173 and log in with configured admin credentials. Open Cortex AI in the sidebar.
5. In a third terminal, `cd flutter_app`, `flutter pub get`, `flutter run`. For a physical phone, set the LAN address in lib/services/api_service.dart as in the original README. Do not expose Ollama to the public internet.

## What changed
- Existing POST /api/chatbot now uses local Llama with retrieval of active verified location records, active bus records and recent stored weather observations. Sources include record IDs and timestamps. Stale records are excluded (90 days locations, 30 days buses, 1 hour weather). These thresholds are prototype policies, not proof of real-world validity. Optional embedding retrieval uses up to 120 records per request; default lexical retrieval searches up to 500 records per collection. No vector database required.
- No fabricated confidence percentages: the legacy numeric field is set to zero as an unscored compatibility sentinel; Flutter hides it. Citation validation checks IDs, not semantic entailment. LLM answers can still be wrong. If no evidence or model failure, assistant abstains. Emergency keywords bypass LLM; keyword detection is incomplete and does not replace SOS.
- New admin-only /api/cortex/incidents, /incidents/:id/analyze and /incidents/:id/review endpoints. Review records persist in MongoDB; they do not retrain the model. The admin LLM receives structured incident fields, not raw GPS or names. Reviews do not change SOS status or dispatch responders.
- Flutter chat displays source labels and verification notices. Demo seeding is opt-in; existing demo data in an old database is not removed. Chat logging is opt-in and anonymous; existing analytics may still contain historical data. Do not send private details in chat.
- Original .env and bundled node_modules excluded. If original credentials were published, rotate them. Existing application security has not been comprehensively audited; keep prototype on trusted local network.

## Demo
Add verified location records and active bus routes through existing admin tools or MongoDB. Ask a matching question in the mobile chatbot, then ask an unsupported question. Submit a test SOS (clearly labelled TEST, never use real emergency channels for a demo). Open Cortex AI, review missing evidence, request Llama verification questions and save a human review.

## Tests
`cd backend; node --test tests/cortex.test.js` tests deterministic retrieval, citation checks, emergency rules and assessment. Live Ollama, MongoDB, Flutter and browser integration require local testing. Compare 30–50 labelled real examples against plain Llama before claiming any accuracy gains. No validated disaster prediction, automatic dispatch, speech or image analysis is included in this release.
