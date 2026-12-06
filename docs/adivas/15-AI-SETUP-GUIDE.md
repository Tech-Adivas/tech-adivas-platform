# Switching on the AI features (question generator, tutor, mock interview)

All three use one provider connection. Until a key is configured they are switched off and say so on screen. Nothing that identifies a learner (name, email, phone) is sent to the provider.

## 1. Get the key (about 10 minutes, done by an institute owner)
1. Open https://console.anthropic.com and sign in or create an account with an **institute** email address (not a personal one).
2. **Settings → Billing**: add a payment method and buy a small amount of credit to start. Set a **monthly spend limit** (Settings → Limits) so cost can never run away.
3. **Settings → API keys → Create key**. Name it `adivas-production`. Copy it once; it is shown only once.

## 2. Store it safely (in your own Terminal, so the key never appears in chat or in code)
```bash
read -s ANTHROPIC_KEY
printf %s "$ANTHROPIC_KEY" | gcloud secrets create adivas-anthropic-key --data-file=- --replication-policy=automatic --project tech-adivas
unset ANTHROPIC_KEY
```
(Paste the key after the first line and press Return; nothing is shown as you paste. `printf` avoids a stray newline in the secret.)

## 3. Connect it (ask Claude Code; needs your approval to change the live service)
- Grant the school service account access to the secret.
- Set on `adivas-education`: `TUTOR_PROVIDER=anthropic`, `ANTHROPIC_API_KEY` from the secret, optionally `ANTHROPIC_WORKSPACE_ID` (needed when the key is not tied to one workspace; shown under Settings, Workspaces), `TUTOR_MODEL` (default `claude-haiku-5-5`), `AI_MONTHLY_TOKEN_BUDGET` (default 3,000,000 tokens), `AI_GENERATIONS_PER_DAY` (default 20 per person), and the token prices `AI_PRICE_INPUT_PER_MTOK` / `AI_PRICE_OUTPUT_PER_MTOK` (US dollars per million tokens, from the provider's price page) so the AI usage page can show cost.
- Deploy a canary, test, then move traffic.

## 4. Check it works
- Question bank → "Generate questions with AI": generate 3 questions, review, save as drafts.
- A learner: the tutor is available to school, college and professional learners; the mock interview defaults to college and professional (change with `TUTOR_AUDIENCES` / `INTERVIEW_AUDIENCES`) opens a course and asks the tutor a question; the mock interview asks for consent first.
- Administration → AI usage shows the calls and tokens.

## Controls built in
Monthly token budget (all AI stops when reached), per-person daily limit on generation, learner daily message limit, every call recorded (feature, model, tokens, success), generated questions are never published without review by a second person, and the tutor never reveals graded questions. The provider's own spend limit (step 1) is the final backstop.

## Using OpenAI instead
Set `TUTOR_PROVIDER=openai`, `OPENAI_API_KEY` (from Secret Manager, secret `adivas-openai-key`) and `TUTOR_MODEL` (the model name from the OpenAI platform; it is never guessed, and if it is missing the AI stays switched off). Optional: `OPENAI_ORGANIZATION`, `OPENAI_PROJECT`. A ChatGPT subscription does not include API use: create the key at https://platform.openai.com/api-keys, add billing credit, and set a monthly limit under Billing. Budget, daily limits, usage records and the AI usage page work the same as with Anthropic. Have a Tamil reader review a few generated questions before relying on any provider.
