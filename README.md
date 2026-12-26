# Trọ Check

Trọ Check helps tenants in Vietnam see whether their landlord charged too much for electricity. The page works in Vietnamese and English.

Enter the month, the kWh, the number of people in the room and the amount charged. The page works out the cost at state prices, shows the gap and writes a polite message asking for the power company's bill. The assistant does the same from a sentence.

## Run it

Serve the folder over HTTP. From a copy of [agentic-web](https://github.com/cognizant-ai-labs/agentic-web):

```shell
node skills/agentify-website/scripts/serve_site.mjs <path to tro-check> --port 8080
```

Open http://127.0.0.1:8080/. The check needs no key. For the assistant, open **AI model settings** and connect a provider. Use a key with a low spending limit.

## How it calculates

| Rule | Source |
| --- | --- |
| Five price tiers since 1 November 2026 | Decision 2892/QĐ-BCT |
| Four declared people count as one household; if they are not declared on a lease under 12 months, every kWh costs tier 2 | Circular 60/2025/TT-BCT, Article 12.5 |
| A landlord may not collect more than the power company's bill | Circular 60/2025/TT-BCT, Article 12.5 |
| VAT is 8% through 2026 and 10% from 2027 | Resolution 204/2025/QH15 |

A tenant rarely knows whether the landlord declared them, so the page calculates both ways. It says "overcharged" only when the charge is above both. With the landlord's bill, it uses the room's share of that bill instead.

All arithmetic is in `js/tariff.js`. The model never does it.

## Agents

| Agent | Job | Actions |
| --- | --- | --- |
| `tenant_desk` | Collects the numbers, checks the bill, explains the rule | `get_page_state`, `check_bill`, `fill_and_check` |
| `message_writer` | Puts a message to the landlord on the page | `get_page_state`, `show_ready_message`, `show_message` |

Nothing is ever sent. The tenant edits and sends the message.

## Call it from another agent site

The network URL is the site's address followed by `tro_check`. The bridge shares one read, `check_bill`, with every site.

## Privacy

Numbers typed into the check stay on the page. The assistant sends the visitor's messages, and the page data it reads, to the AI provider the visitor picks.

## Files

- `js/tariff.js`, `js/law.js`: prices, rules and sources
- `js/app.js`, `js/texts.js`: the page
- `site-actions.js`, `bridge/bridge-actions.js`: what agents can call
- `tro_check.hocon`: the agents; `tro_check.network.json` is built from it
- `runtime/`: browser runtime from agentic-web, unchanged (Apache 2.0)
- `fonts/`: Be Vietnam Pro and Chivo Mono (SIL Open Font License)

## Test

```shell
node --test "tests/*.test.mjs"
```
