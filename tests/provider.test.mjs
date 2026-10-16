import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const T = await (await loadLib(['tutor']))('tutor');
const keep = {...process.env}, realFetch = globalThis.fetch;
const reset = () => { for (const k of ['TUTOR_PROVIDER', 'TUTOR_MODEL', 'OPENAI_API_KEY', 'OPENAI_ORGANIZATION', 'OPENAI_PROJECT', 'ANTHROPIC_API_KEY', 'ANTHROPIC_WORKSPACE_ID']) delete process.env[k]; globalThis.fetch = realFetch; };
test.afterEach(reset);
const stub = (body, status = 200) => { const calls = []; globalThis.fetch = async (url, init) => { calls.push({url, init, body: JSON.parse(init.body)}); return new Response(JSON.stringify(body), {status}); }; return calls; };
const req = {system: 'You are a tutor.', messages: [{role: 'user', content: 'Hello'}], maxTokens: 300};

test('no provider configured means the AI is switched off', () => { reset(); assert.equal(T.providerFromEnv(), null); assert.equal(T.tutorAvailable(), false); });

test('OpenAI needs both a key and an explicitly named model', () => {
  process.env.TUTOR_PROVIDER = 'openai'; assert.equal(T.providerFromEnv(), null);
  process.env.OPENAI_API_KEY = 'sk-test'; assert.equal(T.providerFromEnv(), null, 'no model named: switched off rather than guessing one');
  process.env.TUTOR_MODEL = 'some-model'; assert.equal(typeof T.providerFromEnv(), 'function'); assert.equal(T.tutorAvailable(), true);
});

test('OpenAI request: bearer key, system message first, token cap, optional organisation; reply and usage are read', async () => {
  Object.assign(process.env, {TUTOR_PROVIDER: 'openai', OPENAI_API_KEY: 'sk-test', TUTOR_MODEL: 'some-model', OPENAI_ORGANIZATION: 'org-1', OPENAI_PROJECT: 'proj-1'});
  const calls = stub({model: 'some-model-2026', choices: [{message: {content: 'Hi there'}}], usage: {prompt_tokens: 120, completion_tokens: 30}}); let usage;
  const out = await T.providerFromEnv()({...req, onUsage: u => { usage = u; }});
  assert.equal(out, 'Hi there'); assert.deepEqual(usage, {input: 120, output: 30, model: 'some-model-2026'});
  assert.equal(calls[0].url, 'https://api.openai.com/v1/chat/completions'); assert.equal(calls[0].init.headers.authorization, 'Bearer sk-test'); assert.equal(calls[0].init.headers['openai-organization'], 'org-1'); assert.equal(calls[0].init.headers['openai-project'], 'proj-1');
  assert.deepEqual(calls[0].body.messages, [{role: 'system', content: 'You are a tutor.'}, {role: 'user', content: 'Hello'}]); assert.equal(calls[0].body.max_completion_tokens, 300); assert.equal(calls[0].body.model, 'some-model');
});

test('OpenAI failures and odd replies are handled: an error status throws, a missing reply is empty text, usage defaults to zero', async () => {
  Object.assign(process.env, {TUTOR_PROVIDER: 'openai', OPENAI_API_KEY: 'sk-test', TUTOR_MODEL: 'm'});
  stub({error: {message: 'quota'}}, 429); await assert.rejects(T.providerFromEnv()(req), /provider 429/);
  stub({choices: []}); let u; assert.equal(await T.providerFromEnv()({...req, onUsage: x => { u = x; }}), ''); assert.deepEqual(u, {input: 0, output: 0, model: 'm'});
});

test('Anthropic request still works, sends the workspace id when set, and reports usage', async () => {
  Object.assign(process.env, {TUTOR_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'ak-test', ANTHROPIC_WORKSPACE_ID: 'wrkspc_x'});
  const calls = stub({model: 'claude-test', content: [{type: 'text', text: 'Hello'}, {type: 'text', text: 'again'}], usage: {input_tokens: 10, output_tokens: 5}}); let usage;
  assert.equal(await T.providerFromEnv()({...req, onUsage: u => { usage = u; }}), 'Hello\nagain'); assert.deepEqual(usage, {input: 10, output: 5, model: 'claude-test'});
  assert.equal(calls[0].init.headers['x-api-key'], 'ak-test'); assert.equal(calls[0].init.headers['anthropic-workspace-id'], 'wrkspc_x'); assert.equal(calls[0].body.system, 'You are a tutor.');
  delete process.env.ANTHROPIC_WORKSPACE_ID; const c2 = stub({content: [], usage: {}}); await T.providerFromEnv()(req); assert.ok(!('anthropic-workspace-id' in c2[0].init.headers));
});

test('an unknown provider name is switched off', () => { process.env.TUTOR_PROVIDER = 'other'; process.env.OPENAI_API_KEY = 'x'; process.env.ANTHROPIC_API_KEY = 'y'; assert.equal(T.providerFromEnv(), null); });
