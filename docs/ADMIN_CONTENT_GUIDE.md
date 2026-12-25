# Making and publishing content: administrator guide

**The short way:** open **Create & publish**, choose the topic, press **Generate**, read the result, then press **Approve and publish**. Everything generated is saved in the **Content library** at once. The steps below are the detailed tools, found under **All tools**.

Learning outcomes are approved automatically when the server starts, while `CURRICULUM_AUTO_APPROVE_ENABLED` is `true` in Railway. It is recorded in the name of the first Super Admin. Outcomes a person rejected or withdrew, and an older edition of a subject that has a newer one, are left out.

Everything is under **Workspace tools → Curriculum registry** (`/platform/curriculum-registry`). No terminal is needed.

| Step | Where | What to click |
| --- | --- | --- |
| 1. Review outcomes | **Review together** | Choose the level and subject. Read the outcomes against their source, tick the box about sources, give a reason, then **Approve N outcomes**. Open one outcome to correct or reject it. |
| 2. Generate | **Generate content** | Choose the grade, subject, strand, sub-strand and outcomes. Leave the strand open to take a whole subject, or use **Add other subjects of this grade**. Choose the content, audience, place, difficulty, quantity and budget. **Check this request** spends nothing and shows the count, cost and what is blocked. |
| 3. Save | same page | **Generate and save as draft**. Progress shows saved, failed and spent. **Try again** stays within the same budget. |
| 4. Find and edit | **Content repository** | Filter by status, curriculum, content, audience or title, and open the item. **Save changes** keeps the earlier version. Questions are in the **question bank** (`/platform/question-bank`). |
| 5. Approve | open item | Read it, then **Approve** or **Reject**. |
| 6. Publish or schedule | open item, or **Publishing schedule** | Choose the audience, place and dates, then **Publish**. **Publishing schedule** handles many items, terms, holidays and weekly to monthly rotation. |
| 7. Check | the workspace | Sign in as a test account for that audience. Study notes are in My Study Hub → Learning library; practicals are in the lab; teachers use Curriculum; trainees use Study or Teaching practice. **Withdraw from every workspace** takes it back and keeps learners' records. |

**Subject tracks** records the track of a senior subject where the KICD and ministry sources name only the pathway.

## Trying it without spending

This runs the real screens on a separate local database with a stand-in for the AI provider. It writes placeholder text only.

```
npm run build
DATABASE_URL=postgresql://postgres:PASSWORD@localhost:5432/assignments_staging_simulated ADMIN_PASSWORD=... node scripts/staging-review.cjs --simulated --package=DIR
```

`frontend/scripts/simulated-journey.browser.cjs` clicks through steps 1 to 7 on that copy.

## Production settings

| Setting | Where | Note |
| --- | --- | --- |
| `CURRICULUM_CONTEXT_ENABLED`, `CURRICULUM_GENERATION_ENABLED`, `CURRICULUM_PUBLISHING_ENABLED` | Railway | All off by default. Turn on only when that step is authorised. |
| `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL`, `AI_PRICE_INPUT_USD_PER_MILLION`, `AI_PRICE_OUTPUT_USD_PER_MILLION`, `AI_PRICES_CONFIRMED` | Railway | Never in the frontend. |
| `AI_SIMULATED_PROVIDER_URL` | staging only | Ignored when `NODE_ENV=production`, and for any address but this computer. |
| `GOOGLE_CLIENT_ID` | Railway | Must equal `VITE_GOOGLE_CLIENT_ID` in the frontend deployment workflows. |

Google Cloud: the same web client serves teachers and trainees. Its **Authorised JavaScript origins** must list every address the site is opened from, and the consent screen must be published. The sign-in button sends an ID token to the site, so no redirect address or client secret is used.
